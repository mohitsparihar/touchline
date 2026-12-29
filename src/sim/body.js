// What a footballer's body can do: run, dribble, kick, tackle, slide, trick, head, and bump into people.
import { DT, HL, HW, BALL_R, GOAL_W, clamp, hyp, wrap, lerp } from './const.js';
import { solveGround, solveLoft, solveShot, groundTime } from './ball.js';
export const A = { RUN: 0, KICK: 1, TACKLE: 2, SLIDE: 3, FALL: 4, RISE: 5, DIVE: 6, HEAD: 7, THROW: 8, SKILL: 9, JOY: 10, SAD: 11, CATCH: 12 };
const LEN = [0, 0.38, 0.42, 0.72, 0.75, 0.4, 0.85, 0.5, 0.45, 0.4, 3.5, 3.5, 0.4];
export const start = (p, a, param = 0) => { p.act = a; p.at = 0; p.ap = param; };
export const busy = (p) => p.act === A.TACKLE || p.act === A.SLIDE || p.act === A.FALL || p.act === A.RISE || p.act === A.DIVE;
const has = (p, k) => p.perk === k;
export const topSpeed = (p, sprint) => (sprint ? 7.1 + p.st.pace * 0.029 * (0.8 + 0.2 * Math.min(1, p.sta * 2.5)) : 5.6 + p.st.pace * 0.012);

/** Moves one body towards the wanted direction. Shared with the phones, which run it ahead of the server for their own footballer. */
export function movePlayer(p, wx, wz, sprint, onBall, dt, slow = 1) {
  const mag = Math.min(1, hyp(wx, wz));
  if (sprint && mag > 0.3 && p.sta <= 0.03) sprint = false;
  let tvx = 0, tvz = 0, acc = 24;
  if (p.act === A.SLIDE) { const k = Math.exp(-2.1 * dt); p.vx *= k; p.vz *= k; acc = 0; }
  else if (p.act === A.FALL || p.act === A.RISE || p.act === A.DIVE) { const k = Math.exp(-(p.act === A.DIVE ? 1.2 : 5) * dt); p.vx *= k; p.vz *= k; acc = 0; }
  else if (mag > 0.05) {
    const v = topSpeed(p, sprint) * mag * slow * (onBall ? 0.89 + p.st.dribbling * 0.001 : 1), h = hyp(wx, wz);
    tvx = wx / h * v; tvz = wz / h * v;
    acc = (13 + p.st.pace * 0.07) * (p.perk === 'sprint' ? 1.3 : 1) * (onBall ? 0.9 + p.st.dribbling * 0.0015 : 1);
    const sp = hyp(p.vx, p.vz), along = (p.vx * tvx + p.vz * tvz) / (sp * v || 1);
    if (onBall && sp > 4.5 && along < 0.6) { const k = 0.45 + 0.55 * Math.max(0, along) / 0.6; tvx *= k; tvz *= k; acc *= 1.6; } // plant a foot and turn with the ball
    if (along < 0) acc *= 1.5;
  }
  if (acc) { const dx = tvx - p.vx, dz = tvz - p.vz, d = hyp(dx, dz), s = acc * dt; if (d <= s) { p.vx = tvx; p.vz = tvz; } else { p.vx += dx / d * s; p.vz += dz / d * s; } }
  p.x = clamp(p.x + p.vx * dt, -HL - 4, HL + 4); p.z = clamp(p.z + p.vz * dt, -HW - 3.5, HW + 3.5);
  if (p.y > 0 || p.vy > 0) { p.vy -= 9.81 * dt; p.y = Math.max(0, p.y + p.vy * dt); if (!p.y) p.vy = 0; }
  const s = hyp(p.vx, p.vz);
  if (acc && s > 0.6) p.f = turn(p.f, Math.atan2(p.vz, p.vx), 13 * dt);
  const run = sprint && s > 5; p.fast = run;
  p.sta = clamp(p.sta + (run ? -0.075 * (1.5 - p.st.stamina * 0.008) : s < 2 ? 0.05 : 0.018) * dt, 0, p.fit);
}
export const turn = (f, to, max) => f + clamp(wrap(to - f), -max, max);
export function tickAct(p, dt) {
  if (p.act) { p.at += dt; if (p.at >= LEN[p.act]) { if (p.act === A.SLIDE || p.act === A.FALL || p.act === A.DIVE) start(p, A.RISE); else start(p, 0); } }
  if (p.cd > 0) p.cd -= dt; if (p.fool > 0) p.fool -= dt; if (p.tcd > 0) p.tcd -= dt; if (p.hot > 0) p.hot -= dt;
}

/** Dribbling is a chain of real touches: each one sends the ball to where the feet will be next. */
export function dribble(m, p, dt) {
  const b = m.ball, dx = b.x - p.x, dz = b.z - p.z, d = hyp(dx, dz);
  p.touch -= dt; p.since += dt;
  if (d > (p.hot > 0 ? 9 : 2.6) || b.y > 2) { if (m.owner === p.i) m.owner = -1; return; }
  const mag = Math.min(1, hyp(p.wx, p.wz)), h = hyp(p.wx, p.wz) || 1, moving = mag > 0.1;
  const fx = moving ? p.wx / h : Math.cos(p.f), fz = moving ? p.wz / h : Math.sin(p.f);
  const bs = hyp(b.vx, b.vz), off = moving && bs > 0.5 ? 1 - (b.vx * fx + b.vz * fz) / bs : 0;
  // Turning, he drags it back from further away than an ordinary touch, so nobody runs away from his own ball.
  if (d > (off > 0.15 && p.hot <= 0 ? 2.2 : 1.15) || busy(p) || b.y > 0.7) return;
  if (p.touch > 0 && !(off > 0.08 && p.since > 0.09)) return;
  const q = p.st.dribbling / 100 + (has(p, 'magnet') ? 0.12 : 0), T = p.fast ? 0.34 - q * 0.08 : 0.22;
  const v = moving ? topSpeed(p, p.sprint) * mag * 0.93 : 0, lead = p.fast ? 0.8 - q * 0.2 : moving ? 0.55 : 0.42;
  const e = m.rnd.gauss() * (1.05 - q) * (p.fast ? 0.2 : 0.12);
  // How much of his running already goes the new way: while he is still braking, the ball waits for him.
  const pv = hyp(p.vx, p.vz), al = pv > 1 ? clamp((p.vx * fx + p.vz * fz) / pv, 0, 1) : 1, own = 0.6 - 0.25 * al, go = 0.65 * al;
  const tx = p.x + (p.vx * own + fx * v * go) * T + fx * lead - fz * e, tz = p.z + (p.vz * own + fz * v * go) * T + fz * lead + fx * e;
  let kx = (tx - b.x) / T, kz = (tz - b.z) / T; const s = hyp(kx, kz); if (s > 0.2) { const g = Math.min(14, s + 0.8 * T) / s; kx *= g; kz *= g; }
  b.vx = kx; b.vz = kz; b.vy = 0; b.spin = 0; p.touch = T; p.since = 0; m.touched(p);
}

const nearestOpp = (m, p) => { let d = 99; for (const q of m.p) if (q.side !== p.side && !q.off) d = Math.min(d, hyp(q.x - p.x, q.z - p.z)); return d; };
/** How far a kick is meant to go, in metres, from how full the meter is. Each kind has its own range. */
export const reachOf = (type, pow) => (type === 'long' ? 20 + pow * 36 : type === 'through' ? 12 + pow * 26 : 8 + pow * 34);
/** Which teammate is meant. There is always one: direction first, then power picks the near man or the far one. */
export function chooseMate(m, p, dx, dz, type, pow, aim, reach = 70) {
  const a = Math.atan2(dz, dx), pref = reachOf(type, pow); let best = null, bc = 1e9;
  for (const q of m.team(p.side)) {
    if (q === p || q.off) continue; const L = hyp(q.x - p.x, q.z - p.z), an = Math.abs(wrap(Math.atan2(q.z - p.z, q.x - p.x) - a)); if (L < 1.5) continue;
    let c = an * 3 + Math.abs(L - pref) * 0.035 + Math.max(0, L - 38) * 0.03 + (L < 4 ? 0.5 : 0) + (L > reach ? 2 + (L - reach) * 0.1 : 0);
    if (!q.slot && an > 0.3) c += 1.5; // the keeper only when you clearly point at him
    if (type === 'pass') c += Math.min(1, lane(m, p, q.x, q.z)) * 0.12; if (aim === 2 && m.rules === 0 && m.offsideAt(q)) c += 0.15; if (q.call > 0) c -= 0.35;
    if (c < bc) { bc = c; best = q; }
  }
  return best;
}
/** How crowded the straight line to (x, z) is: 0 clear, 1 and up blocked. */
export function lane(m, p, x, z) {
  const dx = x - p.x, dz = z - p.z, L = hyp(dx, dz) || 1; let s = 0;
  for (const o of m.p) { if (o.side === p.side || o.off) continue; const t = ((o.x - p.x) * dx + (o.z - p.z) * dz) / L; if (t < 0.6 || t > L + 1) continue; const w = Math.abs((o.x - p.x) * dz - (o.z - p.z) * dx) / L, r = 1 + t * 0.09; if (w < r) s += 1 - w / r; }
  return s;
}
/** Strikes the ball. k: {type, pow, dx, dz, aim, mate, gx, gy, gz, tx, tz}. */
export function kick(m, p, k) {
  const b = m.ball, d = m.dir(p.side), first = m.owner !== p.i && m.phase === 'play', head = b.y > 1.25;
  const press = clamp(1.6 - nearestOpp(m, p), 0, 1), err = (1 + press * 0.55) * (1.35 - Math.min(1, p.sta) * 0.35) * (first ? 1.35 : 1) * (m.phase === 'set' ? 0.7 : 1) * m.errOf(p);
  let dx = k.dx, dz = k.dz; if (hyp(dx, dz) < 0.2) { dx = Math.cos(p.f); dz = Math.sin(p.f); }
  let h = hyp(dx, dz); dx /= h; dz /= h;
  let out, sig, mate = null, tx, tz; const wet = m.wet;
  const thrown = m.phase === 'set' && m.set.type === 'throwin' || (m.held && k.type !== 'long' && k.type !== 'shoot');
  if (thrown) b.y = 1.9;
  let type = k.type; const far = hyp(d * HL - p.x, p.z) > 40;
  if (type === 'shoot' && (far || thrown) && k.gz === undefined) type = 'long';
  const skill = type === 'shoot' ? p.st.shooting : p.st.passing;
  sig = (type === 'shoot' ? 0.078 : 0.05) * (1.3 - skill / 100) * err * (has(p, 'play') && type !== 'shoot' ? 0.6 : 1) * (has(p, 'ace') && m.phase === 'set' ? 0.5 : 1);
  if (type === 'shoot') {
    const over = Math.max(0, k.pow - 0.88) * 9;
    let gz = k.gz, gy = k.gy; const gk = m.p[p.side ? 0 : 11];
    if (gz === undefined) {
      const s = k.dz && Math.abs(k.dz) > 0.3 ? Math.sign(k.dz) : gk.z > 0.15 ? -1 : gk.z < -0.15 ? 1 : p.z > 0 ? -1 : 1;
      gz = s * (GOAL_W - 0.75) * (Math.abs(k.dz) > 0.3 ? clamp(Math.abs(k.dz) * 1.15, 0.45, 1) : 0.82); gy = 0.35 + k.pow * k.pow * 1.75;
    }
    gy += over; const L = hyp(d * HL - b.x, gz - b.z);
    const sp = (head ? 13 + p.st.strength * 0.05 : 19 + k.pow * 8.5 + p.st.shooting * 0.062) * (has(p, 'rocket') ? 1.13 : 1);
    const curl = m.phase === 'set' ? (k.curl || 0) : clamp((gz - b.z) * 0.02, -0.12, 0.12) * p.st.shooting / 100;
    out = solveShot(b, d * HL, gy, gz, sp, curl); out.vy += m.rnd.gauss() * sig * sp * 0.55; sig *= 0.9 + L * 0.006;
    m.stats.shots[p.side]++; m.shot = { side: p.side, i: p.i, t: 0 };
  } else {
    const reach = thrown ? 11 + p.st.strength * 0.12 + (m.held ? 14 : 0) : 60;
    if (k.aim > 0 || k.mate) mate = k.mate || chooseMate(m, p, dx, dz, type, k.pow, k.aim, reach);
    if (k.tx !== undefined) { tx = k.tx; tz = k.tz; }
    else if (!mate) { const L = Math.min(reach, reachOf(type, k.pow)); tx = p.x + dx * L; tz = p.z + dz * L; }
    else {
      tx = mate.x; tz = mate.z;
      const T = (x, z) => { const L = hyp(x - b.x, z - b.z); return type === 'long' || thrown ? 0.6 + L * 0.043 : groundTime(solveGround(L, 7, wet), L, wet); };
      if (type === 'through') {
        const gx = d * HL - mate.x, gz = -mate.z * 0.6, g = hyp(gx, gz) || 1; let ux = gx / g + dx * 0.35, uz = gz / g + dz * 0.35; const u = hyp(ux, uz) || 1; ux /= u; uz /= u;
        let lead = 5 + k.pow * 6; for (let i = 0; i < 4; i++) lead = clamp((T(mate.x + ux * lead, mate.z + uz * lead) - 0.1) * topSpeed(mate, true) * 0.95, 3, 24);
        tx = clamp(mate.x + ux * lead, -HL + 3, HL - 3); tz = clamp(mate.z + uz * lead, -HW + 2, HW - 2);
      } else for (let i = 0; i < 3; i++) { const t = T(tx, tz) * 0.85; tx = clamp(mate.x + mate.vx * t, -HL + 1, HL - 1); tz = clamp(mate.z + mate.vz * t, -HW + 1, HW - 1); }
    }
    let L = hyp(tx - b.x, tz - b.z); if (L > reach) { tx = b.x + (tx - b.x) * reach / L; tz = b.z + (tz - b.z) * reach / L; L = reach; }
    if (type === 'long' || thrown || head) { out = solveLoft(b, tx, tz, thrown ? (L > 14 ? 0.6 : 0.25) : head ? 0.35 : L < 16 ? 0.82 : 0.62 - Math.max(0, L - 30) * 0.003); sig *= 1.15; }
    else { const v = Math.min(27, solveGround(L, type === 'through' ? 4.6 : 6.6 + k.pow * 4.5, wet)), a = Math.atan2(tz - b.z, tx - b.x); out = { vx: Math.cos(a) * v, vy: 0, vz: Math.sin(a) * v, spin: 0, t: groundTime(v, L, wet) }; }
  }
  const wrong = Math.abs(wrap(Math.atan2(out.vz, out.vx) - p.f)) / Math.PI, a = m.rnd.gauss() * sig * (1 + wrong * 0.7), c = Math.cos(a), s = Math.sin(a), g = 1 + m.rnd.gauss() * sig * 0.5;
  b.vx = (out.vx * c - out.vz * s) * g; b.vz = (out.vx * s + out.vz * c) * g; b.vy = Math.max(0, out.vy * g); b.spin = out.spin || 0;
  p.f = Math.atan2(b.vz, b.vx); p.cd = 0.38; p.kick = null; m.owner = -1; m.held = false;
  start(p, thrown ? A.THROW : head ? A.HEAD : A.KICK, type === 'shoot' ? 1 : 0);
  b.to = mate ? mate.i : -1; b.toT = 0; b.tx = tx; b.tz = tz; b.kt = 0;
  m.say({ e: thrown ? 'throw' : 'kick', v: hyp(b.vx, b.vy, b.vz), i: p.i, s: type === 'shoot' ? 1 : 0, k: k.type, w: k.pow });
  m.kicked(p, mate, type);
  return mate;
}

export function tackle(m, p) { if (busy(p) || p.tcd > 0) return; const b = m.ball, a = Math.atan2(b.z - p.z, b.x - p.x), d = hyp(b.x - p.x, b.z - p.z); start(p, A.TACKLE); p.tcd = 0.75; p.did = false; if (d < 4) { p.f = a; const v = Math.max(hyp(p.vx, p.vz), 5.5); p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; } }
export function slide(m, p, dx, dz) {
  if (busy(p) || p.tcd > 0) return; const b = m.ball, near = hyp(b.x - p.x, b.z - p.z);
  let a = hyp(dx, dz) > 0.3 ? Math.atan2(dz, dx) : p.f; if (near < 6) { const lead = Math.min(0.5, near / 12), t = Math.atan2(b.z + b.vz * lead - p.z, b.x + b.vx * lead - p.x); if (Math.abs(wrap(t - a)) < 1.3 || hyp(dx, dz) < 0.3) a = t; }
  start(p, A.SLIDE); p.tcd = 1.5; p.did = false; p.f = a; const v = Math.max(8.4, hyp(p.vx, p.vz) + 1); p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; m.say({ e: 'slide', i: p.i });
}
/** Step-over, knock-on, drag to the side, drag back. Chosen by the stick against the way he faces. */
export function trick(m, p, dx, dz) {
  const b = m.ball; if (m.owner !== p.i || busy(p) || p.act === A.SKILL || hyp(b.x - p.x, b.z - p.z) > 1.5) return false;
  const rel = hyp(dx, dz) < 0.35 ? null : wrap(Math.atan2(dz, dx) - p.f), kind = rel === null ? 0 : Math.abs(rel) < 0.7 ? 1 : Math.abs(rel) > 2.3 ? 3 : 2;
  const q = p.st.dribbling, a = rel === null ? p.f : p.f + rel; start(p, A.SKILL, kind); p.tcd = 0.4; m.say({ e: 'skill', i: p.i, k: kind });
  if (m.rnd() > 0.55 + q * 0.0045) { b.vx += m.rnd.gauss() * 3; b.vz += m.rnd.gauss() * 3; p.touch = 0.4; return true; } // a heavy touch: the trick did not come off
  for (const o of m.p) { if (o.side === p.side || o.off) continue; const D = hyp(o.x - p.x, o.z - p.z); if (D < 3.2 && !busy(o) && m.rnd() < 0.62 + (q - o.st.tackling) * 0.006) o.fool = 0.35 + q * 0.0035; }
  if (kind === 1) { const v = 11 + q * 0.03; b.vx = Math.cos(a) * v; b.vz = Math.sin(a) * v; p.hot = 0.9; p.touch = 0.35; }
  else if (kind) { const v = kind === 3 ? 4.5 : 5.5 + q * 0.02; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.f = a; b.vx = Math.cos(a) * v * 1.15; b.vz = Math.sin(a) * v * 1.15; p.touch = 0.22; p.since = 0; }
  return true;
}

/** Shoulders, tackles and slides against everyone else. */
export function bodies(m) {
  const P = m.p, b = m.ball, own = m.owner >= 0 ? P[m.owner] : null;
  for (let i = 0; i < 22; i++) {
    const p = P[i]; if (p.off) continue;
    for (let j = i + 1; j < 22; j++) {
      const q = P[j]; if (q.off) continue; const dx = q.x - p.x, dz = q.z - p.z, d = hyp(dx, dz);
      if (d < 0.72 && d > 0.001) {
        const u = (0.72 - d) / d, sp = p.st.strength + (p.brace ? 45 : 0) + 20, sq = q.st.strength + (q.brace ? 45 : 0) + 20, w = clamp(sq / (sp + sq), 0.2, 0.8);
        p.x -= dx * u * w; p.z -= dz * u * w; q.x += dx * u * (1 - w); q.z += dz * u * (1 - w);
        if (own && p.side !== q.side && (p === own || q === own) && m.phase === 'play' && !m.held) { const o = p === own ? q : p; if (m.rnd() < 0.012 * clamp(1 + (o.st.strength + (o.brace ? 25 : 0) - own.st.strength - (own.brace ? 40 : 0)) * 0.025, 0.1, 3)) { own.touch = 0.35; b.vx += (own.x - o.x) * 4; b.vz += (own.z - o.z) * 4; } }
      }
    }
  }
  if (m.phase !== 'play' || m.held) return;
  for (const p of P) {
    if (p.off || p.did || (p.act !== A.TACKLE && p.act !== A.SLIDE)) continue;
    const sl = p.act === A.SLIDE; if (p.at < 0.03 || p.at > (sl ? 0.6 : 0.28)) continue;
    const cx = Math.cos(p.f), cz = Math.sin(p.f), fx = p.x + cx * (sl ? 0.75 : 0.45), fz = p.z + cz * (sl ? 0.75 : 0.45), wall = has(p, 'wall') ? 0.28 : 0;
    const bd = hyp(b.x - fx, b.z - fz), o = m.owner >= 0 && P[m.owner].side !== p.side ? P[m.owner] : null;
    if (bd < (sl ? 0.85 : 0.8) + wall && b.y < 0.8) {
      p.did = true; if (m.owner === p.i) continue;
      const c = o ? 0.52 + (p.st.tackling - o.st.dribbling) * 0.006 + (o.fast ? 0.1 : 0) - (o.brace ? 0.22 : 0) - (o.act === A.SKILL && p.fool > 0 ? 0.5 : 0) + (sl ? 0.12 : 0) : 1;
      if (m.rnd() < c) {
        m.owner = -1; m.touched(p); m.stats.tackles[p.side]++; m.say({ e: 'tackle', i: p.i });
        if (o) { o.cd = 0.55; if (sl && hyp(o.x - p.x, o.z - p.z) < 1.1) start(o, A.FALL); }
        const keep = !sl && m.rnd() < 0.65, v = keep ? 3 : 7 + m.rnd() * 4, a = p.f + (keep ? 0 : m.rnd.gauss() * 0.5); b.vx = Math.cos(a) * v; b.vz = Math.sin(a) * v; b.vy = keep ? 0 : 1; b.to = -1; p.cd = keep ? 0 : 0.2; m.shot = null;
      } else { p.fool = 0.45; }
      continue;
    }
    for (const q of P) {
      if (q.side === p.side || q.off || q.act === A.FALL) continue; const dx = q.x - fx, dz = q.z - fz;
      if (hyp(dx, dz) < (sl ? 0.62 : 0.5)) {
        if (!sl && q !== o) continue; // standing tackles only bump people who are off the ball
        const behind = Math.cos(wrap(Math.atan2(q.z - p.z, q.x - p.x) - q.f)) > 0.45, sev = (sl ? 0.42 : 0.12) + (behind ? 0.24 : 0) + (q === o ? 0 : 0.12) + clamp(hyp(p.vx - q.vx, p.vz - q.vz) - 3, 0, 6) * 0.03 + m.rnd() * 0.16;
        p.did = true; if (!sl && !behind && m.rnd() < 0.55) break;
        start(q, A.FALL); m.foul(p, q, sev); break;
      }
    }
  }
}

/** Who gets to the ball this instant: traps, interceptions, blocks, headers and first-time hits. */
export function contacts(m) {
  const b = m.ball; if (m.held) return;
  const own = m.owner >= 0 ? m.p[m.owner] : null; let best = null, bd = 9;
  const bs = hyp(b.vx, b.vz);
  for (const p of m.p) {
    if (p.off || p.slot === 0 && m.inBox(p.side, b.x, b.z)) continue; // keepers use their hands, see keeper.js
    if (p === own || p.cd > 0 || busy(p) && p.act !== A.DIVE) continue;
    if (own && own.side === p.side) continue;
    const d = hyp(b.x - p.x, b.z - p.z), hi = b.y - p.y;
    if (p.kick && p.kick.first && d < 1.05 && hi < 2.45 + (has(p, 'jump') ? 0.3 : 0) && m.phase === 'play' && !own) { if (hi > 1.7 && !p.y) { p.vy = 2.6; } m.touched(p); if (m.phase !== 'play') return; kick(m, p, p.kick); return; }
    if (own) { if (d < 0.62 && hi < 0.8 && p.fool <= 0 && hyp(b.x - own.x, b.z - own.z) - d > 0.3 && d < bd) { bd = d; best = p; } continue; }
    const r = 0.72 + (has(p, 'magnet') ? 0.15 : 0) + (b.to === p.i ? 0.2 : 0);
    if (d < r && hi < 1.75 && d < bd) {
      if (b.to >= 0 && b.to !== p.i && m.p[b.to].side === p.side && bs > 7 && b.kt < 2) continue; // let a teammate's pass run
      bd = d; best = p;
    }
  }
  if (!best) return; const p = best;
  if (own) { // a defender's foot is nearer the ball than the dribbler's: a contest, not a gift
    if (m.rnd() > 0.4 + (p.st.tackling - own.st.dribbling) * 0.006 - (own.act === A.SKILL ? 0.3 : 0)) { p.cd = 0.45; return; } m.owner = p.i; own.cd = 0.4; settle(m, p); return; }
  const mine = b.to === p.i, sp = hyp(b.vx - p.vx, b.vz - p.vz, b.vy);
  const wide = b.to >= 0 && m.p[b.to].side !== p.side || m.shot && m.shot.side !== p.side;
  if (wide && sp > 7 && m.rnd() > 0.34 + p.st.tackling * 0.0035 - sp * 0.011 - (p.fool > 0 ? 0.3 : 0)) { p.cd = 0.35; return; }
  const max = 15 + p.st.dribbling * 0.12 + (mine ? 7 : 0) + (has(p, 'magnet') ? 5 : 0);
  if (sp < max) { settle(m, p, sp); return; }
  const nx = (b.x - p.x) / (bd || 1), nz = (b.z - p.z) / (bd || 1); // too hot to control: it cannons off him
  m.touched(p); const vn = b.vx * nx + b.vz * nz; if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vz -= 1.4 * vn * nz; } b.vx *= 0.55; b.vz *= 0.55; b.vy += 1 + m.rnd() * 2; p.cd = 0.25; b.to = -1; m.say({ e: 'block', v: sp });
}
function settle(m, p, sp = 0) {
  const b = m.ball, q = p.st.dribbling / 100 + (has(p, 'magnet') ? 0.2 : 0), loose = Math.max(0, sp - 8) * (1.05 - q) * 0.09;
  m.touched(p); if (m.phase !== 'play') return;
  if (b.y > 0.7) { b.vy = -3.5; }
  b.vx = p.vx + m.rnd.gauss() * loose; b.vz = p.vz + m.rnd.gauss() * loose; b.spin = 0; m.owner = p.i; p.touch = 0.05; p.since = 0; b.to = -1; m.shot = null; m.gained(p);
}
