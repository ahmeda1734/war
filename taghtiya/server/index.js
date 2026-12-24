// HTTP and sockets. All rules live in game.js; this file only checks who is talking and how often.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { loadBank } from './bank.js';
import { Oops } from './game.js';
import { Rooms } from './rooms.js';
import { loadSite } from './site.js';

/** What a phone may ask for once it sits in a room. */
const ACTS = {
  ready: (g, id) => g.ready(id),
  next: (g, id, m) => g.next(id, m.i),
  reroll: (g, id, m) => g.reroll(id, m.i),
  vote: (g, id, m) => g.vote(id, m),
  hover: (g, id, m) => g.hover(id, m.i),
  guess: (g, id, m) => g.guess(id, m.i),
  profile: (g, id, m) => g.profile(id, m),
  settings: (g, id, m) => g.settings(id, m.set),
  addCat: (g, id, m) => ({ cat: g.addCat(id, m) }),
  addWords: (g, id, m) => ({ n: g.addWords(id, m) }),
  dropWord: (g, id, m) => g.dropWord(id, m),
  dropCat: (g, id, m) => g.dropCat(id, m),
  start: (g, id) => g.start(id),
  round: (g, id) => g.nextRound(id),
  again: (g, id) => g.again(id),
  lobby: (g, id) => g.lobby(id),
  end: (g, id) => g.end(id),
  skip: (g, id) => g.skip(id),
  dare: (g, id) => g.otherDare(id),
  kick: (g, id, m) => g.kick(id, m.id),
  crown: (g, id, m) => g.makeHost(id, m.id),
};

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
    serveClient: false, maxHttpBufferSize: 200_000,
    pingInterval: 10_000, pingTimeout: 12_000,
    perMessageDeflate: { threshold: 1024 },
  });
  const rooms = new Rooms({
    bank: loadBank(), rng, speed,
    send: (sid, event, data) => io.sockets.sockets.get(sid)?.emit(event, data),
    drop: (sid, why) => {
      const s = io.sockets.sockets.get(sid);
      if (!s) return;
      s.data.room = s.data.id = null;
      s.emit('out', { why });
    },
  });

  io.on('connection', s => {
    s.data = { room: null, id: null };
    const talk = bucket(40, 15), door = bucket(12, 0.4), arm = bucket(6, 1.4);
    s.emit('hi', { v: site.v });

    const on = (event, fn) => s.on(event, (msg, ack) => {
      const say = typeof ack === 'function' ? ack : () => {};
      if (!talk()) return say({ ok: false, err: 'على كيفك، شوي شوي!' });
      try {
        say({ ok: true, ...(fn(msg && typeof msg === 'object' ? msg : {}) ?? {}) });
      } catch (e) {
        if (e instanceof Oops) return say({ ok: false, err: e.message, gone: e.gone });
        console.error(event, e);
        say({ ok: false, err: 'صار خلل عدنا، جرّب بعد.' });
      }
    });
    const knock = () => { if (!door()) throw new Oops('هواي محاولات، ارتاح نص دقيقة وجرّب.'); };
    const out = () => {
      const { room, id } = s.data;
      s.data.room = s.data.id = null;
      return room ? { room, id } : null;
    };
    const enter = ({ code, key }) => {
      const old = out();
      if (old) rooms.detach(old.room, old.id, s.id);
      Object.assign(s.data, rooms.attach(code, key, s.id));
    };

    on('create', m => { knock(); const seat = rooms.create(m.who ?? {}, m); enter(seat); return seat; });
    on('join', m => { knock(); const seat = rooms.join(m.code, m.who ?? {}); enter(seat); return seat; });
    on('back', m => { enter(m); return { id: s.data.id }; });
    on('peek', m => { knock(); return rooms.peek(m.code, m.keys); });
    on('alive', () => {}); // a phone back from a nap checks that the line still works
    on('leave', () => { const old = out(); if (old) rooms.leave(old.room, old.id); });
    on('act', m => {
      const { room, id } = s.data;
      if (!room || !room.game.who(id)) throw Object.assign(new Oops('طلعت من الغرفة.'), { gone: true });
      if (m.t === 'throw') { if (arm()) rooms.throwAt(room, id, m); return; }
      const act = Object.hasOwn(ACTS, m.t ?? '') ? ACTS[m.t] : null;
      if (!act) throw new Oops('ما فهمت هالحركة.');
      const r = act(room.game, id, m);
      return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    });
    s.on('disconnect', () => { const old = out(); if (old) rooms.detach(old.room, old.id, s.id); });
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
  console.log(`taghtiya ${site.v} on http://localhost:${port}`);
  for (const sig of ['SIGTERM', 'SIGINT']) {
    process.on(sig, () => {
      stop().then(() => process.exit(0));
      setTimeout(() => process.exit(0), 3000).unref();
    });
  }
}
