/**
 * Development-only preview: the real side panel (src/sidepanel.tsx) next to a fake
 * Zeta chat (dev/fake-chat.html) that uses the real capture code.
 * Chrome APIs, the profile image and the local server are faked: no API cost.
 *   ?rarity=AR|SR|SAR  forces the drawn rarity (for screenshots)
 *   ?delay=ms          fake generation time (default 2500)
 * Not included in the extension build.
 */
import referenceUrl from '../artifacts/gemini-smoke-test/reference.png?url';
import generatedUrl from '../artifacts/gemini-smoke-test/generated.jpg?url';
import { createSelectionMode, linesInRange } from '../src/zeta-source.mjs';
import { pickCharacter } from '../src/capture/range.mjs';
import { MESSAGE_TYPES, captureKey, sanitizeLines } from '../src/capture/protocol.mjs';

const TAB_ID = 1;
const params = new URLSearchParams(location.search);
const DELAY = Number(params.get('delay') || 2500);

// Force a rarity: chooseRarity() reads one random Uint32 from crypto.
const forced = { AR: 0.1, SR: 0.7, SAR: 0.95 }[params.get('rarity') || ''];
if (forced !== undefined) {
  const real = crypto.getRandomValues.bind(crypto);
  let used = false;
  crypto.getRandomValues = ((array: any) => {
    if (!used && array instanceof Uint32Array && array.length === 1) {
      used = true;
      array[0] = Math.floor(forced * 2 ** 32);
      return array;
    }
    return real(array);
  }) as typeof crypto.getRandomValues;
}

// ---- fake chrome.storage.session ----
const store = new Map<string, unknown>();
const listeners = new Set<(changes: Record<string, unknown>, area: string) => void>();
const emit = (keys: string[]) => {
  const changes = Object.fromEntries(keys.map((k) => [k, { newValue: store.get(k) }]));
  listeners.forEach((fn) => fn(changes, 'session'));
};
const session = {
  get: async (keys: string | string[]) =>
    Object.fromEntries(
      [keys]
        .flat()
        .filter((k) => store.has(k))
        .map((k) => [k, store.get(k)]),
    ),
  set: async (items: Record<string, unknown>) => {
    Object.entries(items).forEach(([k, v]) => store.set(k, v));
    emit(Object.keys(items));
  },
  remove: async (keys: string | string[]) => {
    [keys].flat().forEach((k) => store.delete(k));
    emit([keys].flat());
  },
};

// ---- the fake chat frame runs the real selection mode ----
const frame = document.getElementById('chat') as HTMLIFrameElement;
await new Promise<void>((resolve) =>
  frame.contentDocument?.readyState === 'complete'
    ? resolve()
    : frame.addEventListener('load', () => resolve()),
);
const chatDoc = frame.contentDocument!;
const mode = createSelectionMode(chatDoc, {
  onChange: (_range, lines, { limited, reason }) => {
    const clean = sanitizeLines(lines) || [];
    void session.set({
      [captureKey(TAB_ID)]: {
        lines: clean,
        character: pickCharacter(clean),
        limited,
        updatedAt: new Date().toISOString(),
      },
    });
  },
});

async function relay(type: string) {
  if (type === MESSAGE_TYPES.start) {
    await session.remove(captureKey(TAB_ID));
    mode.start();
    return { ok: true };
  }
  if (type === MESSAGE_TYPES.cancel) {
    mode.stop();
    await session.remove(captureKey(TAB_ID));
    return { ok: true };
  }
  if (type === MESSAGE_TYPES.finalize) {
    const lines = linesInRange(chatDoc, mode.range());
    const character = pickCharacter(lines);
    mode.stop();
    if (!character) return { ok: false, error: '캐릭터 대사를 하나 이상 포함해 주세요.' };
    const line = lines.find((l) => l.id === character.lastId)!;
    // The real extension opens the profile viewer here and waits for the large image.
    return {
      ok: true,
      lines,
      character,
      profile: { imageUrl: line.imageUrl, imageCandidates: [line.imageUrl] },
    };
  }
  return { ok: false, error: 'unknown' };
}

(globalThis as any).chrome = {
  runtime: {
    id: 'devpreviewdevpreviewdevpreviewaa',
    sendMessage: async (message: any) => relay(message.type),
    connect: () => ({ postMessage() {}, disconnect() {}, onDisconnect: { addListener() {} } }),
    onMessage: { addListener() {}, removeListener() {} },
  },
  tabs: {
    query: async () => [{ id: TAB_ID }],
    onActivated: { addListener() {}, removeListener() {} },
  },
  storage: {
    session,
    onChanged: {
      addListener: (fn: any) => listeners.add(fn),
      removeListener: (fn: any) => listeners.delete(fn),
    },
  },
};

// ---- fake profile image and local server ----
const realFetch = window.fetch.bind(window);
const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.startsWith('https://image.zeta-ai.io/')) {
    const blob = await (await realFetch(referenceUrl)).blob();
    return new Response(blob, { headers: { 'content-type': 'image/png' } });
  }
  if (url === 'http://127.0.0.1:4317/v1/cards') {
    const body = JSON.parse(String(init?.body || '{}'));
    await new Promise((r) => setTimeout(r, DELAY));
    if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const own = (body.lines || []).filter((l: any) => l.characterKey === body.characterKey);
    const quote = String(own.at(-1)?.text || '').slice(0, 120);
    const imageDataUrl = await toDataUrl(await (await realFetch(generatedUrl)).blob());
    return Response.json({ imageDataUrl, quote, title: '비 오는 서점 앞' });
  }
  return realFetch(input, init);
};

store.set('serverToken', 'dev-preview-token');
await import('../src/sidepanel');
