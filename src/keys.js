// Keyboard keys and what they do. Each is kept as its physical key plus the letter printed on it, so any keyboard language works.
const k = (c, n) => ({ c, n });
export const KEYS = { UP: k('KeyW', 'W'), DOWN: k('KeyS', 'S'), LEFT: k('KeyA', 'A'), RIGHT: k('KeyD', 'D'), PASS: k('KeyJ', 'J'), SHOOT: k('KeyK', 'K'), THROUGH: k('KeyL', 'L'), LONG: k('KeyI', 'I'), SPRINT: k('Shift', 'Shift'), SKILL: k('Space', 'Space'), SWITCH: k('KeyQ', 'Q'), PAUSE: k('KeyP', 'P') };
/** Left and right Shift count as the same key. */
export const codeOf = (e) => (/^Shift/.test(e.code) ? 'Shift' : e.code);
const NAMES = { Space: 'Space', Shift: 'Shift', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Backspace: 'Backspace', CapsLock: 'Caps Lock' };
export const nameOf = (e) => { const c = codeOf(e); return NAMES[c] || (/^Numpad/.test(c) ? 'Num ' + c.slice(6) : e.key && e.key.length === 1 ? e.key.toUpperCase() : c.replace(/^Key|^Digit/, '')).slice(0, 10); };
/** Keys the browser or the Mac needs for itself. */
export const reserved = (e) => !e.code || e.metaKey || e.ctrlKey || e.altKey || /^(Meta|Control|Alt|Tab|ContextMenu|Fn|F\d+)/.test(e.code);
/** Gives a key to an action. If another action had it, the two swap, so nothing is ever left without a key. */
export function bind(keys, action, key) { const other = Object.keys(keys).find((a) => a !== action && keys[a].c === key.c), out = { ...keys, [action]: key }; if (other) out[other] = keys[action]; return out; }
/** Saved keys, with anything missing or damaged put back to normal. */
export function keysOf(saved) { const out = {}; for (const a in KEYS) { const s = saved?.[a]; out[a] = s && typeof s.c === 'string' && typeof s.n === 'string' && s.c ? { c: s.c.slice(0, 20), n: s.n.slice(0, 10) } : KEYS[a]; } const used = Object.values(out).map((x) => x.c); return new Set(used).size === used.length ? out : { ...KEYS }; }
/** Which way the held keys point, and which actions they press. Arrows always move too, unless they have been given another job. */
export function held(down, keys, bits) {
  const on = (a) => down.has(keys[a].c), taken = new Set(Object.values(keys).map((x) => x.c)), arrow = (c) => down.has(c) && !taken.has(c); const x = (on('RIGHT') || arrow('ArrowRight') ? 1 : 0) - (on('LEFT') || arrow('ArrowLeft') ? 1 : 0), y = (on('DOWN') || arrow('ArrowDown') ? 1 : 0) - (on('UP') || arrow('ArrowUp') ? 1 : 0), m = Math.hypot(x, y) || 1; let b = 0; for (const a in bits) if (keys[a] && on(a)) b |= bits[a]; return { x: x / m, y: y / m, b };
}
