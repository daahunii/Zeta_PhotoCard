export type GenerationPhase = 'prepare' | 'request' | 'finish' | 'done';
export const PHASES: GenerationPhase[];
export function generationProgress(
  phase: GenerationPhase,
  elapsedMs: number,
): { percent: number; label: string };
