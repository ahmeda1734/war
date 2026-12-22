import { existsSync } from 'node:fs';
import path from 'node:path';
import express from 'express';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { ROOM } from '../shared/protocol.ts';
import { WarRoom } from './room.ts';

const port = Number(process.env.PORT ?? 2567);
const pub = path.resolve(import.meta.dirname, process.env.PUBLIC_DIR ?? 'client');

const server = new Server({
  greet: false,
  transport: new WebSocketTransport({ maxPayload: 16 * 1024, pingInterval: 5000, pingMaxRetries: 3 }),
  express: (app) => {
    app.disable('x-powered-by');
    app.get('/health', (_q, r) => { r.json({ ok: true }); });
    // files packed at build time are sent as they are
    app.use((q, r, next) => {
      if (q.method !== 'GET' || !/\.(js|css|json|html)$/.test(q.path) || !/\bgzip\b/.test(String(q.headers['accept-encoding']))) return next();
      const f = path.join(pub, path.normalize(q.path)) + '.gz';
      if (!f.startsWith(pub) || !existsSync(f)) return next();
      r.setHeader('Content-Encoding', 'gzip'); r.setHeader('Vary', 'Accept-Encoding'); r.type(path.extname(q.path));
      if (q.path.startsWith('/assets/')) r.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      r.sendFile(f);
    });
    app.use('/assets', express.static(path.join(pub, 'assets'), { maxAge: '1y', immutable: true }));
    app.use(express.static(pub, { maxAge: '10m' }));
  },
});
server.define(ROOM, WarRoom);
await server.listen(port);
console.log(`rayat: http://localhost:${port}`);
