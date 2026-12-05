import { captureKey } from '../capture/protocol.mjs';
import type { CaptureState } from '../capture/protocol.mjs';

/**
 * chrome.storage.session keeps values until the browser closes: the current
 * selection per tab (written by the service worker) and the local server token.
 */
const TOKEN_KEY = 'serverToken';

export async function loadCapture(tabId: number): Promise<CaptureState | null> {
  const key = captureKey(tabId);
  const data = await chrome.storage.session.get(key);
  return (data[key] as CaptureState | undefined) ?? null;
}

export async function loadToken(): Promise<string> {
  const data = await chrome.storage.session.get(TOKEN_KEY);
  return typeof data[TOKEN_KEY] === 'string' ? data[TOKEN_KEY] : '';
}

export async function saveToken(token: string): Promise<void> {
  if (token) await chrome.storage.session.set({ [TOKEN_KEY]: token });
  else await chrome.storage.session.remove(TOKEN_KEY);
}
