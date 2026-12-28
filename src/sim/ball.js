// The ball: flight, bounce, roll, curve, goal frame and net, plus the solvers that turn "put it there" into a kick.
import { HL, GOAL_W, GOAL_H, GOAL_D, POST_R, BALL_R, clamp, hyp } from './const.js';
const G = 9.81, AIR = 0.0075, ROLL = 1.5, GRASS = 0.022, BOUNCE = 0.58;
export const newBall = (x = 0, z = 0) => ({ x, y: BALL_R, z, vx: 0, vy: 0, vz: 0, spin: 0 });

/** One step. wet 0..1 makes the turf slicker. Returns 'post', 'net', 'bounce' or ''. free skips the goal frame. */
export function stepBall(b, dt, wet = 0, free = false) {
  let hit = '';
  const px = b.x;
  const v = hyp(b.vx, b.vy, b.vz);
  if (b.y > BALL_R + 0.02 || b.vy > 0.6 || b.vy < -1.1) {
    const k = AIR * v; b.vx -= b.vx * k * dt; b.vy -= (b.vy * k + G) * dt; b.vz -= b.vz * k * dt;
    if (b.spin) { const s = b.spin * dt, x = b.vx; b.vx += -b.vz * s; b.vz += x * s; b.spin *= 1 - 0.25 * dt; }
  } else {
    b.y = BALL_R; b.vy = 0; b.spin *= 1 - 3 * dt;
    const h = hyp(b.vx, b.vz), d = (ROLL * (1 - 0.35 * wet) + GRASS * (1 - 0.25 * wet) * h * h) * dt;
    if (h <= d) b.vx = b.vz = 0; else { b.vx -= b.vx / h * d; b.vz -= b.vz / h * d; }
  }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.y < BALL_R) {
    b.y = BALL_R;
    if (b.vy < -1.1) { b.vy *= -(BOUNCE + 0.05 * wet); const f = 0.86 + 0.08 * wet; b.vx *= f; b.vz *= f; b.spin *= 0.6; hit = 'bounce'; } else b.vy = 0;
  }
  return free ? hit : frame(b, px) || hit;
}

function frame(b, px) {
  const s = Math.sign(b.x) || 1, ax = Math.abs(b.x), apx = Math.abs(px), R = POST_R + BALL_R;
  if (ax < HL - 0.6) return '';
  // Posts and bar, tested along the step so fast shots cannot tunnel through.
  const n = Math.max(1, Math.ceil(Math.abs(b.x - px) / 0.08));
  if (Math.abs(ax - HL) < R + Math.abs(b.x - px)) for (let i = 0; i <= n; i++) {
    const t = i / n - 1, x = b.x + (b.x - px) * t, y = b.y + b.vy * t / 60, z = b.z + b.vz * t / 60;
    const pz = Math.sign(z || 1) * (GOAL_W + POST_R), dx = x - s * HL;
    let nx = 0, ny = 0, nz = 0, d = 9;
    if (y < GOAL_H + POST_R) { d = hyp(dx, z - pz); nx = dx; nz = z - pz; }
    if (Math.abs(z) < GOAL_W + POST_R) { const e = hyp(dx, y - GOAL_H - POST_R); if (e < d) { d = e; nx = dx; ny = y - GOAL_H - POST_R; nz = 0; } }
    if (d < R && d > 1e-6) {
      nx /= d; ny /= d; nz /= d; const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn < 0) { b.vx -= 1.65 * vn * nx; b.vy -= 1.65 * vn * ny; b.vz -= 1.65 * vn * nz; b.x = s * HL + nx * (R + 0.01); b.y = Math.max(BALL_R, ny ? GOAL_H + POST_R + ny * (R + 0.01) : y); b.z = nz ? pz + nz * (R + 0.01) : z; b.spin = 0; return 'post'; }
    }
  }
  // Net: soft walls once inside, and a wall for balls arriving from outside.
  if (ax > HL) {
    const inside = apx > HL ? b.inNet : Math.abs(b.z) < GOAL_W && b.y < GOAL_H;
    b.inNet = inside;
    if (inside) {
      let h = '';
      const back = HL + GOAL_D - 0.9 * clamp(b.y / GOAL_H, 0, 1);
      if (ax > back) { b.x = s * back; if (Math.abs(b.vx) > 3) h = 'net'; b.vx *= -0.05; b.vz *= 0.5; b.vy *= 0.5; }
      if (Math.abs(b.z) > GOAL_W - BALL_R) { b.z = Math.sign(b.z) * (GOAL_W - BALL_R); b.vz *= -0.15; }
      if (b.y > GOAL_H - BALL_R) { b.y = GOAL_H - BALL_R; b.vy *= -0.1; }
      return h;
    }
    if (ax < HL + GOAL_D && Math.abs(b.z) < GOAL_W + BALL_R && b.y < GOAL_H + BALL_R) {
      if (b.y > GOAL_H - 0.25) { b.y = GOAL_H + BALL_R; b.vy = Math.abs(b.vy) * 0.2; b.vx *= 0.9; }
      else if (Math.abs(b.z - b.vz / 60) >= GOAL_W + BALL_R - 0.02) { b.z = Math.sign(b.z) * (GOAL_W + BALL_R); b.vz *= -0.2; }
      else { b.x = s * (HL + GOAL_D); b.vx = Math.abs(b.vx) * 0.2 * s; }
      return Math.abs(b.vx) > 3 ? 'net' : '';
    }
  } else b.inNet = false;
  return '';
}

/** Speed needed along the ground to cover d metres and arrive at vf. */
export function solveGround(d, vf, wet = 0) {
  const k = GRASS * (1 - 0.25 * wet), m = ROLL * (1 - 0.35 * wet);
  return Math.sqrt((vf * vf + m / k) * Math.exp(2 * k * d) - m / k);
}
/** Seconds for a ground ball at speed v to cover d metres, or Infinity when it stops short. */
export function groundTime(v, d, wet = 0) {
  const k = GRASS * (1 - 0.25 * wet), m = ROLL * (1 - 0.35 * wet), e = (v * v + m / k) * Math.exp(-2 * k * d) - m / k;
  if (e < 0) return Infinity;
  const q = Math.sqrt(k / m); return (Math.atan(v * q) - Math.atan(Math.sqrt(e) * q)) / Math.sqrt(k * m);
}
const T = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, spin: 0 };
/** Kick that lands at (tx, tz) with launch angle ang. */
export function solveLoft(b, tx, tz, ang, spin = 0) {
  let d = hyp(tx - b.x, tz - b.z), a = Math.atan2(tz - b.z, tx - b.x), v = Math.sqrt(d * G / Math.sin(2 * ang)) * (1 + d * 0.003), out;
  for (let i = 0; i < 7; i++) {
    out = { vx: Math.cos(a) * Math.cos(ang) * v, vy: Math.sin(ang) * v, vz: Math.sin(a) * Math.cos(ang) * v, spin, t: 0 };
    Object.assign(T, b, out); let t = 0;
    while (t < 6 && !(T.vy < 0 && T.y <= BALL_R + 0.02)) { fly(T); t += 1 / 60; }
    out.t = t;
    const got = hyp(T.x - b.x, T.z - b.z); v *= Math.sqrt(clamp(d / Math.max(got, 0.5), 0.5, 2));
    a += Math.atan2(tz - b.z, tx - b.x) - Math.atan2(T.z - b.z, T.x - b.x);
  }
  return out;
}
/** Kick at a given speed that crosses the plane x = tx at height ty and width tz. */
export function solveShot(b, tx, ty, tz, speed, spin = 0) {
  let ay = ty, az = tz, out; const s = Math.sign(tx - b.x) || 1;
  for (let i = 0; i < 9; i++) {
    const dx = tx - b.x, dy = ay - b.y, dz = az - b.z, d = hyp(dx, dy, dz) || 1;
    out = { vx: dx / d * speed, vy: Math.max(dy / d * speed, 0), vz: dz / d * speed, spin, t: 0 };
    Object.assign(T, b, out); let t = 0, ly = b.y, lz = b.z, lx = b.x;
    while (t < 4 && (tx - T.x) * s > 0) { lx = T.x; ly = T.y; lz = T.z; stepBall(T, 1 / 60, 0, true); t += 1 / 60; if (hyp(T.vx, T.vz) < 0.5) break; }
    out.t = t;
    const f = clamp((tx - lx) / ((T.x - lx) || 1), 0, 1);
    ay += clamp(ty - (ly + (T.y - ly) * f), -4, 4) * 0.9; az += clamp(tz - (lz + (T.z - lz) * f), -6, 6) * 0.9;
    if (ay < BALL_R) ay = BALL_R;
  }
  return out;
}
function fly(b) {
  const dt = 1 / 60, v = hyp(b.vx, b.vy, b.vz), k = AIR * v;
  b.vx -= b.vx * k * dt; b.vy -= (b.vy * k + G) * dt; b.vz -= b.vz * k * dt;
  if (b.spin) { const s = b.spin * dt, x = b.vx; b.vx += -b.vz * s; b.vz += x * s; b.spin *= 1 - 0.25 * dt; }
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
}
/** Where the ball will be, sampled every 0.1 s for 3 s. Reuses the array it is given. */
export function predict(b, out, wet = 0) {
  Object.assign(T, b);
  for (let i = 0; i <= 30; i++) {
    const o = out[i] || (out[i] = {}); o.x = T.x; o.y = T.y; o.z = T.z; o.t = i / 10;
    for (let j = 0; j < 6; j++) stepBall(T, 1 / 60, wet, true);
  }
  return out;
}
