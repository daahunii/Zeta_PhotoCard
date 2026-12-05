export interface SpringPreset {
  stiffness: number;
  damping: number;
}
export const SPRINGS: {
  interact: SpringPreset;
  popover: SpringPreset;
  snap: SpringPreset;
  showcase: SpringPreset;
};
export interface Spring<T extends Record<string, number>> extends SpringPreset {
  value: T;
  set(next: Partial<T>, opts?: { hard?: boolean }): void;
  use(preset: SpringPreset): void;
  step(dtMs: number): void;
  settled(): boolean;
}
export function createSpring<T extends Record<string, number>>(
  initial: T,
  preset: SpringPreset,
): Spring<T>;
