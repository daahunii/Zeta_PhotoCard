export function profileIdentity(url:string):string;
export function profileCandidates(image:HTMLImageElement|null):string[];
export interface ZetaSelection{quote:string;context:{speaker:string;text:string}[];characterName:string;imageUrl:string;imageCandidates:string[];characterKey:string;messageId:string;source:'zeta-chat';sourceError:string}
export function extractSelection(doc:Document,selection:Selection|null):ZetaSelection|null;

export function popupProfile(doc:Document,characterKey:string):{imageUrl:string;imageCandidates:string[];profileReady:true}|null;
