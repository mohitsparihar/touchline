// Wi-Fi play: a phone that hosts runs the room itself; the Android app carries messages between phones on the same network.
import { Room } from './net/room.js';
import { ipToCode } from './net/client.js';
export const LAN_PORT = 47474, native = () => window.TouchlineNative;
const b64 = (buf) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); };
export class LanHost {
  /** Returns null when this device cannot host. The host's own screen talks to the room through self. */
  static open(name) { const n = native(); if (!n?.lanHost) return null; const ip = n.lanHost(name, LAN_PORT); return ip ? new LanHost(ip) : null; }
  constructor(ip) { this.ip = ip; this.code = ipToCode(ip); this.last = null; this.room = new Room({ code: this.code, send: (id, o) => (id === 0 ? this.self?.(JSON.stringify(o)) : native().lanSend(id, JSON.stringify(o))), frame: (id, b) => { if (id === 0) return this.self?.(b); if (this.last !== b) { this.last = b; this.txt = b64(b); } native().lanBin(id, this.txt); } }); }
  link() { return { send: (s) => { const o = JSON.parse(s); if (o.t === 'hello') this.room.join(0, o); else this.room.onMessage(0, o); }, close: () => this.close() }; }
  tick(dt) {
    let l; try { l = JSON.parse(native().lanPoll()); } catch { l = []; } for (const [id, k, d] of l) try { if (k === 'close') this.room.leave(id); else if (k === 'msg') { let o; try { o = JSON.parse(d); } catch { continue; } if (!o || typeof o !== 'object') continue; if (o.t === 'hello') this.room.join(id, o); else if (o.t === 'leave') { this.room.leave(id); native().lanDrop(id); } else this.room.onMessage(id, o); } } catch (e) { console.error('message failed', e); }
    this.room.tick(dt);
  }
  close() { this.self = null; for (const id of this.room.people.keys()) if (id) native().lanSend(id, JSON.stringify({ t: 'err', c: 'closed', m: 'The host left, so the match has ended.' })); setTimeout(() => native()?.lanStop(), 250); }
}
