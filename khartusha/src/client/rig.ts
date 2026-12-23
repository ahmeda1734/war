// Bones for a sculpted figure: hips, a back that leans, and two arms that reach for a point by themselves.
import * as THREE from 'three';

const { min, max } = Math; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Joints of the left arm as sculpted (the right one is its mirror), and the hip the back leans from. */
export const S = V(0.235, 1.205, -0.02), E = V(0.39, 0.93, 0.13), W = V(0.215, 0.835, 0.50), HIP = V(0, 0.66, -0.02);
const smooth = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const UP = E.clone().sub(S), FO = W.clone().sub(E); const L1 = UP.length(), L2 = FO.length(); const UN = UP.clone().normalize(), FN = FO.clone().normalize(); const BEND = UN.clone().add(FN).normalize();
const seg = (p: THREE.Vector3, a: THREE.Vector3, d: THREE.Vector3, l: number, r0: number, r1: number) => { const t = min(1, max(0, p.clone().sub(a).dot(d) / l)); return p.distanceTo(a.clone().addScaledVector(d, t * l)) - (r0 + (r1 - r0) * t); };
export const REST_POS = V(0.2, 0.772, 0.555), REST_TURN = 0.28;

/** How much each bone moves this point: [hip, back, upper arm, forearm]. */
function pull(p: THREE.Vector3, cloth: boolean): [number, number, number, number] {
  const q = V(Math.abs(p.x), p.y, p.z); const back = smooth(0.66, 0.92, q.y); const d = min(seg(q, S, UN, L1, 0.088, 0.078), seg(q, E, FN, L2, 0.078, 0.070)); const along = q.clone().sub(S).dot(UN) / L1; const low = smooth(-0.04, 0.05, q.clone().sub(E).dot(BEND));
  const a = (cloth ? smooth(0.075, 0.018, d) : smooth(0.026, 0.0, d)) * max(smooth(0.0, 0.42, along), low); const f = a * low; return [(1 - a) * (1 - back), (1 - a) * back, a - f, f];
}
/** A mesh as saved is squeezed into whole numbers; bones need it in metres. */
export function loosen(m: THREE.Mesh): THREE.BufferGeometry {
  m.updateMatrix(); const g = m.geometry.clone(); const p = g.attributes.position!, n = g.attributes.normal!; const P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3); const v = V(); const nm = new THREE.Matrix3().getNormalMatrix(m.matrix);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix).toArray(P, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
const skins = new Map<string, THREE.BufferGeometry>();
function skinned(m: THREE.Mesh, id: string, cloth: boolean): THREE.BufferGeometry {
  let g = skins.get(id); if (g) return g; g = loosen(m); const p = g.attributes.position!; const I = new Uint16Array(p.count * 4), K = new Float32Array(p.count * 4); const v = V();
  for (let i = 0; i < p.count; i++) { const k = pull(v.fromBufferAttribute(p, i), cloth); const o = v.x < 0 ? 4 : 2; I.set([0, 1, o, o + 1], i * 4); K.set(k, i * 4); }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(K, 4)); skins.set(id, g); return g;
}
export interface Rig { root: THREE.Group; /** moves with the back; children keep the coordinates they were sculpted in */ up: THREE.Group; back: THREE.Bone; wear(m: THREE.Mesh, id: string, cloth?: boolean): THREE.SkinnedMesh; reach(side: 1 | -1, wrist: THREE.Vector3, hand?: THREE.Quaternion): THREE.Vector3 | null }
const Y = V(0, 1, 0);
/** The turn that puts z along `d` and x along the part of `n` that is square to it. */
const frame = (q: THREE.Quaternion, d: THREE.Vector3, n: THREE.Vector3) => { const x = n.clone().addScaledVector(d, -n.dot(d)).normalize(); return q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d.clone().cross(x), d)); };
export function rig(): Rig {
  const root = new THREE.Group(), hip = new THREE.Bone(), back = new THREE.Bone(), up = new THREE.Group(); root.add(hip); hip.add(back); back.position.copy(HIP); up.position.copy(HIP).negate(); back.add(up);
  const arms = [1, -1].map((s) => { const m = V(s, 1, 1); const a = new THREE.Bone(), b = new THREE.Bone(); a.position.copy(S).multiply(m).sub(HIP); b.position.copy(UP).multiply(m); back.add(a); a.add(b); const un = UN.clone().multiply(m), fn = FN.clone().multiply(m), nn = un.clone().cross(fn).normalize(); return { a, b, m, un, fn, nn, last: nn.clone(), roll: 0, i1: frame(new THREE.Quaternion(), un, nn).invert(), i2: frame(new THREE.Quaternion(), fn, nn).invert() }; });
  root.updateMatrixWorld(true); const skeleton = new THREE.Skeleton([hip, back, arms[0]!.a, arms[0]!.b, arms[1]!.a, arms[1]!.b]); const one = new THREE.Matrix4();
  const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  return { root, up, back,
    wear(m, id, cloth = false) { const o = new THREE.SkinnedMesh(skinned(m, id, cloth), m.material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); o.bind(skeleton, one); return o; },
    /** Bends one arm so that its cuff arrives at `wrist` (in the figure's own space). The elbow keeps out and down. Answers how far the hand has to hold back when the arm is too short. */
    reach(side, wrist, hand) {
      const arm = arms[side > 0 ? 0 : 1]!; back.updateMatrix(); const t = wrist.clone().applyMatrix4(back.matrix.clone().invert()).sub(arm.a.position); const far = t.length(); const d = min(L1 + L2 - 0.004, max(0.16, far)); const n = t.normalize();
      const cos = (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d); const h = L1 * cos, w = Math.sqrt(max(0, L1 * L1 - h * h)); const pole = V(side * 0.75, -0.8, -0.25); pole.addScaledVector(n, -pole.dot(n)).normalize();
      const elbow = n.clone().multiplyScalar(h).addScaledVector(pole, w); const e = elbow.clone().normalize(), f = n.clone().multiplyScalar(d).sub(elbow).normalize();
      // the elbow is a hinge: both halves keep its axis, so a sleeve never rolls over and shows its underside
      const hinge = e.clone().cross(f); if (hinge.lengthSq() < 1e-6) hinge.copy(arm.nn); hinge.normalize(); if (hinge.dot(arm.last) < 0 && far > L1 + L2 - 0.01) hinge.negate(); arm.last.copy(hinge);
      frame(q1, e, hinge).multiply(arm.i1); frame(q2, f, hinge).multiply(arm.i2);
      if (hand) { const u0 = Y.clone().applyQuaternion(q2).addScaledVector(f, -Y.clone().applyQuaternion(q2).dot(f)).normalize(); const y = Y.clone().applyQuaternion(hand).applyQuaternion(back.quaternion.clone().invert()); const u1 = y.addScaledVector(f, -y.dot(f)); if (u1.lengthSq() > 0.04) { u1.normalize(); const a = Math.atan2(f.dot(u0.clone().cross(u1)), u0.dot(u1)); arm.roll += (max(-1.3, min(1.3, a * 0.55)) - arm.roll) * 0.2; } } else arm.roll *= 0.8;
      q2.premultiply(new THREE.Quaternion().setFromAxisAngle(f, arm.roll)); arm.a.quaternion.copy(q1); arm.b.quaternion.copy(q1).invert().multiply(q2); arm.b.scale.setScalar(1);
      const over = far - L1 - L2; if (over <= 0) return null; arm.b.scale.z = 1 + min(over, 0.03) / L2;
      // out of reach: the hand stays at the end of its sleeve
      return over > 0.03 ? n.clone().multiplyScalar(0.03 - over).applyQuaternion(back.quaternion) : null;
    } };
}
