// How hard is each level for a person? A scripted child and a scripted decent player try them all. node tools/kid.mjs [matches]
import { Match } from '../src/sim/match.js'; import { lane } from '../src/sim/body.js'; import { B, HL } from '../src/sim/const.js'; import { LEVELS } from '../src/sim/const.js';
const N = +process.argv[2] || 12, H = Math.hypot;
function hands(kind) {
  let press = 0, rest = 0, t = 0, mx = 1, mz = 0; const tap = (b, n = 5) => { if (!press && rest <= 0) { press = n; hands.b = b; } };
  return (m) => {
    const h = m.people.get(1), p = m.p[h.idx], b = m.ball, d = m.dir(0), me = m.owner === p.i, r = m.rnd; rest--; if (press) { press--; if (!press) rest = kind ? 10 : 22; return { mx, mz, b: hands.b | (kind ? 0 : 0), sx: 0, sz: 0 }; }
    if (++t % (kind ? 10 : 24)) return { mx, mz, b: B.SPRINT * (kind ? +(p.sta > .2) : +(r() < .6)), sx: 0, sz: 0 };
    const G = H(d * HL - p.x, p.z); let near = 99; for (const o of m.team(1)) if (!o.off) near = Math.min(near, H(o.x - p.x, o.z - p.z));
    if (m.phase === 'set') { if (m.set.who === 1) { mx = r() - .5; mz = r() - .5; tap(['penalty', 'freekick'].includes(m.set.type) ? B.SHOOT : B.PASS, 24); } return { mx, mz, b: 0, sx: 0, sz: 0 }; }
    if (me) { mx = d; mz = -p.z * .03 + (r() - .5) * (kind ? .5 : 1); if (G < (kind ? 19 : 24)) tap(B.SHOOT, kind ? 22 : 8 + r() * 40 | 0); else if (kind ? near < 4 : r() < .06) { if (kind) { let bq = null, bv = -9; for (const q of m.team(0)) { if (q === p || q.off || !q.slot) continue; const L = H(q.x - p.x, q.z - p.z); if (L < 5 || L > 28) continue; const v = (q.x - p.x) * d * .05 - lane(m, p, q.x, q.z) * 1.4 - (m.offsideAt(q) ? 2 : 0) + r() * .3; if (v > bv) { bv = v; bq = q; } } if (bq) { const a = H(bq.x - p.x, bq.z - p.z); mx = (bq.x - p.x) / a; mz = (bq.z - p.z) / a; tap((bq.x - p.x) * d > 4 && r() < .35 ? B.THROUGH : B.PASS, 8); } } else { mz = r() * 2 - 1; tap(B.PASS, 8); } } }
    else { const a = H(b.x - p.x, b.z - p.z) || 1; mx = (b.x - p.x) / a; mz = (b.z - p.z) / a; if (m.owner >= 11 && a < (kind ? 1.6 : 2.2)) tap(B.SHOOT, 3); else if (a > (kind ? 9 : 16) && r() < (kind ? .4 : .15)) tap(B.PASS, 3); }
    return { mx, mz, b: B.SPRINT, sx: 0, sz: 0 };
  };
}
for (const [kind, name] of [[0, 'child'], [1, 'decent player']]) for (let lv = 0; lv < 5; lv++) { let w = 0, dr = 0, f = 0, a = 0; const Q = {}; for (let s = 1; s <= N; s++) { const m = new Match({ clubs: [4, 5], minutes: 4, levels: [2, lv], seed: s * 7, halfWait: .1, people: [{ id: 1, side: 0, aim: 2 }] }), hd = hands(kind), inp = new Map(); while (!m.over) { inp.set(1, hd(m)); m.step(inp); m.events.length = 0; } for (const k of ['shots','saves','poss','tackles']) { Q[k] = Q[k] || [0,0]; Q[k][0] += m.stats[k][0]/N; Q[k][1] += m.stats[k][1]/N; } f += m.score[0]; a += m.score[1]; m.winner === 0 ? w++ : m.winner < 0 && dr++; } console.log(name.padEnd(14), LEVELS[lv].padEnd(13), `won ${w} drew ${dr} lost ${N - w - dr}`, `goals ${(f / N).toFixed(1)} - ${(a / N).toFixed(1)}`, 'shots', Q.shots.map((x) => x.toFixed(1)).join('-'), 'ball', Q.poss.map((x) => x.toFixed(0)).join('-'), 'tackles', Q.tackles.map((x) => x.toFixed(0)).join('-')); }
