// One match of football. Pure rules and movement: no screen, sound or network. Same code on the phone, the Wi-Fi host and the server.
import { DT, HL, HW, GOAL_W, GOAL_H, BOX_X, BOX_Z, SPOT_X, SIX_X, BALL_R, WALL_D, B, clamp, hyp, rng } from './const.js';
import { newBall, stepBall, predict } from './ball.js';
import { CLUBS, FORMATIONS } from './teams.js';
import { A, start, busy, movePlayer, tickAct, dribble, kick, bodies, contacts, topSpeed, turn } from './body.js';
import { LV, plan, think } from './ai.js';
import { keeper, hands, holdBall } from './keeper.js';
import { newPerson, assign, person, bestFree, nearestPerson } from './people.js';
import { arrange, aiRestart, behindView, shove } from './setpiece.js';

export class Match {
  constructor(o) {
    this.rnd = rng(o.seed ?? 1); this.minutes = o.minutes || 4; this.rules = o.rules || 0; this.levels = o.levels || [2, 2]; this.mustWin = !!o.mustWin; this.ground = o.ground || 0; this.wet = this.ground === 2 ? 1 : 0; this.halfWait = o.halfWait ?? 8;
    this.sides = o.clubs.map((c, i) => ({ club: c, form: o.forms?.[i] || CLUBS[c].form, style: o.styles?.[i] || CLUBS[c].style, xi: [...Array(11).keys()], bench: [11, 12, 13, 14, 15, 16, 17], used: 0, gone: [] }));
    this.p = []; for (let s = 0; s < 2; s++) for (let i = 0; i < 11; i++) { const p = { i: s * 11 + i, side: s, slot: i, who: null, off: false }; this.p.push(p); this.dress(p, i); }
    this.sideT = [this.p.slice(0, 11), this.p.slice(11)];
    this.ball = Object.assign(newBall(), { to: -1, toT: 0, kt: 0, tx: 0, tz: 0 }); this.owner = -1; this.held = false; this.heldT = 0;
    this.half = 1; this.played = 0; this.score = [0, 0]; this.scorers = []; this.events = []; this.path = predict(this.ball, []); this.pathAge = 0; this.n = 0;
    this.lines = [0, 0]; this.dline = [-30, -30]; this.chase = [-1, -1]; this.cover = [-1, -1]; this.press = [-1, -1]; this.help = [0, 0]; this.sup = [-1, -1]; this.slow = [false, false]; this.ballSide = -1; this.flag = new Set(); this.flagLine = 0; this.adv = null; this.shot = null; this.last = 0; this.lastI = -1; this.lastKick = { i: -1, side: 0, t: 99 };
    this.stats = { shots: [0, 0], on: [0, 0], poss: [0, 0], tackles: [0, 0], saves: [0, 0], fouls: [0, 0], corners: [0, 0], cards: [0, 0] };
    this.rot = [{ set: 0, pen: 0, keep: 0 }, { set: 0, pen: 0, keep: 0 }]; this.changes = [null, null]; this.shoot = null; this.set = null; this.next = null; this.wait = 0; this.over = false; this.kick1 = o.seed & 1;
    this.people = new Map(); (o.people || []).forEach((h) => this.addPerson(h));
    this.etas(); arrange(this, { type: 'kickoff', side: this.kick1, x: 0, z: 0 });
  }
  dress(p, rid) { const q = CLUBS[this.sides[p.side].club].squad[rid]; Object.assign(p, { rid, st: q.st, perk: q.perk, x: p.x || 0, z: p.z || 0, y: 0, vx: 0, vz: 0, vy: 0, f: 0, sta: 1, fit: 1, act: 0, at: 0, ap: 0, cd: 0, fool: 0, tcd: 0, hot: 0, touch: 0, since: 0, wx: 0, wz: 0, tx: 0, tz: 0, sprint: false, rush: false, fast: false, brace: false, runT: 0, runZ: 0, call: 0, callT: 0, eta: 9, ix: 0, iz: 0, yel: 0, fouls: 0, see: 0, kick: null, held: null, face: undefined, did: false }); }
  dir(s) { return this.shoot ? (s === this.shoot.side ? 1 : -1) : (s ? -1 : 1) * (this.half === 2 ? -1 : 1); }
  team(s) { return this.sideT[s]; }
  lv(s) { return LV[this.hasPeople(s) ? 2 : this.levels[s]]; }
  runs(s) { let n = 0; for (const p of this.team(s)) if (p.runT > 0) n++; return n; }
  hasPeople(s) { for (const h of this.people.values()) if (h.side === s) return true; return false; }
  errOf(p) { return p.who !== null ? [0.85, 0.75, 0.62][this.people.get(p.who)?.aim ?? 2] : this.lv(p.side).err; }
  inBox(s, x, z) { return -this.dir(s) * x > BOX_X && Math.abs(x) < HL + 0.5 && Math.abs(z) < BOX_Z; }
  say(e) { if (this.events.length < 200) this.events.push(e); }
  assign(h, i) { assign(this, h, i); }
  nearestPerson(s, i) { return nearestPerson(this, s, i); }
  addPerson(o) { const h = newPerson(o); this.people.set(h.id, h); const i = bestFree(this, h); if (i >= 0) assign(this, h, i); return h; }
  removePerson(id) { const h = this.people.get(id); if (!h) return; if (h.idx >= 0) { const p = this.p[h.idx]; p.who = null; p.brace = false; p.kick = null; p.wx = p.wz = 0; } this.people.delete(id); if (this.set) { if (this.set.who === id) this.set.who = null; if (this.set.kwho === id) this.set.kwho = null; } }
  /** Captain's orders, kept until play next stops. */
  change(s, c) { this.changes[s] = { ...(this.changes[s] || {}), ...c }; }
  applyChanges() {
    for (let s = 0; s < 2; s++) {
      const c = this.changes[s], S = this.sides[s]; this.changes[s] = null;
      if (c) { this.say({ e: 'sheet', s }); if (FORMATIONS[c.form]) S.form = c.form; if (['attack', 'balanced', 'defend'].includes(c.style)) S.style = c.style; if (Array.isArray(c.subs)) for (const x of c.subs.slice(0, 5)) if (Array.isArray(x)) this.sub(s, x[0], x[1]); }
      else if (this.half === 2 && this.played > this.halfLen * 0.25 && !this.shoot && !S.manual) { let w = null; for (const p of this.team(s)) if (p.slot && !p.off && p.fit < 0.66 && (!w || p.fit < w.fit)) w = p; if (w && this.rnd() < 0.5) { const pos = FORMATIONS[S.form][w.slot][0], r = S.bench.map((i) => [i, CLUBS[S.club].squad[i]]).filter((x) => x[1].pos !== 'GK').sort((a, b) => this.fits(b[1], pos) - this.fits(a[1], pos))[0]; if (r) this.sub(s, w.slot, r[0]); } }
      if (c?.subs) S.manual = true;
    }
  }
  fits(q, pos) { return (q.pos === pos ? 30 : q.pos[0] === pos[0] || q.pos.slice(-1) === pos.slice(-1) ? 15 : 0) + (q.st.pace + q.st.passing) / 10; }
  sub(s, slot, rid) { const S = this.sides[s], p = this.team(s)[slot], k = S.bench.indexOf(rid); if (!p || p.off || k < 0 || S.used >= 5) return false; const out = p.rid, keep = { x: p.x, z: p.z, f: p.f }, who = p.who; S.bench.splice(k, 1); S.gone.push(out); S.xi[slot] = rid; S.used++; this.dress(p, rid); Object.assign(p, keep); p.who = who; this.say({ e: 'sub', s, i: p.i, out, in: rid }); return true; }
  get halfLen() { return this.minutes * 30; }
  /** Match minutes for the scoreboard, 0 to 90. */
  get clock() { return (this.half - 1) * 45 + Math.min(45, this.played / this.halfLen * 45); }

  // ---- referee
  offsideAt(q) { const d = this.dir(q.side); return q.x * d > Math.max(0, this.lines[q.side], this.ball.x * d) + 0.25; }
  refLines() { for (let s = 0; s < 2; s++) { const d = this.dir(s); let a = -99, b = -99; for (const o of this.team(1 - s)) if (!o.off) { const x = o.x * d; if (x > a) { b = a; a = x; } else if (x > b) b = x; } this.lines[s] = b; let sum = 0, n = 0; for (const p of this.team(s)) if (!p.off && p.slot > 0 && p.slot < 5 && FORMATIONS[this.sides[s].form][p.slot][1] < -0.5) { sum += p.tx * this.dir(s); n++; } this.dline[s] = n ? sum / n - 1.5 : -30; } }
  touched(p) {
    if (this.adv && p.side !== this.adv.side && this.phase === 'play' && this.owner !== p.i) this.adv.lost = true;
    this.last = p.side; this.lastI = p.i;
    if (this.flag.size && this.phase === 'play') {
      if (p.side !== this.lastKick.side) this.flag.clear();
      else if (this.flag.has(p.i)) { const d = this.dir(1 - p.side); this.say({ e: 'offside', i: p.i, x: this.flagLine }); this.say({ e: 'whistle' }); this.flag.clear(); this.restart('freekick', 1 - p.side, clamp(p.x, -HL + 6, HL - 6), p.z, { indirect: true, delay: 1.1 }); }
      else if (p.i !== this.lastKick.i) this.flag.clear();
    }
  }
  kicked(p, mate, type) {
    const was = this.phase === 'set' ? this.set.type : null; this.refLines(); this.flag.clear();
    if (this.rules === 0 && !['throwin', 'goalkick', 'corner'].includes(was) && !this.shoot) { const d = this.dir(p.side); this.flagLine = Math.max(0, this.lines[p.side], this.ball.x * d) * d; for (const q of this.team(p.side)) if (q !== p && !q.off && this.offsideAt(q)) this.flag.add(q.i); }
    this.lastKick = { i: p.i, side: p.side, t: 0 }; this.last = p.side; this.lastI = p.i; for (const q of this.team(p.side)) q.call = 0;
    if (was) { if (was === 'penalty') this.penaltyDive(); this.phase = 'play'; if (this.shoot) this.shoot.live = 0; this.set = null; }
    this.path = predict(this.ball, this.path, this.wet); this.pathAge = 0; this.etas();
    const h = p.who !== null ? this.people.get(p.who) : null; if (h && !mate && type === 'shoot') h.auto = 1;
    if (h && !mate && type !== 'shoot') { let q = null; for (const t of this.team(p.side)) if (t !== p && !t.off && t.slot && t.who === null && (!q || t.eta < q.eta)) q = t; if (q && q.eta < 4) { this.ball.to = q.i; mate = q; } }
    // Pass and go: having given it, he sets off for the return.
    if (mate && p.slot && !was && (!h || mate.who === null) && type !== 'long' && p.x * this.dir(p.side) > -15 && this.runs(p.side) < 2 && this.rnd() < this.lv(p.side).run * 0.45) { p.runT = 1.5; p.runZ = clamp(p.z + Math.sign(p.z - mate.z || 1) * 3, -HW + 3, HW - 3); }
    if (h && mate && mate.who === null && mate.slot) assign(this, h, mate.i); else if (h && !p.slot) { const i = bestFree(this, h); if (i >= 0) assign(this, h, i); }
  }
  gained(p) {
    if (this.ballSide !== p.side) { this.ballSide = p.side; this.slow[p.side] = this.sides[p.side].style !== 'attack' && this.rnd() < 0.4; } // sometimes a side takes its time
    this.flag.clear(); for (const q of this.team(1 - p.side)) q.runT = 0; if (this.adv && this.adv.side !== p.side) this.adv.lost = true;
    if (p.who === null && this.hasPeople(p.side)) { const h = nearestPerson(this, p.side, p.i); if (h) assign(this, h, p.i); }
    for (const h of this.people.values()) if (h.side !== p.side && h.aim === 2 && h.auto <= 0) { const q = this.p[h.idx]; if (q && hyp(q.x - p.x, q.z - p.z) > 15) { h.auto = 1.5; const i = bestFree(this, h); if (i >= 0) assign(this, h, i); } }
  }
  foul(p, q, sev) {
    if (this.rules === 2 || this.phase !== 'play' || this.shoot) return; const b = this.ball, pen = this.inBox(p.side, q.x, q.z), had = this.owner === q.i, d = this.dir(q.side);
    p.fouls++; this.stats.fouls[p.side]++; this.say({ e: 'foul', i: p.i });
    if (this.rules === 0) {
      let cover = 0; for (const o of this.team(p.side)) if (!o.off && o.slot && o !== p && (o.x - q.x) * d > 0) cover++;
      const clear = had && hyp(d * HL - q.x, q.z) < 30 && !cover; if (sev > 1.02 || (clear && !pen)) this.card(p, 2); else if (sev > 0.74 || clear || p.fouls === 3 || p.fouls === 5) this.card(p, 1);
    }
    const f = { side: q.side, x: pen ? d * SPOT_X : clamp(q.x, -HL + 1, HL - 1), z: pen ? 0 : clamp(q.z, -HW + 0.5, HW - 0.5), pen, who: q.who, taker: pen && q.slot && q.who !== null ? q.i : undefined, t: 2 };
    if (had) this.owner = -1;
    let us = 9, them = 9; for (const r of this.p) if (!r.off && r !== q) { if (r.side === q.side) us = Math.min(us, r.eta); else them = Math.min(them, r.eta); }
    if (!pen && us + 0.15 < them && b.x * d > -10) { this.adv = f; this.say({ e: 'advantage' }); } else this.giveFoul(f);
  }
  giveFoul(f) { this.adv = null; this.say({ e: 'whistle' }); if (f.pen) this.say({ e: 'penalty', s: f.side }); this.restart(f.pen ? 'penalty' : 'freekick', f.side, f.x, f.z, { delay: 1.3, who: f.pen ? f.who : null, taker: f.taker }); }
  card(p, c) {
    this.stats.cards[p.side]++; if (c === 1 && ++p.yel === 2) { this.say({ e: 'card', c: 1, i: p.i }); c = 2; } this.say({ e: 'card', c, i: p.i, rid: p.rid }); if (c < 2) return;
    let out = p; const S = this.sides[p.side];
    if (!p.slot) { // a keeper goes: the spare keeper replaces him and a forward makes way
      const l = this.team(p.side).filter((q) => q.slot && !q.off); out = l[l.length - 1]; const g = S.bench.find((i) => CLUBS[S.club].squad[i].pos === 'GK'); S.gone.push(p.rid); if (g !== undefined && S.used < 5) this.sub(p.side, 0, g); else { S.xi[0] = out.rid; this.dress(p, out.rid); p.x = -this.dir(p.side) * (HL - 1.5); }
    }
    if (!out) return; out.off = true; S.gone.push(out.rid); if (this.owner === out.i) this.owner = -1; const h = out.who !== null ? this.people.get(out.who) : null; out.who = null; out.x = 0; out.z = HW + 30; out.vx = out.vz = 0; out.eta = 99; if (h) { h.idx = -1; const i = bestFree(this, h); if (i >= 0) assign(this, h, i); }
  }
  restart(type, side, x, z, o = {}) { if (this.phase !== 'play') return; this.phase = 'out'; this.next = { type, side, x, z, ...o }; this.wait = o.delay ?? 0.9; this.adv = null; if (type === 'corner') this.stats.corners[side]++; }
  goal(s) {
    const lk = this.lastKick, own = this.last !== s && !(lk.side === s && lk.t < 5), i = own ? this.lastI : this.last === s ? this.lastI : lk.i, p = this.p[i];
    this.shot = null; this.stats.on[s]++;
    if (this.shoot) return this.shootResult(true);
    this.score[s]++; this.scorers.push({ s, i, rid: p.rid, side: p.side, min: Math.max(1, Math.ceil(this.clock)), own }); this.say({ e: 'goal', s, i, rid: p.rid, own }); this.phase = 'goal'; this.wait = 8; this.next = { type: 'kickoff', side: 1 - s, x: 0, z: 0 }; this.owner = -1; this.held = false; this.adv = null;
    for (const q of this.p) { q.kick = null; if (q.off) continue; if (q.side === s && q.slot) start(q, A.JOY, q.i % 3); else if (q.side !== s) start(q, A.SAD); }
    this.hero = own ? this.team(s)[10].i : i;
  }
  // ---- penalties
  penaltyDive() {
    const S = this.set, k = this.p[S.side ? 0 : 11], h = S.kwho ? this.people.get(S.kwho) : null, d = this.dir(S.side), gx = d * HL; let z = 0, t = 9; const b = this.ball; for (const q of predict(b, [], this.wet)) if (q.x * d <= HL) z = q.z;
    let to, late = 0.16;
    if (h) to = Math.abs(h.in.mx) > 0.3 ? Math.sign(h.in.mx * d) * 2.6 * Math.min(1, Math.abs(h.in.mx) + 0.2) : 0;
    else { const right = this.rnd() < 0.3 + k.st.keeping * 0.0025 * this.lv(k.side).keep; to = right ? z + this.rnd.gauss() * 0.7 : (this.rnd() < 0.25 ? 0 : -Math.sign(z || 1) * 2.4); }
    this.dive = { p: k, to, t: late };
  }
  shootResult(ok) {
    const S = this.shoot; if (!S || S.done) return; S.done = true; S.n[S.side]++; S.marks[S.side].push(ok ? 1 : 0); if (ok) S.s[S.side]++; this.say({ e: ok ? 'pengoal' : 'penmiss', s: S.side }); this.phase = 'out'; this.owner = -1; this.held = false; this.wait = 1.7; this.next = null;
    const [a, b] = S.s, [x, y] = S.n, la = Math.max(0, 5 - x), lb = Math.max(0, 5 - y); S.win = a > b + lb && (x >= 5 && y >= 5 ? x === y : true) ? 0 : b > a + la && (x >= 5 && y >= 5 ? x === y : true) ? 1 : -1;
  }
  startShootout() { this.shoot = { side: this.rnd() < 0.5 ? 0 : 1, n: [0, 0], s: [0, 0], marks: [[], []], turn: [0, 0], win: -1, live: 0 }; this.say({ e: 'shootout' }); this.nextPenalty(); }
  nextPenalty() { const S = this.shoot; S.done = false; S.live = 0; const L = this.team(S.side).filter((p) => p.slot && !p.off).sort((a, b) => b.st.shooting - a.st.shooting), t = L[S.turn[S.side]++ % L.length]; arrange(this, { type: 'penalty', side: S.side, x: SPOT_X, z: 0, taker: t.i }); }
  finish() { this.phase = 'full'; this.over = true; this.owner = -1; this.held = false; this.say({ e: 'full' }); const w = this.winner; for (const p of this.p) if (!p.off) { p.wx = p.wz = 0; start(p, w === p.side ? A.JOY : w < 0 ? 0 : A.SAD); } }
  get winner() { return this.shoot ? this.shoot.win : this.score[0] > this.score[1] ? 0 : this.score[1] > this.score[0] ? 1 : -1; }
  /** Someone is ready for the second half. */
  resume() { if (this.phase === 'half') this.wait = 0; }

  etas() {
    const q = this.path; for (const p of this.p) {
      if (p.off) { p.eta = 99; continue; } const v = topSpeed(p, true) * 0.94; let hit = -1, pd = 0;
      for (let k = 0; k <= 30; k++) { const c = q[k]; if (c.y > 1.9) continue; const dx = c.x - p.x, dz = c.z - p.z, D = hyp(dx, dz); pd = D; const t = Math.max(0, D - 0.6) / v + (D > 0.6 ? Math.max(0, 1 - (p.vx * dx + p.vz * dz) / (D * v)) * 0.17 : 0); if (t <= c.t + 0.03) { hit = k; p.eta = c.t; break; } }
      const c = q[hit < 0 ? 30 : hit]; if (hit < 0) p.eta = 3 + Math.max(0, pd - 1) / v; p.ix = clamp(c.x, -HL - 1, HL + 1); p.iz = clamp(c.z, -HW - 1, HW + 1); if (p.fool > 0) p.eta += p.fool; if (busy(p)) p.eta += 0.5;
    }
  }

  step(inputs) {
    const dt = DT, b = this.ball; this.n++; for (const h of this.people.values()) { const i = inputs && inputs.get(h.id); if (i) h.in = i; }
    this.pathAge += dt; if (this.n % 6 === 0) { this.path = predict(b, this.path, this.wet); this.pathAge = 0; this.etas(); }
    if (this.n % 12 === 0) { this.refLines(); if (this.phase !== 'half' && this.phase !== 'full') plan(this, 0); } else if (this.n % 12 === 6 && this.phase !== 'half' && this.phase !== 'full') plan(this, 1);
    b.kt += dt; this.lastKick.t += dt; if (this.shot) { this.shot.t += dt; if (this.shot.t > 3) this.shot = null; }
    for (let s = 0; s < 2; s++) if (this.help[s] > 0) this.help[s] -= dt;
    for (const p of this.p) { tickAct(p, dt); if (p.call > 0) p.call -= dt; if (p.runT > 0) p.runT -= dt; p.face = undefined; }
    switch (this.phase) {
      case 'play': this.live(dt); break;
      case 'set': this.ready(dt); break;
      case 'out': case 'goal': this.idle(dt); this.wait -= dt; if (this.wait <= 0) { if (this.shoot) { if (this.shoot.win >= 0) this.finish(); else { this.shoot.side = 1 - this.shoot.side; this.nextPenalty(); } } else if (this.ended()) break; else arrange(this, this.next); } break;
      case 'half': this.wait -= dt; if (this.wait <= 0) { this.half = 2; this.played = 0; for (const p of this.p) p.sta = p.fit; arrange(this, { type: 'kickoff', side: 1 - this.kick1, x: 0, z: 0 }); } break;
      default: this.idle(dt);
    }
  }
  ended() {
    if (this.played < this.halfLen) return false; if (this.phase === 'play') { const G = hyp(Math.abs(b_(this).x) - HL, b_(this).z); if ((G < 26 || this.adv) && this.played < this.halfLen + 5) return false; } else if (this.next && this.next.type === 'penalty') return false;
    this.say({ e: 'whistle', long: true }); this.owner = -1; this.held = false; this.adv = null;
    if (this.half === 1) { this.phase = 'half'; this.wait = this.halfWait; this.say({ e: 'half' }); } else if (this.mustWin && this.score[0] === this.score[1]) this.startShootout(); else this.finish(); return true;
  }
  live(dt) {
    const b = this.ball; let own = this.owner >= 0 ? this.p[this.owner] : null;
    if (!this.shoot) { this.played += dt; if (own) this.stats.poss[own.side] += dt; if (this.ended()) return; }
    else { this.shoot.live += dt; if (this.held || this.shoot.live > 3.2 || (this.shoot.live > 0.5 && (b.vx < 0.5 || Math.abs(b.x) > HL + 0.6 && !b.inNet)) && this.shoot.live > 0.9) return this.shootResult(false); }
    if (this.adv) { this.adv.t -= dt; if (this.adv.lost) return this.giveFoul(this.adv); if (this.adv.t <= 0) this.adv = null; }
    // Whoever faced a penalty gets an outfield player back once it has been dealt with.
    for (const h of this.people.values()) { if (h.idx >= 0 && h.idx % 11 === 0 && !this.shoot && !(this.held && this.owner === h.idx)) { h.gk = (h.gk || 0) + dt; if (h.gk > 1.2) { const i = bestFree(this, h); if (i >= 0) assign(this, h, i); h.gk = 0; } } else h.gk = 0; }
    for (const h of this.people.values()) { person(this, h, dt); if (this.phase !== 'play') return; }
    if (this.dive) { const D = this.dive; if ((D.t -= dt) <= 0) { const dz = D.to - D.p.z; if (Math.abs(dz) > 0.6) { start(D.p, A.DIVE, Math.sign(dz)); D.p.vz = Math.sign(dz) * Math.min(5 + D.p.st.keeping * 0.02, Math.abs(dz) * 2.4); D.p.vy = 1.4; D.p.vx = 0; } this.dive = null; } }
    const fatigue = dt / (this.halfLen * 2);
    for (const p of this.p) {
      if (p.off) continue; if (this.shoot && p.slot) { p.wx = p.wz = 0; continue; }
      if (!p.slot && !(this.held && this.owner === p.i)) { if (!this.shoot || !this.dive && p.side !== this.shoot.side) keeper(this, p, dt); if (this.owner === p.i) think(this, p, dt); } else if (p.who === null) think(this, p, dt);
      if (this.phase !== 'play') return;
      p.fit = Math.max(0.45, p.fit - fatigue * (0.62 - p.st.stamina * 0.0035) * (p.fast ? 1.8 : 0.8));
    }
    this.move(dt);
    own = this.owner >= 0 ? this.p[this.owner] : null;
    if (this.held && own) { holdBall(this, dt); return; }
    if (own) { const k = own.kick; if (k) { k.t -= dt; if (k.t <= 0) own.kick = null; else if (hyp(b.x - own.x, b.z - own.z) < 1.35 && b.y < 1.2 && !busy(own)) { kick(this, own, k); if (this.phase !== 'play') return; } } if (this.owner === own.i) dribble(this, own, dt); }
    for (const p of this.p) if (p.kick && p.i !== this.owner) { p.kick.t -= dt; if (p.kick.t <= 0 || (this.owner >= 0 && this.p[this.owner].side !== p.side)) p.kick = null; else p.kick.first = true; }
    bodies(this); if (this.phase !== 'play') return;
    const h = stepBall(b, dt, this.wet); if (h) this.say({ e: h, v: hyp(b.vx, b.vy, b.vz) }); if (h === 'post') { b.to = -1; this.path = predict(b, this.path, this.wet); this.pathAge = 0; }
    hands(this, this.p[0]); if (!this.held && this.phase === 'play') hands(this, this.p[11]); if (this.phase !== 'play') return;
    if (!this.held && !this.shoot) contacts(this); if (this.phase !== 'play') return;
    const ax = Math.abs(b.x), s = Math.sign(b.x);
    if (ax > HL + BALL_R && b.inNet) return this.goal(this.dir(0) === s ? 0 : 1);
    if (this.shoot) return;
    if (ax > HL + BALL_R) { const att = this.dir(0) === s ? 0 : 1, z = Math.sign(b.z || 1); this.say({ e: 'out' }); if (this.last === att) this.restart('goalkick', 1 - att, s * (HL - 5), z * 5); else this.restart('corner', att, s * (HL - 0.3), z * (HW - 0.3)); }
    else if (Math.abs(b.z) > HW + BALL_R) { this.say({ e: 'out' }); this.restart('throwin', 1 - this.last, clamp(b.x, -HL + 1, HL - 1), Math.sign(b.z) * HW, { delay: 0.6 }); }
  }
  move(dt) {
    for (const p of this.p) { if (p.off) continue; movePlayer(p, p.wx, p.wz, p.sprint, this.owner === p.i && !this.held, dt, p.fool > 0 && p.i !== this.owner ? 0.35 : 1); if (p.face !== undefined && !busy(p) && (hyp(p.vx, p.vz) < 3.2 || p.brace || !p.slot)) p.f = turn(p.f, p.face, 16 * dt); }
  }
  ready(dt) {
    const S = this.set, b = this.ball, tk = this.p[S.taker]; S.t += dt; S.idle += dt;
    for (const h of this.people.values()) { person(this, h, dt); if (this.phase !== 'set') return; }
    const frozen = S.type === 'penalty' || S.type === 'kickoff', back = behindView(this);
    for (const p of this.p) {
      if (p.off || p === tk) continue; if (frozen || (S.wall && S.wall.includes(p.i))) { p.wx = p.wz = 0; continue; }
      if (p.who === null || back) { const dx = p.tx - p.x, dz = p.tz - p.z, D = hyp(dx, dz), go = S.type === 'throwin' || S.type === 'goalkick' ? 0.9 : 0.35; if (!p.slot) { p.wx = p.wz = 0; } else if (S.type === 'corner' || back) { const j = this.n * 0.03 + p.i * 2; p.wx = Math.cos(j) * 0.25; p.wz = Math.sin(j * 1.3) * 0.25; } else if (D > 0.6) { p.wx = dx / D * go; p.wz = dz / D * go; p.sprint = false; } else p.wx = p.wz = 0; }
      p.face = Math.atan2(b.z - p.z, b.x - p.x);
    }
    tk.wx = tk.wz = 0;
    if (S.run) { S.rt += dt; const dx = S.x - tk.x, dz = S.z - tk.z, D = hyp(dx, dz); if (D < 0.62 || S.rt > 1) { tk.f = Math.atan2(dz, dx); S.run(); return; } tk.wx = dx / D; tk.wz = dz / D; }
    this.move(dt); for (const p of this.team(1 - S.side)) if (!p.off && p.slot && !(S.wall && S.wall.includes(p.i)) && S.type !== 'penalty') shove(p, S, S.type === 'throwin' ? 2.2 : S.type === 'kickoff' ? 9.4 : WALL_D);
    b.x = S.x; b.z = S.z; b.y = BALL_R; b.vx = b.vy = b.vz = 0; if (S.type === 'throwin') { b.y = 2.05; b.x = tk.x; b.z = tk.z; }
    if (S.run) return; const cpu = S.who === null || !this.people.has(S.who); if (S.t > 14 || S.idle > (cpu ? (S.type === 'penalty' || back ? 1.7 : S.type === 'corner' ? 1.2 : 0.75) : 6)) aiRestart(this, tk);
  }
  /** Ball still rolling, bodies easing down, celebrations. */
  idle(dt) {
    const h = this.phase === 'goal' ? this.p[this.hero] : null;
    for (const p of this.p) { if (p.off) continue; p.wx *= 0.94; p.wz *= 0.94; p.sprint = false; if (h && p.side === h.side && p.slot) { const d = this.dir(p.side), tx = p === h ? d * (HL - 6) : h.x - d * (1.2 + (p.i % 4)), tz = p === h ? (h.z < 0 ? -1 : 1) * (HW - 7) : h.z + ((p.i % 5) - 2) * 1.3, dx = tx - p.x, dz = tz - p.z, D = hyp(dx, dz); const m = D > 1 ? 0.95 : 0; p.wx = dx / (D || 1) * m; p.wz = dz / (D || 1) * m; } }
    this.move(dt); const r = stepBall(this.ball, dt, this.wet); if (r === 'net' || r === 'post') this.say({ e: r, v: hyp(this.ball.vx, this.ball.vz) + 8 });
    const b = this.ball; if (Math.abs(b.z) > HW + 5) { b.z = Math.sign(b.z) * (HW + 5); b.vz *= -0.3; } if (Math.abs(b.x) > HL + 6) { b.x = Math.sign(b.x) * (HL + 6); b.vx *= -0.3; }
  }
}
const b_ = (m) => m.ball;
