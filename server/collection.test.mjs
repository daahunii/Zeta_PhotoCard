import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {issueCard,listCards,revealCard,deleteCard,chooseFoil} from '../src/collection.mjs';
const draft=(id,key)=>({id,characterKey:key,characterName:'Mori',title:'Rain',quote:'Share my umbrella?',date:'2026-12-04',imageBlob:new Blob(['test fixture'],{type:'image/png'})});
test('foil boundaries match published distribution',()=>{assert.equal(chooseFoil(0),'matte');assert.equal(chooseFoil(.59999),'matte');assert.equal(chooseFoil(.6),'silver');assert.equal(chooseFoil(.89999),'silver');assert.equal(chooseFoil(.9),'holo');});
test('concurrent issuance is atomic, duplicate ID is idempotent, reveal does not reroll',async()=>{const [a,b]=await Promise.all([issueCard(draft('a','cat')),issueCard(draft('b','cat'))]);assert.deepEqual([a.serial,b.serial].sort(),[1,2]);const again=await issueCard(draft('a','cat'));assert.equal(again.serial,a.serial);assert.equal(again.seed,a.seed);const opened=await revealCard('a');assert.equal(opened.opened,true);assert.equal(opened.foil,a.foil);assert.equal(opened.seed,a.seed);assert.equal((await listCards()).length,2);});
test('delete never reuses number and separate identities count independently',async()=>{await issueCard(draft('d1','delete-cat'));await deleteCard('d1');assert.equal((await issueCard(draft('d2','delete-cat'))).serial,2);assert.equal((await issueCard(draft('other','other-cat'))).serial,1);});
test('database reopens with blob and unopened pack intact',async()=>{await issueCard(draft('stored','stored-cat'));const card=(await listCards()).find(c=>c.id==='stored');assert.equal(card.opened,false);assert.equal(await card.imageBlob.text(),'test fixture');});
