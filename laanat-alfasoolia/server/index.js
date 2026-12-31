// HTTP and sockets. All rules live in shared/ and rooms.js; this file only checks who is talking and how often.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { loadSite } from './site.js';

export async function startServer({ port = 0, host } = {}) {
  const site = loadSite(), http = createServer((req, res) => { try { site.handle(req, res, { count: () => ({ rooms: 0, players: 0 }) }); } catch (e) { console.error(e); if (!res.headersSent) res.writeHead(500); res.end(); } });
  const stop = () => new Promise((done) => { http.close(() => done()); http.closeAllConnections?.(); });
  return new Promise((ok, no) => { http.once('error', no); http.listen(port, host, () => ok({ port: http.address().port, site, stop })); });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const { port, stop, site } = await startServer({ port: Number(process.env.PORT) || 3000 }); console.log(`fasoolia ${site.v} on http://localhost:${port}`); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { stop().then(() => process.exit(0)); setTimeout(() => process.exit(0), 3000).unref(); }); }
