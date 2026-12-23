// Bundles the server into one file and packs the text files of the client.
import { build } from 'esbuild';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
await build({ entryPoints: ['src/server/index.ts'], bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: 'dist/server.mjs', packages: 'external', logLevel: 'warning' });
const walk = (d) => { for (const f of readdirSync(d)) { const p = path.join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|css|json|html|svg)$/.test(f)) writeFileSync(`${p}.gz`, gzipSync(readFileSync(p), { level: 9 })); } };
walk('dist/client');
console.log('server ready: npm start');
