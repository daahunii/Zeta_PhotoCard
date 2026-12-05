/** Largest the zoomed card may grow, relative to its normal size. */
export const MAX_ZOOM = 2.4;
/** The first time a card is zoomed it spins two full turns on the way in. */
export const FIRST_ZOOM_SPIN = 720;

/**
 * Scale that makes the card fill most of the viewport (92% of the width or
 * 86% of the height, whichever is tighter), capped at MAX_ZOOM.
 */
export function zoomScale(card, viewport) {
  if (!card.width || !card.height) return 1;
  return Math.min(
    (viewport.width * 0.92) / card.width,
    (viewport.height * 0.86) / card.height,
    MAX_ZOOM,
  );
}
