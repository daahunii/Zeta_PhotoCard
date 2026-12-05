import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpenAIProvider } from '../../server/openai.mjs';
const bytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1ioAAAAASUVORK5CYII=',
  'base64',
);
const input = {
  reference: { bytes, mime: 'image/png' },
  prompt: 'same character under an umbrella',
};
test('sends reference bytes and scene to edits endpoint, requests portrait PNG', async () => {
  let calls = 0;
  const provider = createOpenAIProvider({
    apiKey: 'test-key',
    fetchImpl: async (url, options) => {
      calls++;
      assert.equal(url, 'https://api.openai.com/v1/images/edits');
      assert.equal(options.headers.Authorization, 'Bearer test-key');
      assert.equal(options.body.get('prompt'), input.prompt);
      assert.equal(options.body.get('size'), '1024x1536');
      assert.equal(options.body.get('quality'), 'high');
      assert.deepEqual(Buffer.from(await options.body.get('image[]').arrayBuffer()), bytes);
      return Response.json({ data: [{ b64_json: bytes.toString('base64') }] });
    },
  });
  assert.deepEqual((await provider.generate(input)).bytes, bytes);
  assert.equal(calls, 1);
});
test('reject missing key and invalid image response', async () => {
  assert.throws(() => createOpenAIProvider({ apiKey: '' }));
  const p = createOpenAIProvider({
    apiKey: 'test',
    fetchImpl: async () => Response.json({ data: [{ b64_json: 'AAAA' }] }),
  });
  await assert.rejects(() => p.generate(input), /이미지/);
});
test('API errors are sanitized and never automatically retried', async () => {
  let calls = 0;
  const p = createOpenAIProvider({
    apiKey: 'secret-test',
    fetchImpl: async () => {
      calls++;
      return Response.json({ error: { message: 'secret-test private content' } }, { status: 401 });
    },
  });
  await assert.rejects(
    () => p.generate(input),
    (e) => !e.message.includes('secret-test') && e.status === 502,
  );
  assert.equal(calls, 1);
});
test('network failure warns about uncertain completion', async () => {
  const p = createOpenAIProvider({
    apiKey: 'test',
    fetchImpl: async () => {
      throw Error('network');
    },
  });
  await assert.rejects(
    () => p.generate(input),
    (e) => e.status === 504 && e.message.includes('사용 내역'),
  );
});

test('quota and rate limit errors are distinguished without exposing response text', async () => {
  for (const [code, pattern] of [
    ['insufficient_quota', /크레딧/],
    ['rate_limit_exceeded', /속도/],
  ]) {
    const p = createOpenAIProvider({
      apiKey: 'test',
      fetchImpl: async () =>
        Response.json({ error: { code, message: 'private' } }, { status: 429 }),
    });
    await assert.rejects(
      () => p.generate(input),
      (e) => e.status === 429 && pattern.test(e.message) && !e.message.includes('private'),
    );
  }
});
