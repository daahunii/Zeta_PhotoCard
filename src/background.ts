import {
  MESSAGE_TYPES,
  acceptRange,
  captureKey,
  clearTab,
  frameTarget,
  sanitizeLines,
} from './capture/protocol.mjs';
import { pickCharacter } from './capture/range.mjs';
import { profileIdentity } from './zeta-source.mjs';

/**
 * Service worker: opens the side panel and relays capture messages between
 * the panel and the Zeta chat frame. Frame messages are untrusted and re-checked.
 */
const CHAT_ORIGIN = 'https://frame.pingpong.ai';

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);

// After install or reload, Zeta tabs that were already open still run the old,
// disconnected content script. Inject the new one so the user needn't reload the page.
chrome.runtime.onInstalled.addListener(async () => {
  const tabs = await chrome.tabs.query({ url: ['https://zeta-ai.io/*'] });
  for (const tab of tabs) {
    if (tab.id === undefined) continue;
    void chrome.scripting
      .executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['content.js'] })
      .catch(() => undefined); // frames we may not access are skipped
  }
});

function isFromChatFrame(sender: chrome.runtime.MessageSender): boolean {
  try {
    const url = new URL(sender.url || '');
    return url.origin === CHAT_ORIGIN && url.pathname.startsWith('/v1/');
  } catch {
    return false;
  }
}

const isFromPanel = (sender: chrome.runtime.MessageSender) =>
  sender.id === chrome.runtime.id && !sender.tab;

/** Re-validates what the chat frame returned for "카드 만들기". */
function checkFinalize(result: any) {
  if (!result?.ok)
    return {
      ok: false,
      error: String(result?.error || '대화를 가져오지 못했습니다.').slice(0, 300),
    };
  const lines = sanitizeLines(result.lines);
  const character = lines && pickCharacter(lines);
  const imageUrl = String(result.profile?.imageUrl || '');
  if (!lines || !character || profileIdentity(imageUrl) !== character.characterKey) {
    return { ok: false, error: '선택한 대화나 프로필 정보를 확인하지 못했습니다.' };
  }
  const imageCandidates = (
    Array.isArray(result.profile.imageCandidates) ? result.profile.imageCandidates : []
  )
    .filter((url: unknown) => profileIdentity(String(url)) === character.characterKey)
    .slice(0, 5);
  return { ok: true, lines, character, profile: { imageUrl, imageCandidates } };
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  // Chat frame → worker: the current selection.
  if (
    message?.type === MESSAGE_TYPES.range &&
    sender.tab?.id !== undefined &&
    isFromChatFrame(sender)
  ) {
    const lines = sanitizeLines(message.lines);
    if (!lines) return;
    const key = captureKey(sender.tab.id);
    void chrome.storage.session.get(key).then((stored) => {
      if (!acceptRange(stored[key], sender.frameId, lines)) return;
      return chrome.storage.session.set({
        [key]: {
          lines,
          frameId: sender.frameId,
          character: pickCharacter(lines),
          limited: message.limited === true,
          limitReason:
            message.reason === 'chars' ? 'chars' : message.reason === 'count' ? 'count' : undefined,
          // Structure-only troubleshooting info (no message text), size-capped.
          debug: (() => {
            try {
              const json = JSON.stringify(message.debug ?? null);
              return json.length <= 8000 ? JSON.parse(json) : json.slice(0, 8000);
            } catch {
              return null;
            }
          })(),
          updatedAt: new Date().toISOString(),
        },
      });
    });
    return;
  }

  // Panel → worker → chat frame: start / cancel / finalize.
  const relay = [
    MESSAGE_TYPES.start,
    MESSAGE_TYPES.cancel,
    MESSAGE_TYPES.finalize,
    MESSAGE_TYPES.diagnose,
  ];
  if (relay.includes(message?.type) && isFromPanel(sender) && Number.isInteger(message.tabId)) {
    const tabId: number = message.tabId;
    if (message.type === MESSAGE_TYPES.start || message.type === MESSAGE_TYPES.cancel) {
      void chrome.storage.session.remove(captureKey(tabId));
    }
    const key = captureKey(tabId);
    chrome.storage.session
      .get(key)
      .then((stored) => {
        const target = frameTarget(message.type, stored[key]);
        const request = { type: message.type };
        return target
          ? chrome.tabs.sendMessage(tabId, request, target)
          : chrome.tabs.sendMessage(tabId, request);
      })
      .then((result) => {
        if (message.type === MESSAGE_TYPES.finalize) return respond(checkFinalize(result));
        if (message.type === MESSAGE_TYPES.diagnose) {
          return respond({ ok: !!result?.info, info: result?.info ?? null, error: result?.error });
        }
        respond({ ok: true });
      })
      .catch(() =>
        respond({
          ok: false,
          error: '제타 대화방을 찾지 못했습니다. 대화방 탭을 새로고침한 뒤 다시 시도해 주세요.',
        }),
      );
    return true; // respond asynchronously
  }
});

// Leaving the page or closing the tab ends the selection: turn capture mode off
// in the tab (if the frame survived) and tell the panel to go back to the start.
function endCapture(tabId: number) {
  void clearTab(chrome.storage.session, tabId);
  void chrome.tabs.sendMessage(tabId, { type: MESSAGE_TYPES.cancel }).catch(() => undefined);
  void chrome.runtime.sendMessage({ type: MESSAGE_TYPES.ended, tabId }).catch(() => undefined);
}
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.url) endCapture(tabId);
});
chrome.tabs.onRemoved.addListener((tabId) => endCapture(tabId));

// The panel holds a port named "capture:<tabId>" while selecting.
// If the panel closes mid-selection, turn capture mode off in that tab.
chrome.runtime.onConnect.addListener((port) => {
  const match = /^capture:(\d+)$/.exec(port.name);
  if (!match || port.sender?.id !== chrome.runtime.id) return;
  const tabId = Number(match[1]);
  port.onMessage.addListener(() => undefined); // keep-alive pings from the panel
  port.onDisconnect.addListener(() => {
    void chrome.tabs.sendMessage(tabId, { type: MESSAGE_TYPES.cancel }).catch(() => undefined);
  });
});
