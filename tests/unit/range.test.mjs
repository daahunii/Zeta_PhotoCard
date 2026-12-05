import test from 'node:test';
import assert from 'node:assert/strict';
import { nextRange, idsInRange, pickCharacter } from '../../src/capture/range.mjs';

const ids = ['a', 'b', 'c', 'd', 'e'];
const r = (startId, endId) => ({ startId, endId });

test('first tap selects one', () => {
  assert.deepEqual(nextRange(ids, null, 'c'), { range: r('c', 'c'), limited: false });
});

test('tap outside extends', () => {
  assert.deepEqual(nextRange(ids, r('c', 'c'), 'e').range, r('c', 'e'));
  assert.deepEqual(nextRange(ids, r('c', 'c'), 'a').range, r('a', 'c'));
});

test('tap an end removes it', () => {
  assert.deepEqual(nextRange(ids, r('b', 'd'), 'b').range, r('c', 'd'));
  assert.deepEqual(nextRange(ids, r('b', 'd'), 'd').range, r('b', 'c'));
  assert.equal(nextRange(ids, r('c', 'c'), 'c').range, null);
});

test('tap middle trims tail', () => {
  assert.deepEqual(nextRange(ids, r('a', 'e'), 'c').range, r('a', 'c'));
});

test('limit keeps range unchanged', () => {
  const many = Array.from({ length: 25 }, (_, i) => String(i));
  const result = nextRange(many, r('0', '19'), '22');
  assert.deepEqual(result, { range: r('0', '19'), limited: true });
  assert.deepEqual(nextRange(many, null, '3', 20).range, r('3', '3'));
});

test('unknown id ignored', () => {
  assert.deepEqual(nextRange(ids, r('b', 'c'), 'zz'), { range: r('b', 'c'), limited: false });
});

test('idsInRange returns ordered ids and tolerates stale range', () => {
  assert.deepEqual(idsInRange(ids, r('b', 'd')), ['b', 'c', 'd']);
  assert.deepEqual(idsInRange(ids, null), []);
  assert.deepEqual(idsInRange(ids, r('b', 'gone')), []);
});

const line = (id, characterKey, speaker) => ({ id, characterKey, speaker });

test('pickCharacter most lines, tie goes to last speaker', () => {
  const lines = [
    line('1', 'k/mori', '모리'),
    line('2', '', '나'),
    line('3', 'k/haru', '하 륜'),
    line('4', 'k/mori', '모리'),
  ];
  assert.deepEqual(pickCharacter(lines), { characterKey: 'k/mori', name: '모리', lastId: '4' });
  const tie = [line('1', 'k/mori', '모리'), line('2', 'k/haru', '하 륜')];
  assert.deepEqual(pickCharacter(tie), { characterKey: 'k/haru', name: '하 륜', lastId: '2' });
});

test('pickCharacter returns null without character lines', () => {
  assert.equal(pickCharacter([line('1', '', '나'), line('2', '', 'Unknown')]), null);
});
