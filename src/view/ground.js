// Four grounds: a sunny riverside park, a floodlit night, a monsoon evening and a dusty town maidan.
import * as THREE from 'three';
import { inkMat, ink, Geo } from './ink.js';
import { HL, HW, GOAL_W, GOAL_H, GOAL_D, BOX_X, BOX_Z, SIX_X, SIX_Z, SPOT_X, rng } from '../sim/const.js';
import { CLUBS } from '../sim/teams.js';
export const GROUNDS = [
  { id: 'river', name: 'Riverside Park', note: 'Sunny, true bounce', sky: 0x7cc4cf, sky2: 0xf3e8bd, sun: 0xfff2c4, ink: 0x173f52, tint: 0xfff6dc, grass: [0x76b047, 0x6fab43], rim: 0x5b9a40, far: [0x6aa06a, 0x8fbf7a, 0xb5d39a], stand: 0x3aa0a8, light: [-0.45, 0.8, 0.42], crowd: 0.9 },
  { id: 'night', name: 'Lantern Ground', note: 'Floodlit night', sky: 0x141338, sky2: 0x3a2f6b, sun: 0xffe9b0, ink: 0x3b3a86, tint: 0xf6f3ff, grass: [0x46a865, 0x41a260], rim: 0x2a6b48, far: [0x2c2a66, 0x3a357c, 0x4a4394], stand: 0x6a62b0, light: [0.35, 0.9, 0.35], crowd: 1, lamps: true },
  { id: 'rain', name: 'Monsoon Road', note: 'Wet, the ball skids', sky: 0x7f9ba3, sky2: 0xcfd9cc, sun: 0xe8ecd8, ink: 0x1c3547, tint: 0xe6efe9, grass: [0x509357, 0x4b8e53], rim: 0x3f7a4a, far: [0x5d8a78, 0x7ba392, 0xa3bfb0], stand: 0x5f9aa8, light: [-0.3, 0.88, 0.4], crowd: 0.75, rain: true, umbrellas: true },
  { id: 'maidan', name: 'Chowk Maidan', note: 'Dusty town ground', sky: 0xf0a868, sky2: 0xffe2a4, sun: 0xfff6d8, ink: 0x5a2c50, tint: 0xffeccb, grass: [0xb0875a, 0xab8256], rim: 0xa27a4e, far: [0xd98e5a, 0xe8ab72, 0xf2c58e], stand: 0xe8cf9a, light: [0.62, 0.6, 0.45], crowd: 0.35, town: true },
];
const BOARDS = [['PAPER & INK', '#e2452b', '#f1f4e6'], ['KULHAD CHAI', '#ffc52e', '#23204a'], ['DUSTLINE', '#23204a', '#ffc52e'], ['LAZY LASSI', '#2b8c96', '#f1f4e6'], ['MANGO RADIO 98', '#f1f4e6', '#e2452b'], ['BIJLI BATTERIES', '#3a7d44', '#ffc52e'], ['PATANG KITES', '#5b3a8c', '#f1f4e6'], ['SEVEN TIFFINS', '#f28a1e', '#23204a']];

export class Ground {
  constructor(scene, idx, clubs, detail = 1) {
    this.scene = scene; this.G = GROUNDS[idx]; this.root = new THREE.Group(); scene.add(this.root); this.mat = inkMat(); this.R = rng(41 + idx); this.time = { value: 0 }; this.cheer = { value: 0 }; this.clubs = clubs; this.detail = detail; const g = this.G;
    ink.uInk.value.set(g.ink); ink.uTint.value.set(g.tint); scene.fog = new THREE.Fog(g.sky2, 110, 420); scene.background = new THREE.Color(g.sky);
    this.dir = new THREE.Vector3(g.light[0] * 0.65, g.light[1], g.light[2] * 0.8).normalize(); this.sky(); this.pitch(); this.goals(); this.boards(); this.backdrop(); if (g.town) this.town(); else this.stands(); if (g.rain) this.rain(); this.flags();
  }
  add(geo, cast = false, recv = true) { const m = new THREE.Mesh(geo.build ? geo.build() : geo, this.mat); m.castShadow = cast; m.receiveShadow = recv; this.root.add(m); return m; }
  sky() {
    const c = this.G, m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(c.sky) }, b: { value: new THREE.Color(c.sky2) }, s: { value: new THREE.Color(c.sun) }, d: { value: new THREE.Vector3(0.35, 0.24, -0.9).normalize() } },
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 a,b,s,d; void main(){ vec3 n = normalize(v); float h = floor(clamp(n.y*3.2,0.,1.)*6.)/6.; vec3 c = mix(b,a,h); float q = dot(n,d); c = mix(c, mix(c,s,.4), step(.975,q)); c = mix(c, s, step(.99,q)); gl_FragColor = vec4(c,1.);\n#include <colorspace_fragment>\n}` });
    const d = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 16), m); d.renderOrder = -1; d.frustumCulled = false; this.root.add(d);
  }
  pitch() {
    const g = this.G, p = new Geo(), W = HL * 2 / 20, r = this.R, quad = (x0, z0, x1, z1, y, c) => p.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], c);
    quad(-150, -110, 150, 110, -0.06, g.rim); quad(-HL - 5, -HW - 5, HL + 5, HW + 5, -0.03, g.grass[1]);
    for (let i = 0; i < 20; i++) quad(-HL + i * W, -HW, -HL + (i + 1) * W, HW, 0, g.grass[i % 2]);
    if (g.town) for (let i = 0; i < 36; i++) { const x = (r() * 2 - 1) * (HL + 3), z = (r() * 2 - 1) * (HW + 3), s = 0.4 + r() * 1.5, n = 6, o = r() * 6, c = r() < 0.5 ? 0xa47b50 : r() < 0.4 ? 0x9c8c52 : 0xb89062; for (let k = 0; k < n; k++) { const a = o + k / n * 6.283, b = o + (k + 1) / n * 6.283; p.tri([x, 0.004, z], [x + Math.cos(b) * s * 1.6, 0.004, z + Math.sin(b) * s], [x + Math.cos(a) * s * 1.6, 0.004, z + Math.sin(a) * s], c); } }
    if (g.rain) for (let i = 0; i < 9; i++) { const x = (r() * 2 - 1) * HL, z = (r() * 2 - 1) * HW, s = 0.5 + r() * 1.5, o = r() * 6; for (let k = 0; k < 7; k++) { const a = o + k / 7 * 6.283, b = o + (k + 1) / 7 * 6.283; p.tri([x, 0.004, z], [x + Math.cos(b) * s * 2, 0.004, z + Math.sin(b) * s * 0.8], [x + Math.cos(a) * s * 2, 0.004, z + Math.sin(a) * s * 0.8], 0x5fa06c); } }
    // Lines
    const L = 0.075, w = 0xf6f6ec, y = 0.012, line = (x0, z0, x1, z1) => quad(Math.min(x0, x1) - L, Math.min(z0, z1) - L, Math.max(x0, x1) + L, Math.max(z0, z1) + L, y, w), arc = (cx, cz, R, a0, a1) => { const n = Math.ceil(Math.abs(a1 - a0) * R / 0.8); for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, q = (t, d) => [cx + Math.cos(t) * (R + d), y, cz + Math.sin(t) * (R + d)]; p.quad(q(a, -L), q(b, -L), q(b, L), q(a, L), w); } };
    line(-HL, -HW, HL, -HW); line(-HL, HW, HL, HW); line(-HL, -HW, -HL, HW); line(HL, -HW, HL, HW); line(0, -HW, 0, HW); arc(0, 0, 9.15, 0, 6.2832); arc(0, 0, 0.18, 0, 6.2832);
    for (const s of [-1, 1]) { line(s * BOX_X, -BOX_Z, s * HL, -BOX_Z); line(s * BOX_X, BOX_Z, s * HL, BOX_Z); line(s * BOX_X, -BOX_Z, s * BOX_X, BOX_Z); line(s * SIX_X, -SIX_Z, s * HL, -SIX_Z); line(s * SIX_X, SIX_Z, s * HL, SIX_Z); line(s * SIX_X, -SIX_Z, s * SIX_X, SIX_Z); arc(s * SPOT_X, 0, 0.16, 0, 6.2832); const q = Math.acos(5.5 / 9.15), o = s > 0 ? Math.PI : 0; arc(s * SPOT_X, 0, 9.15, o - q, o + q); for (const z of [-1, 1]) { const o2 = s > 0 ? (z > 0 ? Math.PI : Math.PI / 2) : (z > 0 ? -Math.PI / 2 : 0); arc(s * HL, z * HW, 1, o2, o2 + Math.PI / 2); } }
    this.add(p);
  }
  goals() {
    const g = new Geo(), m = new THREE.Matrix4(), bar = (x0, y0, z0, x1, y1, z1, r, c) => { const a = new THREE.Vector3(x0, y0, z0), b = new THREE.Vector3(x1, y1, z1), d = b.clone().sub(a), l = d.length(); m.makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).setPosition(a.add(b).multiplyScalar(0.5)); g.add(new THREE.CylinderGeometry(r, r, l, 7), c, m); };
    this.nets = [];
    for (const s of [-1, 1]) {
      const X = s * HL, z = GOAL_W + 0.07, h = GOAL_H + 0.07, B = X + s * GOAL_D, T = X + s * (GOAL_D - 0.9); for (const e of [-1, 1]) { bar(X, 0, e * z, X, h + 0.07, e * z, 0.085, 0xffffff); bar(X, h, e * z, T, h, e * z, 0.04, 0xd9e0e0); bar(T, h, e * z, B, 0, e * z, 0.04, 0xd9e0e0); } bar(X, h, -z - 0.07, X, h, z + 0.07, 0.085, 0xffffff); bar(B, 0.03, -z, B, 0.03, z, 0.04, 0xd9e0e0);
      const pts = [], N = 30, V = 10, bx = (y) => B + (T - B) * (y / h), seg = (a, b) => pts.push(...a, ...b);
      for (let i = 0; i <= N; i++) { const q = -z + 2 * z * i / N; for (let j = 0; j < V; j++) { const y0 = h * j / V, y1 = h * (j + 1) / V; seg([bx(y0), y0, q], [bx(y1), y1, q]); if (i < N) seg([bx(y1), y1, q], [bx(y1), y1, q + 2 * z / N]); } for (let j = 0; j < 4; j++) { const x0 = X + (T - X) * j / 4, x1 = X + (T - X) * (j + 1) / 4; seg([x0, h, q], [x1, h, q]); } }
      for (const e of [-1, 1]) for (let j = 0; j <= V; j++) { const y = h * j / V; seg([X, y, e * z], [bx(y), y, e * z]); } for (const e of [-1, 1]) for (let j = 0; j < 7; j++) { const x = X + (B - X) * (j + 1) / 8, top = Math.abs(x) < Math.abs(T) ? h : h * (Math.abs(B) - Math.abs(x)) / 0.9; seg([x, 0, e * z], [x, top, e * z]); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); const n = new THREE.LineSegments(G, new THREE.LineBasicMaterial({ color: 0xf6f6ec, transparent: true, opacity: 0.62 })); n.userData = { base: new Float32Array(pts), t: 9, y: 1, z: 0, s, p: 0 }; this.root.add(n); this.nets.push(n);
    }
    this.add(g, true);
  }
  ripple(x, y, z, v) { const n = this.nets[x > 0 ? 1 : 0].userData; n.t = 0; n.y = y; n.z = z; n.p = Math.min(1, v / 25); }
  boards() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; BOARDS.forEach(([t, b, f], i) => { const u = (i % 2) * 512, v = Math.floor(i / 2) * 128; x.fillStyle = b; x.fillRect(u, v, 512, 128); x.fillStyle = f; x.font = '900 86px "Big Shoulders Display", Impact, sans-serif'; x.fillText(t, u + 256, v + 70, 470); });
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const P = [], U = [], C = [], face = (ax, az, bx, bz, k) => { const u = (k % 2) * 0.5, v = 1 - Math.floor((k % 8) / 2) * 0.25; for (const [px, py, pz, s, t] of [[ax, 0, az, 0, 0], [bx, 0, bz, 1, 0], [bx, 0.95, bz, 1, 1], [ax, 0, az, 0, 0], [bx, 0.95, bz, 1, 1], [ax, 0.95, az, 0, 1]]) { P.push(px, py, pz); U.push(u + s * 0.5, v - 0.25 + t * 0.25); C.push(1, 1, 1); } };
    let k = 0; const Z = HW + 4.6, X = HL + 5.2, w = 5.6; for (let i = -9; i < 9; i++) { face(i * w * 1.03, -Z, i * w * 1.03 + w, -Z, k++); } for (const s of [-1, 1]) for (let i = -5; i < 5; i++) { const a = i * w * 1.02, b = a + w; if (Math.abs((a + b) / 2) > 32) continue; if (s > 0) face(X, a, X, b, k++); else face(-X, b, -X, a, k++); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, inkMat({ map: tex, side: THREE.DoubleSide })); m.castShadow = true; this.root.add(m);
  }
  crowd(list) {
    const g = new Geo().box(0.34, 0.5, 0.46, 0, 0.25, 0, 0xffffff).build(), h = new Geo().add(new THREE.IcosahedronGeometry(0.17, 0).translate(0, 0.66, 0), 0xffffff).build(), n = list.length, ph = new Float32Array(n), r = this.R;
    const mk = (geo) => { const m = new THREE.InstancedMesh(geo, inkMat({}, { key: 'crowd', uniforms: { uT: this.time, uC: this.cheer }, head: 'attribute float ph; uniform float uT, uC;', body: 'transformed.y += (abs(sin(uT * (3.0 + fract(ph) * 3.0) + ph)) * (0.05 + uC * 0.55)) * step(fract(ph * 7.3), 0.08 + uC);' }), n); geo.setAttribute('ph', new THREE.InstancedBufferAttribute(ph, 1)); m.frustumCulled = false; this.root.add(m); return m; };
    const a = mk(g), b = mk(h), M = new THREE.Matrix4(), c = new THREE.Color(), sk = [0xf0c39a, 0xc07f50, 0x9a5f3a, 0x71432a, 0x4f2f20], mis = [0xf1f4e6, 0xe2452b, 0xffc52e, 0x2b8c96, 0x23204a, 0x8c7aa9, 0xd98e5a], kit = [CLUBS[this.clubs[0]].kit, CLUBS[this.clubs[1]].kit];
    const quiet = new THREE.Color(this.G.stand).multiplyScalar(0.8); // the crowd sits back behind the football
    list.forEach((p, i) => { ph[i] = r() * 50; M.makeRotationY(p[3] || 0).setPosition(p[0], p[1], p[2]); a.setMatrixAt(i, M); b.setMatrixAt(i, M); const k = kit[p[4] || 0]; a.setColorAt(i, c.set(r() < 0.62 ? k[r() < 0.7 ? 0 : 1] : mis[Math.floor(r() * mis.length)]).lerp(quiet, 0.35)); b.setColorAt(i, c.set(this.G.umbrellas && r() < 0.3 ? mis[Math.floor(r() * mis.length)] : r() < 0.5 ? sk[Math.floor(r() * 5)] : 0x231c2c)); });
  }
  stands() {
    const G = this.G, g = new Geo(), n = new Geo(), seats = [], r = this.R, S = G.stand, S2 = new THREE.Color(S).multiplyScalar(0.78).getHex(), rows = 9, dz = 1.15, dy = 0.62;
    for (let i = 0; i < rows; i++) { const y = 0.9 + i * dy, z = -HW - 7.5 - i * dz; g.box(2 * HL + 6, y, dz, 0, y / 2, z, i % 2 ? S : S2); for (let x = -HL - 2; x < HL + 2; x += 0.86) if (r() < G.crowd * 0.86) seats.push([x + r() * 0.2, y, z, 0, x + (r() - 0.5) * 24 > 0 ? 1 : 0]); }
    for (let k = -3; k <= 3; k++) g.box(1.3, 6.3, 11, k * 17, 3.05, -HW - 12.1, S2); // stairways
    g.box(2 * HL + 10, 0.35, 13, 0, 11.6, -HW - 14.5, 0xe2452b, 0, -0.1); g.box(2 * HL + 10, 0.9, 0.3, 0, 10.7, -HW - 8, 0xf1f4e6, 0); for (let k = -4; k <= 4; k++) g.box(0.35, 11, 0.35, k * 14, 5.5, -HW - 18.6, 0x7d8791); g.box(2 * HL + 6, 11, 0.4, 0, 5.5, -HW - 19.6, S2);
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const y = 0.9 + i * dy, x = s * (HL + 8.5 + i * dz); g.box(dz, y, 2 * HW, x, y / 2, 0, i % 2 ? S : S2); for (let z = -HW + 0.5; z < HW; z += 0.9) if (r() < G.crowd * 0.8) seats.push([x, y, z + r() * 0.2, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? 1 : 0]); }
    this.add(g, false);
    for (let i = 0; i < 5; i++) n.box(2 * HL, 0.9 + i * dy, dz, 0, (0.9 + i * dy) / 2, HW + 8 + i * dz, i % 2 ? S : S2); this.near = this.add(n);
    this.crowd(seats);
    if (G.lamps) { const L = new Geo(), lit = new Geo(); for (const [x, z] of [[-HL - 9, -HW - 13], [HL + 9, -HW - 13], [-22, -HW - 21], [22, -HW - 21]]) { L.box(0.7, 25, 0.7, x, 12.5, z, 0x5b5a92); L.box(6, 3.6, 0.4, x, 26, z, 0x3a3870, 0, 0.2); for (let a = 0; a < 4; a++) for (let b = 0; b < 2; b++) lit.box(1.05, 1.05, 0.3, x - 2 + a * 1.34, 25.3 + b * 1.4, z + 0.35, 0xffffff); } this.add(L); const q = new THREE.Mesh(lit.build(), new THREE.MeshBasicMaterial({ color: 0xfff3c0, fog: false })); this.root.add(q); }
  }
  backdrop() {
    const g = new Geo(), r = this.R, F = this.G.far; const ridge = (z, h, c, step) => { let y = h * (0.5 + r() * 0.5); for (let x = -340; x < 340; x += step) { const q = h * (0.4 + r() * 0.8); g.quad([x, -2, z], [x + step, -2, z], [x + step, q, z], [x, y, z], c); y = q; } };
    ridge(-300, 74, F[2], 42); ridge(-230, 48, F[1], 30); ridge(-165, 28, F[0], 19); for (const s of [-1, 1]) for (const [d, h, c] of [[260, 52, F[1]], [190, 30, F[0]]]) { let y = h * 0.6; for (let z = -300; z < 220; z += 26) { const q = h * (0.4 + r() * 0.8), X = s * d; if (s > 0) g.quad([X, -2, z], [X, -2, z + 26], [X, q, z + 26], [X, y, z], c); else g.quad([X, -2, z + 26], [X, -2, z], [X, y, z], [X, q, z + 26], c); y = q; } }
    if (!this.G.town) for (let i = 0; i < 74; i++) { const x = (r() * 2 - 1) * 130, z = -HW - 25 - r() * 45, h = 6 + r() * 9, c = r() < 0.5 ? F[0] : new THREE.Color(F[0]).multiplyScalar(0.82).getHex(); g.box(0.6, h * 0.5, 0.6, x, h * 0.25, z, 0x6b4a3a); if (r() < 0.55) g.add(new THREE.IcosahedronGeometry(h * 0.33, 0).translate(x, h * 0.68, z), c); else for (let k = 0; k < 3; k++) g.add(new THREE.ConeGeometry(h * (0.3 - k * 0.07), h * 0.42, 6).translate(x, h * (0.45 + k * 0.22), z), c); }
    this.add(g, false, false);
  }
  town() {
    const g = new Geo(), r = this.R, C = [0xf2c58e, 0xe8876a, 0x7fb3b0, 0xf1f4e6, 0xe6b54a, 0xc98aa8, 0x9fb8d9], seats = [];
    const house = (x, z, w, d, h, face) => { const c = C[Math.floor(r() * C.length)], dk = 0x5a3a4c; g.box(w, h, d, x, h / 2, z, c).box(w + 0.5, 0.4, d + 0.5, x, h, z, 0xf1f4e6).box(w * 0.4, 1.8, d * 0.4, x + w * 0.2, h + 0.9, z, c); for (let y = 1.7; y < h - 1; y += 3) for (let u = -w / 2 + 1.3; u < w / 2 - 0.8; u += 2.3) { if (face === 'z') g.box(1.1, 1.4, 0.15, x + u, y + 0.3, z + d / 2, r() < 0.7 ? dk : 0xffc52e); else g.box(0.15, 1.4, 1.1, x - Math.sign(x) * w / 2, y + 0.3, z + u, dk); } if (r() < 0.55) g.add(new THREE.CylinderGeometry(0.9, 0.9, 1.6, 8).translate(x - w * 0.25, h + 1.2, z), 0x2f2c44); if (r() < 0.5) g.box(w * 0.8, 0.12, 1.4, x, 2.9, z + d / 2 + 0.7, [0xe2452b, 0x2b8c96, 0xffc52e][Math.floor(r() * 3)], 0, 0.25); };
    for (let x = -72; x < 72;) { const w = 7 + r() * 6; house(x + w / 2, -HW - 19 - r() * 2, w, 9, 5 + Math.floor(r() * 3) * 3, 'z'); x += w + (r() < 0.25 ? 3.5 : 0.3); } for (let x = -80; x < 80;) { const w = 8 + r() * 7; house(x + w / 2, -HW - 34, w, 9, 9 + Math.floor(r() * 4) * 3, 'z'); x += w + 0.5; }
    for (const s of [-1, 1]) for (let z = -HW - 8; z < HW + 8;) { const w = 7 + r() * 5; house(s * (HL + 21), z + w / 2, 9, w, 5 + Math.floor(r() * 3) * 3, 'x'); z += w + 0.6; }
    for (let i = 0; i < 12; i++) { const x = -60 + i * 11 + r() * 5, z = -HW - 12 + r() * 1.5, h = 5 + r() * 2.5; g.box(0.55, h * 0.6, 0.55, x, h * 0.3, z, 0x6b4a3a).add(new THREE.IcosahedronGeometry(h * 0.36, 0).translate(x, h * 0.72, z), r() < 0.5 ? 0x7f9a4a : 0x93a850); }
    for (let i = 0; i < 260; i++) { const x = (r() * 2 - 1) * (HL + 2); seats.push([x, 0, -HW - 6 - Math.floor(r() * 3) * 0.9, 0, x > 0 ? 1 : 0]); } for (const s of [-1, 1]) for (let i = 0; i < 70; i++) seats.push([s * (HL + 7.5 + r() * 3), 0, (r() * 2 - 1) * HW, s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? 1 : 0]);
    for (let i = 0; i < 9; i++) { const x0 = -58 + i * 13, y = 8.4; for (let k = 0; k < 9; k++) { const t = k / 9, x = x0 + t * 12, q = y - Math.sin(t * Math.PI) * 1.2; g.tri([x, q, -HW - 13], [x + 1, q, -HW - 13], [x + 0.5, q - 0.9, -HW - 13], [0xe2452b, 0xffc52e, 0x2b8c96, 0xf1f4e6][k % 4]).tri([x, q, -HW - 13], [x + 0.5, q - 0.9, -HW - 13], [x + 1, q, -HW - 13], [0xe2452b, 0xffc52e, 0x2b8c96, 0xf1f4e6][k % 4]); } }
    this.add(g, false); this.crowd(seats);
  }
  flags() { const g = new Geo(); for (const x of [-1, 1]) for (const z of [-1, 1]) { g.box(0.05, 1.5, 0.05, x * HL, 0.75, z * HW, 0xf1f4e6); g.quad([x * HL, 1.5, z * HW], [x * HL, 1.1, z * HW], [x * HL - x * 0.5, 1.2, z * HW], [x * HL - x * 0.5, 1.45, z * HW], 0xe2452b).quad([x * HL, 1.5, z * HW], [x * HL - x * 0.5, 1.45, z * HW], [x * HL - x * 0.5, 1.2, z * HW], [x * HL, 1.1, z * HW], 0xe2452b); } this.add(g, true); }
  rain() { const n = 260, p = new Float32Array(n * 6), r = this.R; for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 70, y = r() * 26, z = (r() - 0.5) * 56; p.set([x, y, z, x - 0.16, y + 1.1, z], i * 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); this.drops = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xf1f4e6, transparent: true, opacity: 0.22, fog: false })); this.drops.frustumCulled = false; this.root.add(this.drops); }
  update(dt, focus, excite, behind) {
    this.time.value += dt; this.cheer.value += (excite - this.cheer.value) * Math.min(1, dt * 3); if (this.near) this.near.visible = behind;
    if (this.drops) { const a = this.drops.geometry.attributes.position, p = a.array; for (let i = 0; i < p.length; i += 6) { p[i + 1] -= 27 * dt; p[i + 4] -= 27 * dt; if (p[i + 1] < 0) { p[i + 1] += 26; p[i + 4] += 26; } } a.needsUpdate = true; this.drops.position.set(focus.x, 0, focus.z + 6); }
    for (const n of this.nets) { const u = n.userData; if (u.t > 1.6) continue; u.t += dt; const a = n.geometry.attributes.position, p = a.array, b = u.base, k = u.p * Math.exp(-u.t * 2.6) * Math.cos(u.t * 13) * (u.t > 1.6 ? 0 : 1); for (let i = 0; i < p.length; i += 3) { const d2 = (b[i + 1] - u.y) ** 2 + (b[i + 2] - u.z) ** 2, w = Math.exp(-d2 * 0.5) * Math.min(1, Math.abs(b[i] - u.s * HL)); p[i] = b[i] + u.s * w * k * 0.9; } a.needsUpdate = true; }
  }
  dispose() { this.root.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } if (o.isInstancedMesh) o.dispose(); }); this.scene.remove(this.root); }
}
