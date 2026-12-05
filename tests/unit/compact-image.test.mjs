import test from 'node:test';
import assert from 'node:assert/strict';
import { compactImage, fitSize, MAX_SIDE } from '../../src/panel/compact-image.mjs';

const blob = (type, size) => new Blob([new Uint8Array(size)], { type });
const original = blob('image/png', 2_000_000);

test('stores WebP when it is smaller than the generated PNG', async () => {
  const out = await compactImage(original, async ({ type }) => blob(type, 300_000));
  assert.equal(out.type, 'image/webp');
  assert.equal(out.size, 300_000);
});

test('falls back to JPEG when the browser cannot encode WebP', async () => {
  // Canvas encoders return PNG for types they do not support.
  const encode = async ({ type }) =>
    type === 'image/webp' ? blob('image/png', 1_900_000) : blob(type, 400_000);
  assert.equal((await compactImage(original, encode)).type, 'image/jpeg');
});

test('keeps the original when encoding is not smaller or fails: a paid result is never lost', async () => {
  const small = blob('image/jpeg', 100_000);
  assert.equal(await compactImage(small, async ({ type }) => blob(type, 150_000)), small);
  const failing = async () => {
    throw new Error('decode failed');
  };
  assert.equal(await compactImage(original, failing), original);
});

test('fitSize caps the long side and keeps the aspect ratio', () => {
  assert.deepEqual(fitSize(2048, 3072), { width: 1200, height: MAX_SIDE });
  assert.deepEqual(fitSize(896, 1152), { width: 896, height: 1152 });
});
