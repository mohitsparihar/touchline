import test from 'node:test'; import assert from 'node:assert/strict';
import { B, HL } from '../src/sim/const.js'; import { FORMATIONS } from '../src/sim/teams.js'; import { lane } from '../src/sim/body.js'; import { make, I, open, put, give } from './util.js';
const alone = (seed) => { const m = open(make({ seed, people: [{ id: 'a', side: 0 }] })), h = m.people.get('a'), p = m.p[h.idx]; for (const q of m.p) if (q !== p) q.off = true; put(p, -20, 0); give(m, p); return { m, p }; };
test('a sprinting dribbler keeps the ball through any turn when nobody is near', () => {
  for (const deg of [0, 45, 90, 135, 180]) { let lost = 0; for (let s = 1; s <= 40; s++) { const { m, p } = alone(s * 13); let a = 0, gone = 0; for (let i = 0; i < 210; i++) { if (i === 80) a = deg * Math.PI / 180; m.step(new Map([['a', I(B.SPRINT, Math.cos(a), Math.sin(a))]])); if (i > 5 && m.owner !== p.i) gone = 1; } lost += gone; } assert.ok(lost <= 1, `${deg} degrees: lost ${lost} of 40`); }
});
test('a sharp turn at a sprint costs speed', () => { const { m, p } = alone(3); for (let i = 0; i < 80; i++) m.step(new Map([['a', I(B.SPRINT, 1, 0)]])); const v = Math.hypot(p.vx, p.vz); let low = 99; for (let i = 0; i < 40; i++) { m.step(new Map([['a', I(B.SPRINT, -0.7, 0.7)]])); low = Math.min(low, Math.hypot(p.vx, p.vz)); } assert.ok(low < v * 0.6, `${low} of ${v}`); });
test('teams keep their shape instead of crowding the ball', () => {
  let n = 0, c = 0, w = 0, help = 0, hn = 0; const line = { d: 0, m: 0, f: 0 }, ln = { d: 0, m: 0, f: 0 };
  for (const l of [1, 2, 3]) for (let s = 1; s <= 3; s++) { const m = make({ levels: [l, l], seed: s * 77, clubs: [0, 1] }); while (!m.over) { m.step(); m.events.length = 0; if (m.phase !== 'play' || m.n % 6) continue; n++; for (const p of m.p) if (!p.off && Math.hypot(p.x - m.ball.x, p.z - m.ball.z) < 15) c++;
    const T = m.team(0).filter((p) => p.slot && !p.off); w += Math.max(...T.map((p) => p.z)) - Math.min(...T.map((p) => p.z)); for (const p of T) { const f = FORMATIONS[m.sides[0].form][p.slot][1], k = f < -0.5 ? 'd' : f < 0.2 ? 'm' : 'f'; line[k] += p.x * m.dir(0); ln[k]++; }
    const o = m.owner >= 0 ? m.p[m.owner] : null; if (o && o.slot && !m.held && o.held?.t > 0.8) { hn++; if (m.team(o.side).some((q) => q !== o && !q.off && Math.hypot(q.x - o.x, q.z - o.z) < 18 && lane(m, o, q.x, q.z) < 0.35)) help++; } } }
  const L = (k) => line[k] / ln[k]; assert.ok(c / n < 7.6, `within 15 m: ${(c / n).toFixed(1)}`); assert.ok(w / n > 43, `width ${(w / n).toFixed(0)}`); assert.ok(L('m') - L('d') > 9 && L('f') - L('m') > 9, `lines ${L('d').toFixed(0)} ${L('m').toFixed(0)} ${L('f').toFixed(0)}`); /* a floor: nine matches read 82 to 86% depending on the seeds */ assert.ok(help / hn > 0.78, `short pass on ${(help / hn * 100).toFixed(0)}%`);
});
const duel = (seed = 5, aim = 2) => { const m = open(make({ seed, people: [{ id: 'a', side: 0, aim }], levels: [2, 0] })), h = m.people.get('a'), p = m.p[h.idx], o = m.p[20]; put(o, 5, 0, Math.PI); give(m, o); return { m, h, p, o }; };
test('Contain keeps you between the ball and your goal, without a tackle', () => {
  let good = 0; for (let s = 1; s <= 20; s++) { const { m, h, p, o } = duel(s); put(p, 0, 5); m.step(new Map([['a', I()]])); let ok = 0, n = 0; for (let i = 0; i < 100 && m.owner === o.i; i++) { m.step(new Map([['a', I(B.THROUGH)]])); assert.equal(h.idx, p.i); if (i > 50) { n++; const d = Math.hypot(p.x - o.x, p.z - o.z); if (p.x < o.x && d > 0.9 && d < 4) ok++; } } if (!n || ok / n > 0.8) good++; } assert.ok(good >= 17, String(good));
});
test('teammates stand off until you call the press', () => {
  const close = (b) => { let sum = 0, n = 0; for (let s = 1; s <= 16; s++) { const { m, p, o } = duel(s, 1); put(p, 30, 25); put(m.p[2], -3, 3); m.step(new Map([['a', I()]])); let k = 0; for (let i = 0; i < 80 && m.owner === o.i; i++) { m.step(new Map([['a', I(b)]])); let d = 99; for (const q of m.team(0)) if (q !== p && q.slot) d = Math.min(d, Math.hypot(q.x - o.x, q.z - o.z)); k = d; } sum += k; n++; } return sum / n; };
  const off = close(0), on = close(B.SKILL); assert.ok(off > 1.8, `stood ${off.toFixed(1)} m off`); assert.ok(on < off - 0.7, `pressed to ${on.toFixed(1)} m`);
});
test('a forward run always ends, even when friends share a team', () => {
  let worst = 0; for (let s = 1; s <= 3; s++) { const people = [0, 1, 2, 3, 4].map((i) => ({ id: 'h' + i, side: 0 })), m = make({ seed: s * 9, people }), inp = new Map(), on = new Array(22).fill(0);
    for (let k = 0; k < 60 * 200 && !m.over; k++) { if (k % 12 === 0) for (const h of people) inp.set(h.id, I(m.rnd() < 0.35 ? B.PASS : 0, m.rnd() * 2 - 1, m.rnd() * 2 - 1)); m.step(inp); m.events.length = 0; for (const p of m.team(0)) { on[p.i] = p.runT > 0 ? on[p.i] + 1 : 0; worst = Math.max(worst, on[p.i] / 60); if (p.runT > 0) assert.equal(p.who, null, 'only CPU players are sent on runs'); } } }
  assert.ok(worst < 4, `one lasted ${worst.toFixed(1)} s`);
});
