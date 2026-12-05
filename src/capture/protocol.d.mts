import type { ChatLine } from '../zeta-source.mjs';
export const MESSAGE_TYPES: {
  readonly start: 'CAPTURE_START';
  readonly cancel: 'CAPTURE_CANCEL';
  readonly finalize: 'CAPTURE_FINALIZE';
  readonly range: 'CAPTURE_RANGE';
  readonly ended: 'CAPTURE_ENDED';
  readonly diagnose: 'CAPTURE_DIAGNOSE';
};
export const LIMITS: { readonly lines: number; readonly text: number; readonly total: number };
export function captureKey(tabId: number): string;
export function sanitizeLines(raw: unknown): ChatLine[] | null;
export function clearTab(
  storage: { remove(keys: string[]): Promise<void> },
  tabId: number,
): Promise<void>;

export function frameTarget(
  type: string,
  capture: { lines?: unknown[]; frameId?: number } | undefined,
): { frameId: number } | undefined;
export function acceptRange(
  prev: { lines?: unknown[]; frameId?: number } | undefined,
  frameId: number | undefined,
  lines: unknown[],
): boolean;

export interface CaptureState {
  lines: ChatLine[];
  character: { characterKey: string; name: string; lastId: string } | null;
  limited: boolean;
  limitReason?: 'count' | 'chars';
  debug?: unknown;
  /** Frame that reported this selection; finalize/diagnose go there. */
  frameId?: number;
  updatedAt: string;
}
export type FinalizeResult =
  | {
      ok: true;
      lines: ChatLine[];
      character: { characterKey: string; name: string; lastId: string };
      profile: { imageUrl: string; imageCandidates: string[] };
    }
  | { ok: false; error: string };
