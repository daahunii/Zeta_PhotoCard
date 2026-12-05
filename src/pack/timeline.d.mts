export type PackPhase = 'sealed' | 'tearing' | 'emerging' | 'dropping' | 'flipping' | 'done';
export const PACK_TIMELINE: readonly {
  phase: Exclude<PackPhase, 'sealed' | 'done'>;
  duration: number;
}[];
export function packPhases(reducedMotion: boolean): { phase: PackPhase; at: number }[];
