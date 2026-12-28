// The server: gives the phones the page, and carries what they say to their room.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { load, packed } from './files.js';
import { Oops } from './game.js';
import { Rooms } from './rooms.js';

const FOREVER = 'public, max-age=31536000, immutable';
/** Only our own scripts run: the files, and the small ones written into the page itself. */
const headers = page => ({
  'x-app': 'mafia-almahalla', // the service worker tells our page from the host's «please wait» page by this
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy': `default-src 'self'; script-src 'self' ${[...page.matchAll(/<script>([^]*?)<\/script>/g)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' ws: wss:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
});

export function serve({ port = 0, rng, log = console.log } = {}) {
  const { files, version, page, worker, app } = load();
  const HEADERS = headers(page), pages = new Map(); // by host, because the picture in a shared link needs a full address

  const answer = async (req, res) => {
    const path = decodeURI(new URL(req.url, 'http://x').pathname);
    const send = async (status, f, cache) => {
      const { body, encoding } = await packed(f, String(req.headers['accept-encoding'] ?? ''));
      res.writeHead(status, { ...HEADERS, 'content-type': f.type, 'cache-control': cache, 'content-length': body.length, vary: 'accept-encoding', ...(encoding ? { 'content-encoding': encoding } : {}) });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    const text = (status, body, type = 'text/plain; charset=utf-8') => send(status, { body: Buffer.from(body), type }, 'no-store');

    if (!['GET', 'HEAD'].includes(req.method)) return text(405, 'no');
    if (path === '/health') return text(200, 'ok');
    if (path === '/' || /^\/r\/[^/]{1,24}$/.test(path)) {
      const host = /^[\w.:-]{1,100}$/.test(req.headers.host ?? '') ? req.headers.host : 'localhost';
      const at = `${req.headers['x-forwarded-proto']?.split(',')[0] === 'https' ? 'https' : 'http'}://${host}`;
      if (!pages.has(at)) {
        if (pages.size > 20) pages.clear();
        pages.set(at, { body: Buffer.from(page.replaceAll('%AT%', at)), type: 'text/html; charset=utf-8' });
      }
      return send(200, pages.get(at), 'no-cache');
    }
    if (path === '/sw.js') return send(200, { body: Buffer.from(worker), type: 'text/javascript; charset=utf-8' }, 'no-cache');
    if (path === '/app.webmanifest') return send(200, { body: Buffer.from(app), type: 'application/manifest+json; charset=utf-8' }, 'no-cache'); // what a phone reads when the game is put on its home screen
    if (path === '/robots.txt') return text(200, 'User-agent: *\nDisallow: /r/\n');
    const [, v, name] = /^\/a\/([0-9a-f]+)\/(.+)$/.exec(path) ?? [];
    const f = files.get(name);
    // an address of an older version gets the new file, but is not kept
    if (f) return send(200, f, v === version ? FOREVER : 'no-cache');
    return text(404, 'ماكو هيچ شي بالمحلة.');
  };
  const http = createServer((req, res) => {
    answer(req, res).catch(e => {
      if (!(e instanceof URIError)) console.error(e);
      if (!res.headersSent) res.writeHead(e instanceof URIError ? 400 : 500);
      res.end();
    });
  });

  const io = new Server(http, { serveClient: false, pingInterval: 12_000, pingTimeout: 12_000, maxHttpBufferSize: 20_000 });
  const rooms = new Rooms({
    rng,
    send: (id, event, data) => io.sockets.sockets.get(id)?.emit(event, data),
    drop: (id, why) => {
      const s = io.sockets.sockets.get(id);
      if (!s) return;
      s.data.seat = null;
      s.emit('out', { why });
    },
  });

  io.on('connection', sock => {
    let budget = 40, at = Date.now(); // a phone may say 40 things at once, then 12 a second
    const on = (event, fn) => sock.on(event, (msg, reply) => {
      const done = typeof reply === 'function' ? reply : () => {};
      const now = Date.now();
      budget = Math.min(40, budget + (now - at) * 0.012);
      at = now;
      if (budget < 1) return done({ ok: false, err: 'على كيفك، شوية شوية.' });
      budget--;
      try {
        done({ ok: true, ...fn(msg && typeof msg === 'object' ? msg : {}) });
      } catch (e) {
        if (!(e instanceof Oops)) console.error(event, e);
        done({ ok: false, err: e instanceof Oops ? e.message : 'صارت لخمة بالسيرفر. جرّب بعد.', gone: !!e.gone });
      }
    });
    const stand = () => { // off the old seat, without giving it up
      const s = sock.data.seat;
      sock.data.seat = null;
      if (s) rooms.detach(s.room, s.id, sock.id);
    };
    const sit = seat => { stand(); sock.data.seat = rooms.attach(seat.code, seat.key, sock.id); return seat; };

    sock.emit('hi', { v: version });
    on('create', m => sit(rooms.create(m.who, m.set)));
    on('join', m => sit(rooms.join(m.code, m.who)));
    on('back', m => sit({ code: m.code, key: m.key }));
    on('peek', m => rooms.peek(m.code, m.keys));
    on('act', m => {
      const s = sock.data.seat;
      if (!s) throw Object.assign(new Oops('ما نعرفك بهاي الغرفة.'), { gone: true });
      s.room.game.act(s.id, m);
      rooms.tell(s.room);
    });
    on('leave', () => {
      const s = sock.data.seat;
      sock.data.seat = null;
      if (s) rooms.leave(s.room, s.id);
    });
    on('alive', () => {});
    sock.on('disconnect', stand);
  });

  return new Promise((ready, failed) => {
    http.once('error', failed);
    http.listen(port, () => {
      const url = `http://localhost:${http.address().port}`;
      log(`مافيا المحلة: ${url}  (${version})`);
      ready({ url, port: http.address().port, version, rooms, io, stop: () => { rooms.stop(); return new Promise(done => io.close(() => done())); } });
    });
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = await serve({ port: Number(process.env.PORT) || 3000 });
  // the host says goodbye before it restarts us
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => { server.stop().finally(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); });
}
