// Turns a list of soft shapes into one skinned mesh (surface nets) and saves a small GLB.
// Grown from the library's `building-believable-3d-in-code/scripts/sculpt.mjs`; new here: bones, weights and masks.
import { writeFileSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';

export const len = Math.hypot;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 873012469); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const c = (a, b, d) => h3(i + a, j + b, k + d);
  return mix(mix(mix(c(0, 0, 0), c(1, 0, 0), u), mix(c(0, 1, 0), c(1, 1, 0), u), v), mix(mix(c(0, 0, 1), c(1, 0, 1), u), mix(c(0, 1, 1), c(1, 1, 1), u), v), w) * 2 - 1;
}
/** cloudy lumps, for wool: soft distance to the nearest scattered points */
export function lumps(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let sum = 0;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
    const X = i + a, Y = j + b, Z = k + c;
    sum += Math.exp(-11 * len(X + 0.2 + 0.6 * h3(X, Y, Z) - x, Y + 0.2 + 0.6 * h3(Y, Z, X) - y, Z + 0.2 + 0.6 * h3(Z, X, Y) - z, 0.34));
  }
  return -Math.log(sum) / 11;
}

const turn = (v, [ax, ay, az]) => { // degrees, x then y then z
  let [x, y, z] = v; const r = Math.PI / 180; let c, s;
  c = Math.cos(ax * r); s = Math.sin(ax * r); [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ay * r); s = Math.sin(ay * r); [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(az * r); s = Math.sin(az * r); [x, y] = [x * c - y * s, x * s + y * c];
  return [x, y, z];
};
/** ellipsoid: centre, radii */
export const E = (c, r, o = {}) => ({ ...o, kind: 'E', c, r });
/** tapered capsule from a to b */
export const C = (a, b, r1, r2, o = {}) => ({ ...o, kind: 'C', a, b, r1, r2: r2 ?? r1 });
/** a bent horn, tail or trunk: points and radii, one soft tube */
export const T = (points, radii, o = {}) => ({ ...o, kind: 'T', points, radii });

function build(s) {
  if (s.kind === 'E') {
    const { c, r } = s, back = s.turn ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => turn(a, s.turn)) : null;
    return (x, y, z) => {
      let px = x - c[0], py = y - c[1], pz = z - c[2];
      if (back) [px, py, pz] = back.map((a) => a[0] * px + a[1] * py + a[2] * pz);
      const a = px / r[0], b = py / r[1], d = pz / r[2], k = len(a, b, d), m = len(a / r[0], b / r[1], d / r[2]);
      return m < 1e-9 ? -Math.min(...r) : (k * (k - 1)) / m;
    };
  }
  const list = s.kind === 'C' ? [[s.a, s.b, s.r1, s.r2]] : s.points.slice(1).map((p, i) => [s.points[i], p, s.radii[i], s.radii[i + 1]]);
  const flat = s.flat ?? 1; // < 1 presses the tube flat along x of its own frame (ears)
  return (x, y, z) => {
    let best = 9;
    for (const [a, b, r1, r2] of list) {
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]; let px = x - a[0], py = y - a[1], pz = z - a[2];
      const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
      px -= bx * t; py -= by * t; pz -= bz * t;
      if (flat !== 1) { const n = s.normal, q = (px * n[0] + py * n[1] + pz * n[2]) * (1 / flat - 1); px += n[0] * q; py += n[1] * q; pz += n[2] * q; }
      best = Math.min(best, (len(px, py, pz) - mix(r1, r2, t)) * (flat !== 1 ? Math.max(flat, .45) : 1));
    }
    return best;
  };
}
const flip = (s) => {
  const m = (p) => [-p[0], p[1], p[2]], o = { ...s, mirror: false, bone: s.bone?.replace(/L$/, 'R') };
  if (s.c) o.c = m(s.c); if (s.a) { o.a = m(s.a); o.b = m(s.b); } if (s.points) o.points = s.points.map(m);
  if (s.turn) o.turn = [s.turn[0], -s.turn[1], -s.turn[2]]; if (s.normal) o.normal = m(s.normal);
  return o;
};
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); };
const EDGES = [[[0, 0, 0], [1, 0, 0]], [[0, 1, 0], [1, 1, 0]], [[0, 0, 1], [1, 0, 1]], [[0, 1, 1], [1, 1, 1]], [[0, 0, 0], [0, 1, 0]], [[1, 0, 0], [1, 1, 0]], [[0, 0, 1], [0, 1, 1]], [[1, 0, 1], [1, 1, 1]], [[0, 0, 0], [0, 0, 1]], [[1, 0, 0], [1, 0, 1]], [[0, 1, 0], [0, 1, 1]], [[1, 1, 0], [1, 1, 1]]];

/**
 * parts: shapes with { bone, color, k (how softly it melts in), cut (true: it is carved out), mirror, coat (0..1 takes the player's colour), soft }
 * bones: { name: [parent | null, x, y, z] } ; marks: { name: [bone, x, y, z, size] } become empty nodes
 * bump(x, y, z, d, part) adds to the distance ; paint(x, y, z, n, part, colour) returns another colour ; hot(x, y, z) 0..1 is where it can glow
 */
export async function sculpt(file, { parts, bones, marks = {}, step = 0.024, triangles = 3200, bump, paint, hot = () => 0, ao = 0.16 }) {
  const t0 = Date.now(); await MeshoptSimplifier.ready;
  const all = parts.flatMap((s) => (s.mirror ? [s, flip(s)] : [s])).map((s) => ({ k: 0.08, color: '#ffffff', coat: 0, ...s, f: build(s), rgb: rgb(s.color ?? '#ffffff') }));
  const solid = all.filter((s) => !s.cut), cut = all.filter((s) => s.cut);
  const field = (x, y, z) => {
    let d = 9, part = null, near = 9;
    for (const s of solid) { const e = s.f(x, y, z); if (e < near) { near = e; part = s; } d = d === 9 ? e : smin(d, e, s.k); }
    if (bump) d += bump(x, y, z, d, part);
    for (const s of cut) d = smax(d, -s.f(x, y, z), s.k);
    return d;
  };
  // the box around all shapes
  const lo = [9, 9, 9], hi = [-9, -9, -9]; const grow = (p, r) => p.forEach((v, i) => { const q = Array.isArray(r) ? Math.max(...r) : r; lo[i] = Math.min(lo[i], v - q); hi[i] = Math.max(hi[i], v + q); });
  for (const s of solid) { if (s.c) grow(s.c, s.r); if (s.a) { grow(s.a, s.r1); grow(s.b, s.r2); } s.points?.forEach((p, i) => grow(p, s.radii[i])); }
  const min = lo.map((v) => v - step * 5), [nx, ny, nz] = hi.map((v, i) => Math.ceil((v + step * 5 - min[i]) / step) + 1);
  const F = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), P = (i, j, k) => [min[0] + i * step, min[1] + j * step, min[2] + k * step];
  const Q = 4; // coarse first: cells far from the skin are not looked at closely
  for (let k = 0; k < nz; k += Q) for (let j = 0; j < ny; j += Q) for (let i = 0; i < nx; i += Q) {
    const d = field(...P(Math.min(nx - 1, i + 2), Math.min(ny - 1, j + 2), Math.min(nz - 1, k + 2))), far = Math.abs(d) > step * Q * 2.6;
    for (let c = k; c < Math.min(nz, k + Q); c++) for (let b = j; b < Math.min(ny, j + Q); b++) for (let a = i; a < Math.min(nx, i + Q); a++) F[at(a, b, c)] = far ? d : field(...P(a, b, c));
  }
  const id = new Int32Array(F.length).fill(-1), pos = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of EDGES) {
      const p = F[at(i + a[0], j + a[1], k + a[2])], q = F[at(i + b[0], j + b[1], k + b[2])]; if (p < 0 === q < 0) continue;
      const t = p / (p - q); sx += mix(a[0], b[0], t); sy += mix(a[1], b[1], t); sz += mix(a[2], b[2], t); n++;
    }
    if (n) { id[at(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / n) * step, min[1] + (j + sy / n) * step, min[2] + (k + sz / n) * step); }
  }
  const idx = [], quad = (a, b, c, d, f) => { if (Math.min(a, b, c, d) < 0) return; if (f) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
  const [small] = MeshoptSimplifier.simplify(new Uint32Array(idx), new Float32Array(pos), 3, Math.min(idx.length, triangles * 3), 0.05);
  const map = new Map(), index = [];
  for (const v of small) { let n = map.get(v); if (n === undefined) { n = map.size; map.set(v, n); } index.push(n); }
  const N = map.size, names = Object.keys(bones), p32 = new Float32Array(N * 3), n8 = new Int8Array(N * 4), c8 = new Uint8Array(N * 4), m8 = new Uint8Array(N * 4), j8 = new Uint8Array(N * 4), w8 = new Uint8Array(N * 4);
  const e = step * 0.6;
  for (const [v, i] of map) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const g = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)], l = len(...g) || 1, n = g.map((q) => q / l);
    let o = 0; for (const [s, w] of [[0.25, 0.35], [0.6, 0.35], [1.2, 0.3]]) { const h = ao * s; o += w * clamp(field(x + n[0] * h, y + n[1] * h, z + n[2] * h) / h); }
    // colour: the nearest shape, softly; weights: every near shape's bone
    const ds = solid.map((s) => s.f(x, y, z)), nearest = Math.min(...ds); let sum = 0, coat = 0; const col = [0, 0, 0], by = {};
    solid.forEach((s, q) => {
      const a = Math.exp(-(ds[q] - nearest) / (s.edge ?? 0.02)); sum += a; coat += a * s.coat; s.rgb.forEach((c, r) => { col[r] += a * c; });
      const b = s.bone ?? 'root'; by[b] = (by[b] ?? 0) + Math.exp(-(ds[q] - nearest) / (s.soft ?? 0.07));
    });
    let c = col.map((q) => q / sum); coat /= sum; const part = solid[ds.indexOf(nearest)];
    if (paint) { const r = paint(x, y, z, n, part, c, coat); if (r) { c = typeof r.color === 'string' ? mixRgb(c, rgb(r.color), r.amount ?? 1) : c; coat = r.coat ?? coat * (1 - (r.amount ?? 1)); } }
    const shade = 0.34 + 0.66 * o;
    p32.set([x, y, z], i * 3); n8.set(n.map((q) => Math.round(q * 127)), i * 4);
    c8.set([...c.map((q) => Math.round(clamp(q * shade) * 255)), 255], i * 4);
    m8.set([Math.round(clamp(coat) * 255), Math.round(clamp(hot(x, y, z)) * 255), 0, 0], i * 4);
    const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 4), total = top.reduce((s, q) => s + q[1], 0); let rest = 255;
    top.forEach(([b, w], q) => { const u = q === top.length - 1 ? rest : Math.min(rest, Math.round((w / total) * 255)); rest -= u; j8[i * 4 + q] = names.indexOf(b); w8[i * 4 + q] = u; });
  }
  const doc = new Document(), buf = doc.createBuffer(); doc.createExtension(KHRMeshQuantization).setRequired(true);
  const acc = (a, type, norm = false) => doc.createAccessor().setArray(a).setType(type).setNormalized(norm).setBuffer(buf);
  const three = (a) => { const r = new a.constructor(N * 3); for (let i = 0; i < N; i++) for (let q = 0; q < 3; q++) r[i * 3 + q] = a[i * 4 + q]; return r; };
  const two = (a) => { const r = new Uint8Array(N * 2); for (let i = 0; i < N; i++) { r[i * 2] = a[i * 4]; r[i * 2 + 1] = a[i * 4 + 1]; } return r; };
  const prim = doc.createPrimitive().setIndices(acc(new Uint16Array(index), 'SCALAR')).setAttribute('POSITION', acc(p32, 'VEC3')).setAttribute('NORMAL', acc(three(n8), 'VEC3', true))
    .setAttribute('COLOR_0', acc(c8, 'VEC4', true)).setAttribute('TEXCOORD_0', acc(two(m8), 'VEC2', true)).setAttribute('JOINTS_0', acc(j8, 'VEC4')).setAttribute('WEIGHTS_0', acc(w8, 'VEC4', true))
    .setMaterial(doc.createMaterial('skin').setRoughnessFactor(0.8).setMetallicFactor(0));
  const nodes = {}, skin = doc.createSkin(), ibm = new Float32Array(names.length * 16);
  names.forEach((b, i) => {
    const [parent, ...at3] = bones[b], from = parent ? bones[parent].slice(1) : [0, 0, 0];
    nodes[b] = doc.createNode(b).setTranslation(at3.map((v, q) => v - from[q])); if (parent) nodes[parent].addChild(nodes[b]); skin.addJoint(nodes[b]);
    ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at3[0], -at3[1], -at3[2], 1], i * 16);
  });
  skin.setInverseBindMatrices(acc(ibm, 'MAT4')).setSkeleton(nodes[names[0]]);
  for (const [m, [b, x, y, z, size = 1]] of Object.entries(marks)) nodes[b].addChild(doc.createNode(m).setTranslation([x, y, z].map((v, q) => v - bones[b][q + 1])).setScale([size, size, size]));
  const body = doc.createNode('body').setMesh(doc.createMesh('body').addPrimitive(prim)).setSkin(skin);
  doc.createScene().addChild(nodes[names[0]]).addChild(body);
  const out = await new NodeIO().registerExtensions([KHRMeshQuantization]).writeBinary(doc); writeFileSync(file, out);
  console.log(`${file.split('/').pop()}: ${(idx.length / 3) | 0} -> ${index.length / 3} triangles, ${N} points, ${out.length >> 10} KB, ${Date.now() - t0} ms`);
}
const mixRgb = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
