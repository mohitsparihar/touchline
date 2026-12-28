import test from 'node:test'; import assert from 'node:assert/strict';
import { B, wrap } from '../src/sim/const.js'; import { make, I, open, put, give } from './util.js';
const deg = (r) => r * 180 / Math.PI;
/** Freezes a real moment of play, gives the ball to the person, and passes in one direction. Returns who was meant. */
function passFrom(seed, ang, { held = 6, letGo = false, opp = true } = {}) {
  const m = make({ people: [{ id: 'a', side: 0 }], seed }), go = new Map(); for (let i = 0; i < 400 + seed * 37; i++) m.step(go); if (m.phase !== 'play') return null; const h = m.people.get('a'), p = m.p[h.idx]; if (!p.slot || Math.abs(p.z) > 30 || Math.abs(p.x) > 48) return null;
  m.held = false; m.ball.to = -1; m.flag.clear(); for (const q of m.p) { q.kick = null; q.act = 0; if (!opp && q.side) put(q, 50, 33); } p.f = ang; give(m, p); p.cd = 0; for (const o of m.p) if (o.side && Math.hypot(o.x - p.x, o.z - p.z) < 4) put(o, o.x + 8, o.z); m.set = null;
  go.set('a', I(0, Math.cos(ang), Math.sin(ang))); m.step(go); const at = m.p.map((q) => ({ x: q.x, z: q.z })); go.set('a', I(B.PASS, Math.cos(ang), Math.sin(ang))); let to = null; const K = m.kicked.bind(m); m.kicked = (a, q, t) => { if (to === null && a === p) to = q ? q.i : -1; K(a, q, t); };
  for (let i = 0; i < held; i++) m.step(go); go.set('a', letGo ? I() : I(0, Math.cos(ang), Math.sin(ang))); for (let i = 0; i < 40 && to === null; i++) m.step(go); if (to === null || m.phase !== 'play') return null; return { m, p, to, at, go, h };
}
test('a pass is always meant for a teammate, and for the one you point at', () => {
  let n = 0; for (let s = 1; s <= 60; s++) for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4 - Math.PI, r = passFrom(s, ang); if (!r) continue; n++; assert.ok(r.to >= 0, `seed ${s}, ${k}: into empty space`);
    const P = r.at[r.p.i], off = (i) => Math.abs(wrap(Math.atan2(r.at[i].z - P.z, r.at[i].x - P.x) - ang)), far = (i) => Math.hypot(r.at[i].x - P.x, r.at[i].z - P.z); for (let i = 1; i < 11; i++) if (i !== r.p.i && !r.m.p[i].off && far(i) > 4 && far(i) < 30) assert.ok(off(r.to) - off(i) < 0.3, `seed ${s}, ${k}: chose ${r.to} at ${deg(off(r.to)).toFixed(0)} deg, but ${i} was at ${deg(off(i)).toFixed(0)}`); }
  assert.ok(n > 150, String(n));
});
test('the ball reaches the feet of the player it was meant for, even if you keep pushing the stick', () => {
  let ok = 0, n = 0; const miss = []; for (let s = 1; s <= 40; s++) for (let k = 0; k < 8; k++) { const r = passFrom(s, k * Math.PI / 4 - Math.PI, { opp: false }); if (!r || r.to < 0) continue; n++; let got = -1; for (let i = 0; i < 300 && got < 0 && r.m.phase === 'play'; i++) { r.m.step(r.go); if (r.m.owner >= 0 && r.m.owner !== r.p.i) got = r.m.owner; } if (got === r.to) ok++; else miss.push(`${s}/${k}:${got}/${r.to}/${r.m.phase}`); } assert.ok(ok / n > 0.97, `${ok} of ${n}: ${miss.slice(0, 12)}`);
});
test('letting go of the stick before the button still passes where you pointed', () => { let n = 0; for (let s = 1; s <= 30; s++) { const a = passFrom(s, 0.8), b = passFrom(s, 0.8); if (!a || !b) continue; const m = make({ people: [{ id: 'a', side: 0 }], seed: s }); open(m); m.step(new Map()); const h = m.people.get('a'), p = m.p[h.idx], L = m.team(0).filter((q) => q.slot && q !== p); put(p, 0, 0, Math.PI); put(L[0], 14, 10); put(L[1], -14, 0); for (const q of m.p) if (q !== p && q !== L[0] && q !== L[1]) put(q, q.side ? 40 : -45, -30); give(m, p); m.step(new Map([['a', I()]])); const D = 0.62; for (let i = 0; i < 4; i++) m.step(new Map([['a', I(B.PASS, Math.cos(D), Math.sin(D))]])); for (let i = 0; i < 3; i++) m.step(new Map([['a', I(B.PASS)]])); for (let i = 0; i < 30 && m.ball.to < 0; i++) m.step(new Map([['a', I()]])); assert.equal(m.ball.to, L[0].i); n++; } assert.ok(n > 5); });
