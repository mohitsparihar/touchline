// Every sound is made in code: boot on ball, whistle, post, a crowd that leans in near goal, and a small brass-and-tabla tune for the menus.
export class Audio {
  constructor(save) { this.save = save; this.ctx = null; this.wantMusic = true; this.level = 0; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !this.paused) this.ctx.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; const c = (this.ctx = new X()), G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.connect(c.destination); this.master = G(0.9, comp); this.sfx = G(1, this.master); this.music = G(0, this.master);
    const n = (this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate)), d = n.getChannelData(0); let b0 = 0, b1 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = b0 * 0.97 + w * 0.12; b1 = b1 * 0.8 + w * 0.3; d[i] = (b0 + b1 * 0.35 + w * 0.05) * 0.8; }
    // Two bands of murmur that swell separately sound like people rather than wind.
    this.crowd = [[420, 0.8, 0.7], [950, 1.1, 0.5], [1900, 1.4, 0.16]].map(([f, q, v], i) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), g = G(0, this.sfx), l = c.createOscillator(), lg = c.createGain(); s.buffer = n; s.loop = true; s.playbackRate.value = 0.8 + i * 0.23; F.type = 'bandpass'; F.frequency.value = f; F.Q.value = q; s.connect(F).connect(g); s.start(0, i); l.frequency.value = 0.17 + i * 0.13; lg.gain.value = f * 0.12; l.connect(lg).connect(F.frequency); l.start(); return { g, v, F, f }; });
    this.levels(); this.next = c.currentTime + 0.1; this.beat = 0; setInterval(() => this.sched(), 60);
  }
  levels() { if (this.ctx) this.sfx.gain.value = this.save.sound ? 1 : 0; }
  pause(p) { this.paused = p; if (this.ctx) p ? this.ctx.suspend() : this.ctx.resume(); }
  /** excite 0..1 is how close to goal things are. on: is a match running. */
  mood(on, excite) { if (!this.ctx) return; const t = this.ctx.currentTime, l = on ? 0.1 + excite * 0.42 : 0; for (const c of this.crowd) { c.g.gain.setTargetAtTime(l * c.v, t, on ? 0.35 : 0.2); c.F.frequency.setTargetAtTime(c.f * (1 + excite * 0.5), t, 0.4); } this.music.gain.setTargetAtTime(this.wantMusic && this.save.music ? 0.3 : 0, t, 0.25); }
  tone(f, d, v, type = 'sine', to = f, at = 0, out = this.sfx) { const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02); return g; }
  hiss(d, v, f, q = 1, at = 0, type = 'bandpass', rise = 0.003, out = this.sfx) { const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + rise); g.gain.exponentialRampToValueAtTime(0.001, t + d); s.connect(F).connect(g).connect(out); s.start(t, Math.random() * 2, d + 0.05); }
  whistle(n = 1, long = false) { for (let i = 0; i < n; i++) { const c = this.ctx, d = long && i === n - 1 ? 0.9 : 0.24, at = i * 0.34, t = c.currentTime + at; for (const f of [2350, 2480]) { const o = c.createOscillator(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain(); o.type = 'triangle'; o.frequency.value = f; l.frequency.value = 38; lg.gain.value = 70; l.connect(lg).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.015); g.gain.setValueAtTime(0.09, t + d - 0.04); g.gain.linearRampToValueAtTime(0, t + d); o.connect(g).connect(this.sfx); o.start(t); l.start(t); o.stop(t + d); l.stop(t + d); } } }
  click() { if (this.ctx && !this.paused) { this.tone(190, 0.05, 0.2, 'triangle', 120); this.hiss(0.03, 0.12, 2600); } }
  event(e, mine) {
    if (!this.ctx || this.paused) return; switch (e.e) {
      case 'kick': { const v = Math.min(1, 0.25 + e.v / 34); this.tone(150 + v * 60, 0.11, v * 0.75, 'sine', 48); this.hiss(0.05, v * 0.4, 900 + v * 900, 0.8); break; }
      case 'throw': this.tone(120, 0.08, 0.2, 'sine', 70); break; case 'bounce': if (e.v > 4) this.tone(110, 0.08, Math.min(0.35, e.v * 0.018), 'sine', 60); break; case 'block': this.tone(170, 0.09, 0.45, 'sine', 70); break;
      case 'post': this.tone(620, 0.7, 0.4, 'triangle', 600); this.tone(1490, 0.45, 0.2, 'sine', 1470); this.tone(130, 0.1, 0.5, 'sine', 60); this.swell(0.5, 1.1); break; case 'net': this.hiss(0.32, 0.4, 3200, 0.7); break;
      case 'tackle': this.tone(130, 0.1, 0.5, 'sine', 50); this.hiss(0.12, 0.3, 700); break; case 'slide': this.hiss(0.4, 0.3, 1300, 0.6, 0, 'bandpass', 0.05); break; case 'skill': this.hiss(0.12, 0.2, 2400); break; case 'save': this.tone(140, 0.1, 0.55, 'sine', 60); this.swell(0.6, 1.4); break;
      case 'whistle': this.whistle(e.long ? 3 : 1, e.long); break; case 'foul': this.swell(0.35, 0.9); break; case 'card': this.swell(0.4, 1.2); break; case 'out': break;
      case 'goal': case 'pengoal': this.roar(mine === undefined || mine === e.s); break; case 'penmiss': this.swell(0.6, 1.5); break; default:
    }
  }
  swell(v, d) { this.hiss(d, v * 0.7, 620, 0.7, 0, 'bandpass', d * 0.3); this.hiss(d, v * 0.35, 1300, 0.8, 0.03, 'bandpass', d * 0.35); }
  roar(big) { this.swell(big ? 1.3 : 0.7, 3.8); this.hiss(4.2, big ? 0.9 : 0.4, 900, 0.5, 0.1, 'bandpass', 0.35); if (big) [0, 0.16, 0.32, 0.56].forEach((t, i) => { for (const m of [1, 1.26, 1.5]) this.tone([262, 330, 392, 523][i] * m, i === 3 ? 0.9 : 0.16, 0.07, 'sawtooth', [262, 330, 392, 523][i] * m, t); }); }
  sched() { const c = this.ctx; if (this.paused || c.state !== 'running') return; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05; while (this.next < c.currentTime + 0.18) { if (this.wantMusic && this.save.music) this.note(this.beat, this.next - c.currentTime); this.beat = (this.beat + 1) % 128; this.next += 60 / 104 / 4; } }
  note(i, at) {
    const M = this.music, b = i % 16, bar = Math.floor(i / 16), root = [196, 196, 147, 165, 196, 220, 147, 147][bar], P = [1, 1.125, 1.25, 1.5, 1.6875, 2]; if ([0, 3, 6, 10, 12].includes(b)) this.tone(b === 0 ? 92 : 128, 0.18, 0.5, 'sine', 55, at, M); if ([2, 5, 8, 11, 14, 15].includes(b)) this.tone(330 + (b % 3) * 40, 0.05, 0.16, 'triangle', 240, at, M); if (b % 4 === 2) this.hiss(0.05, 0.16, 6500, 1, at, 'highpass', 0.003, M);
    if (b === 0 || b === 7) this.tone(root / 2, 0.36, 0.38, 'triangle', root / 2, at, M); if (b === 4 || b === 12) for (const k of [1, 1.25, 1.5]) this.tone(root * k, 0.11, 0.055, 'sawtooth', root * k, at, M);
    const tune = [0, -1, 2, 3, -1, 3, 2, -1, 4, -1, 3, -1, 2, 1, 0, -1, 2, -1, 3, 4, -1, 5, 4, -1, 3, -1, 2, -1, 1, -1, 0, -1]; const n = tune[(bar % 2) * 16 + b]; if (n >= 0 && bar > 1) { const f = root * 2 * P[n]; this.tone(f, 0.17, 0.12, 'square', f, at, M); this.tone(f * 1.004, 0.17, 0.08, 'triangle', f, at, M); }
  }
}
