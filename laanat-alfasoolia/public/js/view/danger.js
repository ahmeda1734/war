// What kills, in one language that needs no reading: black iron points with red ends on something painted red and white. Rows of spikes on the banks, bundles of
// stakes, palm trunks full of nails, the carpenter's saws, and whatever comes after you from behind. Where it bites is in shared/.
import * as THREE from 'three';
import { clamp, dice, mix } from '../../shared/river.js';
import { C, TAU, aged, at, ball, join, noise, pole, rope, skin, slab, turned } from './shapes.js';
import { patch, plain } from './build.js';

const RED = '#c4241a', CREAM = '#f3ead6', BASE = C('#2a2f34'), MID = C('#4b5359'), TIP = C('#ff3d22');
/** an iron point from `a` to `b`: nearly black, so that it stands out from any water, and red where it bites */
export function point(a, b, r = 0.1, sides = 5) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), c = C(), g = skin(new THREE.ConeGeometry(r, l, sides, 3, true), 'rust', (p) => (p.y / l > 0.4 ? c.copy(TIP) : c.copy(BASE).lerp(MID, clamp(p.y / l + 0.6))), { own: [1, 1] });
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); const m = A.lerp(B, 0.5); return at(g, m.x, m.y, m.z);
}
/** a row of spikes along a bank. land: whoever puts things down (land.js); reach: how far they stick out */
export function thornRow(land, { from, to, side }, reach, roll) {
  const { river } = land, half = (s) => river.half(s), n = Math.max(1, Math.round((to - from) / 1.5)), step = (to - from) / n;
  for (let i = 0; i < n; i++) { const s = from + (i + 0.5) * step, bend = 1 - river.get(river.B, s) * side * half(s); land.stand(s, side * (half(s) - 0.02), 0, [slab(0.3, 0.42, step * Math.max(0.8, bend) * 1.02, 'plank', i % 2 ? CREAM : RED, 0, 0.55, 0), ...(i % 2 ? [] : [pole([side * 0.1, -1.4, 0], [side * 0.16, 1.05, 0], 0.13, 0.11, 'bark', '#4a3527', 6)])], { h: 0 }); }
  const m = Math.round((to - from) / 0.62); for (let i = 0; i <= m; i++) { const s = from + (i / m) * (to - from), j = (roll() - 0.5) * 0.22, low = i % 2 === 0; land.stand(s, side * (half(s) - 0.02), 0, [point([0, low ? 0.42 : 0.68, 0], [-side * (reach + 0.1) * (low ? 1 : 0.84), low ? 0.24 : 0.92, j], 0.17)], { h: 0 }); }
}
/** sharpened stakes, tied into a bundle */
export function stakeBundle(roll) {
  const out = []; for (let i = 0; i < 6; i++) { const a = (i / 5) * TAU + roll() * 0.3, r = i === 5 ? 0 : 0.17, lean = i === 5 ? 0.04 : 0.36, h = (i === 5 ? 1.75 : 1.15) + roll() * 0.3, x = Math.cos(a), z = Math.sin(a), up = [x * (r + lean), h, z * (r + lean)]; out.push(pole([x * r * 0.6, -1.3, z * r * 0.6], up, 0.13, 0.115, 'bark', '#6a4a30', 6), point(up, [x * (r + lean * 1.42), h + 0.55, z * (r + lean * 1.42)], 0.13)); }
  out.push(at(skin(new THREE.TorusGeometry(0.31, 0.075, 6, 12), 'cloth', RED), 0, 0.42, 0, Math.PI / 2), at(skin(new THREE.TorusGeometry(0.36, 0.06, 6, 12), 'cloth', CREAM), 0, 0.62, 0, Math.PI / 2)); return out;
}
/** a palm trunk that stands in the river, full of nails as long as a hand */
export function burrTrunk(roll, r = 0.72) {
  const tall = 1.75 + roll() * 0.4, out = [turned([[0.44, -1.6], [0.47, 0], [0.42, tall * 0.5], [0.46, tall], [0, tall + 0.03]], 'bark', (p) => C(p.y > tall - 0.02 ? '#d9ad72' : '#9a7650'), 10)]; for (const [y, c] of [[0.36, RED], [0.98, CREAM], [tall - 0.16, RED]]) out.push(at(skin(new THREE.CylinderGeometry(0.485, 0.485, 0.2, 12, 1, true), 'sheet', c), 0, y, 0));
  for (let k = 0; k < 4; k++) { const y = 0.12 + k * 0.42, n = 9; for (let i = 0; i < n; i++) { const a = ((i + (k % 2) * 0.5) / n) * TAU, l = r + 0.24 + roll() * 0.1; out.push(point([Math.cos(a) * 0.4, y, Math.sin(a) * 0.4], [Math.cos(a) * l, y + 0.12, Math.sin(a) * l], 0.11)); } }
  for (let i = 0; i < 5; i++) { const a = i * 1.26; out.push(point([Math.cos(a) * 0.24, tall, Math.sin(a) * 0.24], [Math.cos(a) * 0.42, tall + 0.5, Math.sin(a) * 0.42], 0.075)); } return out;
}
/** the blade: a disc with teeth, drawn around its axle, flat to z */
export function sawBlade(r = 1.28) {
  const s = new THREE.Shape(), n = 20; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = ((i + 0.72) / n) * TAU, p = [Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8], q = [Math.cos(b) * r, Math.sin(b) * r]; if (i) s.lineTo(...p); else s.moveTo(...p); s.lineTo(...q); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }); g.translate(0, 0, -0.035); const out = [skin(g, 'sheet', (p) => { const k = Math.hypot(p.x, p.y) / r; return C(k > 0.78 ? '#f6faf8' : '#aeb8b6'); })];
  for (const z of [-1, 1]) { out.push(at(skin(new THREE.CircleGeometry(r * 0.56, 24), 'sheet', RED), 0, 0, z * 0.045, 0, z < 0 ? Math.PI : 0), at(skin(new THREE.CircleGeometry(r * 0.3, 18), 'sheet', CREAM), 0, 0, z * 0.055, 0, z < 0 ? Math.PI : 0)); for (let i = 0; i < 3; i++) out.push(slab(0.09, r * 0.5, 0.02, 'sheet', CREAM, Math.sin(i * 2.1) * r * 0.42, Math.cos(i * 2.1) * r * 0.42, z * 0.058, 0, 0, -i * 2.1)); } out.push(at(skin(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 9), 'rust', '#2f2c2a'), 0, 0, 0, Math.PI / 2)); return join(out);
}
/** the rail on which it slides: a beam under the water's skin from bank to bank, red where the blade can be */
export function sawRail(half, reach) {
  const out = [slab(half * 2 + 1.4, 0.3, 0.62, 'plank', '#6b4a2f', 0, -0.13, 0), slab(reach * 2, 0.05, 0.16, 'rust', '#1f1b19', 0, 0.045, 0)]; for (const z of [-0.2, 0.2]) for (let i = 0; i < 9; i++) out.push(slab((reach * 2) / 9, 0.05, 0.13, 'sheet', i % 2 ? CREAM : RED, -reach + ((i + 0.5) * reach * 2) / 9, 0.04, z));
  for (const e of [-1, 1]) out.push(slab(0.5, 2.3, 0.8, 'bark', aged('#7a5a3c', '#33291f', 0, 1, 0.8), e * (half + 0.45), 0.1, 0), slab(0.62, 0.22, 0.92, 'sheet', RED, e * (half + 0.45), 1.25, 0)); return out;
}
/** the carpenter's yard: a roof on posts, planks, logs that wait. Its open side looks towards +z */
export function millYard(roll) {
  const out = []; for (const [x, z] of [[-2, -1.6], [2, -1.6], [-2, 1.6], [2, 1.6]]) out.push(pole([x, -0.5, z], [x, z > 0 ? 2.5 : 3.1, z], 0.1, 0.08, 'bark', '#7c5e42', 6)); out.push(slab(4.9, 0.09, 4, 'sheet', '#a9b3b0', 0, 2.86, 0, 0.18, 0, 0), slab(4.9, 0.3, 0.06, 'sheet', '#2f8d86', 0, 2.42, 2.0));
  for (let i = 0; i < 9; i++) out.push(at(skin(new THREE.CylinderGeometry(0.2, 0.22, 3.4, 8), 'bark', (p) => C(Math.abs(p.y) > 1.69 ? '#d7ae78' : '#6b4f38')), -1.1 + (i % 4) * 0.45 + (i > 3 ? 0.22 : 0) + (i > 6 ? 0.22 : 0), 0.22 + (i > 3 ? 0.38 : 0) + (i > 6 ? 0.38 : 0), -0.4 + (roll() - 0.5) * 0.2, Math.PI / 2)); for (let i = 0; i < 6; i++) out.push(slab(0.32, 0.07, 3, 'plank', i % 2 ? '#d9b27c' : '#c79a62', 1.35 + (i % 2) * 0.1, 0.15 + i * 0.1, 0, 0, (roll() - 0.5) * 0.1, 0, { turn: true })); return out;
}
/** masgouf: carp on sticks around a fire of apricot wood. glow gets what shines */
export function masgouf(glow) {
  const out = [turned([[1.05, -0.4], [1.12, 0.32], [0.98, 0.42], [0.86, 0.3], [0.8, 0], [0, 0]], 'adobe', aged('#b98d62', '#4f3a2b', -0.1, 0.5, 0.7), 18)]; for (let i = 0; i < 5; i++) { const a = i * 1.257; out.push(pole([Math.cos(a) * 0.62, 0.05, Math.sin(a) * 0.62], [-Math.cos(a) * 0.12, 0.5, -Math.sin(a) * 0.12], 0.09, 0.07, 'bark', '#2d211a', 6)); }
  glow.push(at(plain(new THREE.CircleGeometry(0.82, 16), '#ff7a26'), 0, 0.1, 0, -Math.PI / 2)); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; glow.push(at(plain(new THREE.SphereGeometry(0.13, 6, 5), i % 2 ? '#ffb347' : '#ff5a1c'), Math.cos(a) * 0.42, 0.16, Math.sin(a) * 0.42)); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26, x = Math.cos(a), z = Math.sin(a), g = new THREE.SphereGeometry(0.44, 10, 7); g.scale(0.82, 1.15, 0.13); out.push(at(skin(g, 'cloth', (p) => C(Math.abs(p.x) < 0.05 ? '#8a4a20' : '#d98a3a').multiplyScalar(0.85 + 0.3 * noise(p.x * 9, p.y * 9))), x * 1.42, 0.92, z * 1.42, 0, Math.PI / 2 - a, 0), at(skin(new THREE.ConeGeometry(0.2, 0.3, 4), 'cloth', '#a8612a'), x * 1.42, 0.38, z * 1.42, 0, Math.PI / 2 - a, 0, [1, 1, 0.3]), pole([x * 1.5, -0.3, z * 1.5], [x * 1.46, 1.5, z * 1.46], 0.035, 0.03, 'bark', '#4a3527', 4)); } return out;
}

// ---- what comes from behind ------------------------------------------------------------------------------------------
/** its drum of iron points, as wide as the river lets it be. It turns around x */
export function hunterDrum(wide, kind) {
  const out = [at(skin(new THREE.CylinderGeometry(0.72, 0.72, wide * 2, 16, 1), 'rust', RED), 0, 0, 0, 0, 0, Math.PI / 2)], n = Math.round(wide * 2 / 0.72); for (let i = 0; i <= n; i += 3) out.push(at(skin(new THREE.CylinderGeometry(0.76, 0.76, 0.2, 16, 1, true), 'sheet', CREAM), mix(-wide, wide, i / n), 0, 0, 0, 0, Math.PI / 2));
  for (let i = 0; i <= n; i++) { const x = mix(-wide + 0.2, wide - 0.2, i / n); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + i * 0.42; out.push(point([x, Math.cos(a) * 0.6, Math.sin(a) * 0.6], [x, Math.cos(a) * 1.42, Math.sin(a) * 1.42], 0.15)); } }
  if (kind === 'cutter') for (let k = 0; k < 5; k++) { const a = ((k + 0.5) / 5) * TAU; out.push(slab(wide * 2, 0.07, 0.34, 'sheet', '#dfe6e3', 0, Math.cos(a) * 1.18, Math.sin(a) * 1.18, a, 0, 0)); } return join(out);
}
/** the machine that pushes the drum: hull, cabin, a funnel, two lamps that look at you. It comes along -z */
export function hunterBody(wide, kind, glow) {
  const reeds = kind === 'cutter', main = reeds ? '#4f7f4a' : '#dc9a22', w = Math.min(wide * 1.5, 9), out = [slab(w, 1.1, 5.2, 'rust', aged(main, '#4a3428', -0.4, 0.8, 0.8), 0, 0.32, 4.2), slab(w + 0.2, 0.18, 5.4, 'rust', '#3d3935', 0, 0.86, 4.2), slab(2.7, 1.75, 2.1, 'rust', aged(main, '#6a4a2a', 1, 2.4, 0.4), -0.6, 1.8, 4.6), slab(3.1, 0.16, 2.6, 'sheet', '#cfd6d2', -0.6, 2.74, 4.5), patch(2.2, 0.8, 0.06, '#14201f', -0.6, 2.12, 3.52), pole([w * 0.3, 0.8, 5.2], [w * 0.3, 3.5, 5.2], 0.2, 0.16, 'rust', '#3a3432', 9), slab(1.7, 1.0, 1.7, 'rust', '#6f7572', w * 0.28, 1.35, 4.6)];
  for (const s of [-1, 1]) { out.push(pole([s * wide * 0.98, 0.72, 0], [s * w * 0.46, 1.15, 3.2], 0.2, 0.24, 'rust', RED, 7), at(skin(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 14), 'rust', '#3d3935'), s * wide, 0.72, 0, 0, 0, Math.PI / 2), at(skin(new THREE.CylinderGeometry(0.27, 0.2, 0.24, 12), 'rust', '#3d3935'), s * w * 0.36, 1.35, 1.75, Math.PI / 2)); glow.push(at(plain(new THREE.CircleGeometry(0.23, 14), '#fff0b8'), s * w * 0.36, 1.35, 1.62, 0, Math.PI, 0)); for (let i = 0; i < 4; i++) out.push(slab(0.36, 0.4, 0.03, 'sheet', i % 2 ? '#1f1b19' : CREAM, s * (0.7 + i * 0.7), 0.55, 1.58, 0, 0, s * 0.4)); }
  if (reeds) for (let i = 0; i < 9; i++) out.push(at(skin(new THREE.CylinderGeometry(0.22, 0.26, 2.6, 8), 'thatch', '#cda85c'), -w * 0.3 + (i % 5) * 0.5, 1.15 + (i > 4 ? 0.4 : 0), 6.1, Math.PI / 2 - 0.1, 0, (i % 3) * 0.08)); return join(out);
}
/** a wall of water with half a village in it */
export function floodWall(half) {
  const roll = dice(11), n = 34, prof = [[2.6, -0.5], [1.7, 0.5], [0.9, 1.5], [0.1, 2.3], [-0.7, 2.75], [-1.35, 2.7], [-1.55, 2.25], [-1.15, 1.75], [-0.75, 1.1], [-0.75, 0.4], [-1.0, -0.6]], pos = [], idx = [], m = prof.length - 1, w = half + 0.7; for (let i = 0; i <= n; i++) { const x = mix(-w, w, i / n), k = 0.78 + 0.5 * noise(i * 0.42, 3.1), f = (noise(i * 0.31, 8.2) - 0.5) * 1.5; prof.forEach(([z, y], j) => pos.push(x, y * (y > 0 ? k : 1), z + f + (noise(i * 0.9, j * 1.7) - 0.5) * 0.4)); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const deep = C('#2f8f86'), foam = C('#f7fffb'), c = C(), out = [skin(g, 'cloth', (p) => c.copy(deep).lerp(foam, clamp((p.y - 0.9) * 0.62 + (noise(p.x * 1.7, p.y * 2.6 + p.z) - 0.42) * 1.5)))];
  for (let i = 0; i < 13; i++) { const x = mix(-w + 0.6, w - 0.6, (i + roll()) / 13), y = 0.5 + roll() * 1.7, a = (roll() - 0.5) * 1.3, l = 0.9 + roll() * 0.9, dir = [Math.sin(a) * l, 0.15 + roll() * 0.5, -Math.cos(a) * l]; out.push(pole([x - dir[0], y - dir[1], -0.6 - dir[2]], [x + dir[0], y + dir[1], -1.3 + dir[2]], 0.13, 0.1, 'bark', '#6a4a30', 6), point([x + dir[0], y + dir[1], -1.3 + dir[2]], [x + dir[0] * 1.6, y + dir[1] * 1.5, -1.3 + dir[2] * 1.55], 0.13)); }
  out.push(at(join([slab(1.6, 2, 0.12, 'plank', '#2f8d86', 0, 0, 0), slab(1.8, 0.14, 0.2, 'plank', '#7b5a3c', 0, 0.9, 0)]), -w * 0.42, 1.7, -1.2, 0.4, 0.2, 0.5), at(join([turned([[0, -0.6], [0.4, -0.6], [0.48, 0], [0.4, 0.6], [0, 0.6]], 'plank', '#94704b', 12)]), w * 0.36, 1.9, -1.3, 0.5, 0, 0.9)); return join(out);
}
/** a piece of the ring after the bang, drawn around its own middle */
export function shred(tone) { const g = new THREE.TorusGeometry(1.5, 0.46, 7, 5, 0.62, 0); g.rotateZ(-0.31); g.translate(-1.5, 0, 0); g.rotateX(-Math.PI / 2); return skin(g, 'cloth', (p) => C(p.y > 0.24 ? tone : '#24262a')); }
