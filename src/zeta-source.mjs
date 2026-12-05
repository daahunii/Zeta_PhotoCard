export function profileIdentity(url){try{const u=new URL(url);const p=u.pathname.split('/').filter(Boolean);if(u.origin!=='https://image.zeta-ai.io'||p[0]!=='profile-image'||p.length<4)return '';return p.slice(0,3).join('/');}catch{return '';}}
export function profileCandidates(image){if(!image)return [];const primary=image.currentSrc||image.src;const key=profileIdentity(primary);if(!key)return [];const candidates=[{url:primary,width:image.naturalWidth||0}];for(const item of (image.getAttribute('srcset')||'').split(',')){const [url,descriptor]=item.trim().split(/\s+/);if(profileIdentity(url)===key)candidates.push({url,width:parseFloat(descriptor)||0});}if(image.src&&profileIdentity(image.src)===key)candidates.push({url:image.src,width:image.width||0});return [...new Set(candidates.sort((a,b)=>b.width-a.width).map(c=>c.url))];}
export function extractSelection(doc,selection){
 if(!selection||selection.isCollapsed||!selection.rangeCount)return null;
 const quote=selection.toString().trim();if(!quote||quote.length>2000)return null;
 const element=node=>node?.nodeType===1?node:node?.parentElement;
 const range=selection.getRangeAt(0),start=element(range.startContainer)?.closest('[id^="message-MESSAGE-"]'),end=element(range.endContainer)?.closest('[id^="message-MESSAGE-"]');
 if(!start||start!==end||!element(range.startContainer)?.closest('.chat')||!element(range.endContainer)?.closest('.chat'))return null;
 const image=start.querySelector('img'),imageCandidates=profileCandidates(image),messages=[...doc.querySelectorAll('[id^="message-MESSAGE-"]')],index=messages.indexOf(start);
 const context=messages.slice(Math.max(0,index-3),index+2).map(node=>({speaker:node.querySelector('img')?.alt||'Unknown',text:node.querySelector('.chat')?.textContent?.trim().slice(0,1500)||''})).filter(c=>c.text);
 return {quote,context,characterName:imageCandidates.length?(image.alt||''): '',imageUrl:imageCandidates[0]||'',imageCandidates,characterKey:profileIdentity(imageCandidates[0]),messageId:start.id,source:'zeta-chat',sourceError:imageCandidates.length?'':'선택한 메시지에서 캐릭터 프로필을 확인하지 못했습니다. 캐릭터가 말한 대사를 선택해 주세요.'};
}

// Only use a loaded image from the actual character viewer, never a guessed URL.
export function popupProfile(doc, characterKey) {
 const images=[...doc.querySelectorAll('[aria-label="Character images"] img')];
 const image=images.filter(img=>profileIdentity(img.currentSrc||img.src)===characterKey && img.naturalWidth>=256 && img.naturalHeight>=256)
 .sort((a,b)=>b.naturalWidth*b.naturalHeight-a.naturalWidth*a.naturalHeight)[0];
 if(!image)return null;
 return {imageUrl:image.currentSrc||image.src,imageCandidates:profileCandidates(image),profileReady:true};
}
