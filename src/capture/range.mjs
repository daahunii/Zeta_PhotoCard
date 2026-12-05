/**
 * Selection rules for "conversation capture" (KakaoTalk-style).
 * A selection is always one continuous range of message IDs. Storing IDs
 * (not indexes) keeps the range valid when Zeta re-renders or loads more messages.
 */
export const MAX_LINES = 20;

/**
 * Applies one tap to the current range.
 * - first tap selects that message
 * - tapping outside the range extends it to the tapped message
 * - tapping the first or last message removes it
 * - tapping inside the range makes the tapped message the new end
 */
export function nextRange(ids, range, tappedId, max = MAX_LINES) {
  const tapped = ids.indexOf(tappedId);
  if (tapped < 0) return { range, limited: false };
  const start = range ? ids.indexOf(range.startId) : -1;
  const end = range ? ids.indexOf(range.endId) : -1;
  if (start < 0 || end < 0)
    return { range: { startId: tappedId, endId: tappedId }, limited: false };

  let from = start;
  let to = end;
  if (tapped < start) from = tapped;
  else if (tapped > end) to = tapped;
  else if (start === end) return { range: null, limited: false };
  else if (tapped === start) from = start + 1;
  else if (tapped === end) to = end - 1;
  else to = tapped;

  if (to - from + 1 > max) return { range, limited: true };
  return { range: { startId: ids[from], endId: ids[to] }, limited: false };
}

/** IDs inside the range, in chat order. A range whose ends are gone yields nothing. */
export function idsInRange(ids, range) {
  if (!range) return [];
  const start = ids.indexOf(range.startId);
  const end = ids.indexOf(range.endId);
  if (start < 0 || end < 0 || end < start) return [];
  return ids.slice(start, end + 1);
}

/**
 * The character to draw: the one with the most lines in the range;
 * on a tie, whoever spoke last. User lines and narration have no character key.
 */
export function pickCharacter(lines) {
  const stats = new Map();
  lines.forEach((line, order) => {
    if (!line.characterKey) return;
    const entry = stats.get(line.characterKey) || { count: 0, order: -1, name: '', lastId: '' };
    entry.count += 1;
    entry.order = order;
    entry.name = line.speaker;
    entry.lastId = line.id;
    stats.set(line.characterKey, entry);
  });
  let best = null;
  for (const [characterKey, entry] of stats) {
    if (
      !best ||
      entry.count > best.count ||
      (entry.count === best.count && entry.order > best.order)
    ) {
      best = { characterKey, ...entry };
    }
  }
  return best ? { characterKey: best.characterKey, name: best.name, lastId: best.lastId } : null;
}
