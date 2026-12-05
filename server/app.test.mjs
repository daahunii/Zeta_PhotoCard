import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp, validateInput, validateCardInput, buildPrompt } from './app.mjs';
const image =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1ioAAAAASUVORK5CYII=';
const payload = {
  consent: true,
  characterName: 'character',
  quote: 'Share my umbrella?',
  scene: 'Rainy street, offering umbrella.',
  context: [{ speaker: 'narrator', text: 'It rains.' }],
  referenceImage: image,
};
const extensionId = 'a'.repeat(32),
  token = 't'.repeat(32),
  origin = 'chrome-extension://' + extensionId;
async function withApp(provider, run) {
  const app = createApp({ token, extensionId, provider });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  try {
    await run('http://127.0.0.1:' + app.address().port);
  } finally {
    await new Promise((r) => app.close(r));
  }
}
const request = (url, body = payload, headers = {}) =>
  fetch(url + '/v1/generate', {
    method: 'POST',
    headers: {
      Origin: origin,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });
test('prompt includes reference, quote, context and scene', () => {
  const d = validateInput(payload);
  assert.equal(d.reference.mime, 'image/png');
  const p = buildPrompt(d);
  for (const v of [payload.quote, payload.scene, payload.context[0].text]) assert.ok(p.includes(v));
});
test('reject missing consent, fake image, excess context', () => {
  assert.throws(() => validateInput({ ...payload, consent: false }));
  assert.throws(() => validateInput({ ...payload, referenceImage: 'data:image/png;base64,AAAA' }));
  assert.throws(() => validateInput({ ...payload, context: Array(6).fill(payload.context[0]) }));
});
test('unauthorized requests never reach provider', async () => {
  let calls = 0;
  await withApp(
    {
      generate: async () => {
        calls++;
      },
    },
    async (url) => {
      assert.equal((await request(url, payload, { Origin: 'https://example.com' })).status, 403);
      assert.equal((await request(url, payload, { Authorization: 'bad' })).status, 401);
      assert.equal(calls, 0);
    },
  );
});
test('unset provider returns honest 503', async () =>
  withApp(undefined, async (url) => {
    const r = await request(url);
    assert.equal(r.status, 503);
  }));
test('test-only provider validates request and response contract', async () =>
  withApp(
    {
      generate: async (d) => {
        assert.ok(d.reference.bytes.length);
        assert.ok(d.prompt.includes(payload.scene));
        return { mime: 'image/png', bytes: d.reference.bytes };
      },
    },
    async (url) => {
      const r = await request(url);
      assert.equal(r.status, 200);
      assert.equal((await r.json()).imageDataUrl, image);
    },
  ));
test('concurrent generation is rejected', async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  await withApp(
    {
      generate: async (d) => {
        await gate;
        return { mime: 'image/png', bytes: d.reference.bytes };
      },
    },
    async (url) => {
      const first = request(url);
      await new Promise((r) => setTimeout(r, 30));
      try {
        assert.equal((await request(url)).status, 429);
      } finally {
        release();
        await first;
      }
    },
  );
});

const cardPayload = {
  consent: true,
  characterName: '하 륜',
  rarity: 'SR',
  referenceImage: image,
  lines: [
    { speaker: 'Unknown', characterKey: '', text: '비가 온다.' },
    { speaker: '하 륜', characterKey: 'profile-image/p/haru', text: '우산 같이 쓸래?' },
  ],
};
const cardRequest = (url, body = cardPayload) =>
  fetch(url + '/v1/cards', {
    method: 'POST',
    headers: {
      Origin: origin,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
async function withCardApp({ provider, planner }, run) {
  const app = createApp({ token, extensionId, provider, planner });
  await new Promise((r) => app.listen(0, '127.0.0.1', r));
  try {
    await run('http://127.0.0.1:' + app.address().port);
  } finally {
    await new Promise((r) => app.close(r));
  }
}
const png = Buffer.from(image.split(',')[1], 'base64');

test('validateCardInput enforces limits', () => {
  assert.equal(validateCardInput(cardPayload).rarity, 'SR');
  const bad = [
    { ...cardPayload, consent: false },
    { ...cardPayload, rarity: 'SSR' },
    { ...cardPayload, lines: Array.from({ length: 21 }, () => cardPayload.lines[1]) },
    {
      ...cardPayload,
      lines: Array.from({ length: 9 }, () => ({
        speaker: 'a',
        characterKey: '',
        text: 'x'.repeat(1400),
      })),
    },
    { ...cardPayload, lines: [{ speaker: 'a', characterKey: '', text: 'x'.repeat(1501) }] },
    { ...cardPayload, lines: [] },
  ];
  for (const body of bad)
    assert.throws(
      () => validateCardInput(body),
      (e) => e.status === 400,
    );
});

test('/v1/cards calls planner then provider with rarity art direction', async () => {
  const calls = [];
  const planner = {
    plan: async (input) => (
      calls.push(['plan', input.characterName, input.lines.length]),
      { quote: '우산 같이 쓸래?', title: '우산', scene: 'Rain.' }
    ),
  };
  const provider = {
    generate: async (input) => (
      calls.push(['image', input.prompt.includes('SR / character portrait')]),
      { mime: 'image/png', bytes: png }
    ),
  };
  await withCardApp({ provider, planner }, async (url) => {
    const r = await cardRequest(url);
    assert.equal(r.status, 200);
    const d = await r.json();
    assert.equal(d.quote, '우산 같이 쓸래?');
    assert.equal(d.title, '우산');
    assert.match(d.imageDataUrl, /^data:image\/png;base64,/);
  });
  assert.deepEqual(calls, [
    ['plan', '하 륜', 2],
    ['image', true],
  ]);
});

test('planner failure returns 502 without calling provider', async () => {
  let imageCalls = 0;
  const planner = {
    plan: async () => {
      throw new Error('boom');
    },
  };
  const provider = { generate: async () => (imageCalls++, { mime: 'image/png', bytes: png }) };
  await withCardApp({ provider, planner }, async (url) => {
    const r = await cardRequest(url);
    assert.equal(r.status, 502);
  });
  assert.equal(imageCalls, 0);
});
