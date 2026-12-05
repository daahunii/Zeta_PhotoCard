import test from 'node:test';
import assert from 'node:assert/strict';
import { zoomScale, FIRST_ZOOM_SPIN, MAX_ZOOM } from '../../src/holo/zoom.mjs';
import { PACK_TIMELINE, packPhases } from '../../src/pack/timeline.mjs';

test('zoom fills most of a narrow side panel instead of staying at 1x', () => {
  // 250px card in a 400 x 900 side panel
  const s = zoomScale({ width: 250, height: 349 }, { width: 400, height: 900 });
  assert.ok(s > 1.4 && s <= 1.5, String(s));
});

test('zoom is limited by height on a wide screen and never exceeds the cap', () => {
  assert.ok(zoomScale({ width: 250, height: 349 }, { width: 1600, height: 700 }) < 1.8);
  assert.equal(zoomScale({ width: 100, height: 140 }, { width: 4000, height: 4000 }), MAX_ZOOM);
  assert.equal(zoomScale({ width: 0, height: 0 }, { width: 400, height: 900 }), 1);
});

test('first zoom spins two full turns', () => {
  assert.equal(FIRST_ZOOM_SPIN, 720);
});

test('pack opening runs tear → emerge → drop → flip in order', () => {
  assert.deepEqual(
    PACK_TIMELINE.map((p) => p.phase),
    ['tearing', 'emerging', 'dropping', 'flipping'],
  );
  const phases = packPhases(false);
  assert.deepEqual(
    phases.map((p) => p.phase),
    ['tearing', 'emerging', 'dropping', 'flipping', 'done'],
  );
  // start times increase and the whole show stays under 3.5 s
  for (let i = 1; i < phases.length; i++) assert.ok(phases[i].at > phases[i - 1].at);
  assert.ok(phases.at(-1).at <= 3500);
});

test('reduced motion skips straight to the card', () => {
  assert.deepEqual(packPhases(true), [{ phase: 'done', at: 0 }]);
});

// Chrome rasterizes content inside a 3D (perspective) context at its layout size,
// so a card scaled up by transform turns blurry. The card is laid out at MAX_ZOOM
// times its slot and scaled down at rest; zooming then never upsamples the raster.
test('holo card is laid out at MAX_ZOOM and scaled down at rest, so zoom stays sharp', async () => {
  const fs = await import('node:fs');
  const css = fs.readFileSync('src/holo/holo.css', 'utf8');
  const k = Number(css.match(/--k:\s*([\d.]+)/)?.[1]);
  assert.equal(k, MAX_ZOOM);
  const move = css.match(/\.holo__move\s*\{([^}]*)\}/)[1];
  assert.match(move, /width:\s*calc\(var\(--k\)\s*\*\s*100%\)/);
  assert.match(move, /scale\(calc\(var\(--s\)\s*\/\s*var\(--k\)\)\)/);
});
