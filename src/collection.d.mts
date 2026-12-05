export type Foil = 'matte' | 'silver' | 'holo';
export type Rarity = 'AR' | 'SR' | 'SAR';

export interface CardDraft {
  id: string;
  characterKey: string;
  characterName: string;
  title: string;
  quote: string;
  date: string;
  imageBlob: Blob;
  rarity: Rarity;
  /** How many chat messages the user selected for this card. */
  messageCount: number;
}

export interface StoredCard extends Omit<CardDraft, 'rarity'> {
  /** Missing on cards made before schema v2; use rarityOf(). */
  rarity?: Rarity;
  foil: Foil;
  serial: number;
  seed: number;
  opened: boolean;
  createdAt: string;
  schemaVersion: number;
}

export const RARITIES: Rarity[];
export const RARITY_ODDS: Record<Rarity, number>;
export const FOIL_BY_RARITY: Record<Rarity, Foil>;
export function chooseRarity(random?: number): Rarity;
export function rarityOf(card: Pick<StoredCard, 'rarity' | 'foil'>): Rarity;
export function issueCard(draft: CardDraft): Promise<StoredCard>;
export function localDay(date?: Date): string;
export function madeToday(characterKey: string, now?: Date): Promise<boolean>;
export function getCard(id: string): Promise<StoredCard | null>;
export function listCards(): Promise<StoredCard[]>;
export function revealCard(id: string): Promise<StoredCard>;
export function deleteCard(id: string): Promise<void>;
