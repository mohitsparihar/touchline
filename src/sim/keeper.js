// Keepers: stand in the way, come out, dive late or early depending on how good they are, then give it to someone.
import { HL, GOAL_W, GOAL_H, BOX_Z, BALL_R, clamp, hyp, lerp } from './const.js';
import { A, start, busy, kick } from './body.js';
const go = (p, x, z, fast, k = 2.2) => { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz), m = Math.min(1, d * k / 3); p.wx = d > 0.08 ? dx / d * m : 0; p.wz = d > 0.08 ? dz / d * m : 0; p.sprint = fast && d > 2; };
export function keeper(m, p, dt) {
  const b = m.ball, s = -m.dir(p.side), gx = s * HL, lv = m.lv(p.side), keep = p.st.keeping, own = m.owner >= 0 ? m.p[m.owner] : null;
  if (m.held && own === p) { p.wx = p.wz = 0; return; }
  const bx = Math.abs(gx - b.x), D = hyp(bx, b.z), toward = b.vx * s;
  // Is it on its way in?
  let shot = null;
  if (!own && toward > 6 && !m.held) {
    for (let i = 1; i < 18; i++) { const a = m.path[i - 1], c = m.path[i]; if ((c.x - p.x) * s >= 0 && (a.x - p.x) * s < 0) { const f = clamp((p.x - a.x) / ((c.x - a.x) || 1), 0, 1); shot = { t: a.t + 0.1 * f - m.pathAge, z: lerp(a.z, c.z, f), y: lerp(a.y, c.y, f) }; break; } }
    if (shot) { const t = bx / toward, gz = b.z + b.vz * t; if (Math.abs(gz) > GOAL_W + 1.6 || shot.y > GOAL_H + 0.7) shot = null; }
  }
  if (shot && (m.shot || toward > 10)) {
    p.see += dt; const rt = (0.42 - keep * 0.0021 - (p.perk === 'cat' ? 0.06 : 0)) / lv.keep;
    if (p.see > rt && !busy(p)) {
      const dz = shot.z - p.z, t = Math.max(0.05, shot.t);
      if (Math.abs(dz) < 0.55 || (Math.abs(dz) / t < 3.5 && t > 0.45)) go(p, p.x, shot.z, false, 9);
      else if (t < 0.62) { start(p, A.DIVE, Math.sign(dz) * (shot.y > 1.2 ? 2 : 1)); const v = Math.min((3 + keep * 0.026) * lv.keep, Math.max(1.5, (Math.abs(dz) - 0.6) / t)); p.vz = Math.sign(dz) * v; p.vx *= 0.2; p.vy = shot.y > 1.2 ? 2.4 : 0.8; }
      else go(p, p.x, shot.z, true, 6);
    } else if (!busy(p)) { p.wx = p.wz = 0; }
    p.face = Math.atan2(b.z - p.z, b.x - p.x); return;
  }
  p.see = 0; if (busy(p)) return;
  const inBox = m.inBox(p.side, b.x, b.z);
  let threat = 9; for (const q of m.p) if (q.side !== p.side && !q.off) threat = Math.min(threat, q.eta);
  if (!own && inBox && p.eta < threat - 0.1 && b.to !== p.i) { go(p, p.ix, p.iz, true, 9); return; }
  let out = 1.1 + clamp((D - 18) * 0.13, 0, 9);
  if (own && own.side !== p.side && D < 20) { let cover = 9; for (const q of m.team(p.side)) if (q !== p && !q.off && (q.x - own.x) * s > -0.5) cover = Math.min(cover, hyp(q.x - own.x, q.z - own.z)); if (cover > 3.5) out = clamp(D * 0.5, 1, 9); if (D < 5) out = D - 0.6; }
  const L = Math.max(1, D), ax = (b.x - gx) / L, az = b.z / L;
  go(p, gx + ax * out + (Math.abs(ax) < 0.15 ? -s * 0.6 : 0), clamp(az * out, -BOX_Z + 4, BOX_Z - 4), out > 4, 3);
  if (Math.abs(p.z) > GOAL_W - 0.3 && D > 12) p.wz = -Math.sign(p.z);
  p.face = Math.atan2(b.z - p.z, b.x - p.x);
}
/** Hands on the ball. */
export function hands(m, p) {
  const b = m.ball; if (m.held || p.off || p.cd > 0 || !m.inBox(p.side, b.x, b.z) || m.phase !== 'play') return;
  const own = m.owner >= 0 ? m.p[m.owner] : null; if (own && own.side === p.side) return;
  const s = -m.dir(p.side), dive = p.act === A.DIVE, dx = Math.abs(b.x - p.x), dz = Math.abs(b.z - p.z), sp = hyp(b.vx, b.vy, b.vz), keep = p.st.keeping / 100 * Math.min(1.1, m.lv(p.side).keep);
  if (dx > 0.62 || dz > (dive ? 1.3 : 0.78) || b.y > (dive ? 2.55 : 2.35) + p.y * 0.4) return;
  if (own) { if (dive || hyp(dx, dz) > 0.75) return; if (m.rnd() > 0.05 + keep * 0.07) return; }
  if (p.act === A.RISE || p.act === A.FALL) return;
  const stretch = dz / 1.3, danger = m.shot && m.shot.side !== p.side && sp > 9;
  const c = 1.03 - Math.max(0, sp - 15) * 0.03 * (1.4 - keep) - (dive ? stretch * (0.7 - keep * 0.42) : 0.02);
  m.touched(p); if (m.phase !== 'play') return;
  if (m.rnd() > c) { p.cd = 0.5; b.vx *= 0.82; b.vy += 0.6; b.vz += m.rnd.gauss() * 1.5; return; }
  if (danger) { m.stats.saves[p.side]++; m.say({ e: 'save', i: p.i, v: sp }); }
  if (sp < 13 + keep * 11 - stretch * 7) { m.held = true; m.owner = p.i; m.heldT = 0; b.vx = b.vy = b.vz = 0; b.to = -1; m.shot = null; if (!dive) start(p, A.CATCH); m.gained(p); return; }
  const w = Math.sign(b.z - p.z || b.vz || 1); p.cd = 0.35; b.to = -1;
  b.vx = -s * (2 + m.rnd() * 4) * (stretch > 0.75 ? -0.35 : 1); b.vz = w * (5 + m.rnd() * 5); b.vy = 1.5 + m.rnd() * 2.5; b.spin = 0; m.shot = null;
}
export function holdBall(m, dt) {
  const p = m.p[m.owner], b = m.ball; m.heldT += dt; b.x = p.x + Math.cos(p.f) * 0.38; b.z = p.z + Math.sin(p.f) * 0.38; b.y = p.act === A.DIVE ? 0.4 : 1.15; b.vx = b.vy = b.vz = 0;
  if (p.act !== A.DIVE && p.act !== A.RISE) p.f = m.dir(p.side) > 0 ? 0 : Math.PI;
  if (p.act === A.DIVE || p.act === A.RISE) return;
  if (m.heldT > (p.who !== null ? 6 : 1.6)) giveOut(m, p);
}
/** The keeper's own choice: an open defender if there is one, otherwise up the pitch. */
export function giveOut(m, p) {
  const d = m.dir(p.side); let best = null, bs = 0.35;
  for (const q of m.team(p.side)) { if (q === p || q.off) continue; const L = hyp(q.x - p.x, q.z - p.z); if (L < 7 || L > 34) continue; let o = 99; for (const r of m.team(1 - p.side)) if (!r.off) o = Math.min(o, hyp(r.x - q.x, r.z - q.z)); const v = Math.min(o, 12) / 12 - L * 0.006; if (o > 5 && v > bs) { bs = v; best = q; } }
  if (best && m.rnd() < 0.75) kick(m, p, { type: 'pass', pow: 0.4, dx: best.x - p.x, dz: best.z - p.z, aim: 2, mate: best });
  else kick(m, p, { type: 'long', pow: 0.7, dx: d, dz: (m.rnd() - 0.5) * 0.9, aim: 2 });
}
