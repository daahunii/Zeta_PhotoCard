import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {extractSelection,profileIdentity,profileCandidates,popupProfile} from '../src/zeta-source.mjs';
import {fetchChatProfile} from '../src/profile-image.mjs';
const base='https://image.zeta-ai.io/profile-image/plot-a/character-a/avatar.jpeg';
function dom(){return parseHTML('<html><body>'+Array.from({length:7},(_,i)=>`<div id="message-MESSAGE-${i}"><img alt="Character ${i}" src="${base}?w=64"><div class="chat">Line ${i}</div></div>`).join('')+'</body></html>').document;}
function selection(start,end=start){return {isCollapsed:false,rangeCount:1,toString:()=>start.textContent,getRangeAt:()=>({startContainer:start.firstChild,endContainer:end.firstChild})};}
test('extracts selected speaker, profile and bounded surrounding context',()=>{const doc=dom(),node=doc.querySelector('#message-MESSAGE-5 .chat');const d=extractSelection(doc,selection(node));assert.equal(d.characterName,'Character 5');assert.equal(d.imageUrl,base+'?w=64');assert.equal(d.characterKey,'profile-image/plot-a/character-a');assert.equal(d.context.length,5);assert.equal(d.context[0].text,'Line 2');assert.equal(d.context.at(-1).text,'Line 6');assert.equal(d.source,'zeta-chat');});
test('narration does not borrow another character profile',()=>{const doc=dom(),m=doc.querySelector('#message-MESSAGE-5');m.querySelector('img').remove();const d=extractSelection(doc,selection(m.querySelector('.chat')));assert.equal(d.imageUrl,'');assert.ok(d.sourceError);});
test('cross-message selection is rejected',()=>{const doc=dom();assert.equal(extractSelection(doc,selection(doc.querySelector('#message-MESSAGE-1 .chat'),doc.querySelector('#message-MESSAGE-2 .chat'))),null);});
test('only observed same-character srcset images are candidates',()=>{const doc=dom(),image=doc.querySelector('img');image.setAttribute('srcset',`${base}?w=384 384w, https://image.zeta-ai.io/profile-image/other/other/avatar.jpeg 900w`);const urls=profileCandidates(image);assert.equal(urls[0],base+'?w=384');assert.equal(urls.length,2);assert.equal(profileIdentity('https://image.zeta-ai.io/user-profile-image/person/avatar.jpeg'),'');});
const draft={source:'zeta-chat',characterKey:'profile-image/plot-a/character-a',characterName:'A',imageUrl:base,imageCandidates:[base+'?w=384',base+'?w=64']};
test('automatically fetches first available profile with no cookies or redirects',async()=>{const calls=[];const result=await fetchChatProfile(draft,{fetchImpl:async(url,o)=>{calls.push(url);assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');return calls.length===1?new Response('',{status:404}):new Response(new Uint8Array([137,80,78,71]),{headers:{'content-type':'image/png'}});}});assert.equal(calls.length,2);assert.equal(result.url,base+'?w=64');assert.equal(result.blob.type,'image/png');});
test('rejects external URLs, unrelated characters, and manual sources',async()=>{let calls=0;const f=async()=>{calls++;return new Response();};await assert.rejects(()=>fetchChatProfile({...draft,imageCandidates:['https://evil.test/a.png']},{fetchImpl:f}));await assert.rejects(()=>fetchChatProfile({...draft,imageCandidates:['https://image.zeta-ai.io/profile-image/other/other/a.png']},{fetchImpl:f}));await assert.rejects(()=>fetchChatProfile({...draft,source:'manual'},{fetchImpl:f}));assert.equal(calls,0);});
test('rejects oversized or non-image responses',async()=>{await assert.rejects(()=>fetchChatProfile(draft,{fetchImpl:async()=>new Response('html',{headers:{'content-type':'text/html'}})}));await assert.rejects(()=>fetchChatProfile(draft,{fetchImpl:async()=>new Response('large',{headers:{'content-type':'image/png','content-length':String(9*1024*1024)}})}));});

test('first dialogue includes the immediately following scene narration',()=>{const doc=dom();doc.querySelector('#message-MESSAGE-1 img').remove();const d=extractSelection(doc,selection(doc.querySelector('#message-MESSAGE-0 .chat')));assert.equal(d.context.length,2);assert.equal(d.context[1].text,'Line 1');});

test('popup uses the loaded large image belonging to the selected character',()=>{
 const doc=dom();const region=doc.createElement('div');region.setAttribute('aria-label','Character images');
 region.innerHTML=`<img src="${base}?w=1080">`;doc.body.append(region);
 const image=region.querySelector('img');Object.defineProperties(image,{naturalWidth:{value:640},naturalHeight:{value:640}});
 const result=popupProfile(doc,draft.characterKey);assert.equal(result.imageUrl,base+'?w=1080');assert.equal(result.profileReady,true);
 assert.equal(popupProfile(doc,'profile-image/other/other'),null);
});
test('thumbnail and not-yet-loaded popup cannot become generation reference',()=>{
 const doc=dom();assert.equal(popupProfile(doc,draft.characterKey),null);
 const region=doc.createElement('div');region.setAttribute('aria-label','Character images');region.innerHTML=`<img src="${base}?w=1080">`;doc.body.append(region);
 assert.equal(popupProfile(doc,draft.characterKey),null);
});
