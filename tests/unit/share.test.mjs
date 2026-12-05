import test from 'node:test';
import assert from 'node:assert/strict';
import { shareCard } from '../../src/share.mjs';

const png = new Blob(['png'], { type: 'image/png' });
class FakeClipboardItem {
  constructor(items) {
    this.items = items;
  }
}

test('uses the system share sheet with the card image when files can be shared', async () => {
  const calls = [];
  const navigator = {
    canShare: ({ files }) => files?.[0]?.type === 'image/png',
    share: async (data) => calls.push(data),
  };
  assert.equal(await shareCard(png, '모리_No.001.png', { navigator, File }), 'shared');
  assert.equal(calls[0].files[0].name, '모리_No.001.png');
  assert.ok(calls[0].title);
});

test('closing the share sheet is a cancel, not an error', async () => {
  const navigator = {
    canShare: () => true,
    share: async () => {
      throw Object.assign(new Error('cancel'), { name: 'AbortError' });
    },
  };
  assert.equal(await shareCard(png, 'card.png', { navigator, File }), 'cancelled');
});

test('without a share sheet the image is copied for pasting into a chat', async () => {
  const written = [];
  const navigator = { clipboard: { write: async (items) => written.push(...items) } };
  const result = await shareCard(png, 'card.png', {
    navigator,
    File,
    ClipboardItem: FakeClipboardItem,
  });
  assert.equal(result, 'copied');
  assert.equal(written[0].items['image/png'], png);
});

test('reports unsupported when neither sharing nor copying is available', async () => {
  assert.equal(await shareCard(png, 'card.png', { navigator: {}, File }), 'unsupported');
});
