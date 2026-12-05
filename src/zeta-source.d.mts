export function profileIdentity(url: string): string;
export function profileCandidates(image: HTMLImageElement | null): string[];

export function popupProfile(
  doc: Document,
  characterKey: string,
): { imageUrl: string; imageCandidates: string[]; profileReady: true } | null;
export interface ChatLine {
  id: string;
  speaker: string;
  characterKey: string;
  imageUrl: string;
  imageCandidates: string[];
  text: string;
}
export function listMessages(doc: Document): ChatLine[];
export function linesInRange(doc: Document, range: import('./capture/range.mjs').Range): ChatLine[];
export function createSelectionMode(
  doc: Document,
  opts: {
    onChange: (
      range: import('./capture/range.mjs').Range,
      lines: ChatLine[],
      info: { limited: boolean; reason?: 'count' | 'chars'; debug?: Record<string, unknown>[] },
    ) => void;
  },
): { start(): void; stop(): void; active(): boolean; range(): import('./capture/range.mjs').Range };
export function messageNodes(doc: Document): HTMLElement[];
export function messageNodeOf(el: EventTarget | null): HTMLElement | null;
export function avatarOf(node: Element): { image: HTMLImageElement | null; candidates: string[] };
export function describeChat(doc: Document): Record<string, unknown>;
export function describeNode(node: Element): Record<string, unknown>;
export function readChat(doc: Document): {
  lines: ChatLine[];
  nodes: HTMLElement[];
  nodeOf(target: EventTarget | null): HTMLElement | null;
};
export function linesFromRange(
  lines: ChatLine[],
  range: import('./capture/range.mjs').Range,
): ChatLine[];
