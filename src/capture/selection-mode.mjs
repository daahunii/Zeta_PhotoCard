import { nextRange } from './range.mjs';
import { LIMITS } from './protocol.mjs';
import { describeNode, linesFromRange, readChat } from '../zeta-source.mjs';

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
// Streaming replies change the DOM many times a second; repaint at most this often.
const REPAINT_DELAY_MS = 120;

export function createSelectionMode(doc, { onChange }) {
  let range = null;
  let running = false;
  let observer = null;
  let repaintTimer = 0;
  const marked = new Set();

  /** Applies marks from one chat read; only touches nodes whose state changes. */
  const paint = (chat = readChat(doc)) => {
    const selected = new Set(linesFromRange(chat.lines, range).map((l) => l.id));
    for (const node of marked) {
      if (!node.isConnected || !chat.nodes.includes(node)) {
        node.classList.remove(SELECTABLE, SELECTED);
        marked.delete(node);
      }
    }
    for (const node of chat.nodes) {
      if (!running) break;
      if (!marked.has(node)) {
        node.classList.add(SELECTABLE);
        marked.add(node);
      }
      const on = selected.has(node.id);
      if (node.classList.contains(SELECTED) !== on) node.classList.toggle(SELECTED, on);
    }
  };

  const scheduleRepaint = () => {
    if (repaintTimer) return;
    repaintTimer = setTimeout(() => {
      repaintTimer = 0;
      if (running) paint();
    }, REPAINT_DELAY_MS);
  };

  const onClick = (event) => {
    const chat = readChat(doc); // one pass over the chat per tap
    const node = chat.nodeOf(event.target);
    if (!node) return;
    event.preventDefault();
    event.stopPropagation();
    const result = nextRange(
      chat.lines.map((l) => l.id),
      range,
      node.id,
    );
    let info = { limited: result.limited, reason: result.limited ? 'count' : undefined };
    // Keep the whole selection under the server's character budget.
    const total = linesFromRange(chat.lines, result.range).reduce(
      (sum, l) => sum + l.text.length,
      0,
    );
    if (!result.limited && total > LIMITS.total) info = { limited: true, reason: 'chars' };
    else range = result.range;
    if (!info.limited) info = { limited: false };
    paint(chat);
    const lines = linesFromRange(chat.lines, range);
    // Structure of the selected messages (first and last few), for troubleshooting.
    const picked = new Set([...lines.slice(0, 2), ...lines.slice(-2)].map((l) => l.id));
    const debug = chat.nodes.filter((n) => picked.has(n.id)).map(describeNode);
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
        // Only child-list changes are observed, so our own class/id updates never retrigger it.
        const watcher = new Observer(() => running && scheduleRepaint());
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
      clearTimeout(repaintTimer);
      repaintTimer = 0;
      marked.clear();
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
