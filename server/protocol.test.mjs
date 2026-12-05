import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeLines, clearTab, MESSAGE_TYPES } from '../src/capture/protocol.mjs';

const img = 'https://image.zeta-ai.io/profile-image/plot-a/character-a/avatar.jpeg?w=64';
const line = (i, extra = {}) => ({
  id: 'message-MESSAGE-' + i,
  speaker: '모리',
  characterKey: 'profile-image/plot-a/character-a',
  imageUrl: img,
  imageCandidates: [img],
  text: '대사 ' + i,
  ...extra,
});

test('sanitizeLines keeps valid lines', () => {
  const out = sanitizeLines([
    line(1),
    line(2, { characterKey: '', speaker: 'Unknown', imageUrl: '', imageCandidates: [] }),
  ]);
  assert.equal(out.length, 2);
  assert.equal(out[0].characterKey, 'profile-image/plot-a/character-a');
});

test('sanitizeLines rejects 21 lines and over 12000 chars', () => {
  assert.equal(sanitizeLines(Array.from({ length: 21 }, (_, i) => line(i))), null);
  const long = Array.from({ length: 9 }, (_, i) => line(i, { text: 'x'.repeat(1400) }));
  assert.equal(sanitizeLines(long), null);
  assert.equal(sanitizeLines('nope'), null);
});

test('sanitizeLines trims long text and drops foreign images', () => {
  const [a, b] = sanitizeLines([
    line(1, { text: 'y'.repeat(2000) }),
    line(2, {
      imageUrl: 'https://evil.example/a.png',
      imageCandidates: ['https://evil.example/a.png'],
    }),
  ]);
  assert.equal(a.text.length, 1500);
  assert.equal(b.imageUrl, '');
  assert.equal(b.characterKey, '');
});

test('sanitizeLines keeps only same-character candidates', () => {
  const otherChar = 'https://image.zeta-ai.io/profile-image/plot-a/character-b/x.jpeg';
  const [a] = sanitizeLines([line(1, { imageCandidates: [img, otherChar] })]);
  assert.deepEqual(a.imageCandidates, [img]);
});

test('tab navigation clears capture', async () => {
  const removed = [];
  await clearTab({ remove: async (keys) => removed.push(...keys) }, 7);
  assert.deepEqual(removed.sort(), ['capture:7', 'draft:7']);
});

test('message types are stable', () => {
  assert.deepEqual(MESSAGE_TYPES, {
    start: 'CAPTURE_START',
    cancel: 'CAPTURE_CANCEL',
    finalize: 'CAPTURE_FINALIZE',
    range: 'CAPTURE_RANGE',
    ended: 'CAPTURE_ENDED',
    diagnose: 'CAPTURE_DIAGNOSE',
  });
});

test('sanitizeLines accepts the current three-part avatar URL', () => {
  const url = 'https://image.zeta-ai.io/profile-image/80c91ce6/42427d8f.jpeg?w=32';
  const [l] = sanitizeLines([
    line(1, { imageUrl: url, imageCandidates: [url], characterKey: 'x' }),
  ]);
  assert.equal(l.characterKey, 'profile-image/80c91ce6');
  assert.deepEqual(l.imageCandidates, [url]);
});
