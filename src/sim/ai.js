// The thinking for everyone without a person: team shape, runs, marking, pressing, and what to do on the ball.
import { HL, HW, GOAL_W, clamp, hyp, wrap } from './const.js';
import { FORMATIONS, STYLES } from './teams.js';
import { A, busy, kick, lane, tackle, slide, trick, topSpeed } from './body.js';
// react: seconds between decisions. noise: how often it picks badly. err: how wild its kicks are. effort: how much of its own top speed it bothers to use.
export const LV = [
  { react: 0.85, noise: 0.34, err: 2.3, press: 0.45, effort: 0.8, tackle: 0.22, thr: 0.1, skill: 0, run: 0.12, mark: 0.25, keep: 0.68 },
  { react: 0.55, noise: 0.19, err: 1.6, press: 0.66, effort: 0.88, tackle: 0.32, thr: 0.3, skill: 0.05, run: 0.3, mark: 0.5, keep: 0.84 },
  { react: 0.34, noise: 0.09, err: 1.1, press: 0.92, effort: 0.96, tackle: 0.7, thr: 0.6, skill: 0.14, run: 0.6, mark: 0.78, keep: 1 },
  { react: 0.2, noise: 0.04, err: 0.8, press: 1.08, effort: 1, tackle: 1.2, thr: 0.85, skill: 0.3, run: 0.85, mark: 0.93, keep: 1.08 },
  { react: 0.07, noise: 0.008, err: 0.48, press: 1.3, effort: 1, tackle: 2.4, thr: 1, skill: 0.4, run: 1, mark: 1, keep: 1.17 },
];
const steer = (p, x, z, sprint, eff = 1) => { const dx = x - p.x, dz = z - p.z, d = hyp(dx, dz); if (d < 0.35) { p.wx = p.wz = 0; p.sprint = false; return; } const m = Math.min(1, d / 1.6) * eff; p.wx = dx / d * m; p.wz = dz / d * m; p.sprint = sprint; };
const openAt = (m, side, x, z) => { let d = 30; for (const o of m.team(1 - side)) if (!o.off) d = Math.min(d, hyp(o.x - x, o.z - z)); return d; };
/** What the ball is worth at (x, z): steadily more up the pitch, sharply more near goal. */
const threat = (m, side, x, z) => { const d = m.dir(side); return 0.85 * (x * d + HL) / (2 * HL) + 0.75 * Math.exp(-hyp(d * HL - x, z * 0.9) / 15); };

/** Refreshes one side's plan: who chases, who covers, and where each slot belongs right now. */
export function plan(m, side) {
  const b = m.ball, d = m.dir(side), T = m.team(side), lv = m.lv(side), st = STYLES[m.sides[side].style], F = FORMATIONS[m.sides[side].form];
  const own = m.owner >= 0 ? m.p[m.owner] : null, hasIt = own ? own.side === side : (b.to >= 0 ? m.p[b.to].side === side : m.last === side), rb = b.x * d, line = m.lines[side];
  const c = clamp(rb * 0.62 + (hasIt ? 14 : -9) + st.line, -32, 34), spread = hasIt ? 37 : 26, wide = hasIt ? 1 : 0.8, pull = hasIt ? 0.04 : 0.2;
  const wingBall = hasIt && rb > 26 && Math.abs(b.z) > 13;
  // Chasers: quickest first. People count, so a CPU teammate does not run into them.
  const q = T.filter((p) => !p.off && p.slot).sort((a, e) => a.eta - e.eta);
  m.chase[side] = q[0] ? q[0].i : -1; m.cover[side] = q[1] ? q[1].i : -1; m.press[side] = (q.find((p) => p.who === null) || { i: -1 }).i;
  // One teammate always offers a short pass. He keeps the job while he is still the handy one.
  let sup = null, sd = 99; if (own && hasIt && own.slot) for (const p of T) { if (p === own || p.off || !p.slot || p.who !== null || p.runT > 0) continue; const D = hyp(p.x - own.x, p.z - own.z) - (m.sup[side] === p.i ? 5 : 0); if (D < sd) { sd = D; sup = p; } } m.sup[side] = sup ? sup.i : -1;
  const taken = new Set();
  for (const p of T) {
    if (p.off || !p.slot) continue; const f = F[p.slot];
    let x = c + f[1] * spread + (f[1] > 0.2 && !hasIt ? -3 : 0), z = clamp(f[2] * HW * wide * d + b.z * pull, -HW + 1.5, HW - 1.5), fast = false;
    x = clamp(x, -HL + 5, HL - 6);
    if (p === sup) {
      let bs = -99, bx = p.x, bz = p.z; for (let k = 0; k < 10; k++) { const a = k * 0.628, ex = own.x + Math.cos(a) * 10.5, ez = own.z + Math.sin(a) * 10.5; if (Math.abs(ex) > HL - 3 || Math.abs(ez) > HW - 2) continue; const s = Math.min(openAt(m, side, ex, ez), 7) * 0.13 - Math.min(2, lane(m, own, ex, ez)) * 0.8 + Math.cos(a) * d * 0.12 - hyp(ex - p.x, ez - p.z) * 0.07 - (m.rules === 0 && ex * d > Math.max(line, rb, 0) ? 1 : 0); if (s > bs) { bs = s; bx = ex; bz = ez; } }
      x = bx * d; z = bz;
    } else if (hasIt) {
      if (p.runT > 0) { x = Math.min(HL - 5, p.x * d + 14); z = p.runZ; fast = true; }
      else {
        if (wingBall && f[1] > -0.2) { const n = p.slot % 3; x = f[1] > 0.05 ? HL - 7 - n * 2.5 : HL - 19; z = f[1] > 0.05 ? -Math.sign(b.z) * (n * 3.2 - 2.5) : z * 0.5; fast = true; }
        // Shuffle to somewhere the ball could actually reach.
        let bx = x, bz = z, bs = -9; for (let k = 0; k < 5; k++) { const ex = x + (k ? (m.rnd() - 0.5) * 11 : 0), ez = clamp(z + (k ? (m.rnd() - 0.5) * 11 : 0), -HW + 1, HW - 1), s = Math.min(openAt(m, side, ex * d, ez), 9) * 0.12 - (own ? lane(m, own, ex * d, ez) * 0.5 : 0) - hyp(ex - x, ez - z) * 0.035 - hyp(ex * d - p.x, ez - p.z) * 0.02; if (s > bs) { bs = s; bx = ex; bz = ez; } } x = bx; z = bz;
        if (m.rules === 0) x = Math.min(x, Math.max(line - 0.8, rb - 0.5, 0));
        if (own && own !== p && f[1] > -0.2 && p.x * d > line - 9 && p.x * d < line + 0.3 && rb < line + 2 && rb > line - 34 && m.runs(side) < 2 && m.rnd() < lv.run * 0.3) { p.runT = 1.9; p.runZ = clamp(p.z * 0.75 + (m.rnd() - 0.5) * 10, -HW + 3, HW - 3); }
      }
    } else if (f[1] < 0.25 && lv.mark > 0) {
      let mk = null, md = 11; for (const o of m.team(1 - side)) { if (o.off || !o.slot || taken.has(o.i) || o === own) continue; const D = hyp(o.x * d - x, o.z - z) - (o.x * d < x ? 2 : 0); if (D < md) { md = D; mk = o; } }
      if (mk) { taken.add(mk.i); const gx = -HL - mk.x * d, gz = -mk.z, L = hyp(gx, gz) || 1, w = lv.mark * (p.x * d < -22 || f[1] < -0.5 ? 0.75 : 0.35), k = clamp(L * 0.09, 0.9, 3.2); x += (mk.x * d + gx / L * k - x) * w; z += (mk.z + gz / L * k - z) * w; }
      if (f[1] < -0.5) x = Math.max(x, Math.min(m.dline[side], rb - 1)); // hold the line together
    }
    p.tx = x * d; p.tz = z; p.rush = fast || hyp(p.tx - p.x, p.tz - p.z) > (p === sup ? 6 : hasIt ? 13 : 14);
  }
}

export function think(m, p, dt) {
  const b = m.ball, own = m.owner >= 0 ? m.p[m.owner] : null, lv = m.lv(p.side), d = m.dir(p.side);
  p.brace = false; if (p.runT > 0) p.runT -= dt;
  if (busy(p)) { return; }
  if (own === p) return onBall(m, p, dt, lv, d);
  p.held = null;
  if (p.fool > 0) { p.wx *= 0.9; p.wz *= 0.9; p.sprint = false; return; }
  const mine = b.to === p.i;
  if (!own) { // loose ball: the best placed goes, and the intended receiver always goes
    if (mine || (m.chase[p.side] === p.i && !(b.to >= 0 && m.p[b.to].side === p.side && m.p[b.to].eta < 4))) {
      steer(p, p.ix, p.iz, hyp(p.ix - p.x, p.iz - p.z) > 2.5, mine ? 1 : lv.effort);
      if (!p.kick && hyp(b.x - p.x, b.z - p.z) < 5 && b.y > 0.9 || b.y > 1.2 && mine) airborne(m, p, d, lv); return;
    }
  } else if (own.side !== p.side) {
    const D = hyp(own.x - p.x, own.z - p.z), gx = -d * HL - own.x, gz = -own.z, L = hyp(gx, gz) || 1, zone = L < 34;
    const pressDist = 24 * lv.press * STYLES[m.sides[p.side].style].press;
    // Beside people, CPU players hold the carrier up and leave the winning of it to them, unless called or close to goal.
    const help = m.help[p.side] > 0, soft = !help && L > 17 && m.hasPeople(p.side);
    if ((help ? m.press[p.side] : m.chase[p.side]) === p.i && !m.held && (D < pressDist || zone || help)) {
      const gap = soft ? 2.8 : D < 3.5 && lv.press < 0.6 ? 1.7 : 0.35, k = clamp(D * 0.1, 0, 0.8);
      steer(p, own.x + own.vx * k + gx / L * gap, own.z + own.vz * k + gz / L * gap, D > 2 && lv.effort > 0.85 || D > 7, lv.effort);
      const bd = hyp(b.x - p.x, b.z - p.z), front = Math.cos(wrap(Math.atan2(p.z - own.z, p.x - own.x) - own.f)) > -0.35;
      if (bd < 1.35 && p.tcd <= 0 && front && m.rnd() < lv.tackle * dt * (soft ? 0.4 : 1.6)) tackle(m, p);
      else if (!soft && bd < 2.3 && bd > 1.2 && p.tcd <= 0 && front && p.yel === 0 && !m.inBox(p.side, b.x, b.z) && m.rnd() < lv.tackle * dt * 0.3) slide(m, p, 0, 0);
      return;
    }
    if (m.cover[p.side] === p.i && zone && lv.press > 0.6) { steer(p, own.x + gx / L * Math.min(5, L * 0.35), own.z + gz / L * Math.min(5, L * 0.35), D > 6, lv.effort); return; }
  }
  steer(p, p.tx, p.tz, p.rush, p.rush ? lv.effort : (own ? own.side !== p.side ? 0.66 : m.sup[p.side] === p.i ? 0.9 : 0.72 : 0.8) * lv.effort);
  if (hyp(p.tx - p.x, p.tz - p.z) < 1) p.face = Math.atan2(b.z - p.z, b.x - p.x);
}
function airborne(m, p, d, lv) { // decide early what to do with a high ball
  const G = hyp(d * HL - p.x, p.z); if (hyp(m.ball.x - p.x, m.ball.z - p.z) > 3.2 || m.rnd() > 0.25) return;
  if (G < 15) p.kick = { type: 'shoot', pow: 0.35, dx: d, dz: (m.rnd() - 0.5) * 2, aim: 2, first: true, t: 0.7 };
  else if (hyp(-d * HL - p.x, p.z) < 26) p.kick = { type: 'long', pow: 0.5, dx: d, dz: p.z > 0 ? 0.5 : -0.5, aim: 0, first: true, t: 0.7 };
}
function onBall(m, p, dt, lv, d) {
  const b = m.ball; p.dt = (p.dt || 0) - dt;
  if (p.kick) return;
  if (!p.held) { p.held = { t: 0, x: d, z: 0 }; p.dt = lv.react * (0.35 + m.rnd() * 0.5); }
  p.held.t += dt;
  // keep running where we decided, but not off the pitch or into someone
  let wx = p.held.x, wz = p.held.z;
  if (Math.abs(p.z) > HW - 2.2 && wz * p.z > 0) wz = -Math.sign(p.z) * 0.25; if (p.x * d > HL - 3 && wx * d > 0) wx = -d * 0.1;
  const h = hyp(wx, wz) || 1; p.wx = wx / h * lv.effort; p.wz = wz / h * lv.effort;
  const calm = m.slow[p.side] && p.x * d < 5 && openAt(m, p.side, p.x, p.z) > 6; if (calm) { p.wx *= 0.6; p.wz *= 0.6; p.sprint = false; }
  if (p.dt > 0) return; p.dt = (lv.react + (calm ? 0.35 : 0)) * (0.7 + m.rnd() * 0.6);
  const G = hyp(d * HL - p.x, p.z), n = () => m.rnd.gauss() * lv.noise;
  const close = openAt(m, p.side, p.x, p.z), own = hyp(-d * HL - p.x, p.z);
  let best = null, bu = -9; const take = (u, k) => { u += n(); if (u > bu) { bu = u; best = k; } };
  if (G < 31) { // shoot?
    const ang = Math.atan2(GOAL_W * 2 * Math.abs(d * HL - p.x), G * G - GOAL_W * GOAL_W), blk = lane(m, p, d * (HL - 1), clamp(p.z * 0.3, -2, 2)), xg = clamp(ang * 1.05, 0, 1) * Math.exp(-Math.max(0, G - 9) / 16) * (1 - Math.min(0.6, blk * 0.2)) * (0.65 + p.st.shooting / 220);
    take(xg * 1.2 + (G < 14 ? 0.24 : G < 22 ? 0.09 : -0.02), { type: 'shoot', pow: clamp(0.25 + G * 0.02 + m.rnd() * 0.2, 0.2, 0.85) });
  }
  const here = threat(m, p.side, p.x, p.z);
  for (const q of m.team(p.side)) {
    if (q === p || q.off || (!q.slot && close > 4)) continue; const L = hyp(q.x - p.x, q.z - p.z); if (L < 4 || L > 45) continue;
    const off = m.rules === 0 && m.offsideAt(q), o = openAt(m, p.side, q.x, q.z), call = q.call > 0 ? 0.5 : 0;
    const back = !q.slot ? -0.15 : 0;
    if (L < 30) { const s = clamp(1 - lane(m, p, q.x, q.z) * 0.8 - L * 0.006, 0, 1) * clamp(0.45 + o * 0.12, 0, 1); take(s * (threat(m, p.side, q.x, q.z) - here + 0.03) - (1 - s) * (0.26 + (own < 30 ? 0.3 : 0)) + (close < 2 ? 0.07 : 0) + Math.min(0.05, p.held.t * 0.02) + call + back - (off ? 0.8 : 0), { type: 'pass', mate: q, pow: 0.4 }); }
    if (lv.thr > m.rnd() && q.slot && !off && (q.runT > 0 || (q.vx * d > 3 && FORMATIONS[m.sides[p.side].form][q.slot][1] > -0.4)) && L < 32) { const tx = q.x + d * 10, tz = q.z * 0.85, s = clamp(1 - lane(m, p, tx, tz) * 0.8, 0, 1) * clamp(openAt(m, p.side, tx, tz) * 0.12, 0, 1); take(s * (threat(m, p.side, tx, tz) - here + 0.1) - (1 - s) * 0.24 + (q.runT > 0 ? 0.08 : 0), { type: 'through', mate: q, pow: 0.35 }); }
    if (L > 24 && o > 6) take(0.52 * (threat(m, p.side, q.x, q.z) - here + 0.08) - 0.06 - (off ? 0.8 : 0), { type: 'long', mate: q, pow: 0.5 });
  }
  if (p.x * d > 32 && Math.abs(p.z) > 12) { let t = null, tb = 9; for (const q of m.team(p.side)) if (q !== p && !q.off && q.x * d > HL - 16 && Math.abs(q.z) < 9) { const s = -openAt(m, p.side, q.x, q.z); if (s < tb) { tb = s; t = q; } } if (t) take(0.27 + Math.min(4, -tb) * 0.03, { type: 'long', mate: t, pow: 0.3 }); }
  // carry it: look at a fan of directions
  for (let k = -3; k <= 3; k++) {
    const a = (d > 0 ? 0 : Math.PI) + k * 0.5 + Math.atan2(-p.z * 0.4, 30) * d, ax = Math.cos(a), az = Math.sin(a), ex = p.x + ax * 6, ez = p.z + az * 6; if (Math.abs(ez) > HW - 1 || Math.abs(ex) > HL - 1) continue;
    let block = 0; for (const o of m.team(1 - p.side)) { if (o.off) continue; const t = (o.x - p.x) * ax + (o.z - p.z) * az; if (t < 0 || t > 8) continue; const w = Math.abs((o.x - p.x) * az - (o.z - p.z) * ax); if (w < 2.4) block += (1 - w / 2.4) * (1 - t / 10); }
    take(threat(m, p.side, ex, ez) - here + 0.055 - block * (0.24 - p.st.dribbling * 0.0011) - (close < 1.5 ? 0.04 : 0) - p.held.t * 0.008 - (own < 22 ? 0.12 : 0), { type: 'run', x: ax, z: az, tight: block > 0.35 });
  }
  if (own < 24 && close < 3) take(0.1, { type: 'clear' });
  if (!best) return;
  if (best.type === 'run') { p.held.x = best.x; p.held.z = best.z; p.sprint = close > 2.5 && lv.effort > 0.85 && p.sta > 0.2; if (best.tight && close < 2.8 && m.rnd() < lv.skill) trick(m, p, best.x, best.z); return; }
  const G2 = best.type === 'clear' ? { type: 'long', pow: 0.8, dx: d, dz: p.z > 0 ? 0.5 : -0.5, aim: 0 } : best.type === 'shoot' ? { type: 'shoot', pow: best.pow, dx: d, dz: m.rnd() < 0.6 ? 0 : (m.rnd() < 0.5 ? -1 : 1), aim: 2 } : { ...best, dx: best.mate.x - p.x, dz: best.mate.z - p.z, aim: 2 };
  p.kick = { ...G2, t: 0.6 };
}
