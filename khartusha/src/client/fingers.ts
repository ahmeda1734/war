// A hand with bones in it. The sculpted half-shut hand is bent from resting on the table (0) over reaching (1) to a fist around a bar (2), and at the wrist towards its own forearm.
import * as THREE from 'three';
import { JOINT, loosen } from './rig.ts';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const mix = (a: number, b: number, k: number) => a + (b - a) * k; const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Middle of the bar a shut hand holds, in the hand's own space. */
export const BAR = V(0, -0.010, 0.075);
// the joints of index, middle, ring, little finger and thumb, the same numbers as in tools/sculpt/keeper.mjs
const ring = (x: number, deg: number, r: number) => V(x, BAR.y + r * Math.cos((deg * Math.PI) / 180), BAR.z + r * Math.sin((deg * Math.PI) / 180));
const OPEN = [[[0.030, 0.052, 0.088], [0.040, 0.066, 0.132], [0.047, 0.044, 0.170], [0.049, 0.009, 0.186]], [[0.009, 0.056, 0.095], [0.012, 0.074, 0.145], [0.015, 0.050, 0.188], [0.016, 0.009, 0.206]], [[-0.012, 0.053, 0.091], [-0.018, 0.069, 0.138], [-0.022, 0.046, 0.178], [-0.024, 0.009, 0.195]], [[-0.031, 0.046, 0.082], [-0.045, 0.056, 0.117], [-0.054, 0.036, 0.146], [-0.058, 0.008, 0.158]], [[0.026, 0.040, 0.026], [0.052, 0.038, 0.060], [0.070, 0.026, 0.090], [0.078, 0.009, 0.112]]].map((f) => f.map((j) => V(...(j as [number, number, number]))));
const HALF = [[0.031, 0.036], [0.009, 0.011], [-0.013, -0.015], [-0.033, -0.040]].map(([a, b], i) => [ring(a!, 16 - i, 0.064 - i * 0.001), ring(mix(a!, b!, 0.4), 52 - i * 2, 0.074), ring(mix(a!, b!, 0.8), 88 - i * 3, 0.074), ring(b!, 116 - i * 4, 0.068)]); HALF.push([V(0.026, 0.037, 0.025), V(0.054, 0.024, 0.046), V(0.070, -0.004, 0.058), V(0.074, -0.030, 0.062)]);
const FIST = [[0.029, 0.030], [0.009, 0.010], [-0.012, -0.011], [-0.031, -0.029]].map(([a, b], i) => [ring(a!, 21 - i, 0.057 - i * 0.001), ring(mix(a!, b!, 0.4), 78 - i * 2, 0.0505), ring(mix(a!, b!, 0.8), 134 - i * 3, 0.0490), ring(b!, 184 - i * 5, 0.0480)]); FIST.push([V(0.026, 0.036, 0.024), ring(0.047, -52, 0.054), ring(0.050, -102, 0.050), ring(0.045, -142, 0.049)]);
const THICK = [[0.0108, 0.0094, 0.0084, 0.0066], [0.0112, 0.0096, 0.0086, 0.0066], [0.0106, 0.0092, 0.0082, 0.0064], [0.0094, 0.0080, 0.0072, 0.0058], [0.0150, 0.0115, 0.0096, 0.0072]];
interface Bent { at: THREE.Vector3; dir: THREE.Vector3[]; len: number[] }
const POSE: Bent[][] = [OPEN, HALF, FIST].map((p) => p.map((j) => { const d = [0, 1, 2].map((i) => j[i + 1]!.clone().sub(j[i]!)); return { at: j[0]!, len: d.map((x) => x.length()), dir: d.map((x) => x.normalize()) }; }));
/** A thumb stretched out along the bar, past the other fingers: it pushes. */
const PUSH: Bent = (() => { const j = [V(0.026, 0.036, 0.024), V(0.056, 0.022, 0.042), V(0.087, -0.006, 0.056), V(0.112, -0.030, 0.067)], d = [0, 1, 2].map((i) => j[i + 1]!.clone().sub(j[i]!)); return { at: j[0]!, len: d.map((x) => x.length()), dir: d.map((x) => x.normalize()) }; })();
const X = V(1), t1 = V(), t2 = V(), M = new THREE.Matrix4();
/** The turn of one finger bone: along `d`, hinged around `h`. */
const facing = (d: THREE.Vector3, h: THREE.Vector3, q: THREE.Quaternion) => { t1.copy(h).addScaledVector(d, -h.dot(d)).normalize(); return q.setFromRotationMatrix(M.makeBasis(t1, t2.copy(d).cross(t1), d)); };
const hinge = (f: number, dir: THREE.Vector3[], out: THREE.Vector3) => (f < 4 ? out.copy(X) : out.copy(dir[0]!).cross(dir[2]!).normalize());
const BONES = 17; // 0 the palm, 1 the wrist, then three for each finger

/** Which bone moves which part of the skin. */
function bound(m: THREE.Mesh): THREE.BufferGeometry {
  const g = loosen(m), p = g.attributes.position!; const I = new Uint16Array(p.count * 4), W = new Float32Array(p.count * 4), v = V(), d = V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const w = new Float32Array(BONES); const wrist = smooth(0.014, -0.036, v.z); let best = 9, F = 0, S = 0, T = 0;
    for (let f = 0; f < 5; f++) for (let s = 0; s < 3; s++) { const j = HALF[f]!, a = j[s]!, l = POSE[1]![f]!.len[s]!, dir = POSE[1]![f]!.dir[s]!; const along = d.copy(v).sub(a).dot(dir), t = Math.min(1, Math.max(s ? 0 : -1, along / l)); const r = v.distanceTo(d.copy(a).addScaledVector(dir, Math.max(0, t) * l)) - mix(THICK[f]![s]!, THICK[f]![s + 1]!, Math.max(0, t)); if (r < best - 1e-5) { best = r; F = f; S = s; T = along; } }
    // the palm has the last word where a finger grows out of it
    const palm = (Math.hypot((v.x + 0.001) / 0.043, (v.y - 0.046) / 0.0205, (v.z - 0.052) / 0.056) - 1) * 0.0205; const own = F < 4 ? smooth(-0.013, 0.011, S ? 1 : T) * smooth(0.013, 0.004, best) : smooth(-0.004, 0.026, S ? 1 : T) * smooth(-0.006, 0.004, palm - best) * smooth(0.014, 0.004, best);
    const l = POSE[1]![F]!.len[S]!; const near = 0.0105; const up = S < 2 ? 0.5 * smooth(l - near, l, T) : 0, down = S > 0 ? 0.5 * smooth(near, 0, T) : 0; const o = 2 + F * 3; w[o + S] = own * (1 - up - down); if (up) w[o + S + 1] = own * up; if (down) w[o + S - 1]! += own * down; w[1] = (1 - own) * wrist; w[0] = (1 - own) * (1 - wrist);
    const top = [...w.keys()].sort((a, b) => w[b]! - w[a]!).slice(0, 4); const sum = top.reduce((s, k) => s + w[k]!, 0); top.forEach((k, n) => { I[i * 4 + n] = k; W[i * 4 + n] = w[k]! / sum; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); return g;
}
let shared: THREE.BufferGeometry | null = null; let inverses: THREE.Matrix4[] = [];
export class Fingers {
  readonly root = new THREE.Group(); readonly skin: THREE.SkinnedMesh; private readonly bones: THREE.Bone[]; private readonly was = new Float32Array(5).fill(-1); private readonly dir = [V(), V(), V()]; private readonly h = V();
  /** `side`: 1 is a left hand, the mirror of the one that was sculpted */
  constructor(half: THREE.Mesh, material: THREE.Material, private readonly side: 1 | -1) {
    const bones = this.bones = Array.from({ length: BONES }, () => new THREE.Bone()); if (!shared) { shared = bound(half); const q = new THREE.Quaternion(), one = V(1, 1, 1); inverses = bones.map((_, i) => { if (i < 2) return new THREE.Matrix4().makeTranslation(i ? JOINT.clone().negate() : V()); const f = Math.floor((i - 2) / 3), s = (i - 2) % 3, b = POSE[1]![f]!; return new THREE.Matrix4().compose(HALF[f]![s]!, facing(b.dir[s]!, hinge(f, b.dir, this.h), q), one).invert(); }); }
    bones[1]!.position.copy(JOINT); this.root.scale.x = -side; this.skin = new THREE.SkinnedMesh(shared, material); this.skin.frustumCulled = false; this.skin.castShadow = this.skin.receiveShadow = true; this.root.add(...bones, this.skin); this.skin.bind(new THREE.Skeleton(bones, inverses), new THREE.Matrix4());
  }
  private pushed = 0;
  /** `curl`: one number for each finger. `push`: how far the thumb is stretched out instead of shut. */
  bend(curl: ArrayLike<number>, push = 0) {
    for (let f = 0; f < 5; f++) { const c = Math.min(2.3, Math.max(-0.2, curl[f]!)); if (Math.abs(c - this.was[f]!) < 1e-4 && (f < 4 || push === this.pushed)) continue; this.was[f] = c; const out = f < 4 ? 0 : (this.pushed = push); const i = c < 1 ? 0 : 1, k = c - i, a = POSE[i]![f]!, b = POSE[i + 1]![f]!; const at = t2.clone().lerpVectors(a.at, b.at, k); if (out) at.lerp(PUSH.at, out);
      for (let s = 0; s < 3; s++) { this.dir[s]!.lerpVectors(a.dir[s]!, b.dir[s]!, k); if (out) this.dir[s]!.lerp(PUSH.dir[s]!, out); this.dir[s]!.normalize(); } hinge(f, this.dir, this.h);
      for (let s = 0; s < 3; s++) { const o = this.bones[2 + f * 3 + s]!, l = mix(mix(a.len[s]!, b.len[s]!, k), PUSH.len[s]!, out); o.position.copy(at); facing(this.dir[s]!, this.h, o.quaternion); o.scale.z = l / POSE[1]![f]!.len[s]!; at.addScaledVector(this.dir[s]!, l); } }
  }
  /** The wrist: `to` is the way to the elbow as this hand sees it. */
  flex(to: THREE.Vector3) { const d = t1.set(to.x * -this.side, to.y, to.z).normalize(); const a = Math.acos(Math.min(1, Math.max(-1, -d.z))); const axis = t2.set(0, 0, -1).cross(d); if (axis.lengthSq() < 1e-8) { this.bones[1]!.quaternion.identity(); return; } this.bones[1]!.quaternion.setFromAxisAngle(axis.normalize(), Math.min(1.35, a)); }
}
