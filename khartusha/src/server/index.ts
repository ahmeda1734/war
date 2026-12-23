import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { tempo } from '../shared/pace.ts';
import { ROOM } from '../shared/protocol.ts';
import { TableRoom } from './room.ts';

tempo.k = Number(process.env.TEMPO ?? 1);
const port = Number(process.env.PORT ?? 2568);
const pub = path.resolve(import.meta.dirname, process.env.PUBLIC_DIR ?? 'client');

const server = new Server({
  greet: false,
  transport: new WebSocketTransport({ maxPayload: 4 * 1024, pingInterval: 5000, pingMaxRetries: 3 }),
  express: (app) => {
    app.disable('x-powered-by');
    app.get('/health', (_q, r) => { r.json({ ok: true }); });
    // text files are packed at build time and sent as they are
    app.use((q, r, next) => {
      const name = q.path === '/' ? '/index.html' : q.path;
      if (q.method !== 'GET' || !/\.(js|css|json|html)$/.test(name) || !/\bgzip\b/.test(String(q.headers['accept-encoding']))) return next();
      const f = path.join(pub, path.normalize(name)) + '.gz';
      if (!f.startsWith(pub + path.sep) || !existsSync(f)) return next();
      r.setHeader('Content-Encoding', 'gzip'); r.setHeader('Vary', 'Accept-Encoding'); r.type(path.extname(name));
      r.setHeader('Cache-Control', name.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache');
      r.sendFile(f);
    });
    app.use('/assets', express.static(path.join(pub, 'assets'), { maxAge: '1y', immutable: true }));
    // their address changes when they do (`fresh` in src/client/offline.ts)
    app.use(['/models', '/tex', '/sfx', '/music'], (q, r, next) => { r.setHeader('Cache-Control', q.query.v ? 'public, max-age=31536000, immutable' : 'no-cache'); next(); });
    app.use(express.static(pub, { maxAge: 0 }));
  },
});
server.define(ROOM, TableRoom);
await server.listen(port);
console.log(`khartusha: http://localhost:${port}`);
