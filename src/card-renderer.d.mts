import type { Rarity } from './collection.mjs';
export const CARD_WIDTH: number, CARD_HEIGHT: number;
export interface CardModel {
  title: string;
  characterName: string;
  quote: string;
  date: string;
  serial?: string;
  rarity: Rarity;
  /** Fixes sparkle placement so the same card always looks the same. */
  seed: number;
}
export function renderCard(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource & { width: number; height: number },
  model: CardModel,
  side?: 'front' | 'back',
  logo?: CanvasImageSource,
): { clipped: boolean };
