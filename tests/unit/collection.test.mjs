import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  issueCard,
  listCards,
  revealCard,
  deleteCard,
  chooseRarity,
  FOIL_BY_RARITY,
  rarityOf,
  getCard,
  madeToday,
  localDay,
} from '../../src/collection.mjs';
const draft = (id, key) => ({
  id,
  characterKey: key,
  characterName: 'Mori',
  title: 'Rain',
  quote: 'Share my umbrella?',
  date: '2026-12-04',
  imageBlob: new Blob(['test fixture'], { type: 'image/png' }),
  rarity: 'SR',
  messageCount: 3,
});
test('rarity boundaries match published distribution', () => {
  assert.equal(chooseRarity(0), 'AR');
  assert.equal(chooseRarity(0.5999), 'AR');
  assert.equal(chooseRarity(0.6), 'SR');
  assert.equal(chooseRarity(0.8999), 'SR');
  assert.equal(chooseRarity(0.9), 'SAR');
  assert.equal(chooseRarity(0.99999), 'SAR');
});
test('foil follows rarity and schema is v2', async () => {
  assert.deepEqual(FOIL_BY_RARITY, { AR: 'matte', SR: 'silver', SAR: 'holo' });
  const card = await issueCard({ ...draft('rare', 'rare-key'), rarity: 'SAR' });
  assert.equal(card.rarity, 'SAR');
  assert.equal(card.foil, 'holo');
  assert.equal(card.schemaVersion, 2);
  assert.equal(card.messageCount, 3);
  await assert.rejects(issueCard({ ...draft('bad', 'k'), rarity: 'SSR' }));
});
test('v1 card reads as rarity from foil', () => {
  assert.equal(rarityOf({ schemaVersion: 1, foil: 'matte' }), 'AR');
  assert.equal(rarityOf({ schemaVersion: 1, foil: 'silver' }), 'SR');
  assert.equal(rarityOf({ schemaVersion: 1, foil: 'holo' }), 'SAR');
  assert.equal(rarityOf({ schemaVersion: 2, foil: 'matte', rarity: 'SAR' }), 'SAR');
});
test('concurrent issuance is atomic, duplicate ID is idempotent, reveal does not reroll', async () => {
  const [a, b] = await Promise.all([issueCard(draft('a', 'cat')), issueCard(draft('b', 'cat'))]);
  assert.deepEqual([a.serial, b.serial].sort(), [1, 2]);
  const again = await issueCard(draft('a', 'cat'));
  assert.equal(again.serial, a.serial);
  assert.equal(again.seed, a.seed);
  const opened = await revealCard('a');
  assert.equal(opened.opened, true);
  assert.equal(opened.foil, a.foil);
  assert.equal(opened.seed, a.seed);
  assert.equal((await listCards()).filter((c) => c.characterKey === 'cat').length, 2);
});
test('delete never reuses number and separate identities count independently', async () => {
  await issueCard(draft('d1', 'delete-cat'));
  await deleteCard('d1');
  assert.equal((await issueCard(draft('d2', 'delete-cat'))).serial, 2);
  assert.equal((await issueCard(draft('other', 'other-cat'))).serial, 1);
});
test('database reopens with blob and unopened pack intact', async () => {
  await issueCard(draft('stored', 'stored-cat'));
  const card = (await listCards()).find((c) => c.id === 'stored');
  assert.equal(card.opened, false);
  assert.equal(await card.imageBlob.text(), 'test fixture');
});

test('getCard returns stored card or null', async () => {
  assert.equal(await getCard('missing-card'), null);
  await issueCard(draft('found', 'found-key'));
  assert.equal((await getCard('found')).id, 'found');
});

// One card per character per day (local date).
test('localDay is the local calendar date', () => {
  assert.equal(localDay(new Date(2026, 11, 6, 23, 59)), '2026-12-06');
  assert.equal(localDay(new Date(2026, 0, 2, 0, 1)), '2026-01-02');
});

test('a character counts as made today after a card is issued, until the next day', async () => {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  assert.equal(await madeToday('daily-cat'), false);
  await issueCard(draft('daily-1', 'daily-cat'));
  assert.equal(await madeToday('daily-cat'), true);
  assert.equal(await madeToday('daily-dog'), false);
  assert.equal(await madeToday('daily-cat', tomorrow), false);
});

test('deleting the card does not give the day back', async () => {
  await issueCard(draft('daily-del', 'daily-del-cat'));
  await deleteCard('daily-del');
  assert.equal(await madeToday('daily-del-cat'), true);
});
