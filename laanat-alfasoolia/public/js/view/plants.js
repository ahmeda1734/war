// What grows: date palms with real fronds, reeds taller than a man, tamarisk, grass. All of it is one material that sways.
import * as THREE from 'three';
import { dice, clamp } from '../../shared/river.js';
import { C, V, TAU, at, ball, join, paint, skin } from './shapes.js';

/** a bare mesh out of numbers: corners [x, y, z], their colours and normals; matter -1 = only the colour */
function leaves(pos, col, nor) { const g = new THREE.BufferGeometry(), n = pos.length / 3, s = new Float32Array(n * 3); for (let i = 0; i < n; i++) s[i * 3 + 2] = -1; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aSkin', new THREE.BufferAttribute(s, 3)); return g; }

/** date palm: an old rough trunk, a crown of feathered fronds, the dry ones hanging below, bunches of dates. far = the same tree with few corners */
export function palmGeometry(seed, far = false) {
  const roll = dice(seed * 97 + 13), tall = 6.2 + roll() * 3.6, bend = (roll() - 0.3) * 1.5, turn = roll() * TAU, spine = (t) => V(Math.cos(turn) * bend * t * t, tall * t, Math.sin(turn) * bend * t * t), parts = [], rings = far ? 3 : 9, side = far ? 4 : 8;
  const trunk = new THREE.CylinderGeometry(1, 1, 1, side, rings, true), p = trunk.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + 0.5, q = spine(t), w = 0.21 - 0.05 * t + 0.13 * Math.exp(-t * 16) + 0.07 * clamp((t - 0.9) * 10) + (far ? 0 : 0.012 * Math.sin(t * 90)); p.setXYZ(i, q.x + p.getX(i) * w, q.y - 0.3 * (1 - t), q.z + p.getZ(i) * w); } trunk.computeVertexNormals();
  parts.push(skin(trunk, 'bark', (q) => C('#8d7356').lerp(C('#b39a78'), clamp(q.y / tall)).multiplyScalar(0.9 + 0.12 * Math.sin(q.y * 9)), { own: [2, tall / 1.3], turn: false }));
  const head = spine(1), pos = [], col = [], nor = [], many = far ? 15 : 24, tone = [C('#4f7a3a'), C('#6b9446'), C('#88a852')], old = C('#a88a55'), c = C('#fff');
  const tri = (a, b, d, n, k) => { for (const q of [a, b, d]) { pos.push(q.x, q.y, q.z); nor.push(n.x, n.y, n.z); } for (const m of k) col.push(m.r, m.g, m.b); };
  for (let f = 0; f < many; f++) {
    const layer = f / many, dead = layer > 0.86, a = f * 2.39996 + roll() * 0.3, up = dead ? -0.9 : 1.32 - layer * 1.75, long = (dead ? 1.7 : 2.7 + roll() * 0.8) * (far ? 1.05 : 1), dir = V(Math.cos(a), 0, Math.sin(a)), cross = V(-dir.z, 0, dir.x), steps = far ? 4 : 11, twist = (roll() - 0.5) * 0.5;
    const rib = (t) => { const e = up - t * t * (dead ? 0.7 : 1.35 + layer * 0.5) * 0.72, l = long * t; return V(head.x, head.y, head.z).addScaledVector(dir, l * Math.cos(e * 0.8) + 0.1).add(V(0, l * Math.sin(e), 0)); };
    for (let k = 0; k < steps; k++) {
      const t = (k + (far ? 0 : 0.6)) / steps, q = rib(t), r = rib((k + 1) / steps), w = (far ? 0.5 : 0.62) * Math.sin(Math.PI * clamp(t * 0.86 + 0.13)) ** 0.62 * (dead ? 0.6 : 1), m = dead ? old : tone[(f + (k >> 2)) % 3];
      for (const s of [-1, 1]) {
        const n = V(cross.x * s * 0.5 + dir.x * 0.15, 0.82, cross.z * s * 0.5 + dir.z * 0.15).normalize(), drop = 0.34 + 0.25 * t + (dead ? 0.5 : 0), shade = 0.78 + 0.3 * (1 - layer);
        if (far) for (let j = 0; j < 2; j++) { const u = j * 0.5, b = q.clone().lerp(r, u), b2 = q.clone().lerp(r, u + 0.42), e = b.clone().addScaledVector(cross, s * w * 1.2).addScaledVector(dir, w * 0.7).add(V(0, -w * drop, 0)), hot = m.clone().multiplyScalar(shade); tri(b, b2, e, n, [hot.clone().multiplyScalar(0.8), hot, hot.clone().lerp(C('#c8c07a'), 0.2)]); }
        else for (let j = 0; j < 2; j++) { const u = j * 0.5, b = q.clone().lerp(r, u), z = 0.045 + 0.02 * (1 - t), e = b.clone().addScaledVector(cross, s * w * (0.92 + 0.2 * roll())).addScaledVector(dir, w * (0.55 + twist * s)).add(V(0, -w * drop * (0.8 + 0.5 * roll()), 0)), b2 = b.clone().addScaledVector(dir, z * 2.4), hot = m.clone().multiplyScalar(shade * (0.92 + 0.2 * roll())); tri(b, b2, e, n, [hot.clone().multiplyScalar(0.8), hot, hot.clone().lerp(C('#c8c07a'), 0.22)]); }
      }
      if (!far) { const z = 0.035 * (1 - t * 0.7); const A = q.clone().addScaledVector(cross, z), B = q.clone().addScaledVector(cross, -z), D = r.clone().addScaledVector(cross, z * 0.8), n = V(0, 1, 0), k2 = C(dead ? '#a0814c' : '#a9b06a'); tri(A, B, D, n, [k2, k2, k2]); tri(B, r.clone().addScaledVector(cross, -z * 0.8), D, n, [k2, k2, k2]); }
    }
  }
  parts.push(leaves(pos, col, nor)); if (!far) for (let d = 0; d < 4; d++) { const a = d * 1.7 + roll(), x = head.x + Math.cos(a) * 0.42, z = head.z + Math.sin(a) * 0.42; for (let k = 0; k < 3; k++) { const g = paint(new THREE.IcosahedronGeometry(0.15 - k * 0.025, 0), k ? '#a8571f' : '#c97a2b'); g.setAttribute('aSkin', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).map((_, i) => (i % 3 === 2 ? -1 : 0)), 3)); parts.push(at(g, x, head.y - 0.3 - k * 0.19, z)); } }
  return join(parts);
}

/** a clump of reeds with radius 1. dry: broken, golden, sharp; tall in metres; blades: how many */
export function reedGeometry(seed, { dry = false, tall = 2.2, blades = 34, plumes = 5, leaf = 3, thick = 1 } = {}) {
  const roll = dice(seed * 31 + 7), pos = [], col = [], nor = [], low = C(dry ? '#8f6a2f' : '#4a5a2c'), mid = C(dry ? '#d0a24a' : '#7d9544'), tip = C(dry ? '#efcf85' : '#b9bd6a'), c0 = C('#fff'), c1 = C('#fff');
  const quad = (A, B, sx, sz, w0, w1, a, b, n) => { for (const [q, s, m] of [[A, -w0, a], [A, w0, a], [B, w1, b], [A, -w0, a], [B, w1, b], [B, -w1, b]]) { pos.push(q.x + sx * s, q.y, q.z + sz * s); col.push(m.r, m.g, m.b); nor.push(n.x, n.y, n.z); } };
  for (let i = 0; i < blades; i++) {
    const a = roll() * TAU, r = Math.sqrt(roll()) * 0.95, x = Math.cos(a) * r, z = Math.sin(a) * r, h = tall * (dry ? 0.35 + roll() * 0.55 : 0.62 + roll() * 0.42) * (1.06 - r * 0.2), lean = (dry ? 0.1 : 0.16) * (0.3 + r) + roll() * 0.06, f = roll() * TAU, b = a + (roll() - 0.5) * 1.6, w = (dry ? 0.034 : 0.027) * thick, at_ = (t) => V(x + Math.cos(b) * lean * t * t * h, h * t, z + Math.sin(b) * lean * t * t * h), n = V(Math.cos(a) * 0.5, 0.78, Math.sin(a) * 0.5).normalize(), steps = 2, sx = Math.cos(f), sz = Math.sin(f), tone = 0.82 + roll() * 0.36;
    for (let k = 0; k < steps; k++) { const t = k / steps, u = (k + 1) / steps; c0.copy(low).lerp(mid, t * 1.3).multiplyScalar(tone); c1.copy(low).lerp(mid, u * 1.3).lerp(tip, k ? 0.6 : 0).multiplyScalar(tone); quad(at_(t), at_(u), sx, sz, w * (1 - t * 0.4), w * (k === steps - 1 ? 0.25 : 1 - u * 0.4), c0, c1, n); }
    if (!dry) for (let k = 0; k < leaf; k++) { const t = 0.3 + (k * 0.6) / leaf + roll() * 0.1, A = at_(t), l = 0.42 + roll() * 0.4, d = roll() * TAU, B = A.clone().add(V(Math.cos(d) * l * 0.62, l * 0.62, Math.sin(d) * l * 0.62)), D = A.clone().add(V(Math.cos(d) * l * 1.15, l * 0.5, Math.sin(d) * l * 1.15)); c0.copy(mid).multiplyScalar(tone * 0.92); c1.copy(mid).lerp(tip, 0.35).multiplyScalar(tone * 1.06); quad(A, B, -Math.sin(d), Math.cos(d), 0.012, 0.036, c0, c1, n); quad(B, D, -Math.sin(d), Math.cos(d), 0.036, 0.003, c1, c1, n); }
    if (!dry && i < plumes) { const q = at_(0.97), p = C('#b59a72'), d = f; for (let k = 0; k < 5; k++) { const y = k * 0.1, B = V(q.x + Math.cos(d) * 0.05 * k, q.y + y, q.z + Math.sin(d) * 0.05 * k); c0.copy(p).multiplyScalar(0.8 + k * 0.08); quad(B, B.clone().add(V(Math.cos(d + k) * 0.12, 0.2, Math.sin(d + k) * 0.12)), Math.sin(d + k * 2), Math.cos(d + k * 2), 0.055, 0.012, c0, c0, V(0, 1, 0)); } }
  }
  return leaves(pos, col, nor);
}
/** low grass, a tuft of radius 0.5 */
export function tuftGeometry(seed, colour = ['#6d7a35', '#a3a653']) {
  const roll = dice(seed * 17 + 3), pos = [], col = [], nor = [], a0 = C(colour[0]), a1 = C(colour[1]); for (let i = 0; i < 20; i++) { const a = roll() * TAU, r = roll() * 0.4, h = 0.22 + roll() * 0.34, l = 0.12 + roll() * 0.22, w = 0.016 + roll() * 0.012, x = Math.cos(a) * r, z = Math.sin(a) * r, sx = -Math.sin(a) * w, sz = Math.cos(a) * w, k = 0.8 + roll() * 0.4; pos.push(x - sx, -0.05, z - sz, x + sx, -0.05, z + sz, x + Math.cos(a) * l, h, z + Math.sin(a) * l); for (const [c, m] of [[a0, 0.75], [a0, 0.75], [a1, 1]]) col.push(c.r * m * k, c.g * m * k, c.b * m * k); for (let j = 0; j < 3; j++) nor.push(Math.cos(a) * 0.3, 0.92, Math.sin(a) * 0.3); } return leaves(pos, col, nor);
}
/** a bush: tamarisk with pale tips or oleander in flower */
export function bushGeometry(seed, flower = null) {
  const roll = dice(seed * 53 + 11), pos = [], col = [], nor = [], low = C('#3f5429'), mid = C('#718a43'), top = C('#a6ad66'), pink = flower ? C(flower) : null;
  for (let i = 0; i < 150; i++) { const a = roll() * TAU, e = Math.acos(1 - roll() * 1.02), r = 0.62 + roll() * 0.42, x = Math.sin(e) * Math.cos(a) * r, y = Math.cos(e) * r * 1.05 + 0.12, z = Math.sin(e) * Math.sin(a) * r, l = 0.15 + roll() * 0.16, f = roll() * TAU, g = roll() * 1.2, n = V(x, y + 0.35, z).normalize(), c = low.clone().lerp(mid, clamp(y * 1.1)).lerp(top, clamp((y - 0.5) * 1.2) * roll()), q = pink && roll() < 0.13 && y > 0.3 ? pink : c; pos.push(x, y, z, x + Math.cos(f) * l * 0.4 + n.x * l * 0.5, y + Math.sin(g) * l + n.y * l * 0.5, z + Math.sin(f) * l * 0.4 + n.z * l * 0.5, x + Math.cos(f + 1.2) * l, y + 0.06, z + Math.sin(f + 1.2) * l); for (const m of [0.74, 1.05, 0.95]) col.push(q.r * m, q.g * m, q.b * m); for (let j = 0; j < 3; j++) nor.push(n.x, n.y, n.z); }
  return leaves(pos, col, nor);
}
/** leaves on the water of the marsh, with a flower now and then */
export function lilyGeometry(seed) { const roll = dice(seed * 7 + 5), parts = []; for (let i = 0; i < 7; i++) { const a = roll() * TAU, r = roll() * 0.95, s = 0.16 + roll() * 0.17, g = new THREE.CircleGeometry(s, 9, 0.35, TAU - 0.5); g.rotateX(-Math.PI / 2); g.rotateY(roll() * TAU); parts.push(at(skin(g, 'cloth', roll() < 0.3 ? '#8fae4e' : '#5f8a45', { size: 3 }), Math.cos(a) * r, 0.03 + i * 0.003, Math.sin(a) * r)); if (i < 2) for (let k = 0; k < 6; k++) { const b = (k / 6) * TAU; parts.push(at(skin(new THREE.ConeGeometry(0.03, 0.13, 4), 'cloth', k % 2 ? '#fbeef0' : '#f2b9c6', { size: 9 }), Math.cos(a) * r + Math.cos(b) * 0.05, 0.1, Math.sin(a) * r + Math.sin(b) * 0.05, Math.sin(b) * 0.7, 0, -Math.cos(b) * 0.7)); } } return join(parts); }

/** Many copies of a few shapes. Only what the eye can see now is handed to the graphics chip: chosen again whenever the raft has gone a little way. */
export class Scatter {
  /** places: [{ x, y (map), h (height of its foot), s (scale or [x, y, z]), r (turn), kind, ref, tilt }]; reach: how far they are shown; from: nothing nearer to the raft than this */
  constructor(group, shapes, material, places, { shadow = true, reach = 95, from = 0, order = 0, receive = false } = {}) {
    const o = new THREE.Object3D(); this.reach = reach; this.from = from; this.at = null; this.byRef = new Map();
    this.parts = shapes.map((g, k) => {
      const list = places.filter((p, i) => (p.kind ?? i) % shapes.length === k).map((p) => { o.position.set(p.x, p.h ?? 0, -p.y); o.rotation.set(p.tilt ?? 0, p.r ?? 0, 0); if (p.s?.length) o.scale.set(...p.s); else o.scale.setScalar(p.s ?? 1); o.updateMatrix(); const q = { x: p.x, y: p.y, gone: false, matrix: o.matrix.clone() }; if (p.ref !== undefined) this.byRef.set(p.ref, [...(this.byRef.get(p.ref) ?? []), q]); return q; });
      const m = new THREE.InstancedMesh(g, material, Math.max(1, list.length)); m.count = 0; m.castShadow = shadow; m.receiveShadow = receive; m.frustumCulled = false; m.renderOrder = order; group.add(m); return { m, list };
    });
  }
  /** the raft is at x, y and the eye looks along (c, s); fan: how much wider it sees with every metre */
  show(x, y, c, s, fan = 0.42) {
    if (this.at && Math.hypot(x - this.at[0], y - this.at[1]) < 3.5 && c * this.at[2] + s * this.at[3] > 0.996) return; this.at = [x, y, c, s]; const { reach, from } = this;
    for (const { m, list } of this.parts) { let n = 0; for (const p of list) { if (p.gone) continue; const dx = p.x - x, dy = p.y - y, a = dx * c + dy * s, b = Math.abs(dx * s - dy * c); if (a > -24 && a < reach && b < 9 + (a + 24) * fan && (from <= 0 || a > from)) m.setMatrixAt(n++, p.matrix); } m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
  }
  remove(ref) { for (const q of this.byRef.get(ref) ?? []) q.gone = true; this.at = null; }
  restore() { for (const l of this.byRef.values()) for (const q of l) q.gone = false; this.at = null; }
}
export { ball };
