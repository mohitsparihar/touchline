// One person's end of a match with friends: smooths what arrives, and moves their own footballer at once.
import { CLUBS } from '../sim/teams.js';
import { movePlayer, tickAct, A } from '../sim/body.js';
import { DT, hyp } from '../sim/const.js';
import { newFrame, unpack, lerpFrame } from './frame.js';
import { PROTO } from './room.js';
const whole = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : a);
/** A Wi-Fi host is only somebody's phone, so numbers are made numbers and codes made letters before the page shows them. */
function tidy(o) {
  if ('code' in o) o.code = String(o.code).replace(/[^A-Za-z0-9]/g, '').slice(0, 7); if (Array.isArray(o.clubs)) o.clubs = [0, 1].map((i) => whole(o.clubs[i], 0, CLUBS.length - 1)); if (o.opts) { const q = o.opts; o.opts = { minutes: whole(q.minutes, 2, 10), rules: whole(q.rules, 0, 2), level: whole(q.level, 0, 4), ground: whole(q.ground, 0, 3), mustWin: q.mustWin === true }; }
  if (o.t === 'begin') { o.ground = whole(o.ground, 0, 3); o.clubs = o.clubs || [0, 1]; } if (o.t === 'score') o.l = (Array.isArray(o.l) ? o.l : []).slice(-60).map((g) => ({ s: whole(g?.s, 0, 1), i: whole(g?.i, 0, 21), side: whole(g?.side, 0, 1), rid: whole(g?.rid, 0, 17), min: whole(g?.min, 1, 99), own: g?.own === true }));
  if (o.t === 'stats') for (const k in o.s) o.s[k] = [0, 1].map((i) => Number(o.s[k]?.[i]) || 0); if (o.t === 'lobby') { o.people = Array.isArray(o.people) ? o.people.slice(0, 10).map((p) => ({ seat: whole(p?.seat, 1, 10), name: String(p?.name).slice(0, 12), side: whole(p?.side, 0, 1) })) : []; o.caps = Array.isArray(o.caps) ? o.caps : [0, 0]; o.ready = Array.isArray(o.ready) ? o.ready : []; } return o;
}
export class NetGame {
  /** link: {send(string), close()}. Feed arrivals to receive(). on: callbacks by message type. */
  constructor(link, on, clock = () => performance.now()) { this.link = link; this.on = on; this.now = clock; this.seat = 0; this.lobby = null; this.frames = []; this.out = newFrame(); this.pend = []; this.q = 0; this.evq = []; this.offset = null; this.delay = 70; this.jit = 8; this.me = null; this.w = 0; this.bw = 0; this.err = { x: 0, z: 0 }; this.ping = 0; this.last = clock(); this.clubs = null; this.names = {}; this.pool = []; this.tails = new Map(); this.liveWas = -1; this.carry = { x: 0, z: 0 }; }
  hello(name, aim, key, extra = {}) { this.tell({ t: 'hello', v: PROTO, name, aim, key, ...extra }); }
  tell(o) { this.link.send(JSON.stringify(o)); }
  receive(d) {
    this.last = this.now(); if (typeof d !== 'string') return this.picture(d); let o; try { o = JSON.parse(d); } catch { return; }
    tidy(o); if (o.t === 'welcome') { this.seat = o.seat; this.code = o.code; } else if (o.t === 'lobby') { this.lobby = o; for (const p of o.people) this.names[p.seat] = p.name; }
    else if (o.t === 'begin') { this.clubs = o.clubs; this.frames.length = 0; this.evq.length = 0; this.me = null; this.w = 0; this.offset = null; } else if (o.t === 'pong') { const r = this.now() - o.c; this.ping = this.ping ? this.ping * 0.7 + r * 0.3 : r; return; }
    else if (o.t === 'ev') { for (const e of o.l) this.evq.push([o.n, e]); return; } this.on[o.t]?.(o);
  }
  picture(buf) {
    const f = unpack(buf, this.pool.pop() || newFrame()); if (!f || !this.clubs) return; const t = this.now(), L = this.frames; if (L.length && f.n <= L[L.length - 1].n) { if (f.n < L[L.length - 1].n - 120) L.length = 0; else return; }
    const o = t - f.n / 60 * 1000; if (this.offset === null || o < this.offset - 400 || o > this.offset + 900) this.offset = o; else { const d = o - this.offset; this.jit += (Math.abs(d) - this.jit) * 0.05; this.offset += d < 0 ? d * 0.5 : d * 0.02; } this.delay += (Math.min(180, 42 + this.jit * 2.2) - this.delay) * 0.05;
    L.push(f); while (L.length > 40) this.pool.push(L.shift()); this.reconcile(f);
  }
  body(f) { const i = f.ctl[this.seat]; if (i < 0 || f.p[i].off) return null; const p = f.p[i], s = CLUBS[this.clubs[i < 11 ? 0 : 1]].squad[p.rid]; return { i, st: s.st, perk: s.perk, x: p.x, y: 0, z: p.z, f: p.f, vx: p.vx, vz: p.vz, vy: 0, act: p.act, at: p.at, ap: p.ap, sta: p.sta, fit: p.fit, cd: 0, fool: 0, tcd: 0, hot: 0, y0: p.y }; }
  free(f, i) { return f.phase === 'play' && i > -1 && !(f.held && f.own === i) && !(f.to === i && f.own < 0); }
  reconcile(f) {
    while (this.pend.length && ((f.ack[this.seat] - this.pend[0].q) & 65535) < 32768) this.pend.shift(); const b = this.body(f); if (!b) { this.me = null; return; } const own = f.own === b.i;
    for (const p of this.pend) { movePlayer(b, p.mx, p.mz, !!(p.b & 16), own, DT); tickAct(b, DT); } const old = this.me; if (old && old.i === b.i) { this.err.x += old.x - b.x; this.err.z += old.z - b.z; if (hyp(this.err.x, this.err.z) > 8) this.err.x = this.err.z = 0; } else { this.err.x = this.err.z = 0; this.w = 0; } b.own = own; this.me = b;
  }
  /** Called at 60 a second with what the thumbs are doing. */
  input(i) { this.q = (this.q + 1) & 65535; const r = (v) => Math.round((v || 0) * 100) / 100, p = { q: this.q, mx: r(i.mx), mz: r(i.mz), b: i.b, sx: r(i.sx), sz: r(i.sz) }; this.pend.push(p); if (this.pend.length > 45) this.pend.shift(); if (this.me) { movePlayer(this.me, p.mx, p.mz, !!(p.b & 16), this.me.own, DT); tickAct(this.me, DT); } if (this.q % 2 === 0 || p.b !== this.lb) this.link.send(JSON.stringify({ t: 'i', d: [p.q, p.mx, p.mz, p.b, p.sx, p.sz] })); this.lb = p.b; if (this.q % 60 === 0) this.beat(); }
  /** Says we are still here, and times the reply. */
  beat() { this.beatAt = this.now(); this.tell({ t: 'ping', c: this.beatAt }); }
  /** The frame to draw now, plus events that are due. */
  frame(dt) {
    const L = this.frames; if (!L.length) return null; const n = (this.now() - this.offset - this.delay) / 1000 * 60; let k = L.length - 1; while (k > 0 && L[k - 1].n > n) k--; const b = L[k], a = L[Math.max(0, k - 1)], t = b.n > a.n ? Math.max(0, Math.min(1.3, (n - a.n) / (b.n - a.n))) : 1;
    const f = lerpFrame(a, b, t, this.out), new_ = L[L.length - 1], i = f.ctl[this.seat]; this.events = []; while (this.evq.length && this.evq[0][0] <= n) this.events.push(this.evq.shift()[1]);
    let live = -1; const m = this.me, ok = m && m.i === i && this.free(new_, i) && f.phase === 'play' && !(this.lb & 4 && new_.own >= 0 && (new_.own < 11) !== (i < 11)); // Contain steers for you, so follow the host this.w += ((ok ? 1 : 0) - this.w) * Math.min(1, dt * 7); const e = Math.exp(-9 * dt); this.err.x *= e; this.err.z *= e;
    if (m && m.i === i && this.w > 0.01) { const p = f.p[i]; if (this.liveWas !== i) this.carry = this.tails.get(i) || { x: 0, z: 0 }; const c = this.carry, ck = Math.exp(-8 * dt); c.x *= ck; c.z *= ck; // back to someone I had only just let go of
      const ox = (m.x + this.err.x - p.x) * this.w + c.x, oz = (m.z + this.err.z - p.z) * this.w + c.z, own = f.own === i; this.bw += ((own ? 1 : 0) - this.bw) * Math.min(1, dt * (own ? 9 : 14)); if (hyp(ox, oz) < 9) { this.tails.set(i, { x: ox, z: oz }); live = i; p.x += ox; p.z += oz; if (m.act === p.act && !m.act) { p.f = m.f; p.vx = m.vx; p.vz = m.vz; } f.ball.x += ox * this.bw; f.ball.z += oz * this.bw; } } else this.bw = 0;
    // Footballers I have just let go of: their head start fades instead of vanishing.
    for (const [j, T] of this.tails) { if (j === live) continue; const k = Math.exp(-8 * dt); T.x *= k; T.z *= k; f.p[j].x += T.x; f.p[j].z += T.z; if (hyp(T.x, T.z) < 0.02 || f.phase !== 'play') this.tails.delete(j); }
    this.liveWas = live; return f;
  }
  get silent() { return this.now() - this.last; }
  close() { try { this.link.close(); } catch { /* already gone */ } }
}
// Wi-Fi codes: the host phone's local address squeezed into 4 to 6 easy letters.
const AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function ipToCode(ip) { const p = String(ip).split('.').map(Number); if (p.length !== 4 || p.some((x) => !(x >= 0 && x < 256))) return ''; let k, v, n; if (p[0] === 192 && p[1] === 168) { k = 0; v = p[2] * 256 + p[3]; n = 4; } else if (p[0] === 172 && p[1] >= 16 && p[1] < 32) { k = 1; v = (p[1] - 16) * 65536 + p[2] * 256 + p[3]; n = 5; } else if (p[0] === 10) { k = 2; v = p[1] * 65536 + p[2] * 256 + p[3]; n = 6; } else return ''; v = v * 4 + k; let s = ''; for (let i = 0; i < n; i++) { s = AB[v % 32] + s; v = Math.floor(v / 32); } return s; }
export function codeToIp(c) { const s = String(c).toUpperCase().replace(/[^A-Z0-9]/g, ''); let v = 0; for (const ch of s) { const i = AB.indexOf(ch); if (i < 0) return ''; v = v * 32 + i; } const k = v % 4; v = Math.floor(v / 4); if (s.length === 4 && k === 0 && v < 65536) return `192.168.${v >> 8}.${v & 255}`; if (s.length === 5 && k === 1 && v < 1048576) return `172.${16 + (v >> 16)}.${v >> 8 & 255}.${v & 255}`; if (s.length === 6 && k === 2 && v < 16777216) return `10.${v >> 16}.${v >> 8 & 255}.${v & 255}`; return ''; }
