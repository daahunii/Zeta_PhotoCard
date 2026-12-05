import test from 'node:test';
import assert from 'node:assert/strict';
import { generationProgress, PHASES } from '../../src/panel/progress.mjs';

const at = (phase, s) => generationProgress(phase, s * 1000);

test('starts at 0% with the profile label', () => {
  assert.deepEqual(at('prepare', 0), { percent: 0, label: '프로필과 대화 확인' });
});

test('labels follow the real phase, and the scene label takes over during the request', () => {
  assert.equal(at('request', 0).label, '대사와 제목을 고르는 중');
  assert.equal(at('request', 7.9).label, '대사와 제목을 고르는 중');
  assert.equal(at('request', 8).label, '장면을 뽑는 중');
  assert.equal(at('finish', 0).label, '카드에 담는 중');
});

test('percent only goes up, within and across phases', () => {
  let last = -1;
  for (const phase of PHASES) {
    for (let s = 0; s <= 120; s += 0.5) {
      const { percent } = at(phase, s);
      assert.ok(percent >= last, `${phase} ${s}s: ${percent} < ${last}`);
      last = percent;
    }
  }
});

test('never reaches the end of a phase by waiting: no 100% before the card is saved', () => {
  assert.ok(at('prepare', 600).percent < 15);
  assert.ok(at('request', 600).percent < 95);
  assert.ok(at('request', 30).percent >= 70); // a typical 30 s request looks well along
  assert.equal(at('done', 0).percent, 100);
});

test('percent is a whole number', () => {
  assert.ok(Number.isInteger(at('request', 13.37).percent));
});
