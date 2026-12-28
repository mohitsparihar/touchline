import test from 'node:test'; import assert from 'node:assert/strict'; import { play } from './play.js';
test('five-star clubs usually beat three-star ones', () => { const r = play([2, 2], 24, { clubs: [0, 11] }); assert.ok(r.pts[0] > r.pts[1] * 1.3, String(r.pts)); assert.ok(r.pts[1] > 0, 'but not always'); });
