import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_TIMEOUT_MS } from '../../server/plan.mjs';
import { IMAGE_TIMEOUT_MS } from '../../server/gemini.mjs';
import { PANEL_TIMEOUT_MS } from '../../src/panel/timeouts.mjs';

test('panel waits longer than the server can take', () => {
  assert.ok(PANEL_TIMEOUT_MS >= PLAN_TIMEOUT_MS + IMAGE_TIMEOUT_MS + 15000, `${PANEL_TIMEOUT_MS}`);
});
