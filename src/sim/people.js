// Turns one person's stick and buttons into football, and decides which footballer each person controls.
import { B, DT, HL, HW, clamp, hyp, wrap } from './const.js';
import { A, busy, chooseMate, kick, tackle, slide, trick, turn } from './body.js';
import { behindView, moveAim, takeRestart } from './setpiece.js';
/** Button, kind of kick, seconds to fill the meter. */
export const ACTS = [[B.PASS, 'pass', 0.75], [B.SHOOT, 'shoot', 0.85], [B.THROUGH, 'through', 0.75], [B.LONG, 'long', 0.85]];
export const newPerson = (o) => ({ id: o.id, side: o.side, name: o.name || 'Player', aim: o.aim ?? 2, idx: -1, in: { mx: 0, mz: 0, b: 0, sx: 0, sz: 0 }, prev: 0, mask: 0, ctx: '', ch: null, run: 0, sk: false, recent: [], auto: 0, lx: 0, lz: 0, lt: 9, meet: null });

export function assign(m, h, i) {
  if (h.idx === i || i < 0) return; const p = m.p[i], old = h.idx >= 0 ? m.p[h.idx] : null, other = p.who !== null ? m.people.get(p.who) : null;
  if (old) { old.who = null; old.brace = false; }
  if (other && other !== h) { other.idx = -1; p.who = null; if (old && !old.off) { other.idx = old.i; old.who = other.id; } }
  h.meet = null; h.idx = i; p.who = h.id; p.brace = false; p.runT = 0; h.run = 0; h.ch = null; if (!(p.kick && p.kick.person)) p.kick = null;
}
/** The best footballer nobody has: near the ball, and preferably between it and our goal. */
export function bestFree(m, h, skip) {
  const b = m.ball, d = m.dir(h.side); let best = -1, bs = 1e9;
  for (const p of m.team(h.side)) { if (p.off || !p.slot || (p.who !== null && p.who !== h.id) || (skip && skip.includes(p.i))) continue; const s = Math.min(p.eta, 5) * 6 + hyp(b.x - p.x, b.z - p.z) * 0.5 + ((p.x - b.x) * d > 1 ? 5 : 0) + (p.act === A.FALL || p.act === A.SLIDE ? 6 : 0); if (s < bs) { bs = s; best = p.i; } }
  return best;
}
export const nearestPerson = (m, side, i, skip) => { let r = null, bd = 1e9; const p = m.p[i]; for (const h of m.people.values()) { if (h.side !== side || h === skip) continue; if (h.idx >= 0 && h.idx === m.owner && h.idx !== i) continue; const q = h.idx >= 0 ? m.p[h.idx] : null, d = q ? hyp(q.x - p.x, q.z - p.z) : 0; if (d < bd) { bd = d; r = h; } } return r; };

export function person(m, h, dt) {
  const inp = h.in; let p = m.p[h.idx];
  if (!p || p.off) { h.idx = -1; const i = bestFree(m, h); if (i < 0) return; assign(m, h, i); p = m.p[i]; }
  const bits = inp.b | 0, setMine = m.phase === 'set' && m.set.who === h.id, b = m.ball;
  const own = m.owner >= 0 ? m.p[m.owner] : null;
  const ctx = setMine ? 'set' : m.phase !== 'play' ? 'wait' : own === p || (!own && b.to === p.i) || (p.kick && p.kick.person && own?.side !== 1 - p.side) ? 'ball' : (own ? own.side === p.side : b.to >= 0 && m.p[b.to].side === p.side) ? 'mate' : 'none';
  if (ctx !== h.ctx) { if (!(h.ctx === 'ball' && ctx === 'ball')) { h.mask |= bits & ~B.SPRINT; h.ch = null; } h.ctx = ctx; }
  h.mask &= bits; const now = bits & ~h.mask, down = now & ~h.prev, up = ~now & h.prev; h.prev = now;
  let mx = clamp(+inp.mx || 0, -1, 1), mz = clamp(+inp.mz || 0, -1, 1); const mag = hyp(mx, mz); if (mag > 0.3) { h.lx = mx; h.lz = mz; h.lt = 0; } else h.lt += dt;
  // Thumbs often leave the stick a moment before the button: remember where it last pointed.
  const aimed = () => (mag > 0.3 || h.lt > 0.45 ? [mx, mz] : [h.lx, h.lz]);
  const sk = hyp(inp.sx || 0, inp.sz || 0) > 0.55, skDown = sk && !h.sk; h.sk = sk;
  if (h.auto > 0) h.auto -= dt; if (h.swT > 0) h.swT -= dt; else h.recent.length = 0;

  const charge = (list) => { // press starts it, release (or a full bar) lets go
    for (const [bit, type, cap] of list) {
      if (down & bit && !h.ch) h.ch = { bit, type, cap, t: 0 };
      if (h.ch && h.ch.bit === bit) { h.ch.t += dt; if (m.n % 3 === 0 || h.ch.to === undefined) { const [ax, az] = aimed(), on = hyp(ax, az) > 0.2, q = h.ch.type === 'shoot' || h.aim < 1 || ctx === 'set' ? null : chooseMate(m, p, on ? ax : Math.cos(p.f), on ? az : Math.sin(p.f), h.ch.type, clamp(h.ch.t / h.ch.cap, 0, 1), h.aim); h.ch.to = q ? q.i : -1; } if (up & bit || h.ch.t >= cap + 0.12) { const c = h.ch; h.ch = null; if (!(up & bit)) h.mask |= bit; h.prev = bits & ~h.mask; return { type: c.type, pow: clamp(c.t / c.cap, 0, 1) }; } }
    }
    return null;
  };

  if (ctx === 'set') {
    if (m.set.run) { h.ch = null; return; }
    p.wx = p.wz = 0; if (now || mag > 0.3) m.set.idle = Math.max(0, m.set.idle - dt * (h.ch ? 1 : 0.6));
    moveAim(m, mx, mz, dt); const k = charge(ACTS); if (k) takeRestart(m, p, k, ...aimed(), h.aim); return;
  }
  if (m.phase === 'set' && behindView(m)) { h.ch = null; return; }
  if (m.held && own === p) { // the keeper has it in his hands
    p.wx = p.wz = 0; if (mag > 0.3) p.f = turn(p.f, Math.atan2(mz, mx), 6 * dt); const k = charge(ACTS);
    if (k && p.act !== A.DIVE && p.act !== A.RISE) { const [ax, az] = aimed(), on = hyp(ax, az) > 0.3, fx = on ? ax : m.dir(p.side), fz = on ? az : 0; kick(m, p, { ...k, type: k.type === 'pass' || k.type === 'through' ? 'pass' : 'long', dx: fx, dz: fz, aim: h.aim }); } return;
  }
  p.sprint = !!(now & B.SPRINT); p.wx = mx; p.wz = mz; p.brace = false;
  if (ctx === 'wait') { h.ch = null; return; }
  if (ctx === 'ball') {
    if (own === p && (down & B.SKILL || skDown)) trick(m, p, skDown ? inp.sx : mx, skDown ? inp.sz : mz);
    const k = charge(ACTS); if (k) { const [ax, az] = aimed(); p.kick = { ...k, dx: ax, dz: az, aim: h.aim, t: 1.1, first: own !== p, person: true }; }
    if (own !== p) receive(h, p, mx, mz, mag); else h.meet = null;
    return;
  }
  h.ch = null;
  const swap = () => { h.recent.push(h.idx); h.swT = 1; let i = bestFree(m, h, h.recent); if (i < 0) { h.recent = [h.idx]; i = bestFree(m, h, h.recent); } if (i >= 0) assign(m, h, i); };
  if (ctx === 'mate') {
    if (down & B.PASS || down & B.THROUGH) { p.call = 1.4; p.callT = down & B.THROUGH ? 1 : 0; m.say({ e: 'call', i: p.i }); }
    if (down & B.LONG) h.run = 2.6;
    if (down & (B.SHOOT | B.SWITCH)) return swap();
    if (h.run > 0) { h.run -= dt; if (mag < 0.3) { const d = m.dir(p.side), lim = m.rules === 0 && own ? m.lines[p.side] - 0.7 : HL - 6; p.wx = p.x * d < lim ? d : 0; p.wz = clamp(-p.z * 0.02, -0.3, 0.3); p.sprint = true; } else h.run = 0; }
    return;
  }
  if (down & (B.PASS | B.SWITCH)) return swap();
  if (down & B.SHOOT) tackle(m, p); if (down & B.LONG) slide(m, p, mx, mz);
  if (now & B.SKILL || sk) m.help[p.side] = 0.3;
  if (now & B.THROUGH) { p.brace = true; if (own) contain(m, p, own, mx, mz, mag); else { p.sprint = false; p.wx *= 0.72; p.wz *= 0.72; } p.face = Math.atan2(b.z - p.z, b.x - p.x); }
  if (!own && m.chase[p.side] === p.i) meet(p, mx, mz, mag, h.aim);
  // Full help: when the ball leaves your man far behind and you are not steering, move you to someone useful.
  if (h.aim === 2 && h.auto <= 0 && hyp(b.x - p.x, b.z - p.z) > 20 && p.eta > 1.6 && mag < 0.25) { h.auto = 1.2; const i = bestFree(m, h); if (i >= 0) assign(m, h, i); }
}
/** Shadow the carrier: stay two metres goal-side of him. The stick leans you to one side or in closer. */
function contain(m, p, own, mx, mz, mag) {
  const gx = -m.dir(p.side) * HL - own.x, gz = -own.z, L = hyp(gx, gz) || 1, k = mag > 0.3 ? 1.2 : 0, tx = own.x + own.vx * 0.22 + gx / L * 2.1 + mx * k, tz = own.z + own.vz * 0.22 + gz / L * 2.1 + mz * k, dx = tx - p.x, dz = tz - p.z, d = hyp(dx, dz), s = Math.min(1, d / 1.1);
  p.wx = d > 0.15 ? dx / d * s : 0; p.wz = d > 0.15 ? dz / d * s : 0; p.sprint = d > 2.5;
}
/** A pass is coming to you. The stick is usually still pushed the way you passed, which is away from the ball, so he comes to meet it until you push somewhere new. */
function receive(h, p, mx, mz, mag) {
  if (h.aim < 1) return; if (!h.meet || h.meet.i !== p.i) h.meet = { i: p.i, a: mag > 0.25 ? Math.atan2(mz, mx) : null, own: false };
  const M = h.meet; if (mag < 0.25) M.a = null; else if (M.a === null || Math.abs(wrap(Math.atan2(mz, mx) - M.a)) > 0.7) M.own = true;
  if (!M.own) return meet(p, 0, 0, 0, h.aim); if (h.aim < 2) return meet(p, mx, mz, mag, h.aim);
  const dx = p.ix - p.x, dz = p.iz - p.z, d = hyp(dx, dz); if (d > 0.6) { p.wx = mx * 0.4 + dx / d * mag * 0.6; p.wz = mz * 0.4 + dz / d * mag * 0.6; }
}
/** Bends a run towards the spot where the ball will be, so receiving a pass does not need perfect steering. */
function meet(p, mx, mz, mag, aim) {
  if (aim < 1) return; const dx = p.ix - p.x, dz = p.iz - p.z, d = hyp(dx, dz); if (d < 0.3) { if (mag < 0.25) p.wx = p.wz = 0; return; }
  if (mag < 0.25) { const s = Math.min(1, d); p.wx = dx / d * s; p.wz = dz / d * s; p.sprint = d > 3; return; }
  if (aim === 2 && Math.abs(wrap(Math.atan2(dz, dx) - Math.atan2(mz, mx))) < 1.2 && d > 0.6) { p.wx = mx * 0.25 + dx / d * mag * 0.75; p.wz = mz * 0.25 + dz / d * mag * 0.75; }
}
