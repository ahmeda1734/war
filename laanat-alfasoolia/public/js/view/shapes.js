// Tools for building shapes out of numbers. Every corner knows its colour and its matter (clay, brick, planks, rust ...), so a whole
// village can be one mesh with one material. The pictures of the matters are in public/img/matter.webp, see matter.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const C = (h) => new THREE.Color(h), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
/** the order of tools/textures.py */
export const LAYERS = ['earth', 'crack', 'grass', 'cliff', 'rock', 'block', 'brick', 'rubble', 'adobe', 'plank', 'bark', 'thatch', 'reed', 'mat', 'rust', 'sheet', 'concrete', 'cloth'];
/** how many metres one picture covers */
export const SIZE = { earth: 3, crack: 4, grass: 2.6, cliff: 9, rock: 4, block: 3.4, brick: 1.9, rubble: 3, adobe: 3.6, plank: 2.4, bark: 1.4, thatch: 2, reed: 1.8, mat: 2.6, rust: 2.6, sheet: 2.2, concrete: 4, cloth: 1.2 };

/** gives every corner a colour: a fixed one or fn(position, normal) */
export function paint(g, fn) { const p = g.attributes.position, m = g.attributes.normal, c = new Float32Array(p.count * 3), a = V(), b = V(), flat = typeof fn === 'function' ? null : C(fn); for (let i = 0; i < p.count; i++) { const q = flat ?? fn(a.fromBufferAttribute(p, i), b.fromBufferAttribute(m, i)); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
/** colour and matter. `turn` lays the picture the other way, `own` = [times round, times along] uses the shape's own unwrapping (trunks, poles, tubes) */
export function skin(shape, kind, colour, { size = SIZE[kind] ?? 1, turn = false, own = null } = {}) {
  const g = paint(shape.index ? shape.toNonIndexed() : shape, colour), p = g.attributes.position, uv = g.attributes.uv, layer = LAYERS.indexOf(kind), out = new Float32Array(p.count * 3), a = V(), b = V(), c = V(), n = V();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.copy(b).sub(a).cross(c.sub(a)); const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    for (let k = i; k < i + 3; k++) { let u, v; if (own && uv) { u = uv.getX(k) * own[0]; v = uv.getY(k) * own[1]; } else { a.fromBufferAttribute(p, k); if (y >= x && y >= z) { u = a.x; v = a.z; } else if (x > z) { u = a.z; v = a.y; } else { u = a.x; v = a.y; } u /= size; v /= size; } out.set(turn ? [v, u, layer] : [u, v, layer], k * 3); }
  }
  g.setAttribute('aSkin', new THREE.BufferAttribute(out, 3)); return g;
}
/** one mesh out of many; what only some of them know is dropped */
export function join(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g)), want = ['position', 'normal', 'color', 'aSkin'].filter((k) => flat.every((g) => g.attributes[k]));
  for (const g of flat) for (const k of Object.keys(g.attributes)) if (!want.includes(k)) g.deleteAttribute(k); return flat.length === 1 ? flat[0] : mergeGeometries(flat);
}
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
/** moves, turns and scales a part, and gives it back */
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(m4.compose(V(x, y, z), q4.setFromEuler(e4.set(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : V(...s)));
export const box = (w, h, d, colour, ...where) => at(paint(new THREE.BoxGeometry(w, h, d), colour), ...where);

/** a block of some matter. where: x, y (its middle), z, turns, scale */
export const slab = (w, h, d, kind, colour, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, how = {}) => at(skin(new THREE.BoxGeometry(w, h, d, how.cut?.[0] ?? 1, how.cut?.[1] ?? 1, how.cut?.[2] ?? 1), kind, colour, how), x, y, z, rx, ry, rz);
/** a pole from one point to another */
export function pole(from, to, r0, r1, kind, colour, sides = 7) { const a = V(...from), b = V(...to), l = a.distanceTo(b), g = skin(new THREE.CylinderGeometry(r1, r0, l, sides, 1), kind, colour, { own: [Math.max(1, Math.round((TAU * r0) / (SIZE[kind] ?? 1))), l / (SIZE[kind] ?? 1)] }); g.applyQuaternion(q4.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); return at(g, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); }
/** something round from a list of [radius, height] */
export const turned = (list, kind, colour, sides = 14, ...where) => at(skin(new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), sides), kind, colour, { own: [3, 2] }), ...where);
export const ball = (r, kind, colour, x, y, z, s = 1, fine = 8) => at(skin(new THREE.SphereGeometry(r, fine, Math.max(4, fine - 3)), kind, colour), x, y, z, 0, 0, 0, s);
/** a rope or a pipe that hangs along points */
export const rope = (points, r, kind, colour, { sides = 5, steps = points.length * 3 } = {}) => skin(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), steps, r, sides), kind, colour, { own: [1, steps] });
/** the corners move by noise, so that nothing looks bought: `by` metres */
export function worn(g, by, roll) { const p = g.attributes.position, seen = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; let q = seen.get(k); if (!q) seen.set(k, (q = [(roll() - 0.5) * by, (roll() - 0.5) * by, (roll() - 0.5) * by])); p.setXYZ(i, p.getX(i) + q[0], p.getY(i) + q[1], p.getZ(i) + q[2]); } g.computeVertexNormals(); return g; }
/** a colour that gets darker towards the ground and is never quite the same */
export const aged = (colour, low = '#5b4a38', from = 0, to = 1.6, amount = 0.45) => { const a = C(colour), b = C(low), c = C(); return (p) => c.copy(a).lerp(b, amount * Math.max(0, 1 - Math.max(0, p.y - from) / (to - from))).multiplyScalar(0.94 + 0.1 * Math.sin(p.x * 3.1 + p.z * 2.3 + p.y * 1.7)); };

/** soft noise that is the same everywhere, 0..1 */
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }
export const rough = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7.3, y * 2.1 - 3.1) * 0.3 + noise(x * 4.3 - 1.7, y * 4.3 + 9.2) * 0.15;

/** collects shapes along the river and makes one mesh for every stretch, so that what is out of sight is not drawn */
export class Stock {
  constructor(step = 52) { this.step = step; this.bins = new Map(); }
  add(s, ...list) { const k = Math.floor(s / this.step); let b = this.bins.get(k); if (!b) this.bins.set(k, (b = [])); for (const g of list.flat(3)) if (g) b.push(g); return this; }
  build(group, material, { cast = true, receive = true } = {}) { for (const list of this.bins.values()) { const m = new THREE.Mesh(join(list), material); m.geometry.computeBoundingSphere(); m.castShadow = cast; m.receiveShadow = receive; group.add(m); } this.bins.clear(); }
}
