import { useCallback, useEffect, useRef, useState } from 'react';
import { MESSAGE_TYPES, captureKey } from '../capture/protocol.mjs';
import { fetchChatProfile } from '../profile-image.mjs';
import { chooseRarity, issueCard, madeToday, type StoredCard } from '../collection.mjs';
import { readReferenceImage, requestCard } from './generate';
import { loadCapture } from './storage';
import { canvasEncoder, compactImage } from './compact-image.mjs';
import type { GenerationPhase } from './progress.mjs';
import type { CaptureState, CaptureStatus, FinalizeResult } from './types';

type Finalized = Extract<FinalizeResult, { ok: true }>;

const notifyCollection = () => window.dispatchEvent(new Event('collection-changed'));

async function activeTabId(): Promise<number | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

async function hashKey(value: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const DAILY_LIMIT_MESSAGE = (name: string) =>
  `오늘은 이미 ${name} 카드를 만들었어요. 캐릭터마다 하루에 한 장씩 만들 수 있어요. 내일 다시 만들어 주세요.`;

function send(type: string, tabId: number): Promise<any> {
  return chrome.runtime.sendMessage({ type, tabId });
}

/**
 * The whole capture flow for the side panel:
 * idle → selecting (user taps messages in the chat) → generating → done (sealed pack).
 * Errors keep the finalized selection so the user can retry without reselecting.
 */
export function useCapture(token: string) {
  const [status, setStatus] = useState<CaptureStatus>('idle');
  const [capture, setCapture] = useState<CaptureState | null>(null);
  // Real phase of card making and when it began; the panel derives the bar from it.
  const [phase, setPhaseState] = useState<{ name: GenerationPhase; since: number }>({
    name: 'prepare',
    since: 0,
  });
  const setPhase = (name: GenerationPhase) => setPhaseState({ name, since: performance.now() });
  const [error, setError] = useState('');
  const [card, setCard] = useState<StoredCard | null>(null);
  const tabRef = useRef<number | null>(null);
  const finalized = useRef<Finalized | null>(null);
  const abort = useRef<AbortController | null>(null);
  const port = useRef<chrome.runtime.Port | null>(null);
  // Whether the selected character already has today's card (one per character per day).
  const [doneToday, setDoneToday] = useState(false);
  const selectedKey = capture?.character?.characterKey ?? '';
  useEffect(() => {
    let active = true;
    setDoneToday(false);
    if (!selectedKey) return;
    const check = () => {
      hashKey(selectedKey)
        .then((key) => madeToday(key))
        .then((done) => active && setDoneToday(done))
        .catch(() => undefined);
    };
    check();
    window.addEventListener('collection-changed', check); // a card was just issued
    return () => {
      active = false;
      window.removeEventListener('collection-changed', check);
    };
  }, [selectedKey]);

  // Mirror the selection the service worker stores for our tab.
  useEffect(() => {
    const onChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      const tabId = tabRef.current;
      if (area !== 'session' || tabId === null) return;
      const change = changes[captureKey(tabId)];
      if (change) setCapture((change.newValue as CaptureState | undefined) ?? null);
    };
    chrome.storage.onChanged.addListener(onChange);
    return () => chrome.storage.onChanged.removeListener(onChange);
  }, []);

  const keepAlive = useRef(0);
  const closePort = () => {
    clearInterval(keepAlive.current);
    const current = port.current;
    port.current = null;
    current?.disconnect();
  };

  /**
   * While selecting, the panel holds a port so the worker can turn capture mode off
   * if the panel closes. MV3 stops idle workers even with an open port, so ping it,
   * and reconnect if the worker restarted.
   */
  const openPort = (tabId: number) => {
    closePort();
    const connect = () => {
      const p = chrome.runtime.connect({ name: `capture:${tabId}` });
      p.onDisconnect.addListener(() => {
        if (port.current === p) port.current = connect();
      });
      return p;
    };
    port.current = connect();
    keepAlive.current = window.setInterval(
      () => port.current?.postMessage({ ping: Date.now() }),
      20_000,
    );
  };

  const start = useCallback(async () => {
    setError('');
    setCard(null);
    finalized.current = null;
    const tabId = await activeTabId();
    if (tabId === null) return setError('현재 탭을 확인하지 못했습니다.');
    tabRef.current = tabId;
    const result = await send(MESSAGE_TYPES.start, tabId).catch(() => null);
    if (!result?.ok) {
      setStatus('error');
      setError(
        result?.error ||
          '제타 대화방에서 열어 주세요. 대화방 탭을 새로고침한 뒤 다시 시도해 주세요.',
      );
      return;
    }
    openPort(tabId);
    setCapture(await loadCapture(tabId));
    setStatus('selecting');
    // openPort only touches refs, so a stale closure is safe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cancel = useCallback(async () => {
    abort.current?.abort();
    closePort();
    if (tabRef.current !== null) await send(MESSAGE_TYPES.cancel, tabRef.current).catch(() => null);
    finalized.current = null;
    setCapture(null);
    setStatus('idle');
    setError('');
  }, []);

  // The worker reports that the page navigated or closed: the selection is gone.
  useEffect(() => {
    if (status !== 'selecting') return;
    const onMessage = (message: any) => {
      if (message?.type !== MESSAGE_TYPES.ended || message.tabId !== tabRef.current) return;
      closePort();
      setCapture(null);
      setStatus('idle');
      setError('페이지가 바뀌어 선택이 취소됐어요. 다시 시작해 주세요.');
    };
    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, [status]);

  // Switching tabs abandons a selection in progress.
  useEffect(() => {
    if (status !== 'selecting') return;
    const onActivated = () => void cancel();
    chrome.tabs.onActivated.addListener(onActivated);
    return () => chrome.tabs.onActivated.removeListener(onActivated);
  }, [status, cancel]);

  const make = useCallback(async () => {
    const tabId = tabRef.current;
    if (tabId === null || status === 'generating') return;
    if (!token) {
      setError('로컬 연결 토큰을 먼저 입력해 주세요.');
      return;
    }
    setStatus('generating');
    setError('');
    setPhase('prepare');
    const controller = new AbortController();
    abort.current = controller;
    try {
      // 1. Selected lines + large profile from the chat (kept for retries).
      if (!finalized.current) {
        const result: FinalizeResult = await send(MESSAGE_TYPES.finalize, tabId);
        closePort();
        if (!result?.ok) throw new Error(result?.error || '선택한 대화를 가져오지 못했습니다.');
        finalized.current = result;
      }
      const { lines, character, profile } = finalized.current;
      // Checked before the paid request; the server checks again.
      if (await madeToday(await hashKey(character.characterKey)))
        throw new Error(DAILY_LIMIT_MESSAGE(character.name));
      const { blob } = await fetchChatProfile(
        {
          source: 'zeta-chat',
          characterKey: character.characterKey,
          characterName: character.name,
          imageUrl: profile.imageUrl,
          imageCandidates: profile.imageCandidates,
        },
        { signal: controller.signal },
      );
      const reference = await readReferenceImage(blob);
      setPhase('request');

      // 2. Rarity is drawn before generation because it decides the composition.
      const rarity = chooseRarity();
      const made = await requestCard(
        token,
        {
          referenceImage: reference.dataUrl,
          characterName: character.name,
          characterKey: character.characterKey,
          rarity,
          lines: lines.map((l) => ({
            speaker: l.speaker,
            characterKey: l.characterKey,
            text: l.text,
          })),
        },
        controller.signal,
      );
      setPhase('finish');

      // 3. Issue right away so closing the panel can't lose a paid result.
      const generated = await (await fetch(made.imageDataUrl)).blob();
      // PNG → WebP (or JPEG) before IndexedDB; see compact-image.mjs.
      const imageBlob = await compactImage(generated, canvasEncoder(generated));
      const stored = await issueCard({
        id: crypto.randomUUID(),
        characterKey: await hashKey(character.characterKey),
        characterName: character.name,
        title: made.title,
        quote: made.quote,
        date: new Date().toLocaleDateString('sv-SE').replaceAll('-', '.'),
        imageBlob,
        rarity,
        messageCount: lines.length,
      });
      notifyCollection();
      finalized.current = null;
      // Let the bar land on 100% for a moment before the pack appears.
      setPhase('done');
      await new Promise((resolve) => setTimeout(resolve, 450));
      setCard(stored);
      setStatus('done');
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof Error ? e.message : '카드를 만들지 못했습니다.');
      setStatus('error');
    }
  }, [status, token]);

  /** Copies a structure-only summary of the chat page (no message text) for troubleshooting. */
  const diagnose = useCallback(async () => {
    const tabId = tabRef.current ?? (await activeTabId());
    if (tabId === null) return '';
    const result = await send(MESSAGE_TYPES.diagnose, tabId).catch(() => null);
    const text = JSON.stringify(
      {
        extension: chrome.runtime.getManifest?.().version,
        at: new Date().toISOString(),
        selected:
          tabRef.current !== null ? ((await loadCapture(tabRef.current))?.debug ?? null) : null,
        chat: result?.info ?? null,
        error: result?.info ? undefined : result?.error || 'no response from the chat frame',
      },
      null,
      1,
    );
    await navigator.clipboard.writeText(text);
    return text;
  }, []);

  useEffect(() => () => closePort(), []);

  return {
    status,
    capture,
    phase,
    error,
    card,
    canRetry: !!finalized.current,
    doneToday,
    start,
    cancel,
    make,
    diagnose,
    setCard,
  };
}
