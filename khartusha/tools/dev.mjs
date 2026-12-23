// Development: vite for the client, a rebuilt-on-change server beside it.
import { context } from 'esbuild';
import { spawn } from 'node:child_process';
import { createServer } from 'vite';
let child; const run = () => { child?.kill(); child = spawn(process.execPath, ['node_modules/.cache/dev-server.mjs'], { stdio: 'inherit', env: { ...process.env, PORT: '2568', PUBLIC_DIR: '../../public' } }); };
const c = await context({ entryPoints: ['src/server/index.ts'], bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: 'node_modules/.cache/dev-server.mjs', packages: 'external', plugins: [{ name: 'restart', setup(b) { b.onEnd((r) => { if (!r.errors.length) run(); }); } }] });
await c.watch(); const v = await createServer(); await v.listen(); v.printUrls();
const stop = () => { child?.kill(); process.exit(0); }; process.on('SIGINT', stop); process.on('SIGTERM', stop);
