// Draws frames: camera, ball, rings, aiming marks and the little bursts of colour.
import * as THREE from 'three';
import { ink, inkMat, Geo } from './ink.js';
import { Ground } from './ground.js';
import { Players, SCALE } from './players.js';
import { HL, HW, GOAL_W, GOAL_H, BALL_R, clamp } from '../sim/const.js';
import { kitsFor } from '../sim/teams.js';
export const SEAT = ['#ffc52e', '#ffc52e', '#e2452b', '#37b6c4', '#c77dff', '#7ddf64', '#ff8fb3', '#f1f4e6', '#ff9f43', '#5d8bff', '#b8e05a'];
/** Green when soft, red when full. */
export const meterColour = (v) => (v < 0.34 ? '#35b34a' : v < 0.6 ? '#ffc52e' : v < 0.82 ? '#f2792b' : '#d92318');
const BALL = 0.27; // drawn at twice its real size, with an ink outline
const PAPER = [0xe2452b, 0xffc52e, 0x2b8c96, 0xf1f4e6, 0x23204a];
export class View {
  constructor(canvas, save) {
    this.save = save; this.gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.gl.shadowMap.enabled = true; this.gl.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 900); this.scale = 1; this.ema = 16; this.slow = 0;
    const L = (this.sun = new THREE.DirectionalLight(0xffffff, Math.PI)); L.castShadow = true; Object.assign(L.shadow.camera, { left: -36, right: 36, top: 26, bottom: -26, near: 1, far: 140 }); L.shadow.mapSize.set(2048, 1536); L.shadow.bias = -0.0012; L.shadow.normalBias = 0.04; this.scene.add(L, L.target);
    this.players = new Players(this.scene); this.pos = new THREE.Vector3(0, 20, 60); this.look = new THREE.Vector3(); this.focus = new THREE.Vector3(); this.shake = 0; this.v = new THREE.Vector3(); this.excite = 0; this.lb = new THREE.Vector3(); this.bv = 0;
    this.makeBall(); this.makeMarks(); this.makeBits(); this.resize();
  }
  resize() { const pr = Math.min(devicePixelRatio || 1, [1, 1.5, 2.2][this.save.quality]) * this.scale, w = innerWidth, h = innerHeight; this.gl.setPixelRatio(pr); this.gl.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); ink.uDot.value = Math.max(2.3, 2.7 * pr); }
  /** Lowers the drawing resolution when the phone cannot keep up. */
  adapt(ms) { if (this.save.quality === 2 || ms > 200) return; this.ema += (ms - this.ema) * 0.05; this.slow += ms; if (this.slow > 1500 && this.ema > 20 && this.scale > 0.55) { this.scale *= 0.85; this.slow = 0; this.ema = 16; this.resize(); } }
  match(clubs, ground) {
    const q = this.save.quality; this.sun.shadow.mapSize.set(...(q ? [2048, 1536] : [1024, 768])); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.ground?.dispose(); this.ground = new Ground(this.scene, ground, clubs); this.players.dress(clubs, kitsFor(...clubs)); this.cut = true; this.trail.visible = false; for (const b of this.bits.list) b.life = 0;
  }
  makeBall() {
    const g = new THREE.IcosahedronGeometry(1, 3).toNonIndexed(), a = g.attributes.position, v = new THREE.IcosahedronGeometry(1, 0).attributes.position, P = []; for (let i = 0; i < v.count; i++) { const p = new THREE.Vector3().fromBufferAttribute(v, i).normalize(); if (!P.some((q) => q.distanceTo(p) < 0.1)) P.push(p); }
    const c = [], t = new THREE.Vector3(), w = new THREE.Color(0xffffff), k = new THREE.Color(0x23204a); for (let i = 0; i < a.count; i += 3) { t.set(0, 0, 0); for (let j = 0; j < 3; j++) t.add(this.v.fromBufferAttribute(a, i + j)); t.normalize(); const d = P.some((p) => p.dot(t) > 0.925) ? k : w; for (let j = 0; j < 3; j++) c.push(d.r, d.g, d.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); this.ball = new THREE.Mesh(g, inkMat()); this.ball.scale.setScalar(BALL); this.ball.castShadow = true; this.ball.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 2), new THREE.MeshBasicMaterial({ color: 0x23204a, side: THREE.BackSide }))); this.scene.add(this.ball);
    const n = 14, T = new THREE.BufferGeometry(); T.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); T.setIndex(idx); this.trail = new THREE.Mesh(T, new THREE.MeshBasicMaterial({ color: 0xf1f4e6, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); this.trail.frustumCulled = false; this.scene.add(this.trail); this.hist = [];
  }
  makeMarks() {
    const flat = (geo, o = 1) => { const m = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false })); m.visible = false; m.renderOrder = 2; this.scene.add(m); return m; };
    this.rings = SEAT.map((c) => { const r = flat(new THREE.RingGeometry(0.62, 0.82, 26)); r.material.color.set(c); return r; }); this.tips = SEAT.map((c) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.5, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: c })); m.visible = false; this.scene.add(m); return m; });
    this.spot = flat(new THREE.RingGeometry(0.7, 1.05, 30)); this.spot.material.color.set(0xffc52e); this.spot2 = flat(new THREE.CircleGeometry(0.22, 16)); this.spot2.material.color.set(0xe2452b);
    this.mate = flat(new THREE.RingGeometry(0.72, 1.02, 30)); this.mateTip = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.46, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial()); this.mateTip.visible = false; this.scene.add(this.mateTip);
    this.landing = flat(new THREE.RingGeometry(0.35, 0.5, 20), 0.8); this.landing.material.color.set(0xf1f4e6);
    const tg = new THREE.Group(), a = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.36, 28), new THREE.MeshBasicMaterial({ color: 0xffc52e, side: THREE.DoubleSide, depthTest: false })), b = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), new THREE.MeshBasicMaterial({ color: 0xe2452b, side: THREE.DoubleSide, depthTest: false })); tg.add(a, b); tg.rotation.y = Math.PI / 2; tg.visible = false; tg.renderOrder = 5; this.scene.add(tg); this.target = tg;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(0.28, HW * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe2452b, transparent: true, opacity: 0.8 })); l.position.y = 0.03; l.visible = false; this.scene.add(l); this.offLine = l; this.offT = 0;
  }
  makeBits() { const n = 170, g = new THREE.PlaneGeometry(0.2, 0.14), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n); m.frustumCulled = false; m.count = 0; this.scene.add(m); this.bits = { m, list: Array.from({ length: n }, () => ({ life: 0 })), k: 0 }; this.o = new THREE.Object3D(); this.c = new THREE.Color(); }
  burst(x, y, z, n, colours, sp, up, life = 0.6, size = 1, g = 9) { for (let i = 0; i < n; i++) { const b = this.bits.list[this.bits.k++ % this.bits.list.length], a = Math.random() * 6.28, s = sp * (0.4 + Math.random()); Object.assign(b, { x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (0.5 + Math.random()), life: life * (0.7 + Math.random() * 0.6), g, s: size * (0.6 + Math.random() * 0.8), c: colours[Math.floor(Math.random() * colours.length)], r: Math.random() * 6, w: (Math.random() - 0.5) * 14 }); } }
  event(e, f) {
    const g = this.ground?.G; if (!g) return; const p = e.i >= 0 ? f.p[e.i] : f.ball, turf = [g.grass[0], g.grass[1], g.rim];
    if (e.e === 'kick' && e.v > 14) { this.burst(p.x, 0.1, p.z, 5, turf, 1.6, 2.4, 0.4); if (e.s) this.shake = Math.min(0.25, e.v * 0.006); }
    else if (e.e === 'slide') this.burst(p.x, 0.1, p.z, 14, turf, 2.5, 2.5, 0.6, 1.2); else if (e.e === 'tackle') this.burst(f.ball.x, 0.1, f.ball.z, 7, turf, 2, 2.4);
    else if (e.e === 'net') { this.ground.ripple(f.ball.x, f.ball.y, f.ball.z, e.v || 15); } else if (e.e === 'post') { this.shake = 0.3; this.burst(f.ball.x, f.ball.y, f.ball.z, 10, [0xffffff], 3, 1.5, 0.35); }
    else if (e.e === 'goal' || e.e === 'pengoal') { this.excite = 1; this.shake = 0.35; const s = Math.sign(f.ball.x), k = kitsFor(...this.players.clubs)[e.s]; for (const z of [-7, 7]) this.burst(s * (HL - 1), 1, z, 70, [...PAPER, new THREE.Color(k[0]).getHex()], 5, 10, 2.6, 1.5, 5); }
    else if (e.e === 'offside') { this.offT = 2.6; this.offLine.position.x = e.x; } else if (e.e === 'cut') this.cut = true; else if (e.e === 'save') { this.excite = Math.max(this.excite, 0.6); this.burst(p.x, 1, p.z, 6, [0xffffff], 2, 2, 0.4); }
  }
  /** me: the seat this screen belongs to, or 0 when only watching. */
  draw(f, me, dt, opts = {}) {
    if (!this.ground) return; const b = f.ball, S = f.set, mine = f.ctl[me] ?? -1, D = Math.min(dt, 0.05);
    this.players.update(f, opts.still ? 0 : D);
    // Ball, rolled by how far it moved
    const dx = b.x - this.lb.x, dz = b.z - this.lb.z, d = Math.hypot(dx, dz); if (d > 0.0005 && d < 3) { this.v.set(dz / d, 0, -dx / d); this.ball.quaternion.premultiply(this.q || (this.q = new THREE.Quaternion()).setFromAxisAngle(this.v, d / BALL)); this.q.setFromAxisAngle(this.v, d / BALL); } this.lb.set(b.x, b.y, b.z); this.ball.position.set(b.x, Math.max(BALL, b.y + 0.06 + (f.held || S.type === 'throwin' ? 0.28 * (SCALE - 1) * 4 : 0)), b.z); this.bv = this.bv * 0.8 + (dt > 0 ? d / dt : 0) * 0.2;
    this.streak(b, f); this.marks(f, me, mine, dt);
    // Camera
    const beh = S.behind && f.phase === 'set' || (this.behT = Math.max(0, (this.behT || 0) - dt)) > 0; if (S.behind && f.phase === 'set') { this.behT = 1.5; this.behX = S.x; this.behZ = S.z; this.behD = f.shoot ? 1 : (S.side ? -1 : 1) * f.dirs; } if (f.phase === 'goal' || (f.phase === 'set' && !S.behind)) this.behT = 0;
    let px, py, pz, lx, ly, lz, fov, k = 3.2;
    if (opts.menu) { const a = performance.now() * 0.00005; px = Math.sin(a) * 34; py = 9; pz = 40; lx = Math.sin(a) * 12; ly = 4; lz = -20; fov = 40; k = 9; }
    else if (opts.replay) { const s = Math.sign(b.x) || 1; px = s * (HL - 19); py = 4.6; pz = clamp(b.z, -8, 8) + 21; lx = b.x * 0.75 + s * HL * 0.25; ly = 1.2; lz = b.z * 0.7; fov = 34; k = 5; }
    else if (beh) { const h = this.behD, tx = h * HL - this.behX, tz = -this.behZ * 0.75, l = Math.hypot(tx, tz); px = this.behX - tx / l * 10.5; pz = this.behZ - tz / l * 10.5; py = 4.7; lx = this.behX + (h * HL - this.behX) * 0.75; ly = 0.6; lz = this.behZ * 0.12; fov = l < 14 ? 40 : 36; k = 9; }
    else {
      let fx = b.x, fz = b.z; if (mine >= 0 && f.phase === 'play') { const p = f.p[mine]; fx += clamp(p.x - b.x, -12, 12) * 0.22; fz += clamp(p.z - b.z, -9, 9) * 0.22; fx += clamp(p.vx * 0.35, -3, 3); } if (f.phase === 'goal' && opts.hero >= 0) { fx = f.p[opts.hero].x; fz = f.p[opts.hero].z; } if (S.type === 'corner') { fx = S.x * 0.8; fz = S.z * (S.z > 0 ? 0.62 : 0.55); }
      const z = this.save.zoom, half = Math.tan(0.262) * 35 * z * this.cam.aspect; fx = clamp(fx, -HL - 6 + half * 0.8, HL + 6 - half * 0.8); if (HL + 6 < half * 0.8) fx = 0; fz = clamp(fz, -HW + 7, HW - 9);
      const close = f.phase === 'goal' ? 0.62 : S.type === 'corner' ? 1.22 : 1; px = fx; py = 20.5 * z * close; pz = fz + 29 * z * close + 1.5; lx = fx; ly = 0.6; lz = fz - 0.8; fov = 30;
    }
    if (this.cut || !this.ready) { this.pos.set(px, py, pz); this.look.set(lx, ly, lz); this.cam.fov = fov; this.cut = false; this.ready = true; } else { const t = 1 - Math.exp(-k * dt); this.pos.lerp(this.v.set(px, py, pz), t); this.look.lerp(this.v.set(lx, ly, lz), t); this.cam.fov += (fov - this.cam.fov) * t; }
    this.shake *= Math.exp(-7 * dt); const s = this.save.shake === false ? 0 : this.shake; this.cam.position.copy(this.pos).add(this.v.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 0)); this.cam.lookAt(this.look); this.cam.updateProjectionMatrix();
    const near = Math.abs(b.x) > 34 ? (Math.abs(b.x) - 34) / 30 : 0; if (f.phase !== 'goal') this.excite += (near * 0.5 - this.excite) * Math.min(1, dt * 0.8); this.ground.update(D, this.look, this.excite, this.pos.y < 8 || !!opts.menu);
    const c = this.focus.set(opts.menu ? 0 : this.look.x, 0, opts.menu ? -10 : this.look.z); this.sun.position.copy(c).addScaledVector(this.v.copy(this.ground.dir).setX(beh ? -Math.abs(this.ground.dir.x) * this.behD - this.behD * 0.25 : this.ground.dir.x).normalize(), 70); this.sun.target.position.copy(c);
    this.confetti(dt); this.gl.render(this.scene, this.cam);
  }
  streak(b, f) {
    const h = this.hist, n = 14; h.unshift([b.x, b.y, b.z]); if (h.length > n) h.length = n; const on = this.bv > 15 && f.own < 0 && h.length === n; if (!on) { this.trail.visible = false; if (this.bv < 4) h.length = 1; return; }
    const a = this.trail.geometry.attributes.position.array; for (let i = 0; i < n; i++) { const p = h[i], w = 0.17 * (1 - i / n), jump = i && Math.hypot(p[0] - h[i - 1][0], p[2] - h[i - 1][2]) > 3; if (jump) { this.trail.visible = false; h.length = i; return; } a.set([p[0], Math.max(0.05, p[1] + 0.06 + w), p[2], p[0], Math.max(0.02, p[1] + 0.06 - w), p[2]], i * 6); } this.trail.geometry.attributes.position.needsUpdate = true; this.trail.visible = true;
  }
  marks(f, me, mine, dt) {
    const S = f.set; for (let s = 0; s < 11; s++) { const i = s ? f.ctl[s] : -1, on = i >= 0 && !f.p[i].off && f.phase !== 'full' && f.phase !== 'goal'; this.rings[s].visible = on; this.tips[s].visible = on && s === me && !S.behind; if (!on) continue; const p = f.p[i], r = this.rings[s]; r.position.set(p.x, 0.03, p.z); r.scale.setScalar(s === me ? 1.12 + (f.p[i].call ? 0.35 * Math.abs(Math.sin(performance.now() * 0.012)) : 0) : 0.85); if (s === me) { const t = this.tips[s]; t.position.set(p.x, p.y + 3.2 + Math.sin(performance.now() * 0.006) * 0.08, p.z); t.rotation.y = performance.now() * 0.003; } }
    const to = f.ch[me] > 0 && (f.phase === 'play' || f.phase === 'set') ? f.aimTo[me] : -1, on = to >= 0 && !f.p[to].off; this.mate.visible = this.mateTip.visible = on; if (on) { const p = f.p[to], c = meterColour(f.ch[me]); this.mate.material.color.set(c); this.mateTip.material.color.set(c); this.mate.position.set(p.x, 0.04, p.z); this.mate.scale.setScalar(1 + 0.08 * Math.sin(performance.now() * 0.02)); this.mateTip.position.set(p.x, p.y + 3.1, p.z); }
    const taker = S.who === me && me > 0 && f.phase === 'set'; this.spot.visible = this.spot2.visible = taker && S.type === 'corner'; if (this.spot.visible) { this.spot.position.set(S.ax, 0.035, S.az); this.spot2.position.set(S.ax, 0.036, S.az); }
    this.target.visible = taker && S.behind; if (this.target.visible) this.target.position.set(S.x > 0 || f.shoot ? HL - 0.1 : -HL + 0.1, S.ay, S.az);
    this.offT -= dt; this.offLine.visible = this.offT > 0; const hi = f.phase === 'play' && f.ball.y > 2.2 && f.own < 0; this.landing.visible = hi; if (hi) this.landing.position.set(f.ball.x, 0.03, f.ball.z);
  }
  confetti(dt) { const B = this.bits, o = this.o; let n = 0; for (const b of B.list) { if (b.life <= 0) continue; b.life -= dt; b.vy -= b.g * dt; const k = Math.exp(-(b.g < 8 ? 1.4 : 0.6) * dt); b.vx *= k; b.vz *= k; if (b.g < 8) b.vy = Math.max(b.vy, -2.4); b.x += b.vx * dt; b.y = Math.max(0.03, b.y + b.vy * dt); b.z += b.vz * dt; b.r += b.w * dt; o.position.set(b.x, b.y, b.z); o.rotation.set(b.r, b.r * 0.7, 0); o.scale.setScalar(b.s * Math.min(1, b.life * 4)); o.updateMatrix(); B.m.setMatrixAt(n, o.matrix); B.m.setColorAt(n, this.c.set(b.c)); n++; } B.m.count = n; if (n) { B.m.instanceMatrix.needsUpdate = true; B.m.instanceColor.needsUpdate = true; } }
  /** Where a pitch position lands on the screen, for names and edge arrows. */
  project(x, y, z) { this.v.set(x, y, z).project(this.cam); return { x: (this.v.x + 1) / 2 * innerWidth, y: (1 - this.v.y) / 2 * innerHeight, front: this.v.z < 1 }; }
}
