// The internet server: rooms with five-letter codes. Keeps nothing about anybody. PORT=5190 node server/server.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { WebSocketServer } from 'ws';
import { Room } from '../src/net/room.js';
const AB = 'ABCDEFGHJKLMNPQRSTUVWXYZ', TYPES = { '/': ['index.html', 'text/html'], '/game.js': ['game.js', 'text/javascript'], '/game.css': ['game.css', 'text/css'] };
export function startServer({ port = 5190, maxRooms = 200, quiet = 10 * 60e3, seed } = {}) {
  const rooms = new Map(), dist = fileURLToPath(new URL('../dist/', import.meta.url)); let ids = 0;
  const http = createServer(async (q, r) => { const p = q.url.split('?')[0]; if (p === '/health') { r.end(`ok ${rooms.size}`); return; } const f = TYPES[p]; if (!f || q.method !== 'GET') { r.writeHead(404).end(); return; } try { const b = await readFile(dist + f[0]); r.writeHead(200, { 'content-type': f[1] + '; charset=utf-8', 'x-content-type-options': 'nosniff' }).end(b); } catch { r.writeHead(404).end(); } });
  const wss = new WebSocketServer({ server: http, maxPayload: 4096, perMessageDeflate: false }), socks = new Map();
  const say = (s, o) => { if (s && s.readyState === 1) s.send(JSON.stringify(o)); };
  const newCode = () => { for (;;) { let c = ''; for (let i = 0; i < 5; i++) c += AB[randomInt(AB.length)]; if (!rooms.has(c)) return c; } };
  const open = () => { const code = newCode(), r = new Room({ code, seed, send: (id, o) => say(socks.get(id), o), frame: (id, b) => { const s = socks.get(id); if (s && s.readyState === 1 && s.bufferedAmount < 60000) s.send(b); } }); rooms.set(code, r); return r; };
  const shut = (r, m) => { for (const id of [...r.people.keys()]) { const s = socks.get(id); say(s, { t: 'err', c: 'closed', m }); s?.close(); } rooms.delete(r.code); };
  wss.on('connection', (s) => {
    const id = ++ids; socks.set(id, s); let room = null, n = 0, t0 = Date.now(), wrong = 0; s.alive = true; s.on('pong', () => { s.alive = true; }); s.on('error', () => {}); const slow = setTimeout(() => { if (!room) s.close(); }, 15000);
    s.on('message', (d, bin) => {
      const t = Date.now(); if (t - t0 > 1000) { t0 = t; n = 0; } if (++n > 240) return s.close(1008, 'too fast'); if (bin) return; let o; try { o = JSON.parse(d.toString()); } catch { return; } if (!o || typeof o !== 'object') return;
      try {
        if (room) return o.t === 'leave' ? s.close() : room.onMessage(id, o); if (o.t !== 'hello') return;
        let r; if (o.create) { if (rooms.size >= maxRooms) return say(s, { t: 'err', c: 'busy', m: 'The server is full right now. Try again soon.' }); r = open(); } else { r = typeof o.code === 'string' ? rooms.get(o.code.toUpperCase()) : null; if (!r) { if (++wrong > 12) s.close(); return say(s, { t: 'err', c: 'code', m: 'No room has that code. Check it and try again.' }); } }
        try { r.join(id, o); } finally { if (!r.size) rooms.delete(r.code); } if (r.people.has(id)) { room = r; clearTimeout(slow); if (!rooms.has(r.code)) rooms.set(r.code, r); }
      } catch (e) { console.error('message failed', e); }
    });
    s.on('close', () => { clearTimeout(slow); socks.delete(id); if (room) room.leave(id); });
  });
  let last = performance.now(); const loop = setInterval(() => { const t = performance.now(), dt = (t - last) / 1000; last = t; for (const r of rooms.values()) try { r.tick(dt); } catch (e) { console.error('room failed', r.code, e); shut(r, 'Something went wrong with this match. Please start a new room.'); } }, 8);
  // An empty room waits a minute so a lone player who lost signal can come back.
  const sweep = setInterval(() => { for (const r of [...rooms.values()]) if (Date.now() - r.touched > (r.size ? quiet : Math.min(quiet, 60e3))) shut(r, 'This room was quiet for a while, so it closed.'); }, Math.min(5000, quiet)), beat = setInterval(() => { for (const s of wss.clients) { if (!s.alive) { s.terminate(); continue; } s.alive = false; s.ping(); } }, 10000);
  return new Promise((ok) => http.listen(port, () => ok({ port: http.address().port, rooms, close: () => { clearInterval(loop); clearInterval(sweep); clearInterval(beat); for (const c of wss.clients) c.terminate(); wss.close(); return new Promise((d) => http.close(d)); } })));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const s = await startServer({ port: +(process.env.PORT || 5190) }); console.log(`Touchline server on http://localhost:${s.port}`); }
