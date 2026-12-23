// Downloads the free (CC0) models and textures, shrinks them for phones and writes public/models, public/tex.
// node tools/assets.mjs [name ...]   raw files stay in .cache/
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, flatten, join, meshopt, prune, simplify, textureCompress, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { MODELS, TEXTURES } from './assets.list.mjs';

const UA = { 'User-Agent': 'game-asset-fetch/1.0' };
const get = async (url, file) => {
  if (existsSync(file)) return readFileSync(file);
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: UA }).catch((e) => ({ ok: false, status: e.message }));
    if (r.ok) { const b = Buffer.from(await r.arrayBuffer()); mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, b); return b; }
    if (i > 3) throw new Error(`${r.status} ${url}`);
    await new Promise((ok) => setTimeout(ok, 1000 * 2 ** i));
  }
};
const files = async (id) => JSON.parse(await get(`https://api.polyhaven.com/files/${id}`, `.cache/${id}/files.json`));
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

async function model(id, { size = 512, ratio = 1, error = 0.004 } = {}) {
  const g = (await files(id)).gltf['1k'].gltf; const dir = `.cache/${id}`; const main = path.join(dir, path.basename(g.url));
  await get(g.url, main);
  await Promise.all(Object.entries(g.include).map(([rel, f]) => get(f.url, path.join(dir, rel))));
  const doc = await io.read(main);
  await doc.transform(dedup(), flatten(), join(), weld(), ...(ratio < 1 ? [simplify({ simplifier: MeshoptSimplifier, ratio, error })] : []), prune(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], quality: 78 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  mkdirSync('public/models', { recursive: true });
  const out = await io.writeBinary(doc); writeFileSync(`public/models/${id}.glb`, out);
  const tris = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + (p.getIndices()?.getCount() ?? 0) / 3, 0);
  return `${id}: ${(out.length / 1024) | 0} KB, ${tris | 0} triangles`;
}
async function texture(id, { size = 1024, quality = 74 } = {}) {
  const f = await files(id); mkdirSync('public/tex', { recursive: true }); let kb = 0;
  for (const [key, short] of [['Diffuse', 'c'], ['nor_gl', 'n'], ['arm', 'a']]) {
    const src = f[key]?.['1k']?.jpg; if (!src) { console.warn(id, 'has no', key); continue; }
    const raw = await get(src.url, `.cache/${id}/${short}.jpg`); const to = `public/tex/${id}_${short}.webp`;
    await sharp(raw).resize(size, size).webp({ quality: short === 'n' ? quality + 6 : quality }).toFile(to); kb += statSync(to).size / 1024;
  }
  return `${id}: ${kb | 0} KB`;
}
const only = process.argv.slice(2); const want = (id) => !only.length || only.includes(id);
const jobs = [...Object.entries(MODELS).filter(([id]) => want(id)).map(([id, o]) => () => model(id, o)), ...Object.entries(TEXTURES).filter(([id]) => want(id)).map(([id, o]) => () => texture(id, o))];
const run = async () => { for (let j; (j = jobs.shift());) console.log(await j().catch((e) => `FAILED ${e.message}`)); };
await Promise.all([run(), run(), run(), run()]);
