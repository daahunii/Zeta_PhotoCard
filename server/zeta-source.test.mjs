import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import {
  listMessages,
  linesInRange,
  createSelectionMode,
  describeChat,
  profileIdentity,
  profileCandidates,
  popupProfile,
} from '../src/zeta-source.mjs';
import { fetchChatProfile } from '../src/profile-image.mjs';
const base = 'https://image.zeta-ai.io/profile-image/plot-a/character-a/avatar.jpeg';
function dom() {
  return parseHTML(
    '<html><body>' +
      Array.from(
        { length: 7 },
        (_, i) =>
          `<div id="message-MESSAGE-${i}"><img alt="Character ${i}" src="${base}?w=64"><div class="chat">Line ${i}</div></div>`,
      ).join('') +
      '</body></html>',
  ).document;
}
function selection(start, end = start) {
  return {
    isCollapsed: false,
    rangeCount: 1,
    toString: () => start.textContent,
    getRangeAt: () => ({ startContainer: start.firstChild, endContainer: end.firstChild }),
  };
}
test('only observed same-character srcset images are candidates', () => {
  const doc = dom(),
    image = doc.querySelector('img');
  image.setAttribute(
    'srcset',
    `${base}?w=384 384w, https://image.zeta-ai.io/profile-image/other/other/avatar.jpeg 900w`,
  );
  const urls = profileCandidates(image);
  assert.equal(urls[0], base + '?w=384');
  assert.equal(urls.length, 2);
  assert.equal(
    profileIdentity('https://image.zeta-ai.io/user-profile-image/person/avatar.jpeg'),
    '',
  );
});
const draft = {
  source: 'zeta-chat',
  characterKey: 'profile-image/plot-a/character-a',
  characterName: 'A',
  imageUrl: base,
  imageCandidates: [base + '?w=384', base + '?w=64'],
};
test('automatically fetches first available profile with no cookies or redirects', async () => {
  const calls = [];
  const result = await fetchChatProfile(draft, {
    fetchImpl: async (url, o) => {
      calls.push(url);
      assert.equal(o.credentials, 'omit');
      assert.equal(o.redirect, 'error');
      return calls.length === 1
        ? new Response('', { status: 404 })
        : new Response(new Uint8Array([137, 80, 78, 71]), {
            headers: { 'content-type': 'image/png' },
          });
    },
  });
  assert.equal(calls.length, 2);
  assert.equal(result.url, base + '?w=64');
  assert.equal(result.blob.type, 'image/png');
});
test('rejects external URLs, unrelated characters, and manual sources', async () => {
  let calls = 0;
  const f = async () => {
    calls++;
    return new Response();
  };
  await assert.rejects(() =>
    fetchChatProfile({ ...draft, imageCandidates: ['https://evil.test/a.png'] }, { fetchImpl: f }),
  );
  await assert.rejects(() =>
    fetchChatProfile(
      { ...draft, imageCandidates: ['https://image.zeta-ai.io/profile-image/other/other/a.png'] },
      { fetchImpl: f },
    ),
  );
  await assert.rejects(() => fetchChatProfile({ ...draft, source: 'manual' }, { fetchImpl: f }));
  assert.equal(calls, 0);
});
test('rejects oversized or non-image responses', async () => {
  await assert.rejects(() =>
    fetchChatProfile(draft, {
      fetchImpl: async () => new Response('html', { headers: { 'content-type': 'text/html' } }),
    }),
  );
  await assert.rejects(() =>
    fetchChatProfile(draft, {
      fetchImpl: async () =>
        new Response('large', {
          headers: { 'content-type': 'image/png', 'content-length': String(9 * 1024 * 1024) },
        }),
    }),
  );
});

test('popup uses the loaded large image belonging to the selected character', () => {
  const doc = dom();
  const region = doc.createElement('div');
  region.setAttribute('aria-label', 'Character images');
  region.innerHTML = `<img src="${base}?w=1080">`;
  doc.body.append(region);
  const image = region.querySelector('img');
  Object.defineProperties(image, { naturalWidth: { value: 640 }, naturalHeight: { value: 640 } });
  const result = popupProfile(doc, draft.characterKey);
  assert.equal(result.imageUrl, base + '?w=1080');
  assert.equal(result.profileReady, true);
  assert.equal(popupProfile(doc, 'profile-image/other/other'), null);
});
test('thumbnail and not-yet-loaded popup cannot become generation reference', () => {
  const doc = dom();
  assert.equal(popupProfile(doc, draft.characterKey), null);
  const region = doc.createElement('div');
  region.setAttribute('aria-label', 'Character images');
  region.innerHTML = `<img src="${base}?w=1080">`;
  doc.body.append(region);
  assert.equal(popupProfile(doc, draft.characterKey), null);
});

const other = 'https://image.zeta-ai.io/profile-image/plot-a/character-b/avatar.jpeg';
function chat() {
  return parseHTML(
    '<html><body><div id="list">' +
      '<div id="message-MESSAGE-n1"><div class="chat">비가 쏟아지는 서점 앞.</div></div>' +
      `<div id="message-MESSAGE-c1"><button><img alt="모리" src="${base}?w=64"></button><div class="chat">우산 같이 쓸래?</div></div>` +
      '<div id="message-MESSAGE-u1"><div class="chat">좋아, 고마워.</div></div>' +
      `<div id="message-MESSAGE-c2"><button><img alt="하 륜" src="${other}?w=64"></button><div class="chat">${'긴 대사'.repeat(500)}</div></div>` +
      '</div></body></html>',
  ).document;
}

test('listMessages reads speaker, key, text', () => {
  const lines = listMessages(chat());
  assert.deepEqual(
    lines.map((l) => l.id),
    ['message-MESSAGE-n1', 'message-MESSAGE-c1', 'message-MESSAGE-u1', 'message-MESSAGE-c2'],
  );
  assert.equal(lines[1].speaker, '모리');
  assert.equal(lines[1].characterKey, 'profile-image/plot-a/character-a');
  assert.equal(lines[1].text, '우산 같이 쓸래?');
  assert.equal(lines[1].imageUrl, base + '?w=64');
  assert.equal(lines[3].text.length, 1500);
});

test('narration and user lines have no character key', () => {
  const [narration, , user] = listMessages(chat());
  assert.equal(narration.characterKey, '');
  assert.equal(narration.speaker, 'Unknown');
  assert.equal(user.characterKey, '');
});

test('linesInRange returns ordered lines', () => {
  const lines = linesInRange(chat(), {
    startId: 'message-MESSAGE-c1',
    endId: 'message-MESSAGE-u1',
  });
  assert.deepEqual(
    lines.map((l) => l.text),
    ['우산 같이 쓸래?', '좋아, 고마워.'],
  );
  assert.deepEqual(linesInRange(chat(), null), []);
});

test('rangeIds survive re-render', () => {
  const doc = chat();
  const range = { startId: 'message-MESSAGE-n1', endId: 'message-MESSAGE-c1' };
  const before = linesInRange(doc, range).map((l) => l.text);
  const old = doc.getElementById('message-MESSAGE-c1');
  const fresh = old.cloneNode(true);
  old.replaceWith(fresh);
  doc
    .getElementById('list')
    .insertAdjacentHTML(
      'afterbegin',
      '<div id="message-MESSAGE-old"><div class="chat">이전</div></div>',
    );
  assert.deepEqual(
    linesInRange(doc, range).map((l) => l.text),
    before,
  );
});

test('selection mode intercepts clicks and cleans up on stop', () => {
  const doc = chat();
  const changes = [];
  const mode = createSelectionMode(doc, {
    onChange: (range, lines) => changes.push({ range, lines }),
  });
  mode.start();
  assert.equal(mode.active(), true);
  const click = new doc.defaultView.Event('click', { bubbles: true, cancelable: true });
  doc.querySelector('#message-MESSAGE-c1 .chat').dispatchEvent(click);
  assert.equal(click.defaultPrevented, true);
  assert.deepEqual(changes.at(-1).range, {
    startId: 'message-MESSAGE-c1',
    endId: 'message-MESSAGE-c1',
  });
  doc
    .querySelector('#message-MESSAGE-u1 .chat')
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.equal(changes.at(-1).lines.length, 2);
  assert.ok(doc.getElementById('message-MESSAGE-c1').classList.contains('zeta-card-selected'));
  mode.stop();
  assert.equal(mode.active(), false);
  assert.equal(doc.querySelectorAll('.zeta-card-selected, .zeta-card-selectable').length, 0);
  assert.equal(doc.querySelector('style[data-zeta-card]'), null);
  const after = new doc.defaultView.Event('click', { bubbles: true, cancelable: true });
  doc.querySelector('#message-MESSAGE-c1 .chat').dispatchEvent(after);
  assert.equal(after.defaultPrevented, false);
});

test('selection refuses to grow past 12,000 characters', () => {
  const big = 'x'.repeat(1500);
  const doc = parseHTML(
    '<html><body>' +
      Array.from(
        { length: 10 },
        (_, i) => `<div id="message-MESSAGE-b${i}"><div class="chat">${big}</div></div>`,
      ).join('') +
      '</body></html>',
  ).document;
  const infos = [];
  const mode = createSelectionMode(doc, {
    onChange: (range, lines, info) => infos.push({ range, lines, info }),
  });
  mode.start();
  const tap = (i) =>
    doc
      .querySelector(`#message-MESSAGE-b${i} .chat`)
      .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  tap(0);
  tap(7); // 8 x 1500 = 12000, allowed
  assert.equal(infos.at(-1).lines.length, 8);
  tap(8); // 13500, refused
  assert.equal(infos.at(-1).lines.length, 8);
  assert.equal(infos.at(-1).info.limited, true);
  assert.equal(infos.at(-1).info.reason, 'chars');
  mode.stop();
});

test('starting again resets the previous selection', () => {
  const doc = chat();
  const changes = [];
  const mode = createSelectionMode(doc, { onChange: (range) => changes.push(range) });
  mode.start();
  doc
    .querySelector('#message-MESSAGE-c1 .chat')
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  mode.start();
  assert.equal(mode.range(), null);
  assert.equal(changes.at(-1), null);
  assert.equal(doc.querySelectorAll('.zeta-card-selected').length, 0);
  mode.stop();
});

const haruUrl = 'https://image.zeta-ai.io/profile-image/plot-z/char-haru/a.webp';
function realisticChat() {
  return parseHTML(
    '<html><body>' +
      // first img is a decorative icon; the avatar is lazy (placeholder src, real URL only in srcset)
      `<div id="message-MESSAGE-1"><img alt="" src="data:image/gif;base64,R0lGOD"><button><img alt="하 륜" src="data:image/gif;base64,R0lGOD" srcset="${haruUrl}?w=64 1x, ${haruUrl}?w=128 2x"></button><div class="chat">적막만이 감도는 황후전.</div></div>` +
      // avatar served through an image proxy
      `<div id="message-MESSAGE-2"><button><img alt="하 륜" src="/_next/image?url=${encodeURIComponent(haruUrl + '?w=96')}&w=96&q=75"></button><div class="chat">제가 만들었다?</div></div>` +
      // avatar URL only in data-src
      `<div id="message-MESSAGE-3"><button><img alt="하 륜" data-src="${haruUrl}"></button><div class="chat">재미있는 해석이시군요.</div></div>` +
      // newest message uses a different id prefix
      `<div id="message-TEMP-9"><button><img alt="하 륜" src="${haruUrl}"></button><div class="chat">그 시간 동안 황후는 뭘 하셨소.</div></div>` +
      '</body></html>',
  ).document;
}

test('character detected from lazy srcset, image proxy and data-src avatars', () => {
  const lines = listMessages(realisticChat());
  assert.deepEqual(
    lines.map((l) => l.characterKey),
    Array(4).fill('profile-image/plot-z/char-haru'),
  );
  assert.ok(lines.every((l) => l.speaker === '하 륜'));
  assert.ok(lines[1].imageUrl.startsWith('https://image.zeta-ai.io/profile-image/'));
});

test('newest message with another id prefix is listed and selectable', () => {
  const doc = realisticChat();
  assert.equal(listMessages(doc).at(-1).id, 'message-TEMP-9');
  const seen = [];
  const mode = createSelectionMode(doc, { onChange: (_r, lines) => seen.push(lines.length) });
  mode.start();
  doc
    .querySelector('#message-TEMP-9 .chat')
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.equal(seen.at(-1), 1);
  mode.stop();
});

test('describeChat reports structure and image sources without message text', () => {
  const info = describeChat(realisticChat());
  const json = JSON.stringify(info);
  assert.equal(info.messages, 4);
  assert.ok(json.includes('message-TEMP'));
  assert.ok(json.includes('profile-image'));
  assert.ok(!json.includes('적막만이'));
  assert.ok(!json.includes('재미있는'));
});

test('selection reports structure of selected messages without their text', () => {
  const doc = realisticChat();
  let last;
  const mode = createSelectionMode(doc, { onChange: (_r, _l, info) => (last = info) });
  mode.start();
  doc
    .querySelector('#message-MESSAGE-1 .chat')
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.equal(last.debug.length, 1);
  assert.equal(last.debug[0].idPrefix, 'message-MESSAGE');
  assert.ok(JSON.stringify(last.debug).includes('srcset'));
  assert.ok(!JSON.stringify(last.debug).includes('적막만이'));
  mode.stop();
});

test('current Zeta avatar URL (profile-image/<id>/<file>) is a character profile', () => {
  const url =
    'https://image.zeta-ai.io/profile-image/80c91ce6-c52a-4bae-9e07-48dbaff685ae/42427d8f-7271-4f19-939b-4495358a60e6.jpeg?w=32&q=75&f=webp';
  assert.equal(profileIdentity(url), 'profile-image/80c91ce6-c52a-4bae-9e07-48dbaff685ae');
  // the older four-part form keeps working
  assert.equal(profileIdentity(base), 'profile-image/plot-a/character-a');
  // not a profile: wrong host, wrong folder, or no file part
  assert.equal(profileIdentity('https://evil.example/profile-image/a/b.jpeg'), '');
  assert.equal(profileIdentity('https://image.zeta-ai.io/plot-image/a/b.jpeg'), '');
  assert.equal(profileIdentity('https://image.zeta-ai.io/profile-image/b.jpeg'), '');
  const doc = parseHTML(
    `<html><body><div id="message-MESSAGE-x"><button><img alt="하 륜" src="${url}"></button><div class="chat">대사</div></div></body></html>`,
  ).document;
  const [line] = listMessages(doc);
  assert.equal(line.characterKey, 'profile-image/80c91ce6-c52a-4bae-9e07-48dbaff685ae');
  assert.equal(line.speaker, '하 륜');
});

test('fetchChatProfile downloads the current three-part avatar URL', async () => {
  const url = 'https://image.zeta-ai.io/profile-image/80c91ce6/42427d8f.jpeg?w=1080';
  const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0]);
  const r = await fetchChatProfile(
    {
      source: 'zeta-chat',
      characterKey: 'profile-image/80c91ce6',
      characterName: '하 륜',
      imageUrl: url,
      imageCandidates: [url],
    },
    { fetchImpl: async () => new Response(png, { headers: { 'content-type': 'image/png' } }) },
  );
  assert.equal(r.url, url);
  assert.equal(r.blob.size, png.length);
});

test('ID-less newest reply is selectable with its own speaker and profile', () => {
  const doc = parseHTML(
    `<html><body><div id="message-MESSAGE-old"><button><img alt="Other" src="${base}"></button><div class="chat">Old</div></div><div class="carousel"><div class="slide"><div><button><img alt="Haru" src="${haruUrl}"></button><div class="chat"><p>Newest reply</p></div></div></div><button>Regenerate answers</button></div></body></html>`,
  ).document;
  let lines = [];
  const mode = createSelectionMode(doc, { onChange: (_r, value) => (lines = value) });
  mode.start();
  const bubble = doc.querySelector('.slide .chat');
  bubble
    .querySelector('p')
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, 'Newest reply');
  assert.equal(lines[0].speaker, 'Haru');
  assert.equal(lines[0].characterKey, profileIdentity(haruUrl));
  assert.ok(doc.getElementById(lines[0].id).querySelector('button img'));
  assert.equal(listMessages(doc).at(-1).id, lines[0].id);
  doc
    .querySelector('.carousel > button')
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.equal(lines.length, 1);
  mode.stop();
});

test('hidden regeneration variants are excluded, visible latest reply stays selectable', () => {
  const doc = parseHTML(
    `<html><body><div id="message-MESSAGE-latest"><div aria-hidden="true"><div><button><img alt="Haru" src="${haruUrl}"></button><div class="chat">Hidden alternate</div></div></div><div><button><img alt="Haru" src="${haruUrl}"></button><div class="chat">Visible latest</div></div><button>Regenerate</button></div></body></html>`,
  ).document;
  assert.deepEqual(
    listMessages(doc).map((l) => l.text),
    ['Visible latest'],
  );
  let lines = [];
  const mode = createSelectionMode(doc, { onChange: (_r, value) => (lines = value) });
  mode.start();
  doc
    .querySelectorAll('.chat')[1]
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.equal(lines[0].text, 'Visible latest');
  mode.stop();
});

test('a newly appended reply appears while selection mode is active', async () => {
  const doc = dom();
  let lines = [];
  const mode = createSelectionMode(doc, { onChange: (_r, value) => (lines = value) });
  mode.start();
  const reply = doc.createElement('div');
  reply.innerHTML = `<button><img alt="Haru" src="${haruUrl}"></button><div class="chat">Streaming reply</div>`;
  doc.body.append(reply);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const bubble = reply.querySelector('.chat');
  bubble.dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.equal(lines.at(-1).text, 'Streaming reply');
  mode.stop();
});

// ---- stability and performance ----

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

function liveReplyDoc() {
  return parseHTML(
    `<html><body><div id="message-MESSAGE-a"><button><img alt="Haru" src="${haruUrl}"></button><div class="chat">First</div></div><div class="carousel"><div class="slide"><div><button><img alt="Haru" src="${haruUrl}"></button><div class="chat">Streaming…</div></div></div><button>Regenerate</button></div></body></html>`,
  ).document;
}

test('selection ending on the ID-less latest reply survives re-rendering it', () => {
  const doc = liveReplyDoc();
  const lines = listMessages(doc);
  const range = { startId: lines[0].id, endId: lines[1].id };
  // Zeta streams the reply and React replaces the element (the injected id is lost).
  const slide = doc.querySelector('.slide');
  slide.innerHTML = `<div><button><img alt="Haru" src="${haruUrl}"></button><div class="chat">Streaming… done.</div></div>`;
  assert.deepEqual(
    linesInRange(doc, range).map((l) => l.text),
    ['First', 'Streaming… done.'],
  );
});

test('a message with several bubbles is one line with all visible text', () => {
  const doc = parseHTML(
    `<html><body><div id="message-MESSAGE-m"><button><img alt="Haru" src="${haruUrl}"></button><div class="chat">그는 찻잔을 내려놓았다.</div><div class="chat">3년입니다, 황후.</div><div aria-hidden="true"><div class="chat">숨은 후보</div></div></div></body></html>`,
  ).document;
  const lines = listMessages(doc);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].characterKey, profileIdentity(haruUrl));
  assert.equal(lines[0].text, '그는 찻잔을 내려놓았다.\n3년입니다, 황후.');
  let picked = [];
  const mode = createSelectionMode(doc, { onChange: (_r, value) => (picked = value) });
  mode.start();
  doc
    .querySelectorAll('.chat')[1]
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.equal(picked.length, 1);
  mode.stop();
});

function countChatScans(doc) {
  const original = doc.querySelectorAll.bind(doc);
  const counter = { n: 0 };
  doc.querySelectorAll = (selector) => {
    if (selector === '.chat') counter.n++;
    return original(selector);
  };
  return counter;
}

function longChat(count) {
  return parseHTML(
    '<html><body>' +
      Array.from(
        { length: count },
        (_, i) =>
          `<div id="message-MESSAGE-${i}">${i % 2 ? '' : `<button><img alt="Haru" src="${haruUrl}"></button>`}<div class="chat">line ${i}</div></div>`,
      ).join('') +
      '</body></html>',
  ).document;
}

test('one tap scans the chat once', () => {
  const doc = longChat(200);
  const mode = createSelectionMode(doc, { onChange: () => {} });
  mode.start();
  const scans = countChatScans(doc);
  doc
    .querySelector('#message-MESSAGE-120 .chat')
    .dispatchEvent(new doc.defaultView.Event('click', { bubbles: true, cancelable: true }));
  assert.ok(scans.n <= 1, `scanned ${scans.n} times`);
  mode.stop();
});

test('a burst of streaming updates repaints at most twice', async () => {
  const doc = longChat(50);
  const mode = createSelectionMode(doc, { onChange: () => {} });
  mode.start();
  await tick(150);
  const scans = countChatScans(doc);
  const last = doc.querySelector('#message-MESSAGE-49 .chat');
  for (let i = 0; i < 12; i++) {
    last.append(doc.createTextNode(' more'));
    last.appendChild(doc.createElement('span'));
    await tick(5);
  }
  await tick(250);
  assert.ok(scans.n <= 2, `repainted ${scans.n} times`);
  assert.ok(doc.getElementById('message-MESSAGE-49').classList.contains('zeta-card-selectable'));
  mode.stop();
});
