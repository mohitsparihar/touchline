import { Match } from '../src/sim/match.js';
import { A } from '../src/sim/body.js';
export const make = (o = {}) => new Match({ clubs: [4, 5], minutes: 4, seed: 7, halfWait: 0.2, ...o });
export const I = (b = 0, mx = 0, mz = 0) => ({ mx, mz, b, sx: 0, sz: 0 });
export const until = (m, f, max = 3600, inputs) => { for (let i = 0; i < max; i++) { m.step(inputs); if (f(m)) return true; } return false; };
export const seen = (m, e) => m.events.some((x) => x.e === e);
/** Everyone parked far away, ball loose in open play, so a test can place what it needs. */
export function open(m) {
  m.phase = 'play'; m.set = null; m.owner = -1; m.held = false; m.events.length = 0; m.flag.clear();
  for (const p of m.p) { Object.assign(p, { vx: 0, vz: 0, wx: 0, wz: 0, act: 0, kick: null, cd: 0 }); const d = m.dir(p.side); p.x = p.slot ? -d * 20 - p.slot : -d * 51; p.z = p.slot ? 25 + (p.slot % 4) * 2 : 0; }
  Object.assign(m.ball, { x: 0, y: 0.13, z: 0, vx: 0, vy: 0, vz: 0, to: -1, spin: 0 }); return m;
}
export const put = (p, x, z, f = 0) => Object.assign(p, { x, z, f, vx: 0, vz: 0 });
export const give = (m, p) => { m.ball.x = p.x + Math.cos(p.f) * 0.4; m.ball.z = p.z + Math.sin(p.f) * 0.4; m.ball.y = 0.13; m.owner = p.i; m.touched(p); };
export { A };
