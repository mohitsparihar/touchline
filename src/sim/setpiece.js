// Restarts: where everyone stands, who takes it, and how it is taken.
import { HL, HW, GOAL_W, GOAL_H, SPOT_X, BOX_X, BOX_Z, SIX_X, WALL_D, BALL_R, clamp, hyp } from './const.js';
import { FORMATIONS } from './teams.js';
import { A, kick, start } from './body.js';
import { plan } from './ai.js';
import { giveOut } from './keeper.js';
export const behindView = (m) => !!m.set && (m.set.type === 'penalty' || (m.set.type === 'freekick' && !m.set.indirect && m.set.D < 32));

export function arrange(m, n) {
  const s = n.side, d = m.dir(s), T = m.team(s), O = m.team(1 - s), b = m.ball;
  Object.assign(b, { x: n.x, y: BALL_R, z: n.z, vx: 0, vy: 0, vz: 0, spin: 0, to: -1, inNet: false }); m.owner = -1; m.held = false; m.shot = null; m.flag.clear(); m.adv = null;
  m.set = { type: n.type, side: s, x: n.x, z: n.z, D: hyp(d * HL - n.x, n.z), indirect: !!n.indirect, taker: -1, who: null, kwho: null, t: 0, idle: 0, az: 0, ay: 1, ax: 0 }; m.phase = 'set';
  m.applyChanges();
  const S = m.set, put = (p, x, z) => { p.x = x; p.z = z; p.vx = p.vz = p.y = p.vy = 0; start(p, 0); }, live = (l) => l.filter((p) => !p.off), snap = n.type !== 'throwin';
  for (const p of m.p) { p.kick = null; p.runT = 0; p.fool = 0; p.cd = 0; p.tcd = 0; p.call = 0; p.held = null; p.brace = false; if (p.act !== A.FALL) start(p, 0); }
  m.owner = -1; m.last = s; plan(m, s); plan(m, 1 - s);
  const best = (f, l = live(T).filter((p) => p.slot)) => l.reduce((a, p) => (f(p) > f(a) ? p : a), l[0]);
  let tk;
  if (snap) for (const p of m.p) if (!p.off) { if (p.slot) put(p, p.tx, p.tz); else put(p, -m.dir(p.side) * (HL - 1.5), 0); p.f = m.dir(p.side) > 0 ? 0 : Math.PI; }
  if (n.type === 'kickoff') {
    for (const p of live([...T, ...O])) { if (!p.slot) continue; const f = FORMATIONS[m.sides[p.side].form][p.slot], e = m.dir(p.side); put(p, e * Math.min(-1, f[1] * 26 - 14 + (f[1] > 0.2 ? 2 : 0)), f[2] * HW * 0.85 * e); if (p.side !== s && hyp(p.x, p.z) < 9.5) p.x = -e * 10; p.f = e > 0 ? 0 : Math.PI; }
    const up = live(T).filter((p) => p.slot).sort((a, q) => q.slot - a.slot); tk = up[0]; put(tk, -d * 0.45, 0); if (up[1]) put(up[1], -d * 1.5, -5 * d); tk.f = d > 0 ? 0 : Math.PI;
  } else if (n.type === 'throwin') { tk = live(T).filter((p) => p.slot).reduce((a, p) => (hyp(p.x - n.x, p.z - n.z) < hyp(a.x - n.x, a.z - n.z) ? p : a)); put(tk, n.x, Math.sign(n.z) * (HW + 0.35)); tk.f = n.z > 0 ? -Math.PI / 2 : Math.PI / 2; }
  else if (n.type === 'goalkick') { tk = T[0]; put(tk, n.x - d * 1.2, n.z); for (const p of live(O)) if (p.slot && m.inBox(s, p.x, p.z)) p.x = -d * (BOX_X - 1.5); }
  else if (n.type === 'corner') {
    const z = Math.sign(n.z), spots = [[6, z * 1.5], [7.5, -z * 3.5], [10, 0.5], [10.5, -z * 5.5], [12.5, z * 4], [19, -z * 6], [20, z * 9]];
    const A1 = live(T).filter((p) => p.slot).sort((a, q) => (q.st.strength + (q.perk === 'jump' ? 40 : 0) + q.slot * 2) - (a.st.strength + (a.perk === 'jump' ? 40 : 0) + a.slot * 2)); tk = n.taker !== undefined ? m.p[n.taker] : best((p) => p.st.passing);
    const L = A1.filter((p) => p !== tk), D1 = live(O).filter((p) => p.slot).sort((a, q) => a.slot - q.slot);
    L.forEach((p, i) => { const q = spots[i]; if (q) put(p, d * (HL - q[0]), q[1]); else put(p, d * (i === 7 ? 12 : -2), i === 7 ? 4 : -6); });
    D1.forEach((p, i) => { const q = spots[i]; if (i === 7) put(p, d * (HL - 1), z * 3); else if (q && i < 8) put(p, d * (HL - q[0] + 0.95), q[1] * 0.9 + 0.3); else put(p, d * (i === 8 ? 24 : 8), (i - 9) * 8); });
    put(O[0], d * (HL - 1.2), -z * 0.4); put(tk, n.x + d * 0.45, n.z + z * 0.5); tk.f = Math.atan2(-n.z, d * (HL - 9) - n.x); S.ax = d * (HL - 9); S.az = 0;
  } else if (n.type === 'penalty') {
    tk = n.taker !== undefined && !m.p[n.taker].off && m.p[n.taker].slot ? m.p[n.taker] : best((p) => p.st.shooting);
    live([...T, ...O]).forEach((p, i) => { if (p === tk || !p.slot) return; if (m.shoot) put(p, -d * (2 + (i % 5) * 0.9), (p.side ? 1 : -1) * (3 + (p.slot % 10) * 1.1)); else put(p, d * (BOX_X - 1.5 - (i % 3) * 1.6), (i - 10) * 1.9); });
    put(T[0], -d * (m.shoot ? -20 : HL - 8), m.shoot ? 24 : 0); put(O[0], d * (HL - 0.25), 0); O[0].f = d > 0 ? Math.PI : 0; put(tk, n.x - d * 2.7, -1.7 * d); tk.f = d > 0 ? 0 : Math.PI; S.az = 0; S.ay = 0.9;
  } else { // free kick
    tk = n.taker !== undefined ? m.p[n.taker] : best((p) => (S.D < 32 ? p.st.shooting + p.st.passing * 0.5 + (p.perk === 'ace' ? 60 : 0) : p.st.passing - hyp(p.x - n.x, p.z - n.z) * 1.5));
    const gx = d * HL - n.x, a = Math.atan2(-n.z, gx);
    if (S.D < 34) {
      const w = live(O).filter((p) => p.slot).sort((x, y) => y.slot - x.slot).slice(0, S.D < 25 ? 4 : 3), near = Math.sign(n.z || 1) * GOAL_W * 0.5, wa = Math.atan2(near - n.z, gx); S.wall = w.map((p) => p.i);
      w.forEach((p, i) => { const o = (i - (w.length - 1) / 2) * 0.75; put(p, n.x + Math.cos(wa) * WALL_D - Math.sin(wa) * o, n.z + Math.sin(wa) * WALL_D + Math.cos(wa) * o); p.f = Math.atan2(n.z - p.z, n.x - p.x); });
      live(T).filter((p) => p.slot > 4 && p !== tk).forEach((p, i) => put(p, d * Math.min(HL - 9 - (i % 3) * 2, Math.max(m.lines[s], n.x * d + 6)), (i - 2.5) * 5)); put(O[0], d * (HL - 1), -near * 0.6); O[0].f = d > 0 ? Math.PI : 0;
    } else if (n.x * d < -HL + 14) { tk = n.taker === undefined ? T[0] : tk; }
    put(tk, n.x - Math.cos(a) * 2.2 + Math.sin(a) * 1.3, n.z - Math.sin(a) * 2.2 - Math.cos(a) * 1.3); tk.f = a; S.az = -Math.sign(n.z || 1) * 2.4; S.ay = 1.7;
  }
  for (const p of O) if (!p.off && !(S.wall && S.wall.includes(p.i)) && p.slot && n.type !== 'kickoff' && n.type !== 'penalty' && snap) shove(p, S, WALL_D);
  S.taker = tk.i; m.owner = tk.i; tk.wx = tk.wz = 0; for (const p of m.p) { p.wx = p.wz = 0; p.sprint = false; }
  if (snap) m.say({ e: 'cut' });
  // Which person takes it
  const H = [...m.people.values()].filter((h) => h.side === s), K = [...m.people.values()].filter((h) => h.side !== s);
  if (H.length) { let h; if (n.who && H.some((x) => x.id === n.who)) h = H.find((x) => x.id === n.who); else if (n.type === 'throwin' || n.type === 'goalkick' || n.type === 'kickoff') h = tk.who !== null ? m.people.get(tk.who) : m.nearestPerson(s, tk.i); else h = H[m.rot[s][n.type === 'penalty' ? 'pen' : 'set']++ % H.length]; if (h) { m.assign(h, tk.i); S.who = h.id; } }
  if (K.length && n.type === 'penalty') { const h = K[m.rot[1 - s].keep++ % K.length]; S.kwho = h.id; m.assign(h, O[0].i); }
}
export const shove = (p, S, r) => { const dx = p.x - S.x, dz = p.z - S.z, D = hyp(dx, dz) || 0.01; if (D < r) { p.x = clamp(S.x + dx / D * r, -HL + 0.5, HL - 0.5); p.z = clamp(S.z + dz / D * r, -HW + 0.5, HW - 0.5); if (hyp(p.x - S.x, p.z - S.z) < r - 0.5) p.x = clamp(S.x - Math.sign(S.x) * r, -HL, HL); } };

export function moveAim(m, mx, mz, dt) {
  const S = m.set, d = m.dir(S.side); if (behindView(m)) { S.az = clamp(S.az + mx * d * 4.4 * dt, -4.3, 4.3); S.ay = clamp(S.ay - mz * 2.4 * dt, 0.15, 3); }
  else if (S.type === 'corner') { S.ax = clamp(S.ax + mx * 14 * dt, Math.min(d * (HL - 3), d * (HL - 24)), Math.max(d * (HL - 3), d * (HL - 24))); S.az = clamp(S.az + mz * 14 * dt, -16, 16); }
}
/** Free kicks, penalties and goal kicks get a short run-up; everything else is struck at once. */
export function takeRestart(m, p, k, mx, mz, aim) { runUp(m, () => strike(m, p, k, mx, mz, aim)); }
export function aiRestart(m, p) { runUp(m, () => aiStrike(m, p)); }
function runUp(m, go) { const S = m.set; if (S.run) return; if (S.type === 'penalty' || S.type === 'freekick' || S.type === 'goalkick') { S.run = go; S.rt = 0; } else go(); }
function strike(m, p, k, mx, mz, aim) {
  const S = m.set, d = m.dir(S.side); m.ball.x = S.x; m.ball.z = S.z;
  if (S.type === 'penalty') return kick(m, p, { type: 'shoot', pow: Math.max(0.3, k.pow) * 0.9, dx: d, dz: 0, gz: S.az, gy: S.ay, aim: 0 });
  if (S.type === 'freekick' && behindView(m)) {
    if (k.type === 'shoot') return kick(m, p, { type: 'shoot', pow: k.pow * 0.75, dx: d, dz: 0, gz: S.az, gy: S.ay, curl: clamp((S.az - S.z) * 0.03, -0.32, 0.32), aim: 0 });
    return kick(m, p, { ...k, dx: hyp(mx, mz) > 0.3 ? -mz * d : d, dz: hyp(mx, mz) > 0.3 ? mx * d : -Math.sign(S.z) * 0.5, aim: Math.max(1, aim) });
  }
  if (S.type === 'corner') return k.type === 'pass' ? kick(m, p, { ...k, dx: S.ax - S.x, dz: S.az - S.z, aim: 2 }) : cross(m, p, S.ax, S.az);
  if (S.type === 'goalkick') return kick(m, p, { ...k, type: k.type === 'pass' || k.type === 'through' ? 'pass' : 'long', dx: hyp(mx, mz) > 0.3 ? mx : d, dz: hyp(mx, mz) > 0.3 ? mz : 0, aim: Math.max(1, aim) });
  if (S.type === 'kickoff') return kick(m, p, { type: k.type === 'long' ? 'long' : 'pass', pow: k.pow, dx: hyp(mx, mz) > 0.3 ? mx : -d, dz: hyp(mx, mz) > 0.3 ? mz : -d * 0.8, aim: 2 });
  if (S.type === 'throwin') return kick(m, p, { type: k.type === 'pass' ? 'pass' : 'long', pow: k.pow, dx: hyp(mx, mz) > 0.3 ? mx : d * 0.5, dz: hyp(mx, mz) > 0.3 ? mz : -Math.sign(S.z), aim: 2 });
  return kick(m, p, { ...k, dx: hyp(mx, mz) > 0.3 ? mx : d, dz: hyp(mx, mz) > 0.3 ? mz : 0, aim });
}
function cross(m, p, x, z) {
  let q = null, bd = 6; for (const t of m.team(p.side)) if (t !== p && !t.off) { const D = hyp(t.x - x, t.z - z); if (D < bd) { bd = D; q = t; } }
  return kick(m, p, { type: 'long', pow: 0.4, dx: x - p.x, dz: z - p.z, aim: 0, mate: q, tx: x, tz: z });
}
function aiStrike(m, p) {
  const S = m.set, d = m.dir(S.side), r = m.rnd, lv = m.lv(S.side); m.ball.x = S.x; m.ball.z = S.z;
  if (S.type === 'penalty') return kick(m, p, { type: 'shoot', pow: 0.45 + r() * 0.35, dx: d, dz: 0, gz: (r() < 0.5 ? -1 : 1) * (1.5 + r() * 1.7), gy: 0.3 + r() * 1.5, aim: 0 });
  if (S.type === 'goalkick') return giveOut(m, p);
  if (S.type === 'corner') { const L = m.team(S.side).filter((q) => !q.off && q !== p && q.x * d > HL - 14), q = L[Math.floor(r() * L.length)]; return q ? cross(m, p, q.x + d * 0.8, q.z) : cross(m, p, d * (HL - 9), 0); }
  if (S.type === 'freekick' && behindView(m) && S.D < 30) return kick(m, p, { type: 'shoot', pow: 0.35 + r() * 0.25, dx: d, dz: 0, gz: (r() < 0.6 ? -Math.sign(S.z || 1) : Math.sign(S.z || 1)) * 2.7, gy: 1.2 + r() * 1, curl: clamp(-S.z * 0.02, -0.28, 0.28), aim: 0 });
  let best = null, bs = -9;
  for (const q of m.team(S.side)) { if (q === p || q.off || (!q.slot && S.type !== 'freekick')) continue; const L = hyp(q.x - p.x, q.z - p.z); if (L < 3 || L > (S.type === 'throwin' ? 20 : 34)) continue; let o = 12; for (const t of m.team(1 - S.side)) if (!t.off) o = Math.min(o, hyp(t.x - q.x, t.z - q.z)); if (m.rules === 0 && S.type === 'freekick' && m.offsideAt(q)) continue; const v = o * 0.1 + (q.x - p.x) * d * (S.type === 'kickoff' ? 0 : 0.012) - L * 0.012 + r.gauss() * lv.noise; if (v > bs) { bs = v; best = q; } }
  if (best) return kick(m, p, { type: 'pass', pow: 0.35, dx: best.x - p.x, dz: best.z - p.z, aim: 2, mate: best });
  return kick(m, p, { type: 'long', pow: 0.5, dx: d, dz: -Math.sign(S.z) * 0.5, aim: 2 });
}
