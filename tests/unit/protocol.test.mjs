import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeLines,
  clearTab,
  MESSAGE_TYPES,
  frameTarget,
  acceptRange,
} from '../../src/capture/protocol.mjs';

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

// A Zeta tab can hold more than one frame.pingpong.ai/v1 frame. Requests that read
// the selection must go to the frame that reported it, not to whichever answers first.
test('finalize and diagnose go only to the frame that reported the selection', () => {
  const capture = { lines: [{ id: 'message-1' }], frameId: 3 };
  assert.deepEqual(frameTarget(MESSAGE_TYPES.finalize, capture), { frameId: 3 });
  assert.deepEqual(frameTarget(MESSAGE_TYPES.diagnose, capture), { frameId: 3 });
});

test('start and cancel reach every frame; unknown frame falls back to the whole tab', () => {
  const capture = { lines: [], frameId: 3 };
  assert.equal(frameTarget(MESSAGE_TYPES.start, capture), undefined);
  assert.equal(frameTarget(MESSAGE_TYPES.cancel, capture), undefined);
  assert.equal(frameTarget(MESSAGE_TYPES.finalize, undefined), undefined);
  assert.equal(frameTarget(MESSAGE_TYPES.finalize, { lines: [] }), undefined);
});

test('an empty report from another frame does not replace a real selection', () => {
  const prev = { lines: [{ id: 'message-1' }], frameId: 3 };
  assert.equal(acceptRange(prev, 5, []), false); // empty side frame
  assert.equal(acceptRange(prev, 5, [{ id: 'message-9' }]), true);
  assert.equal(acceptRange(prev, 3, []), true); // same frame cleared its selection
  assert.equal(acceptRange(undefined, 5, []), true);
});
