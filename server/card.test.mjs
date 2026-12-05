import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { renderCard, CARD_WIDTH, CARD_HEIGHT } from '../src/card-renderer.mjs';
import { validateInput, buildPrompt } from './app.mjs';
const model = {
  title: 'Rainy evening',
  quote: 'Share my umbrella?',
  characterName: 'Mori',
  date: '2026-12-04',
  serial: 'No.003',
  rarity: 'SR',
  seed: 1234,
};
const logoPromise = (async () => {
  const fs = await import('node:fs');
  const b64 = fs.readFileSync('src/zeta-logo.ts', 'utf8').match(/base64,([A-Za-z0-9+/=]+)/)[1];
  return loadImage(Buffer.from(b64, 'base64'));
})();
async function draw(overrides = {}, side = 'front') {
  const img = await loadImage('artifacts/gemini-smoke-test/generated.jpg');
  const c = createCanvas(CARD_WIDTH, CARD_HEIGHT);
  const ctx = c.getContext('2d');
  const result = renderCard(ctx, img, { ...model, ...overrides }, side, await logoPromise);
  return { ctx, result };
}
const px = (ctx, x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data.slice(0, 3));
test('both card sides render PNG with visible frame and no clipping', async () => {
  const img = await loadImage('artifacts/gemini-smoke-test/generated.jpg');
  for (const side of ['front', 'back']) {
    const c = createCanvas(CARD_WIDTH, CARD_HEIGHT),
      ctx = c.getContext('2d');
    assert.equal(renderCard(ctx, img, model, side).clipped, false);
    const bytes = c.toBuffer('image/png');
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.ok(ctx.getImageData(18, 850, 1, 1).data[3] > 0);
  }
});
test('overlong card text is reported rather than silently exported', async () => {
  const image = await loadImage('artifacts/gemini-smoke-test/generated.jpg');
  const c = createCanvas(CARD_WIDTH, CARD_HEIGHT);
  assert.equal(
    renderCard(
      c.getContext('2d'),
      image,
      { ...model, title: 'very long dialogue '.repeat(1000) },
      'front',
    ).clipped,
    true,
  );
});
test('identity rules take priority and notes are bounded', () => {
  const prompt = buildPrompt({ ...model, scene: 'rain', context: [], identityNotes: 'amber eyes' });
  assert.ok(prompt.includes('higher priority'));
  assert.ok(prompt.includes('amber eyes'));
  assert.ok(prompt.includes('eye color'));
  assert.throws(
    () =>
      validateInput({
        consent: true,
        characterName: 'Mori',
        quote: 'Hi',
        scene: 'rain',
        context: [],
        identityNotes: 'x'.repeat(1201),
      }),
    /identity notes/,
  );
});

test('selected dialogue is printed on the front face', async () => {
  const image = await loadImage('artifacts/gemini-smoke-test/generated.jpg');
  const draw = (quote) => {
    const c = createCanvas(CARD_WIDTH, CARD_HEIGHT);
    const ctx = c.getContext('2d');
    renderCard(ctx, image, { ...model, quote }, 'front');
    return ctx.getImageData(60, 1380, 1140, 140).data;
  };
  const withQuote = draw('우산 같이 쓸래? 비가 그칠 때까지 여기 있을게.');
  const withoutQuote = draw('');
  let changed = 0;
  for (let i = 0; i < withQuote.length; i += 4) if (withQuote[i] !== withoutQuote[i]) changed++;
  assert.ok(changed > 5000, 'lower art area should contain the printed dialogue');
});

test('overlong dialogue is reported as clipped', async () => {
  const image = await loadImage('artifacts/gemini-smoke-test/generated.jpg');
  const c = createCanvas(CARD_WIDTH, CARD_HEIGHT);
  const result = renderCard(
    c.getContext('2d'),
    image,
    { ...model, quote: '긴 대사 '.repeat(200) },
    'front',
  );
  assert.equal(result.clipped, true);
});

test('three rarities render differently at the border', async () => {
  const colors = [];
  for (const rarity of ['AR', 'SR', 'SAR'])
    colors.push(px((await draw({ rarity })).ctx, 10, 880).join(','));
  assert.equal(new Set(colors).size, 3);
});

test('same seed draws the same sparkles, other seed differs', async () => {
  const a = (await draw({ rarity: 'SAR', seed: 7 })).ctx.getImageData(40, 140, 1180, 900).data;
  const b = (await draw({ rarity: 'SAR', seed: 7 })).ctx.getImageData(40, 140, 1180, 900).data;
  const c = (await draw({ rarity: 'SAR', seed: 8 })).ctx.getImageData(40, 140, 1180, 900).data;
  assert.deepEqual(Buffer.from(a), Buffer.from(b));
  assert.notDeepEqual(Buffer.from(a), Buffer.from(c));
});

test('quote over 3 lines is clipped, short quote is not', async () => {
  assert.equal((await draw({ quote: '짧은 대사' })).result.clipped, false);
  assert.equal((await draw({ quote: '아주 긴 대사 '.repeat(60) })).result.clipped, true);
});

test('rarity badge shows on the front', async () => {
  // Badge area (top right) differs between AR and SAR.
  const ar = (await draw({ rarity: 'AR' })).ctx.getImageData(1000, 60, 200, 90).data;
  const sar = (await draw({ rarity: 'SAR' })).ctx.getImageData(1000, 60, 200, 90).data;
  assert.notDeepEqual(Buffer.from(ar), Buffer.from(sar));
});
