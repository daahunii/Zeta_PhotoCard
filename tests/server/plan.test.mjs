import test from 'node:test';
import assert from 'node:assert/strict';
import { finalizePlan, createGeminiPlanner, DEFAULT_TITLE } from '../../server/plan.mjs';

const lines = [
  { speaker: 'Unknown', characterKey: '', text: '서점 앞, 비가 쏟아진다.' },
  { speaker: '하 륜', characterKey: 'k/haru', text: '우산 같이 쓸래? 비 그칠 때까지 여기 있을게.' },
  { speaker: '나', characterKey: '', text: '정말? 고마워, 오늘 하루 최고야.' },
  { speaker: '하 륜', characterKey: 'k/haru', text: '젖으면 감기 걸려. 이쪽으로 와.' },
];
const ctx = { characterName: '하 륜', characterKey: 'k/haru', lines };

test('verbatim quote and short title pass through', () => {
  const p = finalizePlan(
    { quote: '우산 같이 쓸래?', title: '비 오는 서점 앞', scene: 'Rainy bookstore.' },
    ctx,
  );
  assert.deepEqual(p, {
    quote: '우산 같이 쓸래?',
    title: '비 오는 서점 앞',
    scene: 'Rainy bookstore.',
  });
});

test('invented quote falls back to last character line', () => {
  const p = finalizePlan({ quote: '사랑해, 영원히.', title: 't', scene: 's' }, ctx);
  assert.equal(p.quote, '젖으면 감기 걸려. 이쪽으로 와.');
});

test('quote from user line rejected', () => {
  const p = finalizePlan({ quote: '오늘 하루 최고야', title: 't', scene: 's' }, ctx);
  assert.equal(p.quote, '젖으면 감기 걸려. 이쪽으로 와.');
});

test('malformed plan falls back', () => {
  for (const raw of [null, 'not json', { quote: 3 }, {}]) {
    const p = finalizePlan(raw, ctx);
    assert.equal(p.quote, '젖으면 감기 걸려. 이쪽으로 와.');
    assert.equal(p.title, DEFAULT_TITLE);
    assert.ok(p.scene.length > 0);
  }
});

test('title over 20 chars uses default, scene trimmed to 600, quote capped at 120', () => {
  const longLine = { speaker: '하 륜', characterKey: 'k/haru', text: '가'.repeat(300) };
  const p = finalizePlan(
    { quote: '가'.repeat(200), title: '제'.repeat(21), scene: 's'.repeat(900) },
    { ...ctx, lines: [longLine] },
  );
  assert.equal(p.title, DEFAULT_TITLE);
  assert.equal(p.scene.length, 600);
  assert.equal(p.quote.length, 120);
});

test('planner sends JSON request and parses the model text', async () => {
  const planner = createGeminiPlanner({
    apiKey: 'k',
    model: 'text-model',
    fetchImpl: async (url, o) => {
      assert.match(url, /models\/text-model:generateContent$/);
      const body = JSON.parse(o.body);
      assert.equal(body.generationConfig.responseMimeType, 'application/json');
      assert.ok(body.contents[0].parts[0].text.includes('"하 륜"'));
      return Response.json({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    quote: '이쪽으로 와.',
                    title: '우산 아래',
                    scene: 'Under an umbrella.',
                  }),
                },
              ],
            },
          },
        ],
      });
    },
  });
  assert.deepEqual(await planner.plan(ctx), {
    quote: '이쪽으로 와.',
    title: '우산 아래',
    scene: 'Under an umbrella.',
  });
});

test('planner HTTP failure throws a status error without raw body', async () => {
  const planner = createGeminiPlanner({
    apiKey: 'k',
    model: 'm',
    fetchImpl: async () => new Response('secret detail', { status: 429 }),
  });
  await assert.rejects(planner.plan(ctx), (e) => e.status === 429 && !e.message.includes('secret'));
});

test('empty character line never falls back to another speaker', () => {
  const p = finalizePlan(
    { quote: 'nope' },
    {
      characterName: '하 륜',
      characterKey: 'k/haru',
      lines: [
        { speaker: '하 륜', characterKey: 'k/haru', text: '진짜 대사' },
        { speaker: '하 륜', characterKey: 'k/haru', text: '' },
        { speaker: '나', characterKey: '', text: '유저의 말' },
      ],
    },
  );
  assert.equal(p.quote, '진짜 대사');
});
