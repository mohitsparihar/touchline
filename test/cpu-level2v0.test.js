import test from 'node:test'; import assert from 'node:assert/strict'; import { play } from './play.js';
test('level 2 beats level 0', () => { const r = play([2, 0], 16); assert.ok(r.pts[0] > r.pts[1] * 2, String(r.pts)); assert.equal(r.stuck, 0); });
