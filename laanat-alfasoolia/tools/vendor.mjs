// Puts the libraries the page needs into public/vendor, small. Run once after changing a version: node tools/vendor.mjs
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
const out = new URL('../public/vendor/', import.meta.url).pathname, mods = new URL('../node_modules/', import.meta.url).pathname;
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const make = (entry, name, external = []) => build({ stdin: { contents: entry, resolveDir: mods, loader: 'js' }, bundle: true, minify: true, format: 'esm', target: 'es2021', outfile: out + name, external, legalComments: 'none', logLevel: 'error', alias: { three: mods + 'three/build/three.module.js' } });
// only what the game's own files import from three, so that the rest stays at home
const used = new Set(), view = new URL('../public/js/view/', import.meta.url); for (const f of readdirSync(view)) for (const [, n] of readFileSync(new URL(f, view), 'utf8').matchAll(/\bTHREE\.([A-Za-z0-9_]+)/g)) used.add(n);
const loader = readFileSync(mods + 'three/examples/jsm/loaders/GLTFLoader.js', 'utf8') + readFileSync(mods + 'three/examples/jsm/utils/BufferGeometryUtils.js', 'utf8') + readFileSync(mods + 'three/examples/jsm/utils/SkeletonUtils.js', 'utf8');
const three = await import(mods + 'three/build/three.module.js'); for (const n of Object.keys(three)) if (new RegExp(`\\b${n}\\b`).test(loader)) used.add(n);
await make(`export { ${[...used].filter((n) => n in three).join(', ')} } from 'three';`, 'three.js');
await build({ entryPoints: [mods + 'three/examples/jsm/loaders/GLTFLoader.js'], bundle: true, minify: true, format: 'esm', target: 'es2021', outfile: out + 'gltf.js', external: ['three'], logLevel: 'error' });
await build({ entryPoints: [mods + 'three/examples/jsm/utils/BufferGeometryUtils.js'], bundle: true, minify: true, format: 'esm', target: 'es2021', outfile: out + 'geometry.js', external: ['three'], logLevel: 'error' });
// the physics carries its machine code as text; as a file of its own it is a third lighter and does not have to be unpacked by the page
const dist = mods + '@dimforge/rapier2d-compat/dist/', text = readFileSync(dist + 'rapier.mjs', 'utf8'), lean = text.replace(/module_or_path:\w+\.toByteArray\("[A-Za-z0-9+/=]+"\)\.buffer/, 'module_or_path:new URL("./rapier.wasm",import.meta.url)');
if (lean.length > 400000) throw new Error('rapier has changed: its code is still inside'); writeFileSync(out + 'rapier.js', lean.replace(/\n?\/\/# sourceMappingURL.*\s*$/, '\n')); copyFileSync(dist + 'rapier_wasm2d_bg.wasm', out + 'rapier.wasm');
for (const f of ['three.js', 'gltf.js', 'geometry.js', 'rapier.js', 'rapier.wasm']) console.log(f, readFileSync(out + f).length);
// their licences go along: MIT and Apache-2.0 both ask for it
const papers = [['three.js, with its GLTFLoader and BufferGeometryUtils (three.js, gltf.js, geometry.js)', 'three/LICENSE'], ['Rapier, by Dimforge (rapier.js, rapier.wasm; changed: the machine code lies in a file of its own)', '@dimforge/rapier2d-compat/LICENSE'], ['Socket.IO client (socket.io.js, served from the package)', 'socket.io-client/LICENSE']];
writeFileSync(out + 'LICENSES.txt', papers.map(([what, f]) => `${what}\n${'='.repeat(what.length)}\n\n${readFileSync(mods + f, 'utf8').trim()}\n`).join('\n\n'));
