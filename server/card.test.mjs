import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {renderCard,CARD_WIDTH,CARD_HEIGHT} from '../src/card-renderer.mjs';
import {validateInput,buildPrompt} from './app.mjs';
const model={title:'Rainy evening',quote:'Share my umbrella?',characterName:'Mori',date:'2026-12-04'};
test('both card sides render PNG with visible frame and no clipping',async()=>{const img=await loadImage('artifacts/gemini-smoke-test/generated.jpg');for(const side of ['front','back']){const c=createCanvas(CARD_WIDTH,CARD_HEIGHT),ctx=c.getContext('2d');assert.equal(renderCard(ctx,img,model,side).clipped,false);const bytes=c.toBuffer('image/png');assert.equal(bytes.subarray(1,4).toString(),'PNG');assert.ok(ctx.getImageData(18,850,1,1).data[3]>0);}});
test('overlong card text is reported rather than silently exported',async()=>{const image=await loadImage('artifacts/gemini-smoke-test/generated.jpg');const c=createCanvas(CARD_WIDTH,CARD_HEIGHT);assert.equal(renderCard(c.getContext('2d'),image,{...model,title:'very long dialogue '.repeat(1000)},'front').clipped,true);});
test('identity rules take priority and notes are bounded',()=>{const prompt=buildPrompt({...model,scene:'rain',context:[],identityNotes:'amber eyes'});assert.ok(prompt.includes('higher priority'));assert.ok(prompt.includes('amber eyes'));assert.ok(prompt.includes('eye color'));assert.throws(()=>validateInput({consent:true,characterName:'Mori',quote:'Hi',scene:'rain',context:[],identityNotes:'x'.repeat(1201)}),/identity notes/);});
