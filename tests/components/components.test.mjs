// Render tests for panel components (server-side render: markup and attributes only;
// interaction is checked in the dev previews).
import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GenerationProgress } from '../../src/panel/GenerationProgress.tsx';
import { SealedPack } from '../../src/SealedPack.tsx';
import { Binder } from '../../src/CollectionView.tsx';
import { HoloCard } from '../../src/HoloCard.tsx';

const html = (element) => renderToStaticMarkup(element);

test('GenerationProgress shows the phase label, the percent and an accessible progressbar', () => {
  const start = html(
    React.createElement(GenerationProgress, {
      phase: { name: 'prepare', since: performance.now() },
    }),
  );
  assert.match(start, /프로필과 대화 확인/);
  assert.match(start, />0%</);
  assert.match(start, /role="progressbar"/);
  assert.match(start, /aria-valuenow="0"/);

  const scene = html(
    React.createElement(GenerationProgress, {
      phase: { name: 'request', since: performance.now() - 20_000 },
    }),
  );
  assert.match(scene, /장면을 뽑는 중/);
  const value = Number(scene.match(/aria-valuenow="(\d+)"/)[1]);
  assert.ok(value > 15 && value < 95, `request phase percent ${value}`);
  assert.match(scene, new RegExp(`width:${value}%`));
});

test('SealedPack names the character and serial and offers to open the pack', () => {
  const out = html(
    React.createElement(SealedPack, {
      characterName: '모리',
      serial: 'No.004',
      opening: false,
      onOpen: () => {},
    }),
  );
  assert.match(out, /모리/);
  assert.match(out, /No\.004/);
  assert.match(out, /카드팩 열기/);
});

test('Binder renders as an icon button with a closed popup until opened', () => {
  const out = html(React.createElement(Binder));
  assert.match(out, /aria-label="내 바인더 열기, 0장"/);
  assert.match(out, /aria-haspopup="dialog"/);
  assert.match(out, /<dialog[^>]*class="binder-dialog"/);
  assert.doesNotMatch(out, /<dialog[^>]* open/);
});

test('HoloCard offers icon-only save and paper-plane share buttons with accessible names', () => {
  const card = {
    imageUrl: 'data:,',
    title: '비 오는 서점 앞',
    characterName: '모리',
    quote: '우산 같이 쓸래?',
    date: '2026.12.06',
    serial: 'No.001',
    rarity: 'AR',
    seed: 1,
  };
  const out = html(React.createElement(HoloCard, { card }));
  assert.match(out, /class="card-save"[^>]*aria-label="카드 저장"/);
  assert.match(
    out,
    /class="card-share"[^>]*aria-label="카드 공유"[^>]*title="카카오톡·인스타그램·메시지 등으로 공유"/,
  );
  assert.match(out, /M21 3 10\.5 13\.5/); // paper plane icon
  assert.doesNotMatch(out, />\s*(카드 저장|공유)\s*</); // no visible text labels
});
