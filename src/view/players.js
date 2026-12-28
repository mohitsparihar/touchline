// Twenty-two chunky footballers, animated in code. Every body part is one instanced mesh, so the whole match is about twenty draw calls.
import * as THREE from 'three';
import { inkMat, Geo } from './ink.js';
import { CLUBS, KEEPER_KITS } from '../sim/teams.js';
import { A } from '../sim/body.js';
const SKIN = [0xf0c39a, 0xdba06e, 0xc07f50, 0x9a5f3a, 0x71432a, 0x4f2f20], HAIR = [0x1c1826, 0x2c1c18, 0x5a3420, 0xb5792f, 0xd9c08a];
export const SCALE = 1.3, WIDE = 1.32;
const cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n).translate(0, -h / 2, 0), W = 0xffffff;
const col = (h) => new THREE.Color(h);
const parts = {
  thigh: () => new Geo().add(cyl(0.105, 0.085, 0.45), W).build(), shorts: () => new Geo().add(cyl(0.135, 0.15, 0.27), W).build(),
  shin: () => new Geo().add(cyl(0.075, 0.06, 0.4), W).build(), boot: () => new Geo().box(0.29, 0.1, 0.13, 0.06, -0.43, 0, W).box(0.31, 0.03, 0.14, 0.06, -0.475, 0, 0x777777).build(),
  sleeve: () => new Geo().add(cyl(0.085, 0.09, 0.19), W).build(), upper: () => new Geo().add(cyl(0.056, 0.05, 0.31), W).build(), fore: () => new Geo().add(cyl(0.05, 0.04, 0.24), W).box(0.075, 0.1, 0.065, 0, -0.28, 0, W).build(),
  head: () => new Geo().add(new THREE.CylinderGeometry(0.06, 0.07, 0.12, 6).translate(0, 0.04, 0), W).add(new THREE.IcosahedronGeometry(0.168, 1).scale(0.95, 1.2, 0.9).translate(0.015, 0.235, 0), W).box(0.05, 0.05, 0.04, 0.17, 0.22, 0, W).build(),
};
const hairs = [
  () => new Geo().add(new THREE.SphereGeometry(0.178, 8, 5, 0, 6.3, 0, 1.45).rotateZ(0.35).translate(-0.01, 0.255, 0), W),
  () => new Geo().add(new THREE.CylinderGeometry(0.165, 0.17, 0.17, 7).rotateZ(0.12).translate(-0.02, 0.38, 0), W),
  () => new Geo().add(new THREE.IcosahedronGeometry(0.235, 1).translate(-0.03, 0.31, 0), W),
  () => new Geo().add(new THREE.SphereGeometry(0.176, 8, 5, 0, 6.3, 0, 1.5).rotateZ(0.45).translate(-0.01, 0.255, 0), W).add(new THREE.IcosahedronGeometry(0.08, 0).translate(-0.2, 0.34, 0), W),
  () => new Geo().box(0.33, 0.1, 0.07, -0.02, 0.42, 0, W).add(new THREE.SphereGeometry(0.172, 7, 3, 0, 6.3, 0, 1.2).translate(-0.01, 0.25, 0), W),
  () => new Geo().add(new THREE.SphereGeometry(0.17, 8, 3, 0, 6.3, 0, 0.9).translate(0, 0.25, 0), W),
];
/** Shirt with its pattern built in as coloured bands. */
function shirt(a, b, pattern) {
  const g = new Geo(), n = 6, H = 0.58; const ring = (y) => { const t = y / H, w = 0.155 + 0.075 * Math.min(1, t * 1.25) - (t > 0.86 ? (t - 0.86) * 0.62 : 0), d = 0.115 + 0.03 * t; const r = []; for (let i = 0; i < 10; i++) { const q = i / 10 * 6.2832 + 0.314; r.push([Math.cos(q) * d, y, Math.sin(q) * w]); } return r; };
  const paint = (x, y, z) => { switch (pattern) { case 'stripes': return Math.floor((z + 0.3) / 0.082) % 2 ? a : b; case 'hoops': return Math.floor(y / 0.105) % 2 ? b : a; case 'halves': return z > 0 ? a : b; case 'sash': return Math.abs(y - 0.3 - z * 1.25 * (x >= 0 ? 1 : -1)) < 0.075 ? b : a; default: return y > H * 0.93 ? b : a; } };
  const rows = pattern === 'plain' || pattern === 'halves' || pattern === 'stripes' ? 5 : 11;
  for (let j = 0; j < rows; j++) { const p = ring(j / rows * H), q = ring((j + 1) / rows * H); for (let i = 0; i < 10; i++) { const k = (i + 1) % 10, m = [(p[i][0] + p[k][0]) / 2, (j + 0.5) / rows * H, (p[i][2] + p[k][2]) / 2]; g.quad(p[i], q[i], q[k], p[k], paint(...m)); } }
  const top = ring(H); for (let i = 1; i < 9; i++) g.tri(top[0], top[i + 1], top[i], a); void n; return g.build();
}
function numberSheet(colour, ink) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 512; const x = c.getContext('2d'); x.font = '900 118px "Big Shoulders Display", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 9; x.strokeStyle = ink; x.fillStyle = colour;
  for (let i = 0; i < 20; i++) { const u = (i % 5) * 128 + 64, v = Math.floor(i / 5) * 128 + 70; x.strokeText(i, u, v); x.fillText(i, u, v); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const M = () => new THREE.Matrix4(), T1 = M(), T2 = M(), E = new THREE.Euler();
const joint = (out, parent, x, y, z, rz, rx = 0, ry = 0, sy = 1) => { E.set(rx, ry, rz, 'YXZ'); T1.makeRotationFromEuler(E); if (sy !== 1) T1.scale(T2V.set(1, sy, 1)); T1.setPosition(x, y, z); return out.multiplyMatrices(parent, T1); }, T2V = new THREE.Vector3();
const HIDE = M().makeScale(0, 0, 0), ease = (t) => t * t * (3 - 2 * t), sat = (t) => Math.max(0, Math.min(1, t));

export class Players {
  constructor(scene) { this.scene = scene; this.root = new THREE.Group(); scene.add(this.root); this.st = Array.from({ length: 22 }, () => ({ ph: Math.random() * 6, v: 0, x: 0, z: 0, lean: 0, w: 0 })); this.mat = inkMat(); }
  mesh(geo, n, mat = this.mat) { const m = new THREE.InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, HIDE); this.root.add(m); return m; }
  dress(clubs, kits) {
    for (const q of this.nums || []) { q.material.map.dispose(); q.material.dispose(); }
    this.root.traverse((o) => { if (o.isInstancedMesh) { o.geometry.dispose(); o.dispose(); } }); this.root.clear(); this.clubs = clubs; this.kits = kits; this.rid = new Array(22).fill(-1);
    this.g = {}; for (const k in parts) this.g[k] = this.mesh(parts[k](), k === 'head' ? 22 : 44);
    this.torso = kits.map((k) => this.mesh(shirt(k[0], k[1], k[4]), 11)); this.gkTorso = this.mesh(shirt('#ffffff', '#23204a', 'plain'), 2); this.hair = hairs.map((h) => this.mesh(h().build(), 22));
    this.hips = this.mesh(new Geo().add(new THREE.CylinderGeometry(0.155, 0.17, 0.17, 8).scale(0.86, 1, 1), W).build(), 22);
    this.nums = kits.map((k, s) => { const g = new THREE.PlaneGeometry(0.3, 0.3); const off = new THREE.InstancedBufferAttribute(new Float32Array(22), 2); g.setAttribute('off', off); const m = new THREE.MeshBasicMaterial({ map: numberSheet(k[1], k[0]), alphaTest: 0.4, transparent: false }); m.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute vec2 off;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = vec2((uv.x + off.x) / 5.0, 1.0 - (1.0 - uv.y + off.y) / 4.0);'); }; const q = this.mesh(g, 11, m); q.castShadow = false; q.off = off; void s; return q; });
  }
  skin(i, rid) { // identity changes only at substitutions
    const s = i < 11 ? 0 : 1, sq = CLUBS[this.clubs[s]].squad[rid], k = this.kits[s], gk = i % 11 === 0, sk = col(SKIN[sq.look.skin]), body = col(gk ? KEEPER_KITS[s] : k[0]), sh = col(gk ? 0x23204a : k[2]), so = col(gk ? KEEPER_KITS[s] : k[3]), boot = col([0x23204a, 0xf1f4e6, 0xe2452b, 0xffc52e][(rid + s) % 4]);
    for (const a of [i * 2, i * 2 + 1]) { this.g.thigh.setColorAt(a, sk); this.g.shorts.setColorAt(a, sh); this.g.shin.setColorAt(a, so); this.g.boot.setColorAt(a, boot); this.g.sleeve.setColorAt(a, gk ? body : col(k[4] === 'halves' && a % 2 === 0 ? k[1] : k[0])); this.g.upper.setColorAt(a, gk ? body : sk); this.g.fore.setColorAt(a, gk ? body : sk); }
    this.g.head.setColorAt(i, sk); this.hips.setColorAt(i, sh); if (gk) this.gkTorso.setColorAt(s, body); this.hair.forEach((h, j) => { h.setColorAt(i, col(HAIR[sq.look.tone])); if (j !== sq.look.hair) h.setMatrixAt(i, HIDE); });
    const n = sq.num; this.nums[s].off.setXY(i % 11, n % 5, Math.floor(n / 5)); this.nums[s].off.needsUpdate = true; for (const m of [...Object.values(this.g), this.gkTorso, this.hips, ...this.hair]) if (m.instanceColor) m.instanceColor.needsUpdate = true; this.rid[i] = rid; this.st[i].look = sq.look;
  }
  update(f, dt) {
    const root = this.R || (this.R = M()), pel = this.P || (this.P = M()), tor = this.T || (this.T = M()), a = this.X || (this.X = M()), b = this.Y || (this.Y = M()); const g = this.g;
    for (let i = 0; i < 22; i++) {
      const p = f.p[i], s = this.st[i], S = i < 11 ? 0 : 1, gk = i % 11 === 0; if (this.rid[i] !== p.rid) this.skin(i, p.rid);
      const put = (m, k, x) => m.setMatrixAt(k, x);
      if (p.off) { for (const k in g) if (k === 'head') put(g[k], i, HIDE); else { put(g[k], i * 2, HIDE); put(g[k], i * 2 + 1, HIDE); } put(gk ? this.gkTorso : this.torso[S], gk ? S : i % 11, HIDE); put(this.hips, i, HIDE); put(this.nums[S], i % 11, HIDE); for (const h of this.hair) put(h, i, HIDE); continue; }
      const v = Math.hypot(p.vx, p.vz), L = s.look, fwd = v > 0.3 ? (p.vx * Math.cos(p.f) + p.vz * Math.sin(p.f)) / v : 1, side = v > 0.3 ? (-p.vx * Math.sin(p.f) + p.vz * Math.cos(p.f)) / v : 0;
      const r = sat(v / 8.5); s.ph += dt * (v < 0.4 ? 1.6 : (3.2 + v * 1.42) * 1.28) * (fwd < -0.3 ? -1 : 1); const c = Math.sin(s.ph), k = Math.cos(s.ph);
      const Q = this.pose(p, s, v, r, c, k, fwd, side, f, i); const tall = L.tall, wide = L.build;
      E.set(0, -p.f, 0); root.makeRotationFromEuler(E).scale(T2V.set(SCALE * wide * WIDE, SCALE * tall, SCALE * wide * WIDE)).setPosition(p.x, p.y * SCALE + Q.lift, p.z);
      joint(pel, root, Q.sx, Q.hip, 0, -Q.pitch * Q.pelvis, Q.roll, Q.yaw); put(this.hips, i, pel);
      joint(tor, pel, 0, 0.05, 0, -(Q.pitch * (1 - Q.pelvis)), 0, Q.twist); put(gk ? this.gkTorso : this.torso[S], gk ? S : i % 11, tor);
      joint(a, tor, -0.152, 0.33, 0, -0.05, 0, -Math.PI / 2); put(this.nums[S], i % 11, a);
      joint(a, tor, 0.01, 0.58, 0, -Q.nod); put(g.head, i, a); put(this.hair[L.hair], i, a);
      for (let e = 0; e < 2; e++) {
        const z = e ? 0.1 : -0.1, sg = e ? 1 : -1, j = i * 2 + e; joint(a, pel, 0, -0.03, z, Q.h[e], -sg * Q.spread); put(g.thigh, j, a); put(g.shorts, j, a); joint(b, a, 0, -0.44, 0, Q.k[e]); put(g.shin, j, b); put(g.boot, j, b);
        joint(a, tor, 0, 0.51, z * 2.35, Q.a[e], -sg * Q.o[e]); put(g.sleeve, j, a); put(g.upper, j, a); joint(b, a, 0, -0.3, 0, Q.e[e]); put(g.fore, j, b);
      }
    }
    for (const m of this.root.children) m.instanceMatrix.needsUpdate = true;
  }
  /** Joint angles for this instant. h hips, k knees, a arms forward, o arms out, e elbows. e/0 is the left side. */
  pose(p, s, v, r, c, k, fwd, side, f, i) {
    const amp = 0.18 + r * 0.82, still = v < 0.4 ? 1 : 0; const Q = this.q || (this.q = { h: [0, 0], k: [0, 0], a: [0, 0], o: [0, 0], e: [0, 0] }); const t = p.at;
    Q.lift = 0; Q.sx = 0; Q.pelvis = 0.35; Q.yaw = Math.atan2(-side * 0.5, 1) * (still ? 0 : 1); Q.roll = 0; Q.nod = 0.02;
    if (still) { const br = c * 0.012; Q.hip = 0.9 + br; Q.pitch = 0.08; Q.twist = 0; Q.spread = 0.1; Q.h[0] = 0.12; Q.h[1] = 0.12; Q.k[0] = Q.k[1] = -0.22; Q.a[0] = 0.05; Q.a[1] = 0.05; Q.o[0] = Q.o[1] = 0.22; Q.e[0] = Q.e[1] = 0.35; }
    else {
      Q.hip = 0.87 - r * 0.03 + Math.abs(k) * 0.055 * (0.4 + r); Q.pitch = 0.06 + r * 0.24 * fwd; Q.twist = c * 0.22 * r; Q.spread = 0.05; Q.h[0] = c * amp + 0.12 * r; Q.h[1] = -c * amp + 0.12 * r; Q.k[0] = -0.18 - Math.max(0, k) * (0.45 + r * 1.35); Q.k[1] = -0.18 - Math.max(0, -k) * (0.45 + r * 1.35);
      Q.a[0] = -c * amp * 0.95; Q.a[1] = c * amp * 0.95; Q.o[0] = Q.o[1] = 0.16; Q.e[0] = Q.e[1] = 0.6 + r * 0.95;
    }
    if (p.brace && !p.act) { Q.hip -= 0.1; Q.spread = 0.3; Q.o[0] = Q.o[1] = 0.75; Q.e[0] = Q.e[1] = 0.5; Q.pitch += 0.12; }
    const hold = f.held && f.own === i;
    switch (p.act) {
      case A.KICK: { const u = t < 0.08 ? 0.35 + t / 0.08 * 0.65 : 1 - ease(sat((t - 0.12) / 0.26)), pw = p.ap ? 1.5 : 0.95; Q.h[1] = -0.5 * (1 - u) + pw * u; Q.k[1] = -0.9 * (1 - u) - 0.05; Q.h[0] = Q.h[0] * (1 - u) + 0.05 * u; Q.k[0] = Q.k[0] * (1 - u) - 0.3 * u; Q.pitch -= 0.2 * u * pw; Q.twist = -0.45 * u; Q.a[0] = 0.9 * u; Q.a[1] = -0.8 * u; Q.o[0] = 0.2 + 0.7 * u; Q.o[1] = 0.6 * u; break; }
      case A.TACKLE: { const u = Math.sin(sat(t / 0.4) * Math.PI); Q.h[1] = 1.15 * u; Q.k[1] = -0.1; Q.h[0] = -0.25 * u; Q.k[0] = -1.1 * u; Q.hip = 0.9 - 0.24 * u; Q.pitch = -0.1 * u; Q.o[0] = Q.o[1] = 0.8 * u + 0.1; break; }
      case A.SLIDE: { const u = ease(sat(t / 0.12)); Q.hip = 0.9 - 0.68 * u; Q.pitch = -1.05 * u; Q.pelvis = 0.75; Q.h[1] = 0.75 * u; Q.k[1] = -0.05; Q.h[0] = 0.9 * u; Q.k[0] = -1.35 * u; Q.a[0] = -0.9 * u; Q.a[1] = 0.5 * u; Q.o[0] = 0.6; Q.o[1] = 0.9; Q.nod = 0.45 * u; break; }
      case A.FALL: { const u = ease(sat(t / 0.36)); Q.hip = 0.9 - 0.72 * u; Q.pitch = 1.5 * u; Q.pelvis = 1; Q.h[0] = -0.1; Q.h[1] = 0.35 * u; Q.k[0] = -0.7 * u; Q.k[1] = -0.3; Q.a[0] = 2.4 * u; Q.a[1] = 2.1 * u; Q.o[0] = Q.o[1] = 0.4; Q.e[0] = Q.e[1] = 0.5; Q.nod = -0.4 * u; break; }
      case A.RISE: { const u = 1 - ease(sat(t / 0.38)); Q.hip = 0.9 - 0.45 * u; Q.pitch = 0.75 * u; Q.h[0] = 1.3 * u; Q.k[0] = -1.7 * u; Q.h[1] = -0.2 * u; Q.k[1] = -1.4 * u; Q.a[0] = Q.a[1] = 0.6 * u; break; }
      case A.DIVE: { const sg = Math.sign(p.ap) * (Math.cos(p.f) >= 0 ? 1 : -1), hi = Math.abs(p.ap) > 1, u = ease(sat(t / 0.2)), dn = sat((t - 0.35) / 0.3); Q.roll = sg * (hi ? 1.15 : 1.42) * u; Q.hip = 0.9 - 0.32 * u - (0.36 - (hi ? 0 : 0.05)) * dn; Q.pitch = 0; Q.pelvis = 1; Q.a[0] = Q.a[1] = 2.9 * u; Q.o[0] = Q.o[1] = 0.12; Q.e[0] = Q.e[1] = 0.1; Q.h[sg > 0 ? 0 : 1] = 0.5 * u; Q.k[sg > 0 ? 0 : 1] = -0.9 * u; Q.h[sg > 0 ? 1 : 0] = -0.05; Q.k[sg > 0 ? 1 : 0] = -0.15; Q.spread = 0.12; break; }
      case A.HEAD: { const u = Math.sin(sat(t / 0.3) * Math.PI); Q.pitch = -0.25 + 0.75 * sat(t / 0.14) * u; Q.nod = 0.4 * u; Q.o[0] = Q.o[1] = 0.7; Q.k[0] = -0.8 * u; Q.k[1] = -0.9 * u; break; }
      case A.THROW: { const u = sat(t / 0.16); Q.a[0] = Q.a[1] = 3.3 - 2.1 * u; Q.e[0] = Q.e[1] = 0.9 * (1 - u) + 0.1; Q.o[0] = Q.o[1] = 0.05; Q.pitch = -0.2 + 0.45 * u; break; }
      case A.SKILL: { const u = Math.sin(sat(t / 0.38) * Math.PI), w = t * 24; Q.h[1] = Math.cos(w) * 0.6 * u + 0.4 * u; Q.k[1] = -0.6; Q.spread = 0.25 + 0.3 * Math.sin(w) * u; Q.roll = (p.ap === 2 ? 0.35 : 0.15) * Math.sin(w * 0.5) * u; Q.o[0] = Q.o[1] = 0.85 * u + 0.15; Q.hip -= 0.07 * u; break; }
      case A.JOY: { const h = Math.abs(Math.sin(t * 5.2 + i)); if (p.ap === 0) { Q.o[0] = Q.o[1] = 1.45; Q.a[0] = Q.a[1] = 0; Q.e[0] = Q.e[1] = 0.05; } else if (p.ap === 1) { Q.a[0] = Q.a[1] = 2.9; Q.o[0] = Q.o[1] = 0.3; Q.e[0] = Q.e[1] = 0.2; if (v < 2) Q.lift = h * 0.45; } else { Q.a[1] = 2.7 + Math.sin(t * 14) * 0.35; Q.e[1] = 0.5; Q.a[0] = 0.3; if (v < 2) Q.lift = h * 0.3; } Q.nod = -0.2; break; }
      case A.SAD: { Q.nod = 0.55; Q.pitch = 0.2; if (i % 3 === 0) { Q.a[0] = Q.a[1] = 2.5; Q.e[0] = Q.e[1] = 2; Q.o[0] = Q.o[1] = 0.35; } else if (i % 3 === 1) { Q.o[0] = Q.o[1] = 0.55; Q.e[0] = Q.e[1] = 1.5; Q.a[0] = Q.a[1] = -0.35; } break; }
      default:
    }
    if (hold && p.act !== A.DIVE || p.act === A.CATCH) { Q.a[0] = Q.a[1] = 1.05; Q.e[0] = Q.e[1] = 0.65; Q.o[0] = Q.o[1] = -0.12; }
    if (f.phase === 'set' && f.set.type === 'throwin' && f.set.taker === i) { Q.a[0] = Q.a[1] = 3.2; Q.e[0] = Q.e[1] = 0.6; Q.o[0] = Q.o[1] = 0.02; Q.pitch = -0.12; }
    if (p.y > 0.15 && p.act !== A.DIVE) { Q.k[0] = -1; Q.k[1] = -1.2; }
    return Q;
  }
}
