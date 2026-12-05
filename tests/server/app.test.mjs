import test from 'node:test';
import assert from 'node:assert/strict';
import * as app from '../../server/app.mjs';
const { createApp, validateCardInput } = app;
const image =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1ioAAAAASUVORK5CYII=';
const extensionId = 'a'.repeat(32),
  token = 't'.repeat(32),
  origin = 'chrome-extension://' + extensionId;
async function withApp(provider, run) {
  const server = createApp({ token, extensionId, provider });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    await run('http://127.0.0.1:' + server.address().port);
  } finally {
    await new Promise((r) => server.close(r));
  }
}
const cardPayload = {
  consent: true,
  characterName: '모리',
  rarity: 'SR',
  referenceImage: image,
  lines: [
    { speaker: 'Unknown', characterKey: '', text: '비가 온다.' },
    { speaker: '모리', characterKey: 'profile-image/p/mori', text: '우산 같이 쓸래?' },
  ],
};
const cardRequest = (url, body = cardPayload, headers = {}, path = '/v1/cards') =>
  fetch(url + path, {
    method: 'POST',
    headers: {
      Origin: origin,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  });
async function withCardApp({ provider, planner }, run) {
  const server = createApp({ token, extensionId, provider, planner });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    await run('http://127.0.0.1:' + server.address().port);
  } finally {
    await new Promise((r) => server.close(r));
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
    ['plan', '모리', 2],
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

const okPlanner = { plan: async () => ({ quote: '우산 같이 쓸래?', title: '비', scene: 'rain' }) };

test('the old one-sentence flow is gone: /v1/generate is unknown, validateInput not exported', async () => {
  assert.equal('validateInput' in app, false);
  await withCardApp(
    { provider: { generate: async () => assert.fail() }, planner: okPlanner },
    async (url) => {
      assert.equal((await cardRequest(url, cardPayload, {}, '/v1/generate')).status, 404);
    },
  );
});

test('unauthorized card requests never reach the planner or provider', async () => {
  let calls = 0;
  const count = async () => {
    calls++;
    return assert.fail();
  };
  await withCardApp({ provider: { generate: count }, planner: { plan: count } }, async (url) => {
    assert.equal(
      (await cardRequest(url, cardPayload, { Origin: 'https://example.com' })).status,
      403,
    );
    assert.equal((await cardRequest(url, cardPayload, { Authorization: 'bad' })).status, 401);
    assert.equal(calls, 0);
  });
});

test('missing API key or model returns an honest 503', async () =>
  withApp(undefined, async (url) => {
    assert.equal((await cardRequest(url)).status, 503);
  }));

// One local user, one paid generation at a time (see README "설계 판단").
test('a second card request while one is generating gets 429', async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  await withCardApp(
    {
      provider: {
        generate: async (d) => {
          await gate;
          return { mime: 'image/png', bytes: d.reference.bytes };
        },
      },
      planner: okPlanner,
    },
    async (url) => {
      const first = cardRequest(url);
      await new Promise((r) => setTimeout(r, 30));
      try {
        assert.equal((await cardRequest(url)).status, 429);
      } finally {
        release();
        await first;
      }
    },
  );
});

// One card per character per day, checked again on the server (a client check alone can be bypassed).
test('a second card for the same character on the same day is refused; failures do not count', async () => {
  let day = new Date(2026, 11, 6, 10);
  const server = createApp({
    token,
    extensionId,
    now: () => day,
    planner: okPlanner,
    provider: { generate: async (d) => ({ mime: 'image/png', bytes: d.reference.bytes }) },
  });
  const failing = createApp({
    token,
    extensionId,
    now: () => day,
    planner: { plan: async () => Promise.reject(Object.assign(new Error('x'), { status: 502 })) },
    provider: { generate: async () => assert.fail() },
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  await new Promise((r) => failing.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + server.address().port;
  const failUrl = 'http://127.0.0.1:' + failing.address().port;
  try {
    assert.equal((await cardRequest(failUrl)).status, 502);
    assert.equal((await cardRequest(failUrl)).status, 502); // failed attempts are not counted

    assert.equal((await cardRequest(url)).status, 200);
    const again = await cardRequest(url);
    assert.equal(again.status, 429);
    assert.match((await again.json()).error, /하루에 한 장/);

    const other = { ...cardPayload, characterKey: 'profile-image/p/other', characterName: '다른' };
    assert.equal((await cardRequest(url, other)).status, 200);

    day = new Date(2026, 11, 7, 0, 1);
    assert.equal((await cardRequest(url)).status, 200);
  } finally {
    await new Promise((r) => server.close(r));
    await new Promise((r) => failing.close(r));
  }
});
