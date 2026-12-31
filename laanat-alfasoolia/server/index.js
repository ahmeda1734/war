// HTTP and sockets. The rules live in shared/, the rooms in rooms.js; this file only checks who is talking and how often.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import RAPIER from '@dimforge/rapier2d-compat';
import QRCode from 'qrcode';
import { Server } from 'socket.io';
import { ACTS, Oops, Rooms } from './rooms.js';
import { loadSite } from './site.js';

/** A bucket that refills: `size` quick taps, then `rate` a second. */
const bucket = (size, rate) => { let n = size, at = Date.now(); return () => { const now = Date.now(); n = Math.min(size, n + ((now - at) / 1000) * rate); at = now; return n >= 1 ? (n--, true) : false; }; };

export async function startServer({ port = 0, host } = {}) {
  const w = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = w; // the library scolds itself for its own old way of starting
  const site = loadSite(), http = createServer((req, res) => { try { site.handle(req, res, { count: () => ({ rooms: rooms.all.size, players: io.engine.clientsCount }) }); } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); } });
  const io = new Server(http, { serveClient: false, maxHttpBufferSize: 20_000, pingInterval: 10_000, pingTimeout: 12_000 });
  const rooms = new Rooms({ R: RAPIER, cast: (to, event, data, loose = false) => { (loose ? io.to(to).volatile : io.to(to)).emit(event, data); }, sit: (sid, code) => io.sockets.sockets.get(sid)?.join(code), drop: (sid, why) => { const s = io.sockets.sockets.get(sid); if (!s) return; if (s.data.room) s.leave(s.data.room.code); s.data.room = s.data.id = null; s.emit('out', { why }); } });

  io.on('connection', (s) => {
    s.data = { room: null, id: null }; const talk = bucket(40, 12), door = bucket(12, 0.4), finger = bucket(70, 35); s.emit('hi', { v: site.v });
    const on = (event, fn) => s.on(event, (msg, ack) => { const say = typeof ack === 'function' ? ack : () => {}; if (!talk()) return say({ ok: false, err: 'على كيفك، شوي شوي!' }); Promise.resolve().then(() => fn(msg && typeof msg === 'object' ? msg : {})).then((r) => say({ ok: true, ...(r ?? {}) })).catch((e) => { if (e instanceof Oops) return say({ ok: false, err: e.message, gone: e.gone }); console.error(event, e); say({ ok: false, err: 'صار خلل عدنا، جرّب بعد.' }); }); });
    const knock = () => { if (!door()) throw new Oops('هواي محاولات، ارتاح نص دقيقة وجرّب.'); }, out = () => { const { room, id } = s.data; s.data.room = s.data.id = null; if (room) s.leave(room.code); return room ? { room, id } : null; }, enter = ({ code, key }) => { const old = out(); if (old) rooms.detach(old.room, old.id, s.id); Object.assign(s.data, rooms.attach(code, key, s.id)); };
    on('create', (m) => { knock(); const seat = rooms.create(m.who ?? {}); enter(seat); return seat; }); on('join', (m) => { knock(); const seat = rooms.join(m.code, m.who ?? {}); enter(seat); return seat; }); on('back', (m) => { enter(m); return { id: s.data.id }; }); on('peek', (m) => { knock(); return rooms.peek(m.code); });
    on('alive', () => {}); on('leave', () => { const old = out(); if (old) rooms.leave(old.room, old.id); }); // `alive`: a phone back from a nap checks that the line still works
    on('act', (m) => { const { room, id } = s.data; if (!room?.who(id)) throw new Oops('طلعت من الغرفة.', true); const act = Object.hasOwn(ACTS, m.t ?? '') ? ACTS[m.t] : null; if (!act) throw new Oops('ما فهمت هالحركة.'); room.input = Date.now(); return act(room, id, m); });
    on('qr', async (m) => { const { room } = s.data; if (!room || !/^https?:\/\/[\w.:-]+$/.test(m.origin ?? '')) throw new Oops('ما گدرت أسوي الرمز.'); return { svg: await QRCode.toString(`${m.origin}/?r=${room.code}`, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#0f3532', light: '#fffdf6' } }) }; });
    s.on('in', (m) => { if (Array.isArray(m) && s.data.room && finger()) s.data.room.finger(s.data.id, m); });
    s.on('disconnect', () => { const old = out(); if (old) rooms.detach(old.room, old.id, s.id); });
  });

  const stop = () => new Promise((done) => { rooms.stop(); io.close(() => done()); http.closeAllConnections?.(); });
  return new Promise((ok, no) => { http.once('error', no); http.listen(port, host, () => ok({ port: http.address().port, io, rooms, site, stop })); });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const { port, stop, site } = await startServer({ port: Number(process.env.PORT) || 3000 }); console.log(`fasoolia ${site.v} on http://localhost:${port}`); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { stop().then(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); }); }
