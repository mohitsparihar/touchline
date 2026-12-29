// Twelve invented clubs and their 216 invented footballers.
import { rng, clamp } from './const.js';
export const STATS = ['pace', 'passing', 'shooting', 'dribbling', 'tackling', 'strength', 'stamina', 'keeping'];
export const PERKS = {
  rocket: ['Rocket Shot', 'Hits it harder than anyone'], sprint: ['Sprinter', 'Explodes off the mark'], play: ['Playmaker', 'Passes land on a coin'],
  wall: ['Wall', 'Longer reach in the tackle'], magnet: ['Magnet Feet', 'The ball sticks'], jump: ['High Jumper', 'Wins headers'],
  ace: ['Free-Kick Ace', 'Deadly from a dead ball'], cat: ['Cat Reflexes', 'Dives a blink sooner'],
};
// x: -1 own goal to 1 theirs. z: -1 left to 1 right when attacking. Every shape lists back to front so players keep sensible jobs when it changes.
export const FORMATIONS = {
  '4-4-2': [['GK', -1, 0], ['LB', -.62, -.72], ['CB', -.7, -.24], ['CB', -.7, .24], ['RB', -.62, .72], ['LM', -.12, -.78], ['CM', -.22, -.22], ['CM', -.22, .22], ['RM', -.12, .78], ['ST', .36, -.2], ['ST', .36, .2]],
  '4-3-3': [['GK', -1, 0], ['LB', -.62, -.72], ['CB', -.7, -.24], ['CB', -.7, .24], ['RB', -.62, .72], ['CM', -.14, -.36], ['DM', -.34, 0], ['CM', -.14, .36], ['LW', .3, -.74], ['RW', .3, .74], ['ST', .42, 0]],
  '4-2-3-1': [['GK', -1, 0], ['LB', -.62, -.72], ['CB', -.7, -.24], ['CB', -.7, .24], ['RB', -.62, .72], ['DM', -.34, -.24], ['DM', -.34, .24], ['LM', .1, -.74], ['AM', .1, 0], ['RM', .1, .74], ['ST', .42, 0]],
  '3-5-2': [['GK', -1, 0], ['CB', -.68, -.42], ['CB', -.72, 0], ['CB', -.68, .42], ['LM', -.12, -.84], ['CM', -.18, -.34], ['DM', -.36, 0], ['CM', -.18, .34], ['RM', -.12, .84], ['ST', .36, -.2], ['ST', .36, .2]],
};
export const STYLES = { attack: { name: 'Attack', line: 7, press: 1.25 }, balanced: { name: 'Balanced', line: 0, press: 1 }, defend: { name: 'Defend', line: -7, press: .8 } };
const SHAPE = { // offsets from the club's level: pac pas sho dri tac str sta kee
  GK: [-22, -14, -40, -22, -40, 2, -14, 6], LB: [6, 0, -16, 0, 4, -2, 8, -60], RB: [6, 0, -16, 0, 4, -2, 8, -60], CB: [-6, -5, -22, -10, 9, 10, 0, -60],
  DM: [-3, 4, -8, 0, 7, 5, 6, -60], CM: [0, 7, 0, 4, 0, 0, 7, -60], AM: [2, 9, 4, 8, -18, -7, 0, -60], LM: [7, 4, 0, 6, -8, -7, 5, -60], RM: [7, 4, 0, 6, -8, -7, 5, -60],
  LW: [9, 2, 4, 9, -20, -7, 2, -60], RW: [9, 2, 4, 9, -20, -7, 2, -60], ST: [5, -4, 10, 4, -28, 4, 0, -60],
};
// kit: shirt, trim, shorts, socks, pattern. The second kit is worn when colours clash.
const C = (id, name, short, stars, form, style, kit, away, badge, line) => ({ id, name, short, stars, form, style, kit, away, badge, line });
const RAW = [
  C('kesari', 'Kesarpur Lions', 'KES', 5, '4-3-3', 'attack', ['#f28a1e', '#23204a', '#23204a', '#f28a1e', 'plain'], ['#f1f4e6', '#f28a1e', '#f1f4e6', '#f1f4e6', 'sash'], 'sun', 'Champions who only know how to go forward'),
  C('nilgarh', 'Nilgarh United', 'NIL', 5, '4-2-3-1', 'balanced', ['#2b50a8', '#f1f4e6', '#f1f4e6', '#2b50a8', 'stripes'], ['#ffc52e', '#23204a', '#23204a', '#ffc52e', 'plain'], 'peak', 'Patient, tidy and hard to rattle'),
  C('portsela', 'Port Sela', 'PSE', 4.5, '4-4-2', 'balanced', ['#2b8c96', '#f1f4e6', '#23204a', '#2b8c96', 'hoops'], ['#f1f4e6', '#2b8c96', '#2b8c96', '#f1f4e6', 'plain'], 'wave', 'Harbour club with a famous left foot'),
  C('ravenholt', 'Ravenholt', 'RAV', 4.5, '3-5-2', 'attack', ['#23204a', '#e2452b', '#23204a', '#e2452b', 'halves'], ['#d9a5c4', '#23204a', '#23204a', '#d9a5c4', 'plain'], 'bolt', 'Quick, loud and always sprinting'),
  C('mirabad', 'Mirabad City', 'MIR', 4, '4-3-3', 'balanced', ['#e2452b', '#f1f4e6', '#f1f4e6', '#e2452b', 'plain'], ['#3a7d44', '#f1f4e6', '#f1f4e6', '#3a7d44', 'plain'], 'arch', 'Old city, young team'),
  C('oakmere', 'Oakmere Town', 'OAK', 4, '4-4-2', 'defend', ['#3a7d44', '#f1f4e6', '#f1f4e6', '#3a7d44', 'sash'], ['#f1f4e6', '#3a7d44', '#3a7d44', '#f1f4e6', 'plain'], 'tree', 'Nobody enjoys playing here'),
  C('zafira', 'Costa Zafira', 'CZA', 4, '4-2-3-1', 'attack', ['#ffc52e', '#2b8c96', '#2b8c96', '#ffc52e', 'plain'], ['#5b3a8c', '#ffc52e', '#5b3a8c', '#5b3a8c', 'plain'], 'wave', 'Tricks first, tactics later'),
  C('tamarind', 'Tamarind Park', 'TAM', 3.5, '4-3-3', 'balanced', ['#8c3b2e', '#ffc52e', '#f1f4e6', '#8c3b2e', 'stripes'], ['#a8d5e2', '#23204a', '#23204a', '#a8d5e2', 'plain'], 'tree', 'A neighbourhood side that dreams big'),
  C('kovali', 'Kovali Backwaters', 'KOV', 3.5, '4-4-2', 'balanced', ['#5b3a8c', '#f1f4e6', '#f1f4e6', '#5b3a8c', 'hoops'], ['#f1f4e6', '#5b3a8c', '#5b3a8c', '#f1f4e6', 'plain'], 'boat', 'Never in a hurry, rarely in trouble'),
  C('ironbridge', 'Kaldervik Iron', 'KAL', 3.5, '3-5-2', 'defend', ['#7d8791', '#e2452b', '#23204a', '#7d8791', 'plain'], ['#e2452b', '#f1f4e6', '#23204a', '#e2452b', 'plain'], 'cog', 'Big, strong and proud of it'),
  C('dunewala', 'Dunewala Desert', 'DUN', 3, '4-4-2', 'attack', ['#e8cf9a', '#8c3b2e', '#8c3b2e', '#e8cf9a', 'halves'], ['#8c3b2e', '#e8cf9a', '#e8cf9a', '#8c3b2e', 'plain'], 'sun', 'Run all day, score now and then'),
  C('snowline', 'Snowline Athletic', 'SNO', 3, '4-2-3-1', 'defend', ['#f1f4e6', '#2b50a8', '#2b50a8', '#f1f4e6', 'sash'], ['#2b50a8', '#f1f4e6', '#f1f4e6', '#2b50a8', 'plain'], 'peak', 'The best tea and the coldest pitch'),
];
const PRE = 'Bar Kel Dor Mav Tan Rav Sul Vin Ash Nim Od Pel Zan Hal Jor Fen Lun Cad Tor Bri'.split(' ');
const SUF = 'ando wick esha orin ari ekko olo unde amir ezzo ardo ovin anik osa ulu eth ayan ley ustra ime'.split(' ');
const ALL = Object.keys(PERKS).filter((k) => k !== 'cat');
const FIT = { GK: ['cat'], LB: ['sprint', 'wall'], RB: ['sprint', 'ace'], CB: ['wall', 'jump'], DM: ['wall', 'play'], CM: ['play', 'ace'], AM: ['play', 'magnet', 'ace'], LM: ['sprint', 'magnet'], RM: ['sprint', 'magnet'], LW: ['magnet', 'sprint'], RW: ['magnet', 'rocket'], ST: ['rocket', 'jump', 'sprint'] };
const names = (() => { const r = rng(77), a = []; for (const p of PRE) for (const s of SUF) a.push(p + s); for (let i = a.length - 1; i; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
const BENCH = ['GK', 'CB', 'LB', 'CM', 'AM', 'RW', 'ST'], NUM = [1, 3, 5, 4, 2, 11, 6, 8, 7, 9, 10, 12, 14, 15, 16, 17, 18, 19];
export const CLUBS = RAW.map((c, ci) => {
  const r = rng(ci * 991 + 5), base = 45 + c.stars * 7.4;
  const pos = [...FORMATIONS[c.form].map((f) => f[0]), ...BENCH];
  let perks = 0;
  const squad = pos.map((p, i) => {
    const lift = r.gauss() * 3.2 + (i > 10 ? -5 : 0), st = {};
    STATS.forEach((k, j) => { st[k] = Math.round(clamp(base + lift + SHAPE[p][j] + r.gauss() * 4.5, 8, 99)); });
    if (p === 'GK') st.keeping = Math.round(clamp(base + SHAPE.GK[7] + r.gauss() * 3 + (i > 10 ? -7 : 0), 30, 99));
    let perk = null;
    if (perks < 1 + c.stars && r() < 0.2 + c.stars * 0.06 && i <= 16) { const f = FIT[p]; perk = f[Math.floor(r() * f.length)] || ALL[0]; perks++; }
    return { name: names[ci * 18 + i], pos: p, num: NUM[i], st, perk, look: { skin: Math.floor(r() * 6), hair: Math.floor(r() * 6), tone: Math.floor(r() * 5), build: 0.92 + r() * 0.18, tall: 0.94 + r() * 0.12 + (p === 'CB' || p === 'GK' ? 0.03 : 0) } };
  });
  return { ...c, squad };
});
// Make sure every special strength exists somewhere, whatever the dice said.
Object.keys(PERKS).forEach((k, i) => { if (CLUBS.some((c) => c.squad.some((p) => p.perk === k))) return; const p = CLUBS[i % 12].squad.find((q) => !q.perk && FIT[q.pos].includes(k)); if (p) p.perk = k; });
export const overall = (p) => Math.round(p.pos === 'GK' ? p.st.keeping : STATS.slice(0, 7).reduce((s, k) => s + p.st[k], 0) / 7 + 5);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const colourGap = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot((p[0] - q[0]) * 0.9, (p[1] - q[1]) * 1.2, (p[2] - q[2]) * 0.7); };
/** How bright a colour looks, 0 to 1. */
export const bright = (c) => { const [r, g, b] = rgb(c); return (r * 0.299 + g * 0.587 + b * 0.114) / 255; };
const LIGHT = 0.7, DARK = 0.36, mixed = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const shade = (c, light) => { let o = c; for (let t = 0.05; t < 0.9 && (light ? bright(o) < LIGHT : bright(o) > DARK); t += 0.05) o = mixed(c, light ? '#ffffff' : '#1a1838', t); return o; };
const PAIRS = new Map();
/** What both sides wear: plain, one colour from neck to sock, always one light side and one dark, so a glance is enough. */
export function kitsFor(a, b) {
  const id = a * 100 + b; if (PAIRS.has(id)) return PAIRS.get(id); let best = null, bc = 1e9;
  for (const [h, hp] of [[CLUBS[a].kit, 0], [CLUBS[a].away, 0.8]]) for (const [w, wp] of [[CLUBS[b].kit, 0], [CLUBS[b].away, 0.12]]) {
    const up = bright(h[0]) >= bright(w[0]), x = shade(h[0], up), y = shade(w[0], !up), green = (c) => { const [r, g, l] = rgb(c); return g > r * 1.25 && g > l * 1.25 ? 0.25 : 0; };
    const cost = hp + wp + (colourGap(h[0], x) + colourGap(w[0], y)) / 200 + green(x) + green(y) + Math.max(0, 170 - colourGap(x, y)) / 100; if (cost < bc) { bc = cost; best = [[x, h[1], up], [y, w[1], !up]]; }
  }
  const out = best.map(([c, trim, up]) => [c, Math.abs(bright(trim) - bright(c)) > 0.35 ? trim : up ? '#23204a' : '#f1f4e6', c, c, 'plain']); PAIRS.set(id, out); return out;
}
export const KEEPER_KITS = ['#c7e04a', '#e58fb8'];
/** A sensible opponent: another club with about the same stars. */
export function rivalOf(i, seed = Math.random()) {
  const l = CLUBS.map((c, j) => [j, Math.abs(c.stars - CLUBS[i].stars)]).filter((x) => x[0] !== i && x[1] <= 0.5); return l[Math.floor(seed * l.length) % l.length][0];
}
