// A room: lobby, people coming and going, and the match itself. Runs unchanged on the server and on a phone hosting over Wi-Fi.
import { Match } from '../sim/match.js';
import { CLUBS, FORMATIONS } from '../sim/teams.js';
import { frameOf, newFrame, pack } from './frame.js';
export const PROTO = 2, SEATS = 10, PAUSE = 30, HALF = 20;
const AD = 'Happy Lucky Speedy Sunny Clever Mighty Jolly Breezy Cosmic Turbo Sneaky Golden'.split(' '), NO = 'Mango Tiger Parrot Yak Otter Gecko Samosa Rocket Panda Kite Falcon Mongoose'.split(' ');
export const randomName = (r = Math.random) => { for (;;) { const n = AD[Math.floor(r() * AD.length)] + NO[Math.floor(r() * NO.length)]; if (n.length <= 12) return n; } };
const BAD = /fuck|shit|cunt|bitch|nigg|fagg|rape|dick|cock|pussy|whore|slut|porn|penis|vagina|nazi|hitler|bastard|chut|bhos|madar|behen ?ch|gaand|lund|randi|harami|asshole|sex/;
/** A safe nickname: letters, digits and spaces, 12 at most, nothing rude. */
export function cleanName(s) { const n = (typeof s === 'string' ? s.slice(0, 60) : '').normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} ]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12).trim(); const k = n.toLowerCase().replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/4/g, 'a').replace(/5/g, 's').replace(/ /g, ''); return !n || BAD.test(k) ? randomName() : n; }
const int = (v, a, b, d) => (Number.isInteger(v) && v >= a && v <= b ? v : d), num = (v) => (typeof v === 'number' && v >= -1 && v <= 1 ? v : 0);

export class Room {
  /** send(id, object) for messages, frame(id, ArrayBuffer) for pictures of the match. */
  constructor({ send, frame, code = '', now = () => Date.now(), seed }) { this.send = send; this.bin = frame; this.code = code; this.now = now; this.seed = seed; this.people = new Map(); this.opts = { minutes: 4, rules: 0, level: 2, mustWin: false, ground: 0 }; this.clubs = [0, 1]; this.host = 0; this.m = null; this.acc = 0; this.f = newFrame(); this.ack = {}; this.inputs = new Map(); this.paused = null; this.ready = new Set(); this.touched = now(); this.gone = []; }
  get size() { return this.people.size; }
  all(o) { for (const id of this.people.keys()) this.send(id, o); }
  bySeat(s) { for (const [id, p] of this.people) if (p.seat === s) return [id, p]; return null; }
  count(s) { let n = 0; for (const p of this.people.values()) if (p.side === s) n++; return n; }
  captain(s) { let c = null; for (const p of this.people.values()) if (p.side === s && (!c || p.at < c.at)) c = p; return c ? c.seat : 0; }
  lobby() { this.all({ t: 'lobby', code: this.code, host: this.host, people: [...this.people.values()].map((p) => ({ seat: p.seat, name: p.name, side: p.side })), clubs: this.clubs, opts: this.opts, caps: [this.captain(0), this.captain(1)], playing: !!this.m, ready: [...this.ready] }); }
  begin() {
    this.ready.clear(); this.paused = null; this.inputs.clear(); this.ack = {}; for (const p of this.people.values()) Object.assign(p, { pauses: 1, quiet: 0, away: false }); this.gone = [];
    const used = [0, 1].map((s) => this.count(s) > 0); this.m = new Match({ clubs: this.clubs, minutes: this.opts.minutes, rules: this.opts.rules, levels: used.map((u) => (u ? 2 : this.opts.level)), mustWin: this.opts.mustWin, ground: this.opts.ground, seed: this.seed ?? Math.floor(Math.random() * 1e9), halfWait: HALF, people: [...this.people.values()].map((p) => ({ id: p.seat, side: p.side, name: p.name, aim: p.aim })) });
    this.acc = 0; this.n = 0; this.lobby(); for (const id of this.people.keys()) this.start(id);
  }
  start(id) { this.send(id, { t: 'begin', clubs: this.m.sides.map((s) => s.club), ground: this.m.ground, minutes: this.m.minutes, rules: this.m.rules }); this.sides(id); this.send(id, { t: 'score', l: this.m.scorers }); if (this.paused) { const p = this.bySeat(this.paused.seat); this.send(id, { t: 'pause', on: true, name: p ? p[1].name : '', seat: this.paused.seat, left: this.paused.left }); } }
  sides(id) { const o = { t: 'sides', s: this.m.sides.map((s) => ({ form: s.form, style: s.style, xi: s.xi, bench: s.bench, used: s.used })) }; if (id === undefined) this.all(o); else this.send(id, o); }
  join(id, o) {
    if (this.people.has(id)) return; if (o?.v !== PROTO) return this.send(id, { t: 'err', c: 'version', m: (o?.v | 0) < PROTO ? 'Your game is older than this room. Update your game to join.' : 'This room is running an older version. The host needs to update.' });
    const key = typeof o.key === 'string' ? o.key.slice(0, 40) : '';
    // The same phone again, before its old connection was noticed dead: retire the old one so it gets its place back.
    let hosted = false; if (key) for (const [old, q] of [...this.people]) if (q.key === key) { hosted = q.seat === this.host; this.send(old, { t: 'err', c: 'closed', m: 'You joined again from somewhere else.' }); this.leave(old, true); }
    if (this.size >= SEATS) return this.send(id, { t: 'err', c: 'full', m: 'This room is full.' });
    const back = key ? this.gone.find((g) => g.key === key) : null; this.gone = this.gone.filter((g) => g !== back);
    let seat = back && !this.bySeat(back.seat) ? back.seat : 1; if (!back || seat !== back.seat) while (this.bySeat(seat) || this.gone.some((g) => g.seat === seat)) if (++seat > SEATS) { seat = 1; while (this.bySeat(seat)) seat++; this.gone = this.gone.filter((g) => g.seat !== seat); break; }
    let side = back ? back.side : this.count(0) <= this.count(1) ? 0 : 1; if (this.count(side) >= 5) side = 1 - side;
    const p = { seat, side, name: cleanName(o.name), aim: int(o.aim, 0, 2, 2), key, at: back && !this.count(side) ? back.at : this.now(), pauses: back ? back.pauses : 1, quiet: 0, away: false }; this.people.set(id, p); this.touched = this.now(); if (!this.host || hosted) this.host = seat;
    this.send(id, { t: 'welcome', seat, code: this.code, v: PROTO }); if (this.m && !this.m.over) { this.m.addPerson({ id: seat, side, name: p.name, aim: p.aim }); this.start(id); } else if (this.m) this.start(id); this.lobby(); this.all({ t: 'note', m: `${p.name} ${back ? 'is back' : 'joined'}` });
  }
  leave(id, quietly = false) {
    const p = this.people.get(id); if (!p) return; this.people.delete(id); this.touched = this.now(); this.ready.delete(p.seat); this.inputs.delete(p.seat); if (this.m && !this.m.over) { this.m.removePerson(p.seat); }
    if (p.key) { this.gone.push({ key: p.key, seat: p.seat, side: p.side, at: p.at, pauses: p.pauses }); if (this.gone.length > 20) this.gone.shift(); }
    if (this.host === p.seat) { let n = null; for (const q of this.people.values()) if (!n || q.at < n.at) n = q; this.host = n ? n.seat : 0; } if (this.paused && this.paused.seat === p.seat) this.unpause(); if (quietly) return; this.lobby(); this.all({ t: 'note', m: this.m && !this.m.over ? `${p.name} left. The CPU has taken over.` : `${p.name} left` }); this.checkReady();
  }
  unpause() { this.paused = null; this.all({ t: 'pause', on: false }); }
  checkReady() { if (!this.m || !this.size) return; for (const p of this.people.values()) if (!this.ready.has(p.seat)) return; this.ready.clear(); if (this.m.phase === 'half') this.m.resume(); else if (this.m.phase === 'goal') this.m.wait = Math.min(this.m.wait, 0.05); else if (this.m.over) this.begin(); }
  onMessage(id, o) {
    const p = this.people.get(id); if (!p || !o || typeof o !== 'object') return; const host = p.seat === this.host, cap = this.captain(p.side) === p.seat, idle = !this.m || this.m.over;
    switch (o.t) {
      case 'i': { const d = o.d; if (!Array.isArray(d) || d.length < 4) return; this.touched = this.now(); p.quiet = 0; if (p.away && this.m && !this.m.over) { p.away = false; this.m.addPerson({ id: p.seat, side: p.side, name: p.name, aim: p.aim }); } this.ack[p.seat] = int(d[0], 0, 65535, 0); this.inputs.set(p.seat, { mx: num(d[1]), mz: num(d[2]), b: int(d[3], 0, 127, 0), sx: num(d[4]), sz: num(d[5]) }); return; }
      case 'ping': return this.send(id, { t: 'pong', c: typeof o.c === 'number' ? o.c : 0 });
      case 'side': { const s = int(o.s, 0, 1, p.side); if (idle && s !== p.side && this.count(s) < 5) { p.side = s; p.at = this.now(); this.lobby(); } break; }
      case 'club': { const s = int(o.s, 0, 1, p.side), c = int(o.c, 0, CLUBS.length - 1, -1); if (idle && c >= 0 && (this.captain(s) === p.seat || (host && !this.captain(s)))) { this.clubs[s] = c; this.lobby(); } break; }
      case 'opts': if (host && idle) { const q = this.opts, n = o.o || {}; this.opts = { minutes: [2, 4, 6, 10].includes(n.minutes) ? n.minutes : q.minutes, rules: int(n.rules, 0, 2, q.rules), level: int(n.level, 0, 4, q.level), mustWin: typeof n.mustWin === 'boolean' ? n.mustWin : q.mustWin, ground: int(n.ground, 0, 3, q.ground) }; this.lobby(); } break;
      case 'start': if (host && idle) this.begin(); break;
      case 'back': if (host && this.m) { this.m = null; this.ready.clear(); this.gone = []; this.lobby(); this.all({ t: 'tolobby' }); } break;
      case 'aim': p.aim = int(o.a, 0, 2, p.aim); { const h = this.m?.people.get(p.seat); if (h) h.aim = p.aim; } break;
      case 'sheet': if (this.m && !this.m.over && cap) { const c = {}; if (Object.hasOwn(FORMATIONS, o.form)) c.form = o.form; if (['attack', 'balanced', 'defend'].includes(o.style)) c.style = o.style; if (Array.isArray(o.subs)) c.subs = o.subs.slice(0, 5).filter((x) => Array.isArray(x) && Number.isInteger(x[0]) && Number.isInteger(x[1])); this.m.change(p.side, c); this.send(id, { t: 'note', m: 'Changes will happen at the next break' }); } break;
      case 'pause': if (!this.m || this.m.over) break; if (this.paused) { if (this.paused.seat === p.seat && o.on === false) this.unpause(); } else if (o.on !== false) { if (p.pauses > 0) { p.pauses--; this.paused = { seat: p.seat, left: PAUSE }; this.all({ t: 'pause', on: true, name: p.name, seat: p.seat, left: PAUSE }); } else this.send(id, { t: 'note', m: 'You have used your pause' }); } break;
      case 'ready': if (this.m && ['half', 'goal', 'full'].includes(this.m.phase)) { this.ready.add(p.seat); if (this.m.phase !== 'goal') this.lobby(); this.checkReady(); } break;
      default:
    }
    this.touched = this.now();
  }
  /** Runs the match forward by real seconds. Long gaps are dropped, never fast-forwarded. */
  tick(dt) {
    const m = this.m; if (!m || !this.size) return; if (this.paused) { this.paused.left -= dt; if (this.paused.left <= 0) this.unpause(); return; }
    // A phone that goes quiet (a call, the home button) stops running at once, and the CPU covers after a few seconds.
    for (const p of this.people.values()) { p.quiet += Math.min(dt, 0.1); if (p.quiet > 0.5) this.inputs.set(p.seat, { mx: 0, mz: 0, b: 0, sx: 0, sz: 0 }); if (p.quiet > 4 && !p.away && !m.over) { p.away = true; m.removePerson(p.seat); this.all({ t: 'note', m: `${p.name} is away. The CPU is covering.` }); } }
    this.acc = Math.min(this.acc + dt, 0.1); let sent = false; while (this.acc >= 1 / 60) { this.acc -= 1 / 60; const ph = m.phase; m.step(this.inputs); if (ph !== m.phase) this.ready.clear(); this.n++; if (this.n % 2 === 0) sent = true; }
    if (m.events.length) { const l = m.events.splice(0); this.all({ t: 'ev', n: m.n, l }); if (l.some((e) => e.e === 'sub' || e.e === 'card' || e.e === 'sheet')) this.sides(); if (l.some((e) => e.e === 'goal')) this.all({ t: 'score', l: m.scorers }); if (l.some((e) => e.e === 'half' || e.e === 'full')) { const s = m.stats; this.all({ t: 'stats', s: { shots: s.shots, on: s.on.map((v, i) => v + s.saves[1 - i]), saves: s.saves, fouls: s.fouls, corners: s.corners, cards: s.cards, tackles: s.tackles, poss: s.poss.map((v) => Math.round(v / Math.max(1, s.poss[0] + s.poss[1]) * 100)) } }); this.lobby(); } }
    if (sent) { const b = pack(frameOf(m, this.f, this.ack)); for (const id of this.people.keys()) this.bin(id, b); }
  }
}
