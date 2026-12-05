export const CARD_WIDTH:number,CARD_HEIGHT:number;
export interface CardModel {title:string;characterName:string;quote:string;date:string;serial?:string;foil?:string}
export function renderCard(ctx:CanvasRenderingContext2D,image:HTMLImageElement,model:CardModel,side?:'front'|'back',logo?:HTMLImageElement):{clipped:boolean};
