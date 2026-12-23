import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// what is in public/, as one short word. It stands behind every address (`fresh` in src/client/offline.ts): a browser keeps a file for a year and still never shows an old one
const all = createHash('sha1'); for (const f of readdirSync(new URL('public/', import.meta.url), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`).sort()) all.update(readFileSync(f));

export default defineConfig({ base: './', define: { __FILES__: JSON.stringify(all.digest('hex').slice(0, 8)) }, build: { outDir: 'dist/client', target: 'es2022', chunkSizeWarningLimit: 2500, assetsInlineLimit: 0 }, server: { host: '127.0.0.1', port: 5199, strictPort: true } });
