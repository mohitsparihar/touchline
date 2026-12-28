import test from 'node:test'; import assert from 'node:assert/strict';
import { newBall, stepBall, solveGround, solveLoft, solveShot } from '../src/sim/ball.js';
import { HL, GOAL_W } from '../src/sim/const.js';
const run = (b, until, max = 600) => { for (let i = 0; i < max; i++) { const h = stepBall(b, 1 / 60); if (until(b, h)) return h || true; } return false; };
test('a dropped ball bounces lower each time', () => {
  const b = newBall(); b.y = 3; const tops = []; let up = false, top = 0;
  for (let i = 0; i < 400; i++) { stepBall(b, 1 / 60); if (b.vy > 0) { up = true; top = b.y; } else if (up) { tops.push(top); up = false; } }
  assert.ok(tops.length >= 3); for (let i = 1; i < tops.length; i++) assert.ok(tops[i] < tops[i - 1]);
});
test('a ground pass arrives at the asked speed', () => {
  for (const d of [8, 20, 35]) { const b = newBall(-20); b.vx = solveGround(d, 5); run(b, (q) => q.x >= -20 + d); assert.ok(Math.abs(b.vx - 5) < 1, `${d}: ${b.vx}`); }
});
test('a lofted kick lands on its target', () => {
  for (const [x, z, s] of [[30, 10, 0], [15, -8, 0], [35, 20, 0.25]]) { const b = newBall(-10, 0); Object.assign(b, solveLoft(b, x, z, 0.6, s)); run(b, (q, h) => h === 'bounce'); assert.ok(Math.hypot(b.x - x, b.z - z) < 1, `${b.x},${b.z}`); }
});
test('a shot crosses where it was aimed, straight or curled', () => {
  for (const spin of [0, 0.35, -0.35]) for (const v of [20, 30]) { const b = newBall(34, -6); Object.assign(b, solveShot(b, HL, 1.9, 2.9, v, spin)); run(b, (q) => q.x >= HL - 0.35); assert.ok(Math.hypot(b.y - 1.9, b.z - 2.9) < 0.35, `${spin} ${v}: ${b.y},${b.z}`); }
});
test('the post keeps it out and the net keeps it in', () => {
  const b = newBall(45, GOAL_W + 0.07); b.vx = 28; b.y = 1; assert.equal(run(b, (q, h) => h === 'post', 60), 'post'); assert.ok(b.vx < 0);
  const c = newBall(45, 0); c.vx = 30; c.y = 1; assert.equal(run(c, (q, h) => h === 'net', 60), 'net'); run(c, () => false, 120); assert.ok(c.x > HL && c.x < HL + 2.1);
});
