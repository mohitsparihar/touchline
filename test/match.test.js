import test from 'node:test'; import assert from 'node:assert/strict';
import { B, HL, HW } from '../src/sim/const.js'; import { make, I, until, open, put, give, seen, A } from './util.js'; import { kick } from '../src/sim/body.js';
const shootAt = (m, x, z, vx, vz = 0) => { Object.assign(m.ball, { x, z, vx, vz, y: 0.13 }); };
test('a ball over the line is a goal, then the other side kicks off', () => {
  const m = open(make()); put(m.p[11], 40, 20); m.last = 0; m.lastI = 10; m.lastKick = { i: 10, side: 0, t: 0 }; shootAt(m, 50, 1, 20); assert.ok(until(m, () => m.phase === 'goal', 60)); assert.deepEqual(m.score, [1, 0]); assert.equal(m.scorers[0].i, 10); assert.equal(m.scorers[0].own, false);
  assert.ok(until(m, () => m.phase === 'set', 600)); assert.equal(m.set.type, 'kickoff'); assert.equal(m.set.side, 1);
});
test('out of play goes to the right side', () => {
  for (const [last, x, z, vx, vz, type, side] of [[0, 0, 33, 0, 15, 'throwin', 1], [1, 0, -33, 0, -15, 'throwin', 0], [0, 50, 15, 20, 0, 'goalkick', 1], [1, 50, 15, 20, 0, 'corner', 0], [0, -50, 15, -20, 0, 'corner', 1], [1, -50, -15, -20, 0, 'goalkick', 0]]) {
    const m = open(make()); m.last = last; m.lastI = last * 11 + 5; m.lastKick = { i: m.lastI, side: last, t: 9 }; for (const p of m.p) p.cd = 5; shootAt(m, x, z, vx, vz); assert.ok(until(m, () => m.phase === 'set', 200), type); assert.equal(m.set.type, type); assert.equal(m.set.side, side);
  }
});
test('ends swap at half-time and the match finishes on time', () => {
  const m = make({ minutes: 2 }); assert.equal(m.dir(0), 1); assert.ok(until(m, () => m.half === 2, 60 * 200)); assert.equal(m.dir(0), -1); assert.equal(m.set.side, 1 - m.kick1);
  assert.ok(until(m, () => m.over, 60 * 200)); assert.ok(m.played >= 60 && m.played < 66); assert.ok(Math.abs(m.clock - 90) < 1e-6);
});
test('two people never share a footballer, whatever they press', () => {
  for (const seed of [1, 2, 3]) {
    const people = []; for (let i = 0; i < 10; i++) people.push({ id: 'h' + i, side: i % 2 }); const m = make({ people, seed }), inp = new Map(); let n = 0; const r = m.rnd;
    while (!m.over && n++ < 60 * 400) {
      if (n % 9 === 0) for (const h of people) if (r() < 0.5) inp.set(h.id, { mx: r() * 2 - 1, mz: r() * 2 - 1, b: r() < 0.5 ? 1 << Math.floor(r() * 7) : 0, sx: 0, sz: 0 });
      m.step(inp); m.events.length = 0; const used = new Set();
      for (const h of m.people.values()) { if (h.idx < 0) continue; assert.ok(!used.has(h.idx)); used.add(h.idx); assert.equal(m.p[h.idx].who, h.id); assert.equal(m.p[h.idx].side, h.side); assert.ok(!m.p[h.idx].off); }
      for (const p of m.p) { if (p.who !== null) assert.equal(m.people.get(p.who).idx, p.i); assert.ok(Number.isFinite(p.x + p.z + p.f)); } assert.ok(Number.isFinite(m.ball.x + m.ball.y + m.ball.z));
    } assert.ok(m.over);
  }
});
test('a pass goes to the teammate you point at and you become them', () => {
  const m = open(make({ people: [{ id: 'a', side: 0 }] })), h = m.people.get('a'), p = m.p[h.idx], q = m.p[h.idx === 8 ? 7 : 8]; put(p, 0, 0, 0); put(q, 14, -6); give(m, p); m.step(new Map()); const inp = new Map([['a', I(B.PASS, 0.9, -0.4)]]); for (let i = 0; i < 6; i++) m.step(inp); inp.set('a', I(0, 0.9, -0.4)); assert.ok(until(m, () => m.ball.to === q.i, 30, inp)); assert.equal(h.idx, q.i); inp.set('a', I()); assert.ok(until(m, () => m.owner === q.i, 200, inp));
});
test('a button held through a change of possession does nothing until pressed again', () => {
  const m = open(make({ people: [{ id: 'a', side: 0 }] })), h = m.people.get('a'), p = m.p[h.idx], o = m.p[16]; put(p, 0, 0, 0); give(m, p); m.step(new Map()); const inp = new Map([['a', I(B.SHOOT, 1)]]); m.step(inp); m.step(inp); assert.ok(h.ch);
  put(o, 3, 0); give(m, o); m.p[h.idx].act = 0; for (let i = 0; i < 10; i++) m.step(inp); assert.notEqual(p.act, A.TACKLE); assert.equal(h.ch, null); assert.equal(p.kick, null);
  put(m.p[h.idx], 1, 0); put(o, 2, 0); give(m, o); inp.set('a', I()); m.step(inp); inp.set('a', I(B.SHOOT)); m.step(inp); assert.equal(m.p[h.idx].act, A.TACKLE);
});
test('control moves to a CPU teammate who wins the ball', () => {
  const m = open(make({ people: [{ id: 'a', side: 0 }] })), h = m.people.get('a'), q = m.p[h.idx === 3 ? 4 : 3]; put(q, 0, 0); put(m.p[h.idx], 20, 10); m.step(new Map()); assert.ok(until(m, () => h.idx === q.i && m.owner === q.i, 60));
});
test('leaving hands the footballer, and any restart, to the CPU', () => {
  const m = make({ people: [{ id: 'a', side: 0 }, { id: 'b', side: 0 }] }); open(m); m.restart('corner', 0, 52, 33); assert.ok(until(m, () => m.phase === 'set', 200)); const id = m.set.who; assert.ok(id); m.removePerson(id); assert.ok(until(m, () => m.phase === 'play', 200)); assert.equal(m.people.size, 1);
});
test('a keeper can be told where to throw it', () => {
  const m = open(make({ people: [{ id: 'a', side: 0 }] })), g = m.p[0], q = m.p[4]; put(g, -48, 0); put(q, -30, 10); m.held = true; m.owner = 0; m.heldT = 0; m.gained(g); assert.equal(m.people.get('a').idx, 0); m.step(new Map()); const inp = new Map([['a', I(B.PASS, 0.8, 0.5)]]); m.step(inp); m.step(inp); inp.set('a', I(0, 0.8, 0.5)); m.step(inp); assert.equal(m.held, false); assert.equal(m.ball.to, 4); assert.equal(m.people.get('a').idx, 4);
});
