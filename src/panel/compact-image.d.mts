export const MAX_SIDE: number;
export const STORAGE_FORMATS: { type: string; quality: number }[];
export function fitSize(
  width: number,
  height: number,
  max?: number,
): { width: number; height: number };
export function compactImage(
  blob: Blob,
  encode: (format: { type: string; quality: number }) => Promise<Blob | null>,
): Promise<Blob>;
export function canvasEncoder(
  blob: Blob,
): (format: { type: string; quality: number }) => Promise<Blob | null>;
