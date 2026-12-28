import test from 'node:test'; import assert from 'node:assert/strict';
import { B, HL, SPOT_X } from '../src/sim/const.js'; import { CLUBS } from '../src/sim/teams.js'; import { make, I, until, open, put, give, seen, A } from './util.js'; import { kick } from '../src/sim/body.js';
const passTo = (m, p, q) => kick(m, p, { type: 'pass', pow: 0.4, dx: q.x - p.x, dz: q.z - p.z, aim: 2, mate: q });
const scene = (o, qx, defX = 20, phase) => { const m = open(make(o)); for (const p of m.p) if (p.side === 1 && p.slot) p.x = Math.min(p.x, defX), p.z = -28; put(m.p[12], defX, -28); const p = m.p[7], q = m.p[10]; put(p, 5, 0); put(q, qx, 0); give(m, p); m.refLines(); if (phase) { m.phase = 'set'; m.set = { type: phase, side: 0, who: null }; } passTo(m, p, q); return [m, q]; };
test('offside is given when it should be', () => {
  let [m, q] = scene({}, 30); assert.ok(until(m, () => seen(m, 'offside'), 240)); assert.ok(until(m, () => m.phase === 'set', 240)); assert.equal(m.set.type, 'freekick'); assert.equal(m.set.side, 1); assert.equal(m.set.indirect, true);
});
test('offside is not given when level, in your own half, from restarts, or under friendly rules', () => {
  for (const [o, x, def, ph] of [[{}, 20, 20], [{}, 15, 20], [{}, 30, 20, 'throwin'], [{}, 30, 20, 'corner'], [{}, 30, 20, 'goalkick'], [{ rules: 1 }, 30, 20], [{ rules: 2 }, 30, 20]]) { const [m, q] = scene(o, x, def, ph); until(m, () => m.owner === q.i, 200); assert.ok(!seen(m, 'offside'), JSON.stringify([o, x, ph])); }
  const m = open(make()); for (const p of m.p) if (p.side === 1 && p.slot) put(p, -45, 28); put(m.p[7], -30, 0); put(m.p[10], -10, 0); give(m, m.p[7]); m.refLines(); passTo(m, m.p[7], m.p[10]); assert.equal(m.flag.size, 0);
});
const hack = (o, x, sev, z = 10) => { const m = open(make(o)), q = m.p[10], p = m.p[13]; for (const t of m.p) t.eta = t.side ? 1 : 3; put(q, x, z); put(p, x - 1, z); give(m, q); for (const t of m.p) if (t.side === 1 && t.slot && t !== p) put(t, 48, 20); m.foul(p, q, sev); return [m, p, q]; };
test('a foul is a free kick to the other side, and worse ones are booked', () => {
  let [m, p] = hack({}, 0, 0.5); assert.ok(until(m, () => m.phase === 'set', 200)); assert.equal(m.set.type, 'freekick'); assert.equal(m.set.side, 0); assert.equal(p.yel, 0);
  [m, p] = hack({}, 0, 0.8); assert.equal(p.yel, 1); assert.equal(p.off, false); [m, p] = hack({}, 0, 1.1); assert.equal(p.off, true);
});
test('two yellows make a red and the side plays on short', () => { const m = make(), p = m.p[13]; m.card(p, 1); assert.equal(p.off, false); m.card(p, 1); assert.equal(p.off, true); assert.equal(m.team(1).filter((q) => !q.off).length, 10); assert.ok(until(m, () => m.over, 60 * 400)); });
test('a sent-off keeper is replaced and a forward makes way', () => { const m = make(), g = m.p[11]; m.card(g, 2); assert.equal(g.off, false); assert.equal(CLUBS[5].squad[g.rid].pos, 'GK'); assert.equal(m.team(1).filter((q) => q.off).length, 1); });
test('a foul in the box is a penalty', () => { const [m] = hack({}, 44, 0.5, 2); assert.ok(seen(m, 'penalty')); assert.ok(until(m, () => m.phase === 'set', 200)); assert.equal(m.set.type, 'penalty'); assert.equal(m.set.x, SPOT_X); });
test('advantage plays on, and comes back if it is lost', () => {
  const set = () => { const m = open(make()), q = m.p[10], p = m.p[13], n = m.p[9]; put(q, 0, 0); put(p, -1, 0); put(n, 2, 1); for (const t of m.p) t.eta = 5; n.eta = 0.2; give(m, q); m.foul(p, q, 0.4); return [m, n]; };
  let [m] = set(); assert.ok(m.adv); assert.equal(m.phase, 'play'); m.gained(m.p[15]); assert.ok(until(m, () => m.phase === 'set', 200)); assert.equal(m.set.type, 'freekick'); assert.equal(m.set.side, 0);
  [m] = set(); m.adv.t = 0.01; until(m, () => !m.adv, 5); assert.equal(m.phase, 'play'); assert.equal(m.adv, null);
});
test('friendly rules have no cards, and no referee means no fouls', () => { let [m, p] = hack({ rules: 1 }, 0, 1.2); assert.equal(p.off, false); assert.equal(m.phase, 'out'); [m, p] = hack({ rules: 2 }, 0, 1.2); assert.equal(m.phase, 'play'); });
test('a slide from behind can fell a man; reaching the ball first is clean', () => {
  let fouls = 0; for (let s = 1; s < 12; s++) { const m = open(make({ seed: s })), q = m.p[10], p = m.p[13]; put(q, 0, 0, 0); q.vx = 6; q.wx = 1; put(p, -1.6, 0, 0); m.owner = q.i; m.ball.x = 0.6; p.act = A.SLIDE; p.at = 0; p.vx = 9.5; p.did = false; until(m, () => seen(m, 'foul') || seen(m, 'tackle'), 40); if (seen(m, 'foul')) fouls++; } assert.ok(fouls > 6, String(fouls));
  let clean = 0; for (let s = 1; s < 12; s++) { const m = open(make({ seed: s })), q = m.p[10], p = m.p[13]; put(q, 0, 0, 0); put(p, 2.2, 0, Math.PI); m.owner = q.i; m.ball.x = 0.6; p.act = A.SLIDE; p.at = 0; p.vx = -8.5; p.did = false; until(m, () => seen(m, 'foul') || seen(m, 'tackle') || p.did, 40); if (!seen(m, 'foul')) clean++; } assert.ok(clean > 9, String(clean));
});
test('an idle person has their restart taken after six seconds', () => { const m = open(make({ people: [{ id: 'a', side: 0 }] })); m.restart('throwin', 0, 0, 34); until(m, () => m.phase === 'set', 200); let n = 0; while (m.phase === 'set' && n < 900) { m.step(new Map()); n++; } assert.ok(n > 340 && n < 380, String(n)); });
test('corners and penalties rotate through the people on a side', () => {
  const m = open(make({ people: [{ id: 'a', side: 0 }, { id: 'b', side: 0 }, { id: 'c', side: 0 }] })), who = []; for (let i = 0; i < 6; i++) { m.phase = 'play'; m.restart('corner', 0, 52, 33); until(m, () => m.phase === 'set', 200); who.push(m.set.who); } assert.equal(new Set(who.slice(0, 3)).size, 3); assert.deepEqual(who.slice(0, 3), who.slice(3));
  m.phase = 'play'; m.restart('penalty', 0, 41.5, 0, { who: 'b' }); until(m, () => m.phase === 'set', 200); assert.equal(m.set.who, 'b');
});
test('shoot-outs end with a winner, and only when it is decided', () => {
  const wins = [0, 0]; for (let s = 1; s <= 25; s++) { const m = make({ seed: s, mustWin: true, minutes: 2 }); open(m); m.half = 2; m.played = 59.9; m.score = [1, 1]; m.ball.x = 0; assert.ok(until(m, () => m.over, 60 * 300), 'finishes'); const S = m.shoot; assert.ok(S, 'shoot-out'); assert.ok(S.win >= 0); wins[S.win]++; assert.notEqual(S.s[0], S.s[1]); assert.ok(Math.abs(S.n[0] - S.n[1]) <= 1); if (S.n[0] > 5 || S.n[1] > 5) assert.equal(S.n[0], S.n[1]); assert.ok(S.s[0] + S.s[1] > 0); } assert.ok(wins[0] && wins[1]);
});
test('a draw stands unless someone must win', () => { const m = make({ minutes: 2 }); open(m); m.half = 2; m.played = 59.9; assert.ok(until(m, () => m.over, 60 * 20)); assert.equal(m.shoot, null); assert.equal(m.winner, -1); });
test('team sheet changes wait for a break', () => {
  const m = open(make()); m.change(0, { subs: [[9, 17]], form: '3-5-2', style: 'attack' }); m.step(); assert.equal(m.p[9].rid, 9); m.restart('throwin', 1, 0, 34); until(m, () => m.phase === 'set', 200); assert.equal(m.p[9].rid, 17); assert.equal(m.sides[0].form, '3-5-2'); assert.equal(m.sides[0].used, 1);
  m.change(0, { subs: [[9, 99], [55, 3], 'x', [1]], form: 'nope', style: '__proto__' }); m.phase = 'play'; m.restart('throwin', 1, 0, 34); until(m, () => m.phase === 'set', 200); assert.equal(m.sides[0].form, '3-5-2'); assert.equal(m.sides[0].used, 1);
});
test('whoever faced a penalty gets an outfield player back', () => {
  for (let s = 1; s < 8; s++) { const m = open(make({ seed: s, people: [{ id: 'a', side: 1 }, { id: 'b', side: 1 }] })); m.restart('penalty', 0, 41.5, 0); until(m, () => m.phase === 'set', 200); const h = m.people.get(m.set.kwho); assert.equal(h.idx, 11); let stuck = 0; for (let i = 0; i < 1500; i++) { m.step(); if (h.idx === 11 && m.phase === 'play' && !(m.held && m.owner === 11)) stuck++; else if (m.phase === 'play') stuck = 0; assert.ok(stuck < 100, `still the keeper after ${stuck} steps`); } }
});
