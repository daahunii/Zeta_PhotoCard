/**
 * Generated scenes arrive as PNG (often 1–2 MB). Stored as-is, a few dozen cards
 * would fill a meaningful part of the browser's IndexedDB quota, so the panel
 * re-encodes before saving: WebP first, JPEG if WebP is unsupported, and the
 * original whenever re-encoding is not smaller or fails (a paid result is never lost).
 */
export const MAX_SIDE = 1800; // enough for the 1260×1760 card face
export const STORAGE_FORMATS = [
  { type: 'image/webp', quality: 0.86 },
  { type: 'image/jpeg', quality: 0.9 },
];

/** Scales (width, height) down so the long side is at most `max`. */
export function fitSize(width, height, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * @param {Blob} blob original image
 * @param {(format: {type: string, quality: number}) => Promise<Blob | null>} encode
 */
export async function compactImage(blob, encode) {
  for (const format of STORAGE_FORMATS) {
    try {
      const out = await encode(format);
      // Encoders fall back to PNG for unsupported types; only accept what was asked for.
      if (out && out.type === format.type && out.size < blob.size) return out;
    } catch {
      return blob;
    }
  }
  return blob;
}

/** Browser encoder: decode once, draw at the capped size, encode per format. */
export function canvasEncoder(blob) {
  let canvas;
  return async ({ type, quality }) => {
    if (!canvas) {
      const bitmap = await createImageBitmap(blob);
      const { width, height } = fitSize(bitmap.width, bitmap.height);
      canvas = new OffscreenCanvas(width, height);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
    }
    return canvas.convertToBlob({ type, quality });
  };
}
