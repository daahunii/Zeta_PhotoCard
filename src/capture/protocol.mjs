/**
 * Messages between the side panel, the service worker and the Zeta chat frame.
 *
 *   panel ──CAPTURE_START / CANCEL / FINALIZE──▶ worker ──▶ chat frame
 *   chat frame ──CAPTURE_RANGE {lines}──▶ worker (stores capture:<tabId>) ──▶ panel
 *
 * Content scripts are untrusted input, so everything is re-checked here.
 */
import { profileIdentity } from '../zeta-source.mjs';

export const MESSAGE_TYPES = Object.freeze({
  start: 'CAPTURE_START',
  cancel: 'CAPTURE_CANCEL',
  finalize: 'CAPTURE_FINALIZE',
  range: 'CAPTURE_RANGE',
  ended: 'CAPTURE_ENDED', // worker → panel: the page navigated, selection is gone
  diagnose: 'CAPTURE_DIAGNOSE', // panel → frame: structure-only summary for troubleshooting
});

export const LIMITS = Object.freeze({ lines: 20, text: 1500, total: 12000 });

export const captureKey = (tabId) => `capture:${tabId}`;

const str = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');

/** Returns cleaned lines, or null when the selection breaks a limit. */
export function sanitizeLines(raw) {
  if (!Array.isArray(raw) || raw.length > LIMITS.lines) return null;
  const lines = raw.map((item) => {
    const imageUrl = profileIdentity(item?.imageUrl) ? item.imageUrl : '';
    const characterKey = profileIdentity(imageUrl);
    const candidates = Array.isArray(item?.imageCandidates) ? item.imageCandidates : [];
    return {
      id: str(item?.id, 160),
      speaker: str(item?.speaker, 120),
      characterKey,
      imageUrl,
      imageCandidates: characterKey
        ? candidates.filter((url) => profileIdentity(url) === characterKey).slice(0, 5)
        : [],
      text: str(item?.text, LIMITS.text).trim(),
    };
  });
  const total = lines.reduce((sum, l) => sum + l.text.length, 0);
  if (total > LIMITS.total || lines.some((l) => !l.id)) return null;
  return lines;
}

/** Drops everything stored for a tab (selection and any legacy draft). */
export async function clearTab(storage, tabId) {
  await storage.remove([captureKey(tabId), `draft:${tabId}`]);
}

/**
 * Which frame a panel request goes to. A Zeta tab can hold more than one
 * frame.pingpong.ai/v1 frame; without a frameId Chrome delivers to all of them and
 * takes the first answer, so an empty frame could reply "nothing selected" first.
 * Requests that read the selection go to the frame that reported it.
 */
export function frameTarget(type, capture) {
  if (type !== MESSAGE_TYPES.finalize && type !== MESSAGE_TYPES.diagnose) return undefined;
  return Number.isInteger(capture?.frameId) && capture.lines?.length
    ? { frameId: capture.frameId }
    : undefined;
}

/** Whether a frame's selection report may replace the stored one. */
export function acceptRange(prev, frameId, lines) {
  if (lines.length || !prev?.lines?.length) return true;
  return prev.frameId === frameId;
}
