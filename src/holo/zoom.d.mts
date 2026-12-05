export const MAX_ZOOM: number;
export const FIRST_ZOOM_SPIN: number;
export function zoomScale(
  card: { width: number; height: number },
  viewport: { width: number; height: number },
): number;
