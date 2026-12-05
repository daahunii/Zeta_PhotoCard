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
    if (hiddenByAttribute(image, node)) continue; // e.g. a hidden regeneration variant
    const candidates = profileCandidates(image);
    if (candidates.length) return { image, candidates };
  }
  return { image: node.querySelector('img'), candidates: [] };
}

const MESSAGE = '[id^="message-"]';
const MAX_TEXT = 1500;
const LIVE_PREFIX = 'zeta-card-live-';

/** `hidden` / `aria-hidden` on the element or an ancestor (up to `stop`). Cheap: attributes only. */
function hiddenByAttribute(el, stop = null) {
  for (let n = el; n && n !== stop?.parentElement; n = n.parentElement) {
    if (n.hasAttribute?.('hidden') || n.getAttribute?.('aria-hidden') === 'true') return true;
  }
  return false;
}

/**
 * Whether a speech bubble is shown. Attributes first, then one native
 * `checkVisibility()` call (display:none / visibility:hidden on any ancestor)
 * instead of computing styles for every ancestor.
 */
function bubbleVisible(bubble) {
  if (hiddenByAttribute(bubble)) return false;
  if (typeof bubble.checkVisibility === 'function') {
    return bubble.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true });
  }
  return true;
}

/** The speaker row of an ID-less bubble: the largest ancestor that holds only this bubble. */
function liveRow(bubble) {
  let candidate = bubble;
  for (let node = bubble; node.parentElement; node = node.parentElement) {
    const parent = node.parentElement;
    if (parent === bubble.ownerDocument.body || parent.querySelectorAll('.chat').length !== 1)
      break;
    candidate = parent;
    if (parent.querySelector('button img')) break; // avatar + this one bubble
  }
  return candidate;
}

/**
 * Reads the chat in ONE pass over the speech bubbles.
 * - A bubble inside a `message-…` element belongs to that message; several visible
 *   bubbles in one message become one line.
 * - The newest reply can sit in a regeneration carousel without an ID. It gets an
 *   id derived from its position after the last real message, so re-rendering
 *   the reply keeps the same id (and a selection ending on it stays valid).
 * - Hidden bubbles (e.g. other regeneration variants) are skipped.
 */
export function readChat(doc) {
  const groups = [];
  const byNode = new Map();
  const bubbleOwner = new Map();
  let anchor = 'top';
  let liveCount = 0;
  for (const bubble of doc.querySelectorAll('.chat')) {
    if (bubble.parentElement?.closest('.chat')) continue; // nested bubble markup
    if (!bubbleVisible(bubble) || bubble.closest('textarea, [contenteditable="true"]')) continue;
    let node = bubble.closest(MESSAGE);
    if (node && !node.id.startsWith(LIVE_PREFIX)) {
      anchor = node.id;
      liveCount = 0;
    } else {
      node = liveRow(bubble);
      if (!byNode.has(node)) {
        const id = `${LIVE_PREFIX}${anchor}-${++liveCount}`;
        if (!node.id || node.id.startsWith(LIVE_PREFIX)) node.id = id;
      }
    }
    let group = byNode.get(node);
    if (!group) {
      group = { node, bubbles: [] };
      byNode.set(node, group);
      groups.push(group);
    }
    group.bubbles.push(bubble);
    bubbleOwner.set(bubble, node);
  }
  const lines = groups.map(({ node, bubbles }) => {
    const { image, candidates } = avatarOf(node);
    const characterKey = profileIdentity(candidates[0]);
    return {
      id: node.id,
      speaker: image?.alt || (characterKey ? '' : 'Unknown'),
      characterKey,
      imageUrl: candidates[0] || '',
      imageCandidates: candidates,
      text: bubbles
        .map((b) => (b.textContent || '').trim())
        .filter(Boolean)
        .join('\n')
        .slice(0, MAX_TEXT),
    };
  });
  return {
    lines,
    nodes: groups.map((g) => g.node),
    /** Message node for a click target (text node or element inside a bubble), or null. */
    nodeOf(target) {
      const element = target?.nodeType === 3 ? target.parentElement : target;
      const bubble = element?.closest?.('.chat');
      return bubble ? (bubbleOwner.get(bubble) ?? null) : null;
    },
  };
}

/** Loaded, visible message nodes in chat order. */
export function messageNodes(doc) {
  return readChat(doc).nodes;
}

/** Message node for a click target, or null (e.g. regeneration controls). */
export function messageNodeOf(el) {
  const doc = el?.ownerDocument || el?.parentElement?.ownerDocument;
  return doc ? readChat(doc).nodeOf(el) : null;
}

/** Lines inside a range, from an already-read chat. */
export function linesFromRange(lines, range) {
  const ids = idsInRange(
    lines.map((l) => l.id),
    range,
  );
  const wanted = new Set(ids);
  return lines.filter((l) => wanted.has(l.id));
}

/**
 * Every loaded chat message in order. Character lines carry the speaker's
 * profile identity; user lines and narration have none.
 */
export function listMessages(doc) {
  return readChat(doc).lines;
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
  return linesFromRange(readChat(doc).lines, range);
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
