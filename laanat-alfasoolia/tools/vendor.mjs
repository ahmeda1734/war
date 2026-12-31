// Puts the libraries the page needs into public/vendor, small and pressed. Run once after changing a version: node tools/vendor.mjs
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';
const out = new URL('../public/vendor/', import.meta.url).pathname, mods = new URL('../node_modules/', import.meta.url).pathname;
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const make = (entry, name, external = []) => build({ stdin: { contents: entry, resolveDir: mods, loader: 'js' }, bundle: true, minify: true, format: 'esm', target: 'es2021', outfile: out + name, external, legalComments: 'none', logLevel: 'error', alias: { three: mods + 'three/build/three.module.js' } });
// only what the game's own files import from three, so that the rest stays at home
const used = new Set(); for (const f of ['cast', 'effects', 'land', 'raft', 'water', 'world']) for (const [, n] of readFileSync(new URL(`../public/js/view/${f}.js`, import.meta.url), 'utf8').matchAll(/\bTHREE\.([A-Za-z0-9_]+)/g)) used.add(n);
const loader = readFileSync(mods + 'three/examples/jsm/loaders/GLTFLoader.js', 'utf8') + readFileSync(mods + 'three/examples/jsm/utils/BufferGeometryUtils.js', 'utf8') + readFileSync(mods + 'three/examples/jsm/utils/SkeletonUtils.js', 'utf8');
const three = await import(mods + 'three/build/three.module.js'); for (const n of Object.keys(three)) if (new RegExp(`\\b${n}\\b`).test(loader)) used.add(n);
await make(`export { ${[...used].filter((n) => n in three).join(', ')} } from 'three';`, 'three.js');
await build({ entryPoints: [mods + 'three/examples/jsm/loaders/GLTFLoader.js'], bundle: true, minify: true, format: 'esm', target: 'es2021', outfile: out + 'gltf.js', external: ['three'], logLevel: 'error' });
await build({ entryPoints: [mods + 'three/examples/jsm/utils/BufferGeometryUtils.js'], bundle: true, minify: true, format: 'esm', target: 'es2021', outfile: out + 'geometry.js', external: ['three'], logLevel: 'error' });
// the physics carries its machine code as text; as a file of its own it is a third lighter and does not have to be unpacked by the page
const dist = mods + '@dimforge/rapier2d-compat/dist/', text = readFileSync(dist + 'rapier.mjs', 'utf8'), lean = text.replace(/module_or_path:\w+\.toByteArray\("[A-Za-z0-9+/=]+"\)\.buffer/, 'module_or_path:new URL("./rapier.wasm",import.meta.url)');
if (lean.length > 400000) throw new Error('rapier has changed: its code is still inside'); writeFileSync(out + 'rapier.js', lean.replace(/\n?\/\/# sourceMappingURL.*\s*$/, '\n')); copyFileSync(dist + 'rapier_wasm2d_bg.wasm', out + 'rapier.wasm');
for (const f of ['three.js', 'gltf.js', 'geometry.js', 'rapier.js', 'rapier.wasm']) { const b = readFileSync(out + f), z = brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_LGWIN]: 22, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } }); writeFileSync(out + f + '.br', z); console.log(f, b.length, '→', z.length); }
