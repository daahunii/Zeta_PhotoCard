import test from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiProvider } from '../../server/gemini.mjs';
const bytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1ioAAAAASUVORK5CYII=',
  'base64',
);
const input = { reference: { mime: 'image/png', bytes }, prompt: 'same cat offers umbrella' };
test('Gemini sends reference and scene, reads only final model output', async () => {
  const p = createGeminiProvider({
    apiKey: 'test',
    fetchImpl: async (url, o) => {
      assert.equal(
        url,
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-nano-banana-2.1:generateContent',
      );
      assert.equal(o.headers['x-goog-api-key'], 'test');
      const b = JSON.parse(o.body);
      assert.equal(b.contents[0].parts[0].text, input.prompt);
      assert.equal(b.contents[0].parts[1].inlineData.data, bytes.toString('base64'));
      assert.equal(b.generationConfig.imageConfig.imageSize, '2K');
      return Response.json({
        candidates: [
          {
            content: {
              parts: [
                { thought: true, inlineData: { mimeType: 'image/png', data: 'invalid' } },
                { inlineData: { mimeType: 'image/png', data: bytes.toString('base64') } },
              ],
            },
          },
        ],
      });
    },
  });
  assert.deepEqual((await p.generate(input)).bytes, bytes);
});
test('Gemini does not retry quota failures or expose raw errors', async () => {
  let calls = 0;
  const p = createGeminiProvider({
    apiKey: 'test',
    fetchImpl: async () => {
      calls++;
      return Response.json({ error: { message: 'private' } }, { status: 429 });
    },
  });
  await assert.rejects(
    () => p.generate(input),
    (e) => e.status === 429 && !e.message.includes('private'),
  );
  assert.equal(calls, 1);
});
test('Gemini rejects missing key and text-only response', async () => {
  assert.throws(() => createGeminiProvider());
  const p = createGeminiProvider({
    apiKey: 'test',
    fetchImpl: async () => Response.json({ steps: [] }),
  });
  await assert.rejects(() => p.generate(input), /이미지/);
});

test('billing rejection is shown without leaking API error text', async () => {
  const p = createGeminiProvider({
    apiKey: 'test',
    fetchImpl: async () =>
      Response.json({ error: { status: 'RESOURCE_EXHAUSTED' } }, { status: 402 }),
  });
  await assert.rejects(
    () => p.generate(input),
    (e) => e.status === 402 && e.message.includes('결제'),
  );
});
