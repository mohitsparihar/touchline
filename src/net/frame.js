// A frame is everything needed to draw one instant. Local and online matches both produce these, so the view cannot tell them apart.
import { CLUBS } from '../sim/teams.js';
import { wrap, clamp } from '../sim/const.js';
import { behindView } from '../sim/setpiece.js';
export const PHASES = ['play', 'set', 'out', 'goal', 'half', 'full'], KINDS = ['', 'pass', 'shoot', 'through', 'long'], SETS = ['', 'kickoff', 'throwin', 'goalkick', 'corner', 'freekick', 'penalty'];
const body = () => ({ x: 0, y: 0, z: 0, f: 0, vx: 0, vz: 0, act: 0, at: 0, ap: 0, fast: false, off: false, yel: 0, call: 0, rid: 0, sta: 1, fit: 1, brace: false });
export const newFrame = () => ({ n: 0, phase: 'set', half: 1, clock: 0, score: [0, 0], wait: 0, own: -1, held: false, to: -1, adv: -1, ball: { x: 0, y: 0, z: 0 }, p: Array.from({ length: 22 }, body), ctl: new Array(11).fill(-1), ch: new Array(11).fill(0), aimTo: new Array(11).fill(-1), aimKind: new Array(11).fill(''), ack: new Array(11).fill(0), set: { type: '', side: 0, taker: -1, who: 0, kwho: 0, ax: 0, ay: 0, az: 0, x: 0, z: 0, behind: false }, dirs: 1, shoot: null });
/** ctl[seat] is the footballer each person has; ch[seat] how full their kick bar is. Seats run from 1 to 10. */
export function frameOf(m, f, ack) {
  f.n = m.n; f.phase = m.phase; f.half = m.half; f.clock = m.clock; f.score[0] = m.score[0]; f.score[1] = m.score[1]; f.wait = clamp(m.wait, 0, 60); f.own = m.owner; f.held = m.held; f.to = m.ball.to; f.adv = m.adv ? m.adv.side : -1; f.ball.x = m.ball.x; f.ball.y = m.ball.y; f.ball.z = m.ball.z; f.dirs = m.dir(0);
  for (let i = 0; i < 22; i++) { const p = m.p[i], q = f.p[i]; q.x = p.x; q.y = p.y; q.z = p.z; q.f = p.f; q.vx = p.vx; q.vz = p.vz; q.act = p.act; q.at = p.at; q.ap = p.ap; q.fast = p.fast; q.off = p.off; q.yel = p.yel; q.call = p.call > 0 ? 1 + p.callT : 0; q.rid = p.rid; q.sta = p.sta; q.fit = p.fit; q.brace = p.brace; }
  f.ctl.fill(-1); f.ch.fill(0); f.aimTo.fill(-1); f.aimKind.fill(''); for (const h of m.people.values()) { f.ctl[h.id] = h.idx; f.ch[h.id] = h.ch ? Math.min(1, h.ch.t / h.ch.cap) : 0; if (h.ch) { f.aimTo[h.id] = h.ch.to ?? -1; f.aimKind[h.id] = h.ch.type; } if (ack) f.ack[h.id] = ack[h.id] || 0; }
  const S = m.set, s = f.set; if (S && m.phase === 'set') { s.type = S.type; s.side = S.side; s.taker = S.taker; s.who = S.who || 0; s.kwho = S.kwho || 0; s.ax = S.ax; s.ay = S.ay; s.az = S.az; s.x = S.x; s.z = S.z; s.behind = behindView(m); } else s.type = '';
  const H = m.shoot; f.shoot = H ? { side: H.side, marks: [H.marks[0].slice(-10), H.marks[1].slice(-10)], s: [...H.s], win: H.win } : null;
  return f;
}
const PB = 14, HEAD = 92, SIZE = HEAD + 22 * PB;
export function pack(f) {
  const buf = new ArrayBuffer(SIZE), v = new DataView(buf); let o = 0; const u8 = (x) => v.setUint8(o++, x & 255), i16 = (x) => { v.setInt16(o, clamp(Math.round(x), -32768, 32767)); o += 2; };
  u8(2); v.setUint32(o, f.n); o += 4; u8(PHASES.indexOf(f.phase) | (f.half - 1) << 3 | (f.held ? 16 : 0) | (f.dirs > 0 ? 32 : 0) | (f.set.behind ? 64 : 0) | (f.shoot ? 128 : 0)); i16(f.clock * 300); u8(f.score[0]); u8(f.score[1]); u8(f.wait * 4); u8(f.own + 1); u8(f.to + 1); u8(f.adv + 1);
  i16(f.ball.x * 500); i16(f.ball.y * 500); i16(f.ball.z * 500);
  u8(SETS.indexOf(f.set.type) | f.set.side << 3); u8(f.set.taker + 1); u8(f.set.who); u8(f.set.kwho); i16(f.set.ax * 500); i16(f.set.ay * 500); i16(f.set.az * 500); i16(f.set.x * 500); i16(f.set.z * 500);
  for (let i = 1; i < 11; i++) { u8(f.ctl[i] + 1); u8(f.ch[i] * 255); u8(f.aimTo[i] + 1 | KINDS.indexOf(f.aimKind[i]) << 5); v.setUint16(o, f.ack[i] & 65535); o += 2; }
  const H = f.shoot; for (let s = 0; s < 2; s++) { const M = H ? H.marks[s] : []; let b = 0; M.forEach((k, i) => { b |= k << i; }); u8(b); u8((b >> 8) | M.length << 4); } u8(H ? H.side | (H.win + 1) << 1 : 0); u8(H ? H.s[0] : 0); u8(H ? H.s[1] : 0);
  o = HEAD;
  for (const p of f.p) { i16(p.x * 300); i16(p.z * 300); u8(p.y * 80); u8(Math.round(wrap(p.f) / Math.PI * 127) + 128); v.setInt8(o++, clamp(Math.round(p.vx * 10), -127, 127)); v.setInt8(o++, clamp(Math.round(p.vz * 10), -127, 127)); u8(p.act | (p.ap + 3) << 4); u8(Math.min(255, p.at * 60)); u8((p.fast ? 1 : 0) | (p.off ? 2 : 0) | p.yel << 2 | p.call << 4 | (p.brace ? 64 : 0)); u8(p.rid); u8(p.sta * 255); u8(p.fit * 255); }
  return buf;
}
export function unpack(buf, f = newFrame()) {
  if (buf.byteLength !== SIZE || new Uint8Array(buf)[0] !== 2) return null; const v = new DataView(buf); let o = 1; const u8 = () => v.getUint8(o++), i16 = () => { o += 2; return v.getInt16(o - 2); };
  f.n = v.getUint32(o); o += 4; let b = u8(); f.phase = PHASES[b & 7]; f.half = (b >> 3 & 1) + 1; f.held = !!(b & 16); f.dirs = b & 32 ? 1 : -1; const beh = !!(b & 64), sh = !!(b & 128); f.clock = i16() / 300; f.score[0] = u8(); f.score[1] = u8(); f.wait = u8() / 4; f.own = u8() - 1; f.to = u8() - 1; f.adv = u8() - 1;
  f.ball.x = i16() / 500; f.ball.y = i16() / 500; f.ball.z = i16() / 500; const s = f.set; b = u8(); s.type = SETS[b & 7]; s.side = b >> 3 & 1; s.behind = beh; s.taker = u8() - 1; s.who = u8(); s.kwho = u8(); s.ax = i16() / 500; s.ay = i16() / 500; s.az = i16() / 500; s.x = i16() / 500; s.z = i16() / 500;
  for (let i = 1; i < 11; i++) { f.ctl[i] = u8() - 1; f.ch[i] = u8() / 255; b = u8(); f.aimTo[i] = (b & 31) - 1; f.aimKind[i] = KINDS[b >> 5] || ''; f.ack[i] = v.getUint16(o); o += 2; }
  const marks = []; for (let k = 0; k < 2; k++) { const lo = u8(), hi = u8(), n = hi >> 4, bits = lo | (hi & 15) << 8; marks.push(Array.from({ length: n }, (_, i) => bits >> i & 1)); } b = u8(); const sa = u8(), sb = u8(); f.shoot = sh ? { side: b & 1, win: (b >> 1) - 1, marks, s: [sa, sb] } : null;
  o = HEAD;
  for (const p of f.p) { p.x = i16() / 300; p.z = i16() / 300; p.y = u8() / 80; p.f = (u8() - 128) / 127 * Math.PI; p.vx = v.getInt8(o++) / 10; p.vz = v.getInt8(o++) / 10; b = u8(); p.act = b & 15; p.ap = (b >> 4) - 3; p.at = u8() / 60; b = u8(); p.fast = !!(b & 1); p.off = !!(b & 2); p.yel = b >> 2 & 3; p.call = b >> 4 & 3; p.brace = !!(b & 64); p.rid = u8(); p.sta = u8() / 255; p.fit = u8() / 255; }
  return f;
}
const L = (a, b, t) => a + (b - a) * t;
/** Blends two frames. Big jumps (a restart moved everyone) snap instead of sliding across the pitch. */
export function lerpFrame(a, b, t, f) {
  const near = t < 0.5 ? a : b, keep = f.p, ball = f.ball, set = f.set; for (const k of ['n', 'phase', 'half', 'clock', 'wait', 'own', 'held', 'to', 'adv', 'dirs', 'shoot', 'ctl', 'ch', 'aimTo', 'aimKind', 'ack']) f[k] = near[k]; f.score = near.score; f.time = L(a.n, b.n, t) / 60;
  Object.assign(set, near.set); if (a.set.type === b.set.type && a.set.taker === b.set.taker) { set.ax = L(a.set.ax, b.set.ax, t); set.ay = L(a.set.ay, b.set.ay, t); set.az = L(a.set.az, b.set.az, t); }
  const mix = (o, p, q, r) => { const j = Math.hypot(q.x - p.x, q.z - p.z) > r; const u = j ? (t < 0.5 ? 0 : 1) : t; o.x = L(p.x, q.x, u); o.y = L(p.y, q.y, u); o.z = L(p.z, q.z, u); };
  mix(ball, a.ball, b.ball, 8);
  for (let i = 0; i < 22; i++) { const p = a.p[i], q = b.p[i], o = keep[i], s = near.p[i]; mix(o, p, q, 2.5); o.f = p.f + wrap(q.f - p.f) * t; o.vx = L(p.vx, q.vx, t); o.vz = L(p.vz, q.vz, t); o.act = s.act; o.ap = s.ap; o.at = p.act === q.act && q.at >= p.at ? L(p.at, q.at, t) : s.at; o.fast = s.fast; o.off = s.off; o.yel = s.yel; o.call = s.call; o.rid = s.rid; o.sta = s.sta; o.fit = s.fit; o.brace = s.brace; }
  return f;
}
export const nameOf = (clubs, i, rid) => CLUBS[clubs[i < 11 ? 0 : 1]].squad[rid];
