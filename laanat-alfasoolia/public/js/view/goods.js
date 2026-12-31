// What the river brings along: handfuls of beans in little reed dishes, food on rafts of reeds with a coloured pennant, and the carp that
// the dog cannot resist.
import * as THREE from 'three';
import { clamp, dice } from '../../shared/river.js';
import { C, TAU, at, join, noise, pole, rope, skin, turned } from './shapes.js';
import { flag, plain } from './build.js';

/** the colour of every food: its pennant, its ring on the water, its sign on the screen */
export const INK = { lablabi: '#ffc233', bagilla: '#8fcf5e', radish: '#ff6b57', laban: '#fbf7ea' };

/** one bean, bent like a kidney, along x */
export function kidney(r = 0.1, long = 0.14, round = 8) { const g = new THREE.CapsuleGeometry(r, long, 3, round); g.rotateZ(Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + (p.getX(i) ** 2 * 1.9) / (r * 10 + long)); g.computeVertexNormals(); return g; }
/** what you see from far away and want: a heap of white beans */
export function heapShape() { const out = [], tone = ['#fbeccb', '#f3deb0', '#fff5df', '#ecd2a0']; for (let i = 0; i < 7; i++) { const a = i * 2.4, r = i ? 0.17 + (i % 2) * 0.05 : 0; out.push(at(plain(kidney(0.1, 0.13), tone[i % 4]), Math.cos(a) * r, 0.16 + (i ? (i % 3) * 0.035 : 0.13), Math.sin(a) * r, 0.3 * Math.sin(i), a * 1.7, 0.3 * Math.cos(i * 2))); } return join(out); }
export const dishShape = () => join([turned([[0, 0.02], [0.3, 0.03], [0.4, 0.11], [0.44, 0.2], [0.4, 0.2], [0.34, 0.11], [0, 0.08]], 'mat', '#c79a55', 18), skin(at(new THREE.TorusGeometry(0.42, 0.028, 5, 24), 0, 0.2, 0, Math.PI / 2), 'cloth', '#d0382a')]);

const bread = (x, y, z, turn, s = 1) => { const g = new THREE.SphereGeometry(1, 12, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = p.getX(i); p.setXYZ(i, k * 0.36, p.getY(i) * 0.085 * (1 + 0.25 * noise(k * 5 + 3, p.getZ(i) * 5)), p.getZ(i) * 0.15 * (1 - Math.abs(k) ** 1.6 * 0.75)); } g.computeVertexNormals(); return at(plain(g, (q) => C('#e2b26a').lerp(C('#b06a2c'), clamp(q.y * 9))), x, y, z, 0.25, turn, 0.1, s); };
function tray(colour) {
  const out = []; for (let i = -3; i <= 3; i++) out.push(at(skin(new THREE.CapsuleGeometry(0.105, 1.18 - Math.abs(i) * 0.1, 3, 7), 'thatch', i % 2 ? '#c9a45c' : '#b8924c'), 0, 0.03, i * 0.19, 0, 0, Math.PI / 2)); for (const x of [-0.42, 0.42]) out.push(skin(at(new THREE.CapsuleGeometry(0.035, 1.24, 2, 6), x, 0.14, 0, Math.PI / 2), 'cloth', '#8a5a34'));
  out.push(pole([-0.56, 0.05, -0.42], [-0.6, 1.95, -0.46], 0.026, 0.018, 'reed', '#c9a562', 5), flag([[-0.6, 1.93, -0.46], [0.18, 1.74, -0.4], [-0.6, 1.42, -0.45]], colour)); return out;
}
/** lablabi, broad beans, radishes, buttermilk: each on its own raft */
export function foodShape(kind) {
  const roll = dice(kind.length * 31 + 5), out = tray(INK[kind]);
  if (kind === 'lablabi') {
    out.push(turned([[0, 0.12], [0.2, 0.12], [0.36, 0.24], [0.45, 0.42], [0.47, 0.47], [0.42, 0.46], [0.33, 0.3], [0, 0.26]], 'adobe', '#b9643c', 22, 0.1, 0, 0), at(plain(new THREE.CircleGeometry(0.4, 20), '#c98a2c'), 0.1, 0.4, 0, -Math.PI / 2));
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.36 * Math.sqrt((i + 0.5) / 26); out.push(at(plain(new THREE.SphereGeometry(0.06, 7, 5), ['#efc979', '#e2b159', '#f6d998'][i % 3]), 0.1 + Math.cos(a) * r, 0.43 + 0.02 * roll(), Math.sin(a) * r)); }
    out.push(at(plain(new THREE.SphereGeometry(0.1, 10, 6, 0, TAU, 0, Math.PI / 2), '#f3d23a'), 0.3, 0.45, 0.16, 0.5, 0, 0.3), bread(-0.36, 0.24, 0.22, 0.6), bread(-0.32, 0.31, 0.05, 1.1, 0.95));
  } else if (kind === 'bagilla') {
    out.push(turned([[0, 0.13], [0.44, 0.13], [0.56, 0.2], [0.54, 0.22], [0.42, 0.17], [0, 0.17]], 'concrete', '#cfd4d4', 26, 0.05, 0, 0)); for (let i = 0; i < 6; i++) out.push(at(plain(new THREE.BoxGeometry(0.2, 0.07, 0.16), i % 2 ? '#d9a860' : '#c78f49'), 0.05 + Math.cos(i * 1.05) * 0.26, 0.2, Math.sin(i * 1.05) * 0.26, 0, i, 0.1));
    for (let i = 0; i < 22; i++) { const a = i * 2.4, r = 0.36 * Math.sqrt((i + 0.5) / 22); out.push(at(plain(new THREE.SphereGeometry(0.085, 8, 6), ['#8aa84a', '#a7bd62', '#77913c'][i % 3]), 0.05 + Math.cos(a) * r, 0.27 + 0.05 * (1 - r) + 0.02 * roll(), Math.sin(a) * r, 0, a, 0, [1.25, 0.6, 0.85])); }
    out.push(at(plain(new THREE.SphereGeometry(0.17, 12, 6), '#fdfaf1'), 0.05, 0.37, 0, 0, 0, 0, [1.2, 0.22, 1]), at(plain(new THREE.SphereGeometry(0.08, 10, 6), '#f2a31c'), 0.06, 0.4, 0, 0, 0, 0, [1, 0.6, 1]));
  } else if (kind === 'radish') {
    out.push(turned([[0, 0.12], [0.34, 0.12], [0.47, 0.34], [0.5, 0.36], [0.42, 0.34], [0, 0.22]], 'mat', '#b98a4c', 18, 0.05, 0, 0)); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 0.27 : 0, x = 0.05 + Math.cos(a) * r, z = Math.sin(a) * r, y = 0.36 + (i ? 0 : 0.1) + 0.03 * roll(); out.push(at(plain(new THREE.SphereGeometry(0.125, 11, 8), (q) => C('#d61f3c').lerp(C('#fff1ea'), clamp(-q.y * 14 - 0.55))), x, y, z, 0.6 * Math.cos(a), 0, 0.6 * Math.sin(a)));
      for (let k = 0; k < 3; k++) { const g = new THREE.SphereGeometry(0.16, 7, 5); out.push(at(plain(g, k % 2 ? '#5f9a3c' : '#7db04a'), x + Math.cos(a + k - 1) * 0.12, y + 0.2 + 0.04 * k, z + Math.sin(a + k - 1) * 0.12, 0, a + k, 0.9, [0.55, 1.15, 0.12])); } }
  } else {
    out.push(turned([[0, 0.12], [0.2, 0.12], [0.31, 0.3], [0.3, 0.52], [0.18, 0.72], [0.17, 0.82], [0.22, 0.88], [0.18, 0.87], [0.13, 0.78], [0, 0.72]], 'adobe', (p) => C(p.y > 0.44 && p.y < 0.52 ? '#2f7f86' : '#e8d9bf'), 20, 0.12, 0, -0.05), rope([[0.3, 0.75, -0.05], [0.5, 0.7, -0.05], [0.42, 0.42, -0.05]], 0.03, 'adobe', '#e8d9bf', { steps: 8 }), at(plain(new THREE.CircleGeometry(0.14, 14), '#fdfdf8'), 0.12, 0.8, -0.05, -Math.PI / 2));
    for (const [x, z] of [[-0.22, 0.25], [-0.34, -0.02]]) out.push(at(plain(new THREE.CylinderGeometry(0.1, 0.085, 0.28, 12), '#fbfaf4'), x, 0.28, z), at(plain(new THREE.CylinderGeometry(0.108, 0.108, 0.03, 12), '#dfe9e6'), x, 0.42, z)); out.push(at(plain(new THREE.SphereGeometry(0.05, 6, 4), '#6fa648'), -0.22, 0.44, 0.25, 0, 0, 0, [1.4, 0.3, 0.8]));
  }
  return join(out);
}
/** a carp of the river, as long as an arm. It looks along +z */
export function fishShape() {
  const g = new THREE.SphereGeometry(1, 20, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = Math.sqrt(Math.max(0, 1 - z * z)), body = (1 - Math.max(0, -z) ** 1.5 * 0.72) * (1 - Math.max(0, z - 0.55) * 0.5), up = p.getY(i) / Math.max(0.2, k), side = p.getX(i) / Math.max(0.2, k); p.setXYZ(i, side * k * 0.17 * body, up * k * (up > 0 ? 0.29 : 0.24) * body, z * 0.62); } g.computeVertexNormals();
  const out = [plain(g, (q) => { const scale = 0.5 + 0.5 * Math.sin(q.z * 46 + (Math.round(q.y * 20) % 2) * 3.1); return C('#e9d6a4').lerp(C('#8a7437'), clamp(q.y * 4 + 0.35)).multiplyScalar(0.84 + 0.26 * scale); })], fin = (pts, colour) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return plain(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false }), colour); };
  out.push(at(fin([[0, 0], [-0.34, 0.27], [-0.25, 0.02], [-0.33, -0.25]], '#c4733a'), 0, 0, -0.56, 0, -Math.PI / 2, 0), at(fin([[0.2, 0], [0.05, 0.17], [-0.24, 0.06], [-0.26, 0]], '#9a7f3c'), 0, 0.24, 0, 0, -Math.PI / 2, 0)); for (const s of [-1, 1]) out.push(at(fin([[0, 0], [-0.2, -0.13], [-0.03, -0.1]], '#d08345'), s * 0.13, -0.09, 0.22, 0, -Math.PI / 2, s * 0.8), at(plain(new THREE.SphereGeometry(0.036, 8, 6), '#f6ecd0'), s * 0.12, 0.06, 0.44), at(plain(new THREE.SphereGeometry(0.02, 6, 5), '#15120f'), s * 0.148, 0.065, 0.452)); return join(out);
}
