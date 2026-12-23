// Bones for a sculpted figure: hips, a back that leans, shoulders that give, and two arms that reach for a point by themselves, in sleeves that hang from the wrist.
import * as THREE from 'three';
import { Follow } from './glide.ts';

const { min, max } = Math; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const Y = V(0, 1, 0);
export const REST_POS = V(0.2, 0.772, 0.555), REST_TURN = 0.28;
/** Where a hand turns on its forearm, in its own space. */
export const JOINT = V(0, 0.0445, -0.010);
/** Joints of the left arm as sculpted (the right one is its mirror): shoulder, elbow, middle of the cuff, wrist; and the hip the back leans from. */
export const S = V(0.235, 1.205, -0.02), E = V(0.39, 0.93, 0.13), W = V(0.215, 0.835, 0.50), HIP = V(0, 0.66, -0.02); const WR = JOINT.clone().applyAxisAngle(Y, -REST_TURN).add(REST_POS);
const smooth = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const UP = E.clone().sub(S), FO = WR.clone().sub(E), SL = W.clone().sub(E); const L1 = UP.length(), L2 = FO.length(), LS = SL.length(); const UN = UP.clone().normalize(), FN = FO.clone().normalize(), SN = SL.clone().normalize(); const BEND = UN.clone().add(SN).normalize();
/** Where an elbow wants to be, seen from the line between shoulder and wrist. */
const POLE = (() => { const n = WR.clone().sub(S).normalize(); return UP.clone().addScaledVector(n, -UP.dot(n)).normalize(); })();
const seg = (p: THREE.Vector3, a: THREE.Vector3, d: THREE.Vector3, l: number, r0: number, r1: number) => { const t = min(1, max(0, p.clone().sub(a).dot(d) / l)); return p.distanceTo(a.clone().addScaledVector(d, t * l)) - (r0 + (r1 - r0) * t); };

/** How far a point is outside the trunk of the coat (which is an oval at every height). */
const beside = (q: THREE.Vector3) => { const h = min(1, max(0, (q.y - 0.75) / 0.45)), z = q.z + 0.035 - 0.045 * h, k = Math.hypot(q.x / 0.225, z / (0.210 - 0.035 * h)); return k > 1 ? Math.hypot(q.x, z) * (1 - 1 / k) : 0; };
/** How much each bone moves this point: hip, back, upper arm, forearm, cuff. A fold of a sleeve goes with the arm however wide it stands out: what counts is whether the arm or the trunk is nearer. */
function pull(p: THREE.Vector3, cloth: boolean): [number, number, number, number, number] {
  const q = V(Math.abs(p.x), p.y, p.z); const back = smooth(0.66, 0.92, q.y); const d = min(seg(q, S, UN, L1, 0.088, 0.078), seg(q, E, SN, LS, 0.078, 0.070)); const along = q.clone().sub(S).dot(UN) / L1; const low = smooth(-0.04, 0.05, q.clone().sub(E).dot(BEND));
  const o = cloth ? 0 : beside(q), a = (cloth ? smooth(0.075, 0.018, d) : smooth(0.30, 0.62, o / (o + max(0, d) + 1e-6)) * smooth(0.70, 0.75, q.y)) * max(smooth(0.0, 0.42, along), low); const f = a * low, c = f * smooth(0.25, 0.98, q.clone().sub(E).dot(SN) / LS); return [(1 - a) * (1 - back), (1 - a) * back, a - f, f - c, c];
}
/** Which bones move this point, the strongest first, and how much. */
export function binding(v: THREE.Vector3, cloth: boolean): [number, number][] { const k = pull(v, cloth), o = v.x < 0 ? 5 : 2; const w = ([[0, k[0]], [1, k[1]], [o, k[2]], [o + 1, k[3]], [o + 2, k[4]]] as [number, number][]).sort((a, b) => b[1] - a[1]).slice(0, 4), sum = w.reduce((s, x) => s + x[1], 0); return w.map(([b, x]) => [b, x / sum]); }
/** A mesh as saved is squeezed into whole numbers; bones need it in metres. */
export function loosen(m: THREE.Mesh): THREE.BufferGeometry {
  m.updateMatrix(); const g = m.geometry.clone(); const p = g.attributes.position!, n = g.attributes.normal!; const P = new Float32Array(p.count * 3), N = new Float32Array(p.count * 3); const v = V(); const nm = new THREE.Matrix3().getNormalMatrix(m.matrix);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix).toArray(P, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, i * 3); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}
const skins = new Map<string, THREE.BufferGeometry>();
/** A mesh with its bones written into it. Made once for everybody who wears the same thing. */
export function skinned(m: THREE.Mesh, id: string): THREE.BufferGeometry {
  let g = skins.get(id); if (g) return g; g = loosen(m); const p = g.attributes.position!, N = p.count, v = V(); const I = new Uint16Array(N * 4), K = new Float32Array(N * 4);
  // points that lie in the same place are one; what a bone holds fades out over the cloth instead of ending at a thread
  const same = new Int32Array(N), seen = new Map<string, number>(); for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i); const k = `${Math.round(v.x * 2e4)},${Math.round(v.y * 2e4)},${Math.round(v.z * 2e4)}`; same[i] = seen.get(k) ?? i; if (same[i] === i) seen.set(k, i); }
  let w = new Float32Array(N * 8); for (let i = 0; i < N; i++) if (same[i] === i) for (const [b, x] of binding(v.fromBufferAttribute(p, i), false)) w[i * 8 + b]! += x;
  const at = (i: number) => same[g!.index ? g!.index.getX(i) : i]!, links = (g.index ?? p).count; for (let round = 0; round < 5; round++) { const s = w.slice(), n = new Float32Array(N).fill(1); for (let t = 0; t < links; t += 3) for (let e = 0; e < 3; e++) { const a = at(t + e), b = at(t + ((e + 1) % 3)); for (let j = 0; j < 8; j++) { s[a * 8 + j]! += w[b * 8 + j]!; s[b * 8 + j]! += w[a * 8 + j]!; } n[a]!++; n[b]!++; } for (let i = 0; i < N; i++) for (let j = 0; j < 8; j++) s[i * 8 + j]! /= n[i]!; w = s; }
  for (let i = 0; i < N; i++) { const o = same[i]! * 8, best = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => w[o + b]! - w[o + a]!).slice(0, 4), sum = best.reduce((s, b) => s + w[o + b]!, 0); best.forEach((b, n) => { I[i * 4 + n] = b; K[i * 4 + n] = w[o + b]! / sum; }); }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(K, 4)); skins.set(id, g); return g;
}
export interface Rig {
  root: THREE.Group; /** moves with the back; children keep the coordinates they were sculpted in */ up: THREE.Group; back: THREE.Bone; skeleton: THREE.Skeleton; /** height of the table where somebody's sleeves may lie on it */ floor: number; /** how far a shoulder may draw back from its own hand (nobody sees yours) */ shy: number; /** how much longer an arm may get before its hand has to stay behind */ long: number;
  wear(m: THREE.Mesh, id: string): THREE.SkinnedMesh; /** where an elbow is, in the figure's own space */ elbow(side: 1 | -1): THREE.Vector3; reach(side: 1 | -1, wrist: THREE.Vector3, hand: THREE.Quaternion, dt: number): THREE.Vector3 | null;
}
/** The turn that puts z along `d` and x along the part of `n` that is square to it. */
const frame = (q: THREE.Quaternion, d: THREE.Vector3, n: THREE.Vector3) => { const x = n.clone().addScaledVector(d, -n.dot(d)).normalize(); return q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d.clone().cross(x), d)); };
/** How deep a point (seen from the hip) is in the chest: 0 is its skin, 1 the spine. */
const inside = (p: THREE.Vector3) => { const y = p.y + HIP.y; return y < 0.70 || y > 1.27 ? 0 : max(0, 1 - Math.hypot(p.x / 0.205, (p.z + HIP.z - 0.010) / 0.155)); };
const round = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const SLACK = 0.05, OPEN = 0.024; // how early a stretched arm slows down; how far the wrist can be from the middle of its cuff
export function rig(): Rig {
  const root = new THREE.Group(), hip = new THREE.Bone(), back = new THREE.Bone(), up = new THREE.Group(); root.add(hip); hip.add(back); back.position.copy(HIP); up.position.copy(HIP).negate(); back.add(up);
  const arms = [1, -1].map((s) => {
    const m = V(s, 1, 1), of = (v: THREE.Vector3) => v.clone().multiply(m); const a = new THREE.Bone(), b = new THREE.Bone(), c = new THREE.Bone(); const s0 = of(S).sub(HIP), un = of(UN), fn = of(FN), sl = of(SL); a.position.copy(s0); b.position.copy(of(UP)); c.position.copy(sl); back.add(a); a.add(b); b.add(c); const nn = un.clone().cross(fn).normalize();
    return { a, b, c, s0, un, fn, sl, pole: of(POLE), i1: frame(new THREE.Quaternion(), un, nn).invert(), i2: frame(new THREE.Quaternion(), fn, nn).invert(), swing: new Follow(), roll: new Follow(), turned: 0, bent: V(), was: V(), elbow: of(E), cuff: { x: V(), v: V(), at: V(), on: false } };
  });
  root.updateMatrixWorld(true); const bones = [hip, back, ...arms.flatMap((r) => [r.a, r.b, r.c])]; const skeleton = new THREE.Skeleton(bones); const one = new THREE.Matrix4(), inv = new THREE.Matrix4(), bq = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), rq = new THREE.Quaternion();
  const self: Rig = { root, up, back, skeleton, floor: -9, shy: 0.06, long: 1.05, elbow: (side) => arms[side > 0 ? 0 : 1]!.elbow,
    wear(m, id) { const o = new THREE.SkinnedMesh(skinned(m, id), m.material); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; root.add(o); o.bind(skeleton, one); return o; },
    /** Bends one arm so that its wrist arrives at a point (in the figure's own space). Answers how far the hand has to hold back when the arm is too short. */
    reach(side, wrist, hand, dt) {
      const r = arms[side > 0 ? 0 : 1]!; back.updateMatrix(); inv.copy(back.matrix).invert(); bq.copy(back.quaternion).invert(); const goal = wrist.clone().applyMatrix4(inv); const way = goal.clone().sub(r.s0);
      // the shoulder goes with it and draws back from a hand that comes close, and an arm that is nearly straight gives a little instead of snapping
      const jump = r.was.distanceToSquared(goal) > 0.06; r.was.copy(goal); const sh = r.s0.clone().addScaledVector(way.clone().normalize(), smooth(0.60, 0.86, way.length()) * 0.065); { const x = goal.x - sh.x, y = goal.y - sh.y, q = 0.1156 - x * x - y * y, need = q > 0 ? Math.sqrt(q) - goal.z + sh.z : 0; if (need > 0) sh.z -= self.shy * Math.tanh((need * need) / (need + 0.05) / self.shy); } const t = goal.sub(sh), far = t.length(), n = t.normalize(); const L = L1 + L2; const d = far > L - SLACK ? L - SLACK * Math.exp(-(far - L + SLACK) / SLACK) : max(0.2, far), give = min(self.long, max(1, far / d)), l2 = L2 * (1 + (give - 1) * (self.long > 1.1 ? 0.3 : 1)), l1 = L * give - l2, len = d * give; // yours grows above the elbow, where you do not see it
      const h = (l1 * l1 + len * len - l2 * l2) / (2 * len), w = Math.sqrt(max(0, l1 * l1 - h * h));
      // the elbow turns round that line as far as the wrist would otherwise have to break
      const p0 = r.pole.clone().addScaledVector(n, -r.pole.dot(n)); if (p0.lengthSq() < 0.03) p0.addScaledVector(V(side, 0, 0), 0.3); p0.normalize(); const p1 = n.clone().cross(p0), hz = V(0, 0, 1).applyQuaternion(hand).applyQuaternion(bq); const pole = V(), el = V(), f = V(); const at = (s: number) => { pole.copy(p0).multiplyScalar(Math.cos(s)).addScaledVector(p1, Math.sin(s)); el.copy(n).multiplyScalar(h).addScaledVector(pole, w); f.copy(n).multiplyScalar(len).sub(el).normalize(); };
      const deep = (s: number) => { at(s); el.add(sh); const a = inside(el); return a + inside(el.addScaledVector(f, l2 * 0.4)); };
      let best = 0, cost = 1e9; for (let i = -8; i <= 8; i++) { const s = i * 0.2, d = deep(s), b = max(0, Math.acos(min(1, max(-1, f.dot(hz)))) - 0.55), c = b * b + s * s * 0.24 + d * d * 60; if (c < cost) { cost = c; best = s; } }
      // it stays where it is when that place turns over all at once (a hand passing close by the shoulder), and then goes there round the outside
      const sw = r.swing; if (jump) { sw.x = best; sw.v = 0; } else if (r.bent.lengthSq() > 0) { const slip = round(Math.atan2(r.bent.dot(p1), r.bent.dot(p0)) - sw.x), may = 5 * dt; if (Math.abs(slip) > may) sw.x += slip - Math.sign(slip) * may; if (Math.abs(sw.x - best) > 1.5) { const other = sw.x - Math.sign(sw.x - best) * Math.PI * 2, way = (x: number) => [0.25, 0.5, 0.75].reduce((c, k) => c + deep(x + (best - x) * k), Math.abs(x - best) * 0.12); if (way(other) < way(sw.x)) sw.x = other; } }
      at(sw.step(dt, best, 9)); r.bent.copy(pole);
      const hinge = pole.clone().cross(n); frame(q1, el.clone().normalize(), hinge).multiply(r.i1); frame(q2, f, hinge).multiply(r.i2);
      // how far the hand is turned over: 0 palm down, then thumb up, then palm up, and never the other way round
      const u0 = Y.clone().applyQuaternion(q2); u0.addScaledVector(f, -u0.dot(f)).normalize(); const y = Y.clone().applyQuaternion(hand).applyQuaternion(bq); y.addScaledVector(f, -y.dot(f));
      if (y.lengthSq() > 0.02) { y.normalize(); let a = -side * Math.atan2(f.dot(u0.clone().cross(y)), u0.dot(y)); a += Math.PI * 2 * Math.round((r.turned - a) / (Math.PI * 2)); if (a > 4.9) a -= Math.PI * 2; if (a < -2.2) a += Math.PI * 2; r.turned = a; } const roll = r.roll.step(dt, 1.05 * Math.tanh((r.turned * 0.42) / 1.05), 13);
      r.a.position.copy(sh); r.a.quaternion.copy(q1); r.b.position.copy(r.un).multiplyScalar(l1); r.b.quaternion.copy(q1).invert().multiply(q2); const elbow = r.elbow.copy(sh).add(el).applyMatrix4(back.matrix);
      // the cuff hangs on the wrist by its own weight, slides down a raised arm, and lags behind a quick one
      const fig = f.clone().applyQuaternion(back.quaternion), k = r.cuff, mid = elbow.clone().addScaledVector(fig, LS + l2 - L2); root.matrixWorld.decompose(el, rq, pole); const A = mid.applyMatrix4(root.matrixWorld), F = fig.applyQuaternion(rq);
      if (!k.on || A.distanceToSquared(k.at) > 0.09) { k.on = true; k.at.copy(A); k.x.copy(A); k.v.set(0, 0, 0); }
      if (dt > 0) { const steps = min(8, Math.ceil(dt * 120)), s = dt / steps, va = A.clone().sub(k.at).divideScalar(dt); const rel = V(), rv = V(); for (let i = 1; i <= steps; i++) { const o = k.at.clone().lerp(A, i / steps); rel.copy(k.x).sub(o); rv.copy(k.v).sub(va); const along = rel.dot(F), va2 = rv.dot(F); k.v.addScaledVector(rel, -230 * s).addScaledVector(rv, -15 * s).addScaledVector(F, (60 * along + 5 * va2) * s); k.v.y -= 9.8 * s; k.x.addScaledVector(k.v, s);
          rel.copy(k.x).sub(o); let q = rel.dot(F); rel.addScaledVector(F, -q); const out = rel.length(); if (out > OPEN) { const u = rel.clone().divideScalar(out), s2 = k.v.dot(u) - va.dot(u); if (s2 > 0) k.v.addScaledVector(u, -s2); rel.multiplyScalar(OPEN / out); } q = min(0.012, max(-0.050, q)); k.x.copy(o).add(rel).addScaledVector(F, q); const low = self.floor + 0.066; if (k.x.y < low) { k.x.y = min(low, o.y + OPEN); if (k.v.y < 0) k.v.y = 0; } } k.at.copy(A); }
      const off = k.x.clone().sub(A).applyQuaternion(rq.multiply(back.quaternion).multiply(q2).invert()); r.c.position.copy(r.sl).addScaledVector(r.fn, l2 - L2).add(off); r.c.quaternion.setFromAxisAngle(r.fn, -side * roll);
      const miss = far - len; return miss > 0.0005 ? n.clone().multiplyScalar(-miss).applyQuaternion(back.quaternion) : null;
    } };
  return self;
}
