import { nextRange } from './range.mjs';
import { LIMITS } from './protocol.mjs';
import {
  describeNode,
  listMessages,
  linesInRange,
  messageNodes,
  messageNodeOf,
} from '../zeta-source.mjs';

const SELECTABLE = 'zeta-card-selectable';
const SELECTED = 'zeta-card-selected';
// Marks go on the speech bubble itself (outline + an inline check), never on the
// full-width row: no layout change and nothing overlapping neighbouring messages.
const STYLE = `
.${SELECTABLE} .chat{cursor:pointer;transition:outline-color .15s, box-shadow .15s}
.${SELECTABLE}:hover .chat{outline:2px dashed rgba(167,139,250,.6);outline-offset:3px}
.${SELECTED} .chat{outline:3px solid #a78bfa !important;outline-offset:3px;box-shadow:0 0 0 7px rgba(167,139,250,.16)}
.${SELECTED} .chat::before{content:"✓";float:right;margin:0 0 4px 10px;width:20px;height:20px;border-radius:50%;
  background:#a78bfa;color:#fff;font:700 12px/20px sans-serif;text-align:center;font-style:normal}
`;

/**
 * KakaoTalk-style capture mode inside the Zeta chat frame.
 * Only clicks on chat messages are intercepted; scrolling and the input box keep working.
 * Marks are re-applied when Zeta re-renders messages.
 */
export function createSelectionMode(doc, { onChange }) {
  let range = null;
  let running = false;
  let observer = null;

  const paint = () => {
    const selected = new Set(linesInRange(doc, range).map((l) => l.id));
    for (const node of messageNodes(doc)) {
      node.classList.toggle(SELECTABLE, running);
      node.classList.toggle(SELECTED, running && selected.has(node.id));
    }
  };

  const onClick = (event) => {
    const node = messageNodeOf(event.target);
    if (!node) return;
    event.preventDefault();
    event.stopPropagation();
    const ids = listMessages(doc).map((l) => l.id);
    const result = nextRange(ids, range, node.id);
    let info = { limited: result.limited, reason: result.limited ? 'count' : undefined };
    // Keep the whole selection under the server's character budget.
    const total = linesInRange(doc, result.range).reduce((sum, l) => sum + l.text.length, 0);
    if (!result.limited && total > LIMITS.total) info = { limited: true, reason: 'chars' };
    else range = result.range;
    if (!info.limited) info = { limited: false };
    paint();
    const lines = linesInRange(doc, range);
    // Structure of the selected messages (first and last few), for troubleshooting.
    const picked = new Set([...lines.slice(0, 2), ...lines.slice(-2)].map((l) => l.id));
    const debug = messageNodes(doc)
      .filter((n) => picked.has(n.id))
      .map(describeNode);
    onChange(range, lines, { ...info, debug });
  };

  return {
    start() {
      range = null;
      if (running) {
        // A new start always begins from an empty selection.
        paint();
        onChange(range, [], { limited: false });
        return;
      }
      running = true;
      const style = doc.createElement('style');
      style.setAttribute('data-zeta-card', '');
      style.textContent = STYLE;
      (doc.head || doc.documentElement).appendChild(style);
      doc.addEventListener('click', onClick, true);
      const Observer = doc.defaultView?.MutationObserver;
      if (Observer) {
        const watcher = new Observer(() => {
          if (!running) return;
          // Our own class changes must not retrigger the observer.
          watcher.disconnect();
          paint();
          watcher.observe(doc.body, { childList: true, subtree: true });
        });
        watcher.observe(doc.body, { childList: true, subtree: true });
        observer = watcher;
      }
      paint();
      onChange(range, [], { limited: false });
    },
    stop() {
      if (!running) return;
      running = false;
      observer?.disconnect();
      observer = null;
      doc.removeEventListener('click', onClick, true);
      doc.querySelector('style[data-zeta-card]')?.remove();
      for (const node of doc.querySelectorAll(`.${SELECTABLE}, .${SELECTED}`)) {
        node.classList.remove(SELECTABLE, SELECTED);
      }
    },
    active: () => running,
    range: () => range,
  };
}
