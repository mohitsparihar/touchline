// Pitch and shared numbers. Metres and seconds. x runs along the pitch, z across it (negative is the far side), y is up.
export const DT = 1 / 60, HL = 52.5, HW = 34, GOAL_W = 3.66, GOAL_H = 2.44, GOAL_D = 2, POST_R = 0.07, BALL_R = 0.13;
export const BOX_X = HL - 16.5, BOX_Z = 20.16, SIX_X = HL - 5.5, SIX_Z = 9.16, SPOT_X = HL - 11, WALL_D = 9.15;
export const B = { PASS: 1, SHOOT: 2, THROUGH: 4, LONG: 8, SPRINT: 16, SKILL: 32, SWITCH: 64 };
export const LEVELS = ['Beginner', 'Amateur', 'Professional', 'Super', 'God'];
export const RULES = ['Full', 'Friendly', 'No referee'];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const hyp = Math.hypot;
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** Small seeded generator, so any match can be replayed exactly. */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185 * r());
  return r;
}
