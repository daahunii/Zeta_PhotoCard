import test from 'node:test';
import assert from 'node:assert/strict';
import {createApp,validateInput,buildPrompt} from './app.mjs';
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1ioAAAAASUVORK5CYII=';
const payload={consent:true,characterName:'character',quote:'Share my umbrella?',scene:'Rainy street, offering umbrella.',context:[{speaker:'narrator',text:'It rains.'}],referenceImage:image};
const extensionId='a'.repeat(32),token='t'.repeat(32),origin='chrome-extension://'+extensionId;
async function withApp(provider,run){const app=createApp({token,extensionId,provider});await new Promise(r=>app.listen(0,'127.0.0.1',r));try{await run('http://127.0.0.1:'+app.address().port);}finally{await new Promise(r=>app.close(r));}}
const request=(url,body=payload,headers={})=>fetch(url+'/v1/generate',{method:'POST',headers:{Origin:origin,Authorization:'Bearer '+token,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
test('prompt includes reference, quote, context and scene',()=>{const d=validateInput(payload);assert.equal(d.reference.mime,'image/png');const p=buildPrompt(d);for(const v of [payload.quote,payload.scene,payload.context[0].text])assert.ok(p.includes(v));});
test('reject missing consent, fake image, excess context',()=>{assert.throws(()=>validateInput({...payload,consent:false}));assert.throws(()=>validateInput({...payload,referenceImage:'data:image/png;base64,AAAA'}));assert.throws(()=>validateInput({...payload,context:Array(6).fill(payload.context[0])}));});
test('unauthorized requests never reach provider',async()=>{let calls=0;await withApp({generate:async()=>{calls++;}},async url=>{assert.equal((await request(url,payload,{Origin:'https://example.com'})).status,403);assert.equal((await request(url,payload,{Authorization:'bad'})).status,401);assert.equal(calls,0);});});
test('unset provider returns honest 503',async()=>withApp(undefined,async url=>{const r=await request(url);assert.equal(r.status,503);}));
test('test-only provider validates request and response contract',async()=>withApp({generate:async d=>{assert.ok(d.reference.bytes.length);assert.ok(d.prompt.includes(payload.scene));return {mime:'image/png',bytes:d.reference.bytes};}},async url=>{const r=await request(url);assert.equal(r.status,200);assert.equal((await r.json()).imageDataUrl,image);}));
test('concurrent generation is rejected',async()=>{let release;const gate=new Promise(r=>release=r);await withApp({generate:async d=>{await gate;return {mime:'image/png',bytes:d.reference.bytes};}},async url=>{const first=request(url);await new Promise(r=>setTimeout(r,30));try{assert.equal((await request(url)).status,429);}finally{release();await first;}});});
