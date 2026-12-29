import test from 'node:test'; import assert from 'node:assert/strict';
import { CLUBS, STATS, PERKS, FORMATIONS, STYLES, kitsFor, colourGap, rivalOf, bright } from '../src/sim/teams.js';
test('twelve full clubs with unique footballers', () => {
  assert.equal(CLUBS.length, 12); const n = new Set();
  for (const c of CLUBS) {
    assert.equal(c.squad.length, 18); assert.equal(c.squad.filter((p) => p.pos === 'GK').length, 2); assert.ok(c.stars >= 3 && c.stars <= 5); assert.ok(FORMATIONS[c.form] && STYLES[c.style]);
    for (const p of c.squad) { n.add(p.name); for (const s of STATS) assert.ok(Number.isInteger(p.st[s]) && p.st[s] >= 1 && p.st[s] <= 99); }
    assert.equal(new Set(c.squad.map((p) => p.num)).size, 18);
  }
  assert.equal(n.size, 216);
});
test('every special strength is held by someone', () => { for (const k in PERKS) assert.ok(CLUBS.some((c) => c.squad.some((p) => p.perk === k)), k); });
test('kits never clash, even against yourself', () => { for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) { const [h, w] = kitsFor(a, b); assert.ok(colourGap(h[0], w[0]) > 80, `${CLUBS[a].name} v ${CLUBS[b].name} ${colourGap(h[0], w[0])}`); } });
test('a rival is a different club of similar level', () => { for (let i = 0; i < 12; i++) for (const s of [0, .5, .99]) { const r = rivalOf(i, s); assert.notEqual(r, i); assert.ok(Math.abs(CLUBS[r].stars - CLUBS[i].stars) <= 0.5); } });
test('one side is always light and the other dark, in one plain colour, with a number you can read', () => { for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) { const [h, w] = kitsFor(a, b); assert.ok(Math.abs(bright(h[0]) - bright(w[0])) > 0.33, `${CLUBS[a].name} v ${CLUBS[b].name}`); for (const k of [h, w]) { assert.equal(k[4], 'plain'); assert.equal(k[0], k[2]); assert.ok(Math.abs(bright(k[0]) - bright(k[1])) > 0.3); } } });
