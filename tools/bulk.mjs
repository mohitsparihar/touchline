// Plays many CPU matches fast and prints what happened. node tools/bulk.mjs [matches] [levelA] [levelB] [clubA] [clubB]
import { Match } from '../src/sim/match.js';
const [N = 40, la = 2, lb = 2, ca = 4, cb = 4] = process.argv.slice(2).map(Number);
const T = {}, add = (k, v = 1) => { T[k] = (T[k] || 0) + v; }; let steps = 0; const t0 = Date.now(), zone = [0, 0, 0, 0, 0, 0], W = [0, 0, 0], hist = {};
for (let s = 0; s < N; s++) {
  const m = new Match({ clubs: [ca, cb], minutes: 4, levels: [la, lb], seed: s + 1, halfWait: 0.1 }); let pass = null, still = 0, lx = 0;
  const kicked = m.kicked.bind(m), gained = m.gained.bind(m);
  m.kicked = (p, q, t) => { if (pass) add(pass.t + '-lost'); pass = t === 'shoot' ? null : { t: m.phase === 'set' ? 'set' : t, s: p.side }; add('k-' + t); kicked(p, q, t); };
  m.gained = (p) => { if (pass) { add(pass.t + (p.side === pass.s ? '-ok' : '-cut')); pass = null; } gained(p); };
  while (!m.over && steps < 1e8) { m.step(); steps++; if (m.phase === 'play') { zone[Math.min(5, Math.floor((m.ball.x * m.dir(m.last) + 52.5) / 17.5))]++; still = Math.abs(m.ball.x - lx) < 0.5 ? still + 1 : 0; if (!still) lx = m.ball.x; if (still === 1200) add('STUCK'); } for (const e of m.events) add('e-' + e.e); m.events.length = 0; }
  for (const k in m.stats) { add('A-' + k, m.stats[k][0]); add('B-' + k, m.stats[k][1]); } add('goalsA', m.score[0]); add('goalsB', m.score[1]); W[m.score[0] > m.score[1] ? 0 : m.score[0] < m.score[1] ? 2 : 1]++; const g = m.score[0] + m.score[1]; hist[g] = (hist[g] || 0) + 1;
}
const z = zone.reduce((a, b) => a + b); console.log('W/D/L', W.join('/'), 'goals', JSON.stringify(hist), 'us/step', ((Date.now() - t0) / steps * 1000).toFixed(1)); console.log('ball zones for side on it', zone.map((v) => (v / z * 100 | 0) + '%').join(' '));
console.log(Object.keys(T).sort().map((k) => `${k} ${(T[k] / N).toFixed(1)}`).join('  '));
