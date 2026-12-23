// Drops a real sheet of cloth over the head and shoulders and keeps the shape it falls into.
// The folds are made by weight, not drawn: small steps of position-based dynamics against distance functions.
import { writeFileSync } from 'node:fs';
import { Document } from '@gltf-transform/core';
import { meshopt, weld } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { clamp, io, len, mix, noise, smooth } from './mesh.mjs';

/** a slow distance function, looked up from a table */
export function table(sdf, min, max, step, k = 1) {
  const n = min.map((m, i) => Math.ceil((max[i] - m) / step) + 1); const F = new Float32Array(n[0] * n[1] * n[2]); let q = 0;
  for (let c = 0; c < n[2]; c++) for (let b = 0; b < n[1]; b++) for (let a = 0; a < n[0]; a++) F[q++] = sdf(min[0] + a * step, min[1] + b * step, min[2] + c * step) * k;
  return (x, y, z) => {
    const u = (x - min[0]) / step, v = (y - min[1]) / step, w = (z - min[2]) / step; const i = Math.floor(u), j = Math.floor(v), l = Math.floor(w); if (i < 0 || j < 0 || l < 0 || i >= n[0] - 1 || j >= n[1] - 1 || l >= n[2] - 1) return 1;
    const f = u - i, g = v - j, h = w - l, o = i + n[0] * (j + n[1] * l), X = 1, Y = n[0], Z = n[0] * n[1];
    return mix(mix(mix(F[o], F[o + X], f), mix(F[o + Y], F[o + X + Y], f), g), mix(mix(F[o + Z], F[o + X + Z], f), mix(F[o + Y + Z], F[o + X + Y + Z], f), g), h);
  };
}
/**
 * from/to: the sheet before it falls (x0,z0)-(x1,z1) at height y. hits: [distance, grip][]. pull: corners led by hand along a path.
 */
export async function drape(name, { x0, x1, z0, z1, y, cell = 0.0115, hits, pull = [], seconds = 4, band, seed = 1, gap = 0.0085, bend = 0.045, uv = 3.2 }) {
  const t0 = Date.now(); const nx = Math.round((x1 - x0) / cell) + 1, nz = Math.round((z1 - z0) / cell) + 1, N = nx * nz; const id = (i, j) => i + j * nx;
  const P = new Float32Array(N * 3), Q = new Float32Array(N * 3), W = new Float32Array(N).fill(1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = id(i, j) * 3; const x = x0 + i * cell, z = z0 + j * cell; P[k] = x; P[k + 1] = y + 0.006 * noise(x * 14 + seed * 7, z * 14, seed); P[k + 2] = z; } Q.set(P);
  const A = [], B = [], L = [], K = []; const link = (i, j, a, b, k) => { if (i + a < 0 || i + a >= nx || j + b >= nz) return; A.push(id(i, j)); B.push(id(i + a, j + b)); L.push(cell * len(a, b)); K.push(k); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { link(i, j, 1, 0, 1); link(i, j, 0, 1, 1); link(i, j, 1, 1, 0.35); link(i, j, -1, 1, 0.35); link(i, j, 2, 0, bend); link(i, j, 0, 2, bend); link(i, j, 4, 0, bend * 0.35); link(i, j, 0, 4, bend * 0.35); }
  // held along the crown, down to the brow
  for (let v = 0; v < N; v++) { const x = P[v * 3], z = P[v * 3 + 2]; if (Math.abs(x) < 0.028 && z > -0.03 && z < 0.168) { W[v] = 0; P[v * 3 + 1] = Q[v * 3 + 1] = y - 0.026 * smooth(0.05, 0.168, z) - x * x * 6; } }
  // shuffled, so no direction of the weave is stiffer than another
  const order = Uint32Array.from(A.keys()); { let s = 12345 + seed; for (let i = order.length - 1; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const j = s % (i + 1); const t = order[i]; order[i] = order[j]; order[j] = t; } } const a_ = Uint32Array.from(order, (o) => A[o] * 3), b_ = Uint32Array.from(order, (o) => B[o] * 3), l_ = Float32Array.from(order, (o) => L[o]), k_ = Float32Array.from(order, (o) => K[o]);
  const led = pull.map((p) => { const own = []; for (let v = 0; v < N; v++) if (len(P[v * 3] - p.at[0], P[v * 3 + 2] - p.at[1]) < p.r) own.push(v); return { ...p, own, from: null }; });
  const sub = 9, dt = 1 / 60 / sub, G = 9.8 * dt * dt, thick = 0.0092; const eps = 0.003; const cells = new Map();
  for (let f = 0; f < seconds * 60; f++) {
    const time = f / 60; const damp = time > seconds - 0.8 ? 0.985 : 0.9975;
    for (let s = 0; s < sub; s++) {
      for (let k = 0; k < N * 3; k += 3) { if (!W[k / 3]) continue; const vx = (P[k] - Q[k]) * damp, vy = (P[k + 1] - Q[k + 1]) * damp, vz = (P[k + 2] - Q[k + 2]) * damp; Q[k] = P[k]; Q[k + 1] = P[k + 1]; Q[k + 2] = P[k + 2]; P[k] += vx; P[k + 1] += vy - G; P[k + 2] += vz; }
      for (const p of led) { const q = (time + s / 60 / sub - p.t0) / (p.t1 - p.t0); if (q < 0 || q > 1) { continue; } if (!p.from) { p.from = p.own.map((v) => [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]); const c = [0, 1, 2].map((i) => p.from.reduce((n, o) => n + o[i], 0) / p.own.length); p.c = c; p.way = [c, ...p.path]; } const e = clamp(q) * (p.way.length - 1), i = Math.min(p.way.length - 2, Math.floor(e)), u = e - i; const w0 = p.way[Math.max(0, i - 1)], w1 = p.way[i], w2 = p.way[i + 1], w3 = p.way[Math.min(p.way.length - 1, i + 2)]; const at = [0, 1, 2].map((d) => 0.5 * (2 * w1[d] + (w2[d] - w0[d]) * u + (2 * w0[d] - 5 * w1[d] + 4 * w2[d] - w3[d]) * u * u + (3 * w1[d] - w0[d] - 3 * w2[d] + w3[d]) * u ** 3)); p.own.forEach((v, n) => { W[v] = 0; for (let d = 0; d < 3; d++) { const g = at[d] + (p.from[n][d] - p.c[d]) * 0.6; P[v * 3 + d] = g; Q[v * 3 + d] = g; } }); }
      for (let n = 0; n < a_.length; n++) { const a = a_[n], b = b_[n]; const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9; const wa = W[a / 3], wb = W[b / 3], ws = wa + wb; if (!ws) continue; const g = ((l - l_[n]) / l) * k_[n] / ws; P[a] += dx * g * wa; P[a + 1] += dy * g * wa; P[a + 2] += dz * g * wa; P[b] -= dx * g * wb; P[b + 1] -= dy * g * wb; P[b + 2] -= dz * g * wb; }
      // cloth against cloth, every third step
      if (s % 3 === 0) { cells.clear(); const c = thick, key = (x, y, z) => (x + 512) | ((y + 512) << 10) | ((z + 512) << 20); for (let v = 0; v < N; v++) { const k = v * 3; const q = key(Math.floor(P[k] / c), Math.floor(P[k + 1] / c), Math.floor(P[k + 2] / c)); const o = cells.get(q); if (o) o.push(v); else cells.set(q, [v]); }
        for (let v = 0; v < N; v++) { const k = v * 3, ix = Math.floor(P[k] / c), iy = Math.floor(P[k + 1] / c), iz = Math.floor(P[k + 2] / c); for (let X = -1; X < 2; X++) for (let Y = -1; Y < 2; Y++) for (let Z = -1; Z < 2; Z++) { const o = cells.get(key(ix + X, iy + Y, iz + Z)); if (!o) continue; for (const w of o) { if (w <= v) continue; const m = w * 3; const dx = P[m] - P[k], dy = P[m + 1] - P[k + 1], dz = P[m + 2] - P[k + 2]; const d2 = dx * dx + dy * dy + dz * dz; if (d2 >= c * c || d2 < 1e-12) continue; const d = Math.sqrt(d2), g = ((c - d) / d) * 0.5 / Math.max(1, W[v] + W[w]) * 2 * 0.5; P[k] -= dx * g * W[v]; P[k + 1] -= dy * g * W[v]; P[k + 2] -= dz * g * W[v]; P[m] += dx * g * W[w]; P[m + 1] += dy * g * W[w]; P[m + 2] += dz * g * W[w]; } } } }
      for (let k = 0; k < N * 3; k += 3) for (const [sdf, grip] of hits) { const x = P[k], yy = P[k + 1], z = P[k + 2]; const d = sdf(x, yy, z) - gap; if (d >= 0) continue; const e = 0.002; let gx = sdf(x + e, yy, z) - sdf(x - e, yy, z), gy = sdf(x, yy + e, z) - sdf(x, yy - e, z), gz = sdf(x, yy, z + e) - sdf(x, yy, z - e); const l = len(gx, gy, gz) || 1; const m = Math.min(-d, 0.01) / l; if (!W[k / 3]) continue; P[k] += gx * m; P[k + 1] += gy * m; P[k + 2] += gz * m; gx /= l; gy /= l; gz /= l; const mx = P[k] - Q[k], my = P[k + 1] - Q[k + 1], mz = P[k + 2] - Q[k + 2], o = mx * gx + my * gy + mz * gz; P[k] -= (mx - gx * o) * grip; P[k + 1] -= (my - gy * o) * grip; P[k + 2] -= (mz - gz * o) * grip; }
      // the cord: once the sheet has settled it is pulled in and held
      if (band && time > band.t) { const pull_ = Math.min(1, (time - band.t) * 1.5); for (let k = 0; k < N * 3; k += 3) { const x = P[k], z = P[k + 2] - band.z; const h = Math.abs(P[k + 1] - band.y - z * band.tilt); if (h > 0.011) continue; const r = len(x / band.rx, z / band.rz); if (r <= 1 || r > 1.35) continue; const g = 1 - pull_ * 0.5 * (1 - 1 / r); P[k] = x * g; P[k + 2] = z * g + band.z; Q[k + 1] = P[k + 1]; } }
    }
  }
  // two gentle passes take out the jitter of the solver and leave the folds
  for (let it = 0; it < 2; it++) { const S = P.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) for (let d = 0; d < 3; d++) { const k = id(i, j) * 3 + d; P[k] = S[k] * 0.5 + (S[k - 3] + S[k + 3] + S[k - nx * 3] + S[k + nx * 3]) * 0.125; } }
  const idx = []; for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = id(i, j), b = a + 1, c = a + nx, d = c + 1; if ((i + j) % 2) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b); }
  // nothing may sink into what is under it, not even between two threads
  let sunk = 9; for (let t = 0; t < idx.length; t += 3) { const m = [0, 1, 2].map((d) => (P[idx[t] * 3 + d] + P[idx[t + 1] * 3 + d] + P[idx[t + 2] * 3 + d]) / 3); for (const [f] of hits.slice(0, -1)) sunk = Math.min(sunk, f(...m)); }
  const NN = new Float32Array(N * 3); for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3]; const u = [0, 1, 2].map((d) => P[b + d] - P[a + d]), v = [0, 1, 2].map((d) => P[c + d] - P[a + d]); const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const o of [a, b, c]) for (let d = 0; d < 3; d++) NN[o + d] += n[d]; }
  for (let k = 0; k < N * 3; k += 3) { const l = len(NN[k], NN[k + 1], NN[k + 2]) || 1; NN[k] /= l; NN[k + 1] /= l; NN[k + 2] /= l; }
  // valleys are dark, crests are worn pale: read from how the sheet bends over a few centimetres
  const C = new Float32Array(N * 3).fill(1), T = new Float32Array(N * 2); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v = id(i, j), k = v * 3; let h = 0, w = 0; for (const r of [2, 4]) for (const [a, b] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const m = id(clamp(i + a, 0, nx - 1), clamp(j + b, 0, nz - 1)) * 3; h += ((P[m] - P[k]) * NN[k] + (P[m + 1] - P[k + 1]) * NN[k + 1] + (P[m + 2] - P[k + 2]) * NN[k + 2]) / (r * cell); w++; } const o = clamp(0.76 - (h / w) * 2.9, 0.12, 1); C[k] = C[k + 1] = C[k + 2] = o; T[v * 2] = i / (nx - 1); T[v * 2 + 1] = j / (nz - 1); }
  await MeshoptSimplifier.ready; const [small] = MeshoptSimplifier.simplify(new Uint32Array(idx), P, 3, Math.floor(idx.length / 3 * 0.42) * 3, 0.0016, ['LockBorder']);
  const map = new Map(), p2 = [], n2 = [], c2 = [], u2 = [], i2 = []; for (const v of small) { let m = map.get(v); if (m === undefined) { m = map.size; map.set(v, m); for (let d = 0; d < 3; d++) { p2.push(P[v * 3 + d]); n2.push(NN[v * 3 + d]); c2.push(C[v * 3 + d]); } u2.push(T[v * 2], T[v * 2 + 1]); } i2.push(m); }
  const doc = new Document(), buf = doc.createBuffer(); const acc = (arr, type) => doc.createAccessor().setArray(arr).setType(type).setBuffer(buf);
  const prim = doc.createPrimitive().setAttribute('POSITION', acc(new Float32Array(p2), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(n2), 'VEC3')).setAttribute('COLOR_0', acc(new Float32Array(c2), 'VEC3')).setAttribute('TEXCOORD_0', acc(new Float32Array(u2), 'VEC2')).setIndices(acc(new Uint32Array(i2), 'SCALAR')).setMaterial(doc.createMaterial(name));
  doc.createScene().addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim))); await doc.transform(weld(), meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14 }));
  const out = await io.writeBinary(doc); writeFileSync(`public/models/${name}.glb`, out); let lo = 9, hi = -9; for (let v = 0; v < N; v++) { lo = Math.min(lo, P[v * 3 + 1]); hi = Math.max(hi, P[v * 3 + 1]); } console.log(`${name}: closest to the body ${(sunk * 1000).toFixed(1)} mm, height ${lo.toFixed(2)} to ${hi.toFixed(2)}, ${nx}x${nz}, ${small.length / 3} triangles, ${out.length >> 10} KB, ${Date.now() - t0} ms`);
}
