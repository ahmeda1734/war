// Turns a distance function into a mesh (surface nets), with baked shading in the vertex colours, and saves a small GLB.
import { writeFileSync, mkdirSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, simplify, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

export const len = Math.hypot; export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)); export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
/** tapered capsule; returns [distance, position along it 0..1] */
export function cap(x, y, z, a, b, r1, r2) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return [len(px - bx * t, py - by * t, pz - bz * t) - mix(r1, r2, t), t];
}
export const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2]; const k = len(a, b, d); const m = len(a / r[0], b / r[1], d / r[2]); return m < 1e-9 ? -Math.min(...r) : (k * (k - 1)) / m; };
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const c = (a, b, d) => h3(i + a, j + b, k + d);
  return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
/** rounded crest, sharp valley: what cloth does */
export const fold = (x) => 1 - 2 * Math.sqrt(Math.sin(x * 0.5) ** 2 + 0.03);

export const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); await MeshoptEncoder.ready; await MeshoptSimplifier.ready; io.registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

export async function sculpt(name, { min, max, step, sdf, uv, ratio = 0.2, error = 0.002, ao = 0.03, tint }) {
  const t0 = Date.now(); const [nx, ny, nz] = min.map((m, i) => Math.ceil((max[i] - m) / step) + 1);
  const F = new Float32Array(nx * ny * nz); const at = (i, j, k) => i + nx * (j + ny * k); const P = (i, j, k) => [min[0] + i * step, min[1] + j * step, min[2] + k * step];
  // coarse pass first: cells far from the surface are never looked at closely
  const C = 4;
  for (let k = 0; k < nz; k += C) for (let j = 0; j < ny; j += C) for (let i = 0; i < nx; i += C) {
    const ic = Math.min(nx - 1, i + C / 2), jc = Math.min(ny - 1, j + C / 2), kc = Math.min(nz - 1, k + C / 2); const d = sdf(...P(ic, jc, kc)); const far = Math.abs(d) > step * C * 2.2;
    for (let c = k; c < Math.min(nz, k + C); c++) for (let b = j; b < Math.min(ny, j + C); b++) for (let a = i; a < Math.min(nx, i + C); a++) F[at(a, b, c)] = far ? d : sdf(...P(a, b, c));
  }
  const id = new Int32Array(F.length).fill(-1); const pos = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0; const f = (a, b, c) => F[at(i + a, j + b, k + c)];
    const edge = (a, b) => { const p = f(...a), q = f(...b); if (p < 0 === q < 0) return; const t = p / (p - q); sx += mix(a[0], b[0], t); sy += mix(a[1], b[1], t); sz += mix(a[2], b[2], t); n++; };
    for (const [a, b] of EDGES) edge(a, b);
    if (!n) continue; id[at(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / n) * step, min[1] + (j + sy / n) * step, min[2] + (k + sz / n) * step);
  }
  const idx = []; const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  // simplify before colours and coordinates are made, so the seams stay clean
  const target = Math.floor((idx.length / 3) * ratio) * 3; const [small] = MeshoptSimplifier.simplify(new Uint32Array(idx), new Float32Array(pos), 3, target, error);
  const e = step * 0.6; const grad = (x, y, z) => { const g = [sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)]; const l = len(...g) || 1; return g.map((v) => v / l); };
  const p2 = [], n2 = [], c2 = [], u2 = []; const cache = new Map();
  const vert = (v) => { let r = cache.get(v); if (!r) { const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; const n = grad(x, y, z); let o = 0; for (const [s, w] of [[0.25, 0.3], [0.6, 0.35], [1.2, 0.35]]) { const h = ao * s; o += w * clamp(sdf(x + n[0] * h, y + n[1] * h, z + n[2] * h) / h); } const t = tint ? tint(x, y, z, n) : [1, 1, 1]; r = { p: [x, y, z], n, c: t.map((q) => q * (0.12 + 0.88 * o * o)) }; cache.set(v, r); } return r; };
  for (let i = 0; i < small.length; i += 3) {
    const t = [vert(small[i]), vert(small[i + 1]), vert(small[i + 2])]; const q = t.map((v) => uv(...v.p)); const wrap = uv.wrap ?? 0;
    if (wrap) { const m = Math.max(...q.map((a) => a[0])); for (const a of q) if (m - a[0] > wrap / 2) a[0] += wrap; }
    t.forEach((v, j) => { p2.push(...v.p); n2.push(...v.n); c2.push(...v.c); u2.push(...q[j]); });
  }
  const doc = new Document(); const buf = doc.createBuffer(); const acc = (arr, type) => doc.createAccessor().setArray(new Float32Array(arr)).setType(type).setBuffer(buf);
  const prim = doc.createPrimitive().setAttribute('POSITION', acc(p2, 'VEC3')).setAttribute('NORMAL', acc(n2, 'VEC3')).setAttribute('COLOR_0', acc(c2, 'VEC3')).setAttribute('TEXCOORD_0', acc(u2, 'VEC2')).setMaterial(doc.createMaterial(name));
  doc.createScene().addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  mkdirSync('public/models', { recursive: true }); const out = await io.writeBinary(doc); writeFileSync(`public/models/${name}.glb`, out);
  console.log(`${name}: ${idx.length / 3 | 0} -> ${small.length / 3} triangles, ${out.length >> 10} KB, ${Date.now() - t0} ms`);
}
const EDGES = [[[0, 0, 0], [1, 0, 0]], [[0, 1, 0], [1, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[0, 1, 1], [1, 1, 1]], [[0, 0, 0], [0, 1, 0]], [[1, 0, 0], [1, 1, 0]], [[0, 0, 1], [0, 1, 1]], [[1, 0, 1], [1, 1, 1]], [[0, 0, 0], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[0, 1, 0], [0, 1, 1]], [[1, 1, 0], [1, 1, 1]]];
