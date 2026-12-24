// HTTP and sockets. All rules live in table.js and room.js; this file only checks who is talking and how often.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { Oops } from './room.js';
import { Rooms } from './rooms.js';
import { loadSite } from './site.js';

/** What a phone may ask for once it sits in a room. Everything else is a press at the table. */
const ACTS = {
  start: (r, id) => r.start(id),
  lobby: (r, id) => r.lobby(id),
  skip: (r, id) => r.skip(id),
  settings: (r, id, m) => r.settings(id, m.set),
  places: (r, id, m) => r.places(id, m.a, m.b),
  mix: (r, id) => r.mix(id),
  profile: (r, id, m) => r.profile(id, m),
  addWords: (r, id, m) => ({ n: r.addWords(id, m.text) }),
  dropWord: (r, id, m) => r.dropWord(id, m.word),
  kick: (r, id, m) => r.kick(id, m.id),
  crown: (r, id, m) => r.crown(id, m.id),
  whisper: (r, id, m) => r.whisper(id, m.text),
};
const PRESSES = new Set(['move', 'told', 'doubt', 'pass', 'block', 'lose', 'show', 'keep', 'fly', 'swap', 'match', 'spy', 'rumour']);

/** A bucket that refills: `size` quick taps, then `rate` a second. */
const bucket = (size, rate) => {
  let n = size, at = Date.now();
  return () => {
    const now = Date.now();
    n = Math.min(size, n + (now - at) / 1000 * rate);
    at = now;
    return n >= 1 ? (n--, true) : false;
  };
};

/** `speed` below 1 shortens the show for tests; `rng` makes one repeatable. */
export function startServer({ port = 0, host, rng, speed } = {}) {
  const site = loadSite();
  const http = createServer((req, res) => {
    try {
      site.handle(req, res, () => ({ rooms: rooms.all.size, players: io.engine.clientsCount }));
    } catch (e) {
      console.error(e);
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  const io = new Server(http, {
    serveClient: false, maxHttpBufferSize: 60_000,
    pingInterval: 10_000, pingTimeout: 12_000,
    perMessageDeflate: { threshold: 700 },
  });
  const rooms = new Rooms({
    rng, speed,
    send: (sid, event, data) => io.sockets.sockets.get(sid)?.emit(event, data),
    drop: (sid, why) => {
      const s = io.sockets.sockets.get(sid);
      if (!s) return;
      s.data.h = s.data.id = null;
      s.emit('out', { why });
    },
  });

  io.on('connection', s => {
    s.data = { h: null, id: null };
    const talk = bucket(40, 15), door = bucket(12, 0.4), arm = bucket(6, 1.4);
    s.emit('hi', { v: site.v });

    const on = (event, fn) => s.on(event, (msg, ack) => {
      const say = typeof ack === 'function' ? ack : () => {};
      if (!talk()) return say({ ok: false, err: 'على كيف[ك|چ]، شوي شوي!' });
      try {
        say({ ok: true, ...(fn(msg && typeof msg === 'object' ? msg : {}) ?? {}) });
      } catch (e) {
        if (e instanceof Oops) return say({ ok: false, err: e.message, gone: e.gone });
        console.error(event, e);
        say({ ok: false, err: 'صار خلل عدنا، جرّب[|ي] بعد.' });
      }
    });
    const knock = () => { if (!door()) throw new Oops('هواي محاولات، ارتاح[|ي] نص دقيقة وجرّب[|ي].'); };
    const out = () => {
      const { h, id } = s.data;
      s.data.h = s.data.id = null;
      return h ? { h, id } : null;
    };
    const enter = ({ code, key }) => {
      const old = out();
      if (old) rooms.detach(old.h, old.id, s.id);
      Object.assign(s.data, rooms.attach(code, key, s.id));
    };

    on('create', m => { knock(); const seat = rooms.create(m.who, m); enter(seat); return seat; });
    on('join', m => { knock(); const seat = rooms.join(m.code, m.who); enter(seat); return seat; });
    on('back', m => { enter(m); return { id: s.data.id }; });
    on('peek', m => { knock(); return rooms.peek(m.code, m.keys); });
    on('alive', () => {}); // a phone back from a nap checks that the line still works
    on('leave', () => { const old = out(); if (old) rooms.leave(old.h, old.id); });
    on('act', m => {
      const { h, id } = s.data;
      if (!h || !h.room.who(id)) throw Object.assign(new Oops('طلعت[|ي] من الغرفة.'), { gone: true });
      h.room.touch();
      if (m.t === 'throw') { if (arm()) h.room.toss(id, m); return {}; }
      if (PRESSES.has(m.t)) return h.room.play(id, m);
      const act = Object.hasOwn(ACTS, m.t ?? '') ? ACTS[m.t] : null;
      if (!act) throw new Oops('ما فهمت هالحركة.');
      const r = act(h.room, id, m);
      return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    });
    s.on('disconnect', () => { const old = out(); if (old) rooms.detach(old.h, old.id, s.id); });
  });

  const stop = () => new Promise(done => {
    rooms.stop();
    io.close(() => done());
  });
  return new Promise((ok, no) => {
    http.once('error', no);
    http.listen(port, host, () => ok({ port: http.address().port, io, rooms, site, stop }));
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { port, stop, site } = await startServer({ port: Number(process.env.PORT) || 3000 });
  console.log(`sawalif ${site.v} on http://localhost:${port}`);
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, () => {
      stop().then(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    });
  }
}
