// Where the on-screen controls sit. Places are kept as fractions of the screen, so they fit any phone and either way up.
import { clamp } from './sim/const.js';
export const CONTROLS = { STICK: ['Stick', 104], PASS: ['Pass', 76], SHOOT: ['Shoot', 68], THROUGH: ['Through', 68], LONG: ['Long', 68], SPRINT: ['Sprint', 68], SKILL: ['Skill', 56], RADAR: ['Map', 130], PAUSE: ['Pause', 48] };
const edges = () => { const e = document.querySelector('#edges'), c = getComputedStyle(e), n = (k) => parseFloat(c[k]) || 0; return { l: n('paddingLeft'), r: n('paddingRight'), t: n('paddingTop'), b: n('paddingBottom') }; };
/** The standard places, in pixels: distances from the right and bottom edges for the buttons. */
export function standard(save) {
  const W = innerWidth, H = innerHeight, E = edges(), z = save.size || 1, at = (x, y, s = z) => ({ x: x / W, y: y / H, s }), R = (x, y) => at(W - E.r + 4 - x * z, H - E.b + 4 - y * z);
  const L = { STICK: at(E.l + 86 * z, H - E.b - 74 * z), PASS: R(104, 38), SHOOT: R(34, 92), THROUGH: R(100, 160), LONG: R(168, 100), SPRINT: R(226, 34), SKILL: R(224, 140), RADAR: at(W / 2, H - E.b - 38, 1), PAUSE: at(W - E.r - 24, E.t + 22, 1) };
  return save.lefty ? mirror(L) : L;
}
export const mirror = (L) => Object.fromEntries(Object.entries(L).map(([k, p]) => [k, k === 'PAUSE' || k === 'RADAR' ? p : { ...p, x: 1 - p.x }]));
/** Pixels for one control, always fully on the screen. */
export function spot(L, k) { const W = innerWidth, H = innerHeight, p = L[k], d = CONTROLS[k][1] * p.s, h = k === 'RADAR' ? d * 0.646 : d; return { x: clamp(p.x * W, d / 2 + 2, W - d / 2 - 2), y: clamp(p.y * H, h / 2 + 2, H - h / 2 - 2), d, h }; }
export const layoutOf = (save) => { const S = standard(save); if (save.layout) for (const k in S) { const p = save.layout[k]; if (p && [p.x, p.y, p.s].every(Number.isFinite)) S[k] = { x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1), s: clamp(p.s, 0.5, 2) }; } return S; };
const el = (k) => (k === 'STICK' ? document.querySelector('#stick') : k === 'RADAR' ? document.querySelector('#radar') : k === 'PAUSE' ? document.querySelector('#pause') : document.querySelector(`#pads [data-b=${k}]`));
export function place(L, opacity) {
  document.body.style.setProperty('--op', opacity); const zone = document.querySelector('#stickzone'), right = spot(L, 'STICK').x > innerWidth / 2; zone.style.left = right ? '45%' : '0'; zone.style.right = right ? '0' : '45%'; const q = zone.getBoundingClientRect();
  for (const k in CONTROLS) { const e = el(k), p = spot(L, k), s = e.style; if (k === 'STICK') { e.dataset.x = p.x - q.left; e.dataset.y = p.y - q.top; s.left = e.dataset.x + 'px'; s.top = e.dataset.y + 'px'; s.setProperty('--d', p.d + 'px'); } else { s.left = p.x - p.d / 2 + 'px'; s.top = p.y - p.h / 2 + 'px'; s.width = p.d + 'px'; s.height = p.h + 'px'; s.setProperty('--d', p.d + 'px'); } }
}
/** The arrange screen: drag anything, resize what is picked, set how see-through it all is. */
export class Arrange {
  constructor(save, done) {
    this.save = save; this.done = done; this.L = layoutOf(save); this.op = save.opacity; this.was = { L: layoutOf(save), op: save.opacity }; this.pick = 'PASS'; const r = (this.root = document.createElement('div')); r.id = 'arr';
    r.innerHTML = `<div id="arrbox"><div class="arow"><b id="arrname"></b><label>Size <input type="range" id="arrsize" min="0.6" max="1.8" step="0.05" aria-label="Size"></label></div><div class="arow"><b>All controls</b><label>See-through <input type="range" id="arrop" min="0" max="0.85" step="0.05" aria-label="See-through"></label></div><div class="arow"><button class="plain" data-arr="swap">Swap sides</button><button class="plain" data-arr="reset">Reset</button><button class="plain" data-arr="no">Cancel</button><button class="go" data-arr="ok">Save</button></div></div>`; document.body.append(r); document.body.classList.add('arrange');
    r.querySelector('#arrsize').addEventListener('input', (e) => { this.L[this.pick].s = +e.target.value; this.show(); }); r.querySelector('#arrop').addEventListener('input', (e) => { this.op = Math.round((1 - e.target.value) * 100) / 100; this.show(); });
    r.addEventListener('click', (e) => { const a = e.target.closest('[data-arr]')?.dataset.arr; if (a === 'swap') this.L = mirror(this.L); if (a === 'reset') { this.L = standard({ size: 1, lefty: false }); this.op = 0.7; } if (a === 'no') return this.close(false); if (a === 'ok') return this.close(true); if (a) this.show(); });
    r.addEventListener('pointerdown', (e) => { if (e.target.closest('#arrbox') || this.id !== undefined) return; let b = null, bd = 1.25; for (const k in CONTROLS) { const p = spot(this.L, k), d = k === 'RADAR' ? Math.max(Math.abs(e.clientX - p.x) / (p.d / 2), Math.abs(e.clientY - p.y) / (p.h / 2)) : Math.hypot(e.clientX - p.x, e.clientY - p.y) / (Math.max(p.d, 44) / 2); if (d < bd) { bd = d; b = k; } } if (!b) return; this.pick = b; const p = spot(this.L, b); this.id = e.pointerId; this.dx = p.x - e.clientX; this.dy = p.y - e.clientY; r.setPointerCapture(e.pointerId); r.classList.add('drag'); this.show(); });
    r.addEventListener('pointermove', (e) => { if (e.pointerId !== this.id) return; const p = this.L[this.pick]; p.x = clamp((e.clientX + this.dx) / innerWidth, 0, 1); p.y = clamp((e.clientY + this.dy) / innerHeight, 0, 1); const q = spot(this.L, this.pick); p.x = q.x / innerWidth; p.y = q.y / innerHeight; this.show(); });
    const up = (e) => { if (e.pointerId === this.id) { this.id = undefined; r.classList.remove('drag'); } }; r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up); this.show();
  }
  show() {
    place(this.L, this.op); this.root.querySelector('#arrname').textContent = CONTROLS[this.pick][0]; this.root.querySelector('#arrsize').value = this.L[this.pick].s; this.root.querySelector('#arrop').value = 1 - this.op;
    // Circle whatever is picked, and dash anything that overlaps something else.
    const P = Object.keys(CONTROLS).map((k) => [k, spot(this.L, k)]); for (const [k, p] of P) { const e = el(k); e.classList.toggle('picked', k === this.pick); e.classList.toggle('clash', P.some(([j, q]) => j !== k && Math.abs(p.x - q.x) < (p.d + q.d) / 2 - 4 && Math.abs(p.y - q.y) < (p.h + q.h) / 2 - 4 && (k === 'RADAR' || j === 'RADAR' || Math.hypot(p.x - q.x, p.y - q.y) < (p.d + q.d) / 2 - 4))); }
  }
  close(ok) { this.root.remove(); document.body.classList.remove('arrange'); for (const k in CONTROLS) el(k).classList.remove('picked', 'clash'); if (ok) { this.save.layout = this.L; this.save.opacity = this.op; } place(ok ? this.L : this.was.L, ok ? this.op : this.was.op); this.done(ok); }
}
