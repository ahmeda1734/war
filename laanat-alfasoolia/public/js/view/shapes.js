// Small tools for building shapes out of numbers: colour by corner, many parts into one mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const C = (h) => new THREE.Color(h), V = (x, y, z) => new THREE.Vector3(x, y, z);
/** gives every corner a colour: a fixed one or fn(position, normal) */
export function paint(g, fn) { const n = g.index ? g : g, p = n.attributes.position, m = n.attributes.normal, c = new Float32Array(p.count * 3), a = V(), b = V(), flat = typeof fn === 'function' ? null : C(fn); for (let i = 0; i < p.count; i++) { const q = flat ?? fn(a.fromBufferAttribute(p, i), b.fromBufferAttribute(m, i)); c.set([q.r, q.g, q.b], i * 3); } n.setAttribute('color', new THREE.BufferAttribute(c, 3)); return n; }
/** one mesh out of many; pictures and extra corners are dropped */
export function join(list) { return mergeGeometries(list.map((g) => { const f = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(f.attributes)) if (!['position', 'normal', 'color'].includes(k)) f.deleteAttribute(k); return f; })); }
/** moves, turns and scales a part, and gives it back */
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : V(...s))); return g; };
export const box = (w, h, d, colour, ...where) => at(paint(new THREE.BoxGeometry(w, h, d), colour), ...where);

/** where the river ends at the feast: a shallow bay, x → y */
export function landing(river, chapter) { const m = river.middle(chapter.length + 9), h = river.half(chapter.length + 9); return (x) => { const k = Math.min(1.5, Math.abs(x - m) / h); return chapter.length + 9.4 - 2.6 * k * k + Math.sin(x * 1.3) * 0.22; }; }
