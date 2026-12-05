import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpring, SPRINGS } from '../../src/holo/spring.mjs';

function run(spring, frames, dt) {
  for (let i = 0; i < frames; i++) spring.step(dt);
  return spring.value;
}

test('spring settles at target', () => {
  const s = createSpring({ x: 0 }, SPRINGS.interact);
  s.set({ x: 10 });
  run(s, 600, 16);
  assert.ok(Math.abs(s.value.x - 10) < 0.01);
  assert.equal(s.settled(), true);
});

test('hard set jumps without motion', () => {
  const s = createSpring({ x: 0, y: 0 }, SPRINGS.popover);
  s.set({ x: 5, y: -3 }, { hard: true });
  assert.deepEqual(s.value, { x: 5, y: -3 });
  assert.equal(s.settled(), true);
});

test('frame-rate independent', () => {
  const a = createSpring({ x: 0 }, SPRINGS.interact);
  const b = createSpring({ x: 0 }, SPRINGS.interact);
  a.set({ x: 100 });
  b.set({ x: 100 });
  run(a, 60, 16);
  run(b, 30, 32);
  assert.ok(Math.abs(a.value.x - b.value.x) < 1, `${a.value.x} vs ${b.value.x}`);
});

test('preset values match the design', () => {
  assert.deepEqual(SPRINGS, {
    interact: { stiffness: 0.066, damping: 0.25 },
    popover: { stiffness: 0.033, damping: 0.45 },
    snap: { stiffness: 0.01, damping: 0.06 },
    showcase: { stiffness: 0.02, damping: 0.5 },
  });
});
