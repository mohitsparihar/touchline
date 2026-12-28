// Thumbs, keys and controllers, all turned into the same small input: {mx, mz, b, sx, sz}.
import { B } from './sim/const.js';
import { codeOf, held, nameOf, reserved } from './keys.js';
const N = () => window.TouchlineNative;
const dead = (x, y, d = 0.18) => { const m = Math.hypot(x, y); if (m < d) return [0, 0]; const k = Math.min(1, (m - d) / (0.94 - d)) / m; return [x * k, y * k]; };
export class Input {
  constructor(save, hooks) {
    this.save = save; this.hooks = hooks; this.keys = new Set(); this.t = { x: 0, y: 0, b: 0 }; this.pad = null; this.prevPad = 0; this.mode = !N() && matchMedia('(hover: hover) and (pointer: fine)').matches ? 'keys' : 'touch'; document.body.dataset.input = this.mode; this.tap = {}; this.repeat = 0; this.lastDir = '';
    // Capture phase, so choosing a new key never also presses something on the page.
    addEventListener('keydown', (e) => {
      if (this.grabKey) { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const g = this.grabKey; if (e.code === 'Escape') { this.grabKey = null; return g(null); } if (reserved(e)) return hooks.refuse(); this.grabKey = null; return g({ c: codeOf(e), n: nameOf(e) }); }
      if (e.target.matches?.('input') || e.metaKey || e.ctrlKey || e.altKey) return; const c = codeOf(e), k = save.keys, mine = Object.values(k).some((x) => x.c === c); if (!mine && !/^Arrow/.test(c)) return;
      this.to('keys'); if (hooks.playing()) { e.preventDefault(); if (c === k.PAUSE.c && !e.repeat) { e.stopImmediatePropagation(); return hooks.start(); } } else if (hooks.paused() && c === k.PAUSE.c && !e.repeat) { e.stopImmediatePropagation(); return hooks.start(); } else if (hooks.canSkip() && !e.repeat && c === k.PASS.c) return hooks.ok(); this.keys.add(c);
    }, true); addEventListener('keyup', (e) => { this.keys.delete(codeOf(e)); if (e.key === 'Meta') this.keys.clear(); });
    addEventListener('blur', () => this.release()); document.addEventListener('visibilitychange', () => this.release());
    addEventListener('gamepaddisconnected', () => { this.pad = null; this.release(); this.to('touch'); hooks.lost(); });
    this.stick(); this.buttons(); addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.to('touch'); }, true);
  }
  to(m) { if (this.mode !== m) { this.mode = m; document.body.dataset.input = m; this.hooks.mode(m); } }
  release() { this.keys.clear(); this.t.x = this.t.y = this.t.b = 0; this.sid = null; for (const b of document.querySelectorAll('#pads .on')) b.classList.remove('on'); const s = this.knob?.parentElement; if (s) { s.classList.remove('on'); this.knob.style.transform = ''; if (s.dataset.x) { s.style.left = s.dataset.x + 'px'; s.style.top = s.dataset.y + 'px'; } } }
  stick() {
    const z = document.querySelector('#stickzone'), s = document.querySelector('#stick'), k = (this.knob = s.firstElementChild); const R = () => s.offsetWidth / 2, home = () => { s.style.left = s.dataset.x + 'px'; s.style.top = s.dataset.y + 'px'; };
    const place = () => { const q = z.getBoundingClientRect(); s.style.left = this.cx - q.left + 'px'; s.style.top = this.cy - q.top + 'px'; };
    const move = (e) => { let x = e.clientX - this.cx, y = e.clientY - this.cy; const d = Math.hypot(x, y), r = R(); if (d > r * 1.35) { this.cx += x / d * (d - r * 1.35); this.cy += y / d * (d - r * 1.35); place(); } const m = Math.min(1, d / r) / (d || 1); x *= m; y *= m; k.style.transform = `translate(${x * r * 0.7}px,${y * r * 0.7}px)`; [this.t.x, this.t.y] = dead(x, y, 0.14); };
    z.addEventListener('pointerdown', (e) => { if (this.sid !== null && this.sid !== undefined) return; this.sid = e.pointerId; z.setPointerCapture(e.pointerId); this.cx = e.clientX; this.cy = e.clientY; place(); s.classList.add('on'); move(e); });
    z.addEventListener('pointermove', (e) => { if (e.pointerId === this.sid) move(e); }); const up = (e) => { if (e.pointerId !== this.sid) return; this.sid = null; this.t.x = this.t.y = 0; k.style.transform = ''; s.classList.remove('on'); home(); }; z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up); z.addEventListener('lostpointercapture', up);
  }
  buttons() { for (const b of document.querySelectorAll('#pads [data-b]')) { const bit = B[b.dataset.b], ids = new Set(), off = (e) => { if (!ids.delete(e.pointerId) || ids.size) return; this.t.b &= ~bit; b.classList.remove('on'); }; b.addEventListener('pointerdown', (e) => { e.preventDefault(); ids.clear(); ids.add(e.pointerId); b.setPointerCapture(e.pointerId); this.t.b |= bit; b.classList.add('on'); this.hooks.buzz(12, 60); }); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('lostpointercapture', off); } }
  /** One controller reading: sticks, triggers, a mask of standard buttons, and which family it is. */
  readPad() {
    const n = N(); if (n?.pad) { const s = n.pad(); if (!s) { if (this.pad) { this.pad = null; this.release(); this.to('touch'); this.hooks.lost(); } return null; } const v = s.split(','); this.pad = { x: +v[0], y: +v[1], rx: +v[2], ry: +v[3], b: +v[4], sony: v[5] === '1' }; return this.pad; }
    const L = navigator.getGamepads ? [...navigator.getGamepads()].filter((g) => g && g.connected) : []; if (!L.length) return null; const g = L.find((q) => q.mapping === 'standard') || L[0]; let b = 0; g.buttons.forEach((q, i) => { if (i < 17 && (q.pressed || q.value > 0.4)) b |= 1 << i; }); this.pad = { x: g.axes[0] || 0, y: g.axes[1] || 0, rx: g.axes[2] || 0, ry: g.axes[3] || 0, b, sony: /054c|sony|dualshock|dualsense|playstation/i.test(g.id), raw: g }; return this.pad;
  }
  /** Reads the controller once a frame: drives menus, start, and remapping. */
  poll(dt) {
    const p = this.readPad(); if (!p) { this.prevPad = 0; return; } const down = p.b & ~this.prevPad; this.prevPad = p.b; if (p.b || Math.hypot(p.x, p.y) > 0.35 || Math.hypot(p.rx, p.ry) > 0.5) { this.to('pad'); document.body.classList.toggle('sony', p.sony); }
    if (this.grab && down) { const i = 31 - Math.clz32(down); if (i < 12 && i !== 9) { const g = this.grab; this.grab = null; g(i); } return; }
    if (down & 512) return this.hooks.start(); if (this.hooks.playing()) return; if (down & 1) this.hooks.ok(); if (down & 2) this.hooks.back();
    const d = p.b & 4096 || p.y < -0.6 ? 'up' : p.b & 8192 || p.y > 0.6 ? 'down' : p.b & 16384 || p.x < -0.6 ? 'left' : p.b & 32768 || p.x > 0.6 ? 'right' : ''; if (d !== this.lastDir) { this.lastDir = d; this.repeat = 0.38; if (d) this.hooks.nav(d); } else if (d && (this.repeat -= dt) < 0) { this.repeat = 0.13; this.hooks.nav(d); }
  }
  read() {
    const o = { mx: this.t.x, mz: this.t.y, b: this.t.b, sx: 0, sz: 0 }, k = held(this.keys, this.save.keys, B);
    if (k.x || k.y) { o.mx = k.x; o.mz = k.y; } o.b |= k.b;
    const p = this.pad; if (p) { let [x, y] = dead(p.x, p.y); const dx = (p.b & 32768 ? 1 : 0) - (p.b & 16384 ? 1 : 0), dy = (p.b & 8192 ? 1 : 0) - (p.b & 4096 ? 1 : 0); if (dx || dy) { const m = Math.hypot(dx, dy); x = dx / m; y = dy / m; } if (x || y) { o.mx = x; o.mz = y; } [o.sx, o.sz] = dead(p.rx, p.ry, 0.3); for (const a in this.save.map) if (p.b & (1 << this.save.map[a])) o.b |= B[a]; } return o;
  }
}
export const PADNAMES = { xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'], sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3'] };
