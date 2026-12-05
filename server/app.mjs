import { buildPrompt } from './prompt.mjs';
export { buildPrompt } from './prompt.mjs';
import http from 'node:http';
import { timingSafeEqual } from 'node:crypto';
const fail = (status, message) => Object.assign(new Error(message), { status });
const RARITIES = ['AR', 'SR', 'SAR'];
const CARD_LIMITS = { lines: 20, text: 1500, total: 12000, name: 120 };

function decodeReference(value) {
  const m =
    typeof value === 'string' &&
    value.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!m) throw fail(400, 'PNG, JPEG, WebP 참고 이미지가 필요합니다.');
  const bytes = Buffer.from(m[2], 'base64');
  const valid =
    m[1] === 'png'
      ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : m[1] === 'jpeg'
        ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!valid || bytes.length > 8 * 1024 * 1024) throw fail(400, '이미지 형식 또는 크기 오류');
  return { bytes, mime: 'image/' + m[1] };
}

/** Input for POST /v1/cards: selected chat lines, the character to draw and the drawn rarity. */
export function validateCardInput(d) {
  if (!d || d.consent !== true) throw fail(400, '전송 내용 확인과 동의가 필요합니다.');
  if (
    typeof d.characterName !== 'string' ||
    !d.characterName.trim() ||
    d.characterName.length > CARD_LIMITS.name
  )
    throw fail(400, '캐릭터 이름 형식 오류');
  if (!RARITIES.includes(d.rarity))
    throw fail(400, '등급(rarity)은 AR, SR, SAR 중 하나여야 합니다.');
  const lines = d.lines;
  if (!Array.isArray(lines) || !lines.length || lines.length > CARD_LIMITS.lines)
    throw fail(400, '메시지는 1~20개만 보낼 수 있습니다.');
  let total = 0;
  for (const l of lines) {
    if (
      !l ||
      typeof l.text !== 'string' ||
      typeof l.speaker !== 'string' ||
      l.speaker.length > CARD_LIMITS.name
    )
      throw fail(400, '메시지 형식 오류');
    if (l.text.length > CARD_LIMITS.text) throw fail(400, '메시지 하나는 1,500자 이하여야 합니다.');
    total += l.text.length;
  }
  if (total > CARD_LIMITS.total) throw fail(400, '메시지 전체는 12,000자 이하여야 합니다.');
  return {
    characterName: d.characterName,
    characterKey: typeof d.characterKey === 'string' ? d.characterKey.slice(0, 200) : '',
    rarity: d.rarity,
    lines: lines.map((l) => ({
      speaker: l.speaker,
      characterKey: typeof l.characterKey === 'string' ? l.characterKey.slice(0, 200) : '',
      text: l.text,
    })),
    reference: decodeReference(d.referenceImage),
  };
}

function checkImage(result) {
  if (
    !result ||
    !['image/png', 'image/jpeg', 'image/webp'].includes(result.mime) ||
    !Buffer.isBuffer(result.bytes) ||
    result.bytes.length > 20 * 1024 * 1024
  )
    throw Error('Invalid provider output');
  return 'data:' + result.mime + ';base64,' + result.bytes.toString('base64');
}

/** Local calendar date, YYYY-MM-DD (same rule as the panel's binder). */
function localDay(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function createApp({ token, extensionId, provider, planner, now = () => new Date() } = {}) {
  if (!token || token.length < 24 || !extensionId || !/^[a-p]{32}$/.test(extensionId))
    throw Error('Valid extension ID and connection token required');
  const origin = 'chrome-extension://' + extensionId;
  // One generation at a time, server-wide. This is a one-person local server: a
  // second request is almost always a double click or a second panel, and each
  // generation costs money, so it is refused (429) instead of queued. A shared
  // online server would replace this with per-user limits and a job queue.
  let busy = false;
  // One card per character per day. The panel checks its binder first; this is the
  // second check, because a client-side rule alone can be bypassed. It lives in
  // memory, so it resets when the server restarts (an online service would keep it
  // per account in a database). Only successful cards count.
  const madeOn = new Map();
  return http.createServer(async (req, res) => {
    const json = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    if (req.headers.origin !== origin)
      return json(403, {
        error: '허용되지 않은 요청 출처입니다. .env의 EXTENSION_ID를 확인해 주세요.',
      });
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      });
      return res.end();
    }
    if (req.method !== 'POST' || req.url !== '/v1/cards')
      return json(404, { error: '알 수 없는 요청 경로입니다.' });
    const expected = Buffer.from('Bearer ' + token),
      actual = Buffer.from(req.headers.authorization || '');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
      return json(401, { error: '로컬 연결 토큰을 확인해 주세요.' });
    if (!req.headers['content-type']?.startsWith('application/json'))
      return json(415, { error: 'JSON 요청만 받습니다.' });
    if (busy) return json(429, { error: '이미 생성 중입니다. 완료 후 다시 시도해 주세요.' });
    let ownsLock = false;
    try {
      busy = true;
      ownsLock = true;
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 12 * 1024 * 1024) throw fail(413, '요청 크기가 12MB를 넘습니다.');
        chunks.push(chunk);
      }
      let data;
      try {
        data = JSON.parse(Buffer.concat(chunks).toString());
      } catch {
        throw fail(400, 'JSON 형식이 올바르지 않습니다.');
      }
      const input = validateCardInput(data);
      const character = input.characterKey || input.characterName;
      const today = localDay(now());
      if (madeOn.get(character) === today)
        throw fail(
          429,
          '이 캐릭터의 포토카드는 하루에 한 장만 만들 수 있습니다. 내일 다시 만들어 주세요.',
        );
      if (!provider || !planner)
        return json(503, {
          error:
            '서버에 Gemini API 키 또는 텍스트 모델이 설정되지 않았습니다. .env 확인 후 서버를 재시작해 주세요.',
        });
      const plan = await planner.plan(input);
      const image = await provider.generate({
        reference: input.reference,
        prompt: buildPrompt({
          artRarity: input.rarity,
          characterName: input.characterName,
          quote: plan.quote,
          context: input.lines.map((l) => ({ speaker: l.speaker, text: l.text })),
          scene: plan.scene,
        }),
      });
      const imageDataUrl = checkImage(image);
      madeOn.set(character, today);
      json(200, { imageDataUrl, quote: plan.quote, title: plan.title });
    } catch (e) {
      json(e.status || 502, {
        error: e.status ? e.message : '생성 제공자의 응답을 처리하지 못했습니다.',
      });
    } finally {
      if (ownsLock) busy = false;
    }
  });
}
