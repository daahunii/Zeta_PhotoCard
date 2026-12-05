/**
 * Pack-opening show, in order. Durations in ms.
 *   tearing  — the top seal rips off along a zigzag line
 *   emerging — the card (back side) slides up out of the pack
 *   dropping — the empty pack falls away
 *   flipping — the card turns over to show its front
 */
export const PACK_TIMELINE = Object.freeze([
  { phase: 'tearing', duration: 650 },
  { phase: 'emerging', duration: 900 },
  { phase: 'dropping', duration: 550 },
  { phase: 'flipping', duration: 800 },
]);

/** Start time of each phase plus the final 'done'. Reduced motion jumps straight to 'done'. */
export function packPhases(reducedMotion) {
  if (reducedMotion) return [{ phase: 'done', at: 0 }];
  let at = 0;
  const phases = PACK_TIMELINE.map(({ phase, duration }) => {
    const step = { phase, at };
    at += duration;
    return step;
  });
  return [...phases, { phase: 'done', at }];
}
