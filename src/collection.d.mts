export type Foil='matte'|'silver'|'holo';
export interface CardDraft{id:string;characterKey:string;characterName:string;title:string;quote:string;date:string;imageBlob:Blob}
export interface StoredCard extends CardDraft{serial:number;foil:Foil;seed:number;opened:boolean;createdAt:string;schemaVersion:number}
export const FOIL_ODDS:Record<Foil,number>;
export function chooseFoil(random?:number):Foil;
export function issueCard(draft:CardDraft):Promise<StoredCard>;
export function listCards():Promise<StoredCard[]>;
export function revealCard(id:string):Promise<StoredCard>;
export function deleteCard(id:string):Promise<void>;
