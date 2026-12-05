export type Range = { startId: string; endId: string } | null;
export const MAX_LINES: number;
export function nextRange(
  ids: string[],
  range: Range,
  tappedId: string,
  max?: number,
): { range: Range; limited: boolean };
export function idsInRange(ids: string[], range: Range): string[];
export function pickCharacter(
  lines: { id: string; characterKey: string; speaker: string }[],
): { characterKey: string; name: string; lastId: string } | null;
