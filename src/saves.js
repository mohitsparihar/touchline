// Settings and small memories, kept on this phone only.
import { keysOf } from './keys.js';
const D = { name: '', key: '', club: 0, rival: 1, level: 1, minutes: 4, rules: 0, ground: 0, mustWin: false, aim: 2, quality: 1, sound: true, music: true, buzz: 2, size: 1, lefty: false, layout: null, opacity: 0.7, zoom: 1, shake: true, names: true, map: { PASS: 0, SHOOT: 1, LONG: 2, THROUGH: 3, SWITCH: 4, SPRINT: 7 }, keys: null, tips: {}, wins: [0, 0, 0, 0, 0], server: '' };
export function load() { let s = {}; try { s = JSON.parse(localStorage.getItem('touchline')) || {}; } catch { /* first run */ } const o = { ...D, ...s, map: { ...D.map, ...s.map }, tips: { ...s.tips }, keys: keysOf(s.keys) }; if (!o.key) o.key = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join(''); return o; }
export const store = (s) => { try { localStorage.setItem('touchline', JSON.stringify(s)); } catch { /* storage full or blocked */ } };
