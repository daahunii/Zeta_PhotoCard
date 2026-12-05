import { idsInRange } from './capture/range.mjs';
const BASE = 'https://frame.pingpong.ai/';

/**
 * Absolute URL for an image source. Unwraps image-proxy URLs such as
 * `/_next/image?url=<encoded original>` to the original address.
 */
function normalizeImageUrl(raw) {
  if (!raw || typeof raw !== 'string' || raw.startsWith('data:')) return '';
  try {
    const u = new URL(raw, BASE);
    const inner = u.searchParams.get('url');
    if (inner && /^https?:/i.test(inner)) return new URL(inner).href;
    return u.href;
  } catch {
    return '';
  }
}

/**
 * Identity of a Zeta profile image: its folder path without the file name.
 *   current: profile-image/<id>/<file>             → profile-image/<id>
 *   older:   profile-image/<plot>/<character>/<file> → profile-image/<plot>/<character>
 * Different sizes of the same avatar (?w=32, ?w=1080) share one identity.
 */
export function profileIdentity(url) {
  try {
    const u = new URL(normalizeImageUrl(url) || url);
    const p = u.pathname.split('/').filter(Boolean);
    if (u.origin !== 'https://image.zeta-ai.io' || p[0] !== 'profile-image' || p.length < 3)
      return '';
    return p.slice(0, -1).join('/');
  } catch {
    return '';
  }
}

/** Every address an <img> may point at: current/src, srcset, and lazy-loading data attributes. */
function imageSources(image) {
  const out = [];
  const add = (raw, width = 0) => {
    const url = normalizeImageUrl(raw);
    if (url) out.push({ url, width });
  };
  add(image.currentSrc, image.naturalWidth || 0);
  add(image.getAttribute('src'), image.naturalWidth || 0);
  for (const attr of ['srcset', 'data-srcset']) {
    for (const item of (image.getAttribute(attr) || '').split(',')) {
      const [url, descriptor] = item.trim().split(/\s+/);
      add(url, parseFloat(descriptor) || 0);
    }
  }
  add(image.getAttribute('data-src'));
  return out;
}

/** Profile image URLs of one character found on an <img>, largest first. */
export function profileCandidates(image) {
  if (!image) return [];
  const sources = imageSources(image);
  const key = sources.map((s) => profileIdentity(s.url)).find(Boolean);
  if (!key) return [];
  return [
    ...new Set(
      sources
        .filter((s) => profileIdentity(s.url) === key)
        .sort((a, b) => b.width - a.width)
        .map((s) => s.url),
    ),
  ];
}

/** The speaker's avatar inside a message: the first <img> that points at a profile image. */
export function avatarOf(node) {
  for (const image of node.querySelectorAll('img')) {
    const candidates = profileCandidates(image);
    if (candidates.length) return { image, candidates };
  }
  return { image: node.querySelector('img'), candidates: [] };
}

const MESSAGE = '[id^="message-"]';
const MAX_TEXT = 1500;

const LIVE_MESSAGE = '[data-zeta-card-live-message]';
let liveSequence = 0;

function hiddenMessage(node) {
  for (let el = node; el; el = el.parentElement) {
    if (el.hasAttribute('hidden') || el.getAttribute('aria-hidden') === 'true') return true;
    const css = el.ownerDocument?.defaultView?.getComputedStyle?.(el);
    if (css?.display === 'none' || css?.visibility === 'hidden') return true;
  }
  return false;
}

// The newest reply may live in a regeneration carousel without a message ID.
// Resolve exactly one speech bubble, never the carousel containing alternatives.
function bubbleMessage(bubble) {
  if (hiddenMessage(bubble) || bubble.closest('textarea, [contenteditable="true"]')) return null;
  let node = bubble;
  let candidate = bubble;
  while (node?.parentElement) {
    if (node.matches(MESSAGE) || node.matches(LIVE_MESSAGE)) return node;
    const parent = node.parentElement;
    if (parent === bubble.ownerDocument.body || parent.querySelectorAll('.chat').length !== 1)
      break;
    candidate = parent;
    // A speaker row contains both its avatar and this one speech bubble.
    if (parent.querySelector('button img')) break;
    node = parent;
  }
  if (!candidate.id) {
    do {
      candidate.id = 'zeta-card-live-' + ++liveSequence;
    } while (candidate.ownerDocument.getElementById(candidate.id) !== candidate);
  }
  candidate.setAttribute('data-zeta-card-live-message', '');
  return candidate;
}

/** Loaded visible message variants, including an ID-less latest reply. */
export function messageNodes(doc) {
  const nodes = [...doc.querySelectorAll('.chat')].map(bubbleMessage).filter(Boolean);
  return [...new Set(nodes)];
}

/** Use the clicked bubble so regeneration controls never select a reply. */
export function messageNodeOf(el) {
  const element = el?.nodeType === 3 ? el.parentElement : el;
  const bubble = element?.closest?.('.chat');
  return bubble ? bubbleMessage(bubble) : null;
}

/**
 * Every loaded chat message in order. Character lines carry the speaker's
 * profile identity; user lines and narration have none.
 */
export function listMessages(doc) {
  return messageNodes(doc).map((node) => {
    const { image, candidates } = avatarOf(node);
    const characterKey = profileIdentity(candidates[0]);
    return {
      id: node.id,
      speaker: image?.alt || (characterKey ? '' : 'Unknown'),
      characterKey,
      imageUrl: candidates[0] || '',
      imageCandidates: candidates,
      text: ((node.matches('.chat') ? node : node.querySelector('.chat'))?.textContent || '')
        .trim()
        .slice(0, MAX_TEXT),
    };
  });
}

const short = (v) =>
  typeof v === 'string' ? (v.startsWith('data:') ? 'data:…' : v.slice(0, 200)) : '';
const idPrefix = (id) =>
  String(id || '')
    .split('-')
    .slice(0, 2)
    .join('-');

/** Structure of one message node (ids, images, buttons). Never includes message text. */
export function describeNode(node) {
  const safe = (fn) => {
    try {
      return fn();
    } catch (e) {
      return 'error: ' + String(e?.message || e).slice(0, 120);
    }
  };
  return {
    idPrefix: idPrefix(node.id),
    tag: node.tagName,
    hasProfileAvatar: safe(() => !!avatarOf(node).candidates.length),
    chatBubbles: safe(() => node.querySelectorAll('.chat').length),
    buttons: safe(() => node.querySelectorAll('button').length),
    images: safe(() =>
      [...node.querySelectorAll('img')].slice(0, 4).map((img) => ({
        alt: (img.getAttribute('alt') || '').slice(0, 40),
        src: short(img.getAttribute('src')),
        currentSrc: short(img.currentSrc),
        srcset: short(img.getAttribute('srcset')),
        dataSrc: short(img.getAttribute('data-src')),
        size: `${img.naturalWidth || 0}x${img.naturalHeight || 0}`,
      })),
    ),
    pictureSources: safe(() =>
      [...node.querySelectorAll('picture source')]
        .slice(0, 2)
        .map((s) => short(s.getAttribute('srcset'))),
    ),
    backgroundImages: safe(() =>
      [...node.querySelectorAll('[style*="background"]')]
        .slice(0, 2)
        .map((el) => short(el.getAttribute('style'))),
    ),
  };
}

/** Structure-only summary of the chat page for troubleshooting. Never includes message text. */
export function describeChat(doc) {
  const nodes = messageNodes(doc);
  return {
    messages: nodes.length,
    idPrefixes: [...new Set([...doc.querySelectorAll(MESSAGE)].map((n) => idPrefix(n.id)))],
    samples: nodes.slice(-4).map(describeNode),
    otherMessageLike: nodes.length
      ? 0
      : doc.querySelectorAll('[class*="message"], [class*="chat"]').length,
  };
}

/** Lines inside a selected range, looked up by message ID so re-rendering doesn't break it. */
export function linesInRange(doc, range) {
  const lines = listMessages(doc);
  const ids = idsInRange(
    lines.map((l) => l.id),
    range,
  );
  return lines.filter((l) => ids.includes(l.id));
}

// Only use a loaded image from the actual character viewer, never a guessed URL.
export function popupProfile(doc, characterKey) {
  const images = [...doc.querySelectorAll('[aria-label="Character images"] img')];
  const image = images
    .filter(
      (img) =>
        profileIdentity(img.currentSrc || img.src) === characterKey &&
        img.naturalWidth >= 256 &&
        img.naturalHeight >= 256,
    )
    .sort((a, b) => b.naturalWidth * b.naturalHeight - a.naturalWidth * a.naturalHeight)[0];
  if (!image) return null;
  return {
    imageUrl: image.currentSrc || image.src,
    imageCandidates: profileCandidates(image),
    profileReady: true,
  };
}

export { createSelectionMode } from './capture/selection-mode.mjs';
