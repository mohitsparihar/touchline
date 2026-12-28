import test from 'node:test'; import assert from 'node:assert/strict'; import { play } from './play.js';
test('evenly matched games have two to five goals and never stall', () => { let g = 0; for (const l of [2, 3, 4]) { const r = play([l, l], 16); assert.equal(r.stuck, 0); g += r.goals / 16; } g /= 3; assert.ok(g >= 2 && g <= 5, `goals ${g}`); });
