// The sheet over a head and shoulders, alive. A coarse net of it hangs by its own weight, swings, and slides over the arms; the fine sheet keeps every fold it was given and goes where the net goes.
// With both arms at rest the net lets itself be led back, and the sheet lies exactly as it was sculpted.
import * as THREE from 'three';
import { E, S, W, binding, loosen, type Rig } from './rig.ts';

const { min, max, exp, hypot } = Math; const smooth = (a: number, b: number, x: number) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const NU = 32, NV = 21, N = NU * NV; /** from knot to knot in the flat sheet, metres */ const CU = 1.5 / (NU - 1), CV = 0.972 / (NV - 1);
const STEP = 1 / 120, ROUNDS = 4, NONE = -9;
/** Both sleeves as round sticks: which bones their ends are, and how thick they are there. */
const STICKS = [[2, 3, 0.088, 0.078], [3, 4, 0.078, 0.070], [5, 6, 0.088, 0.078], [6, 7, 0.078, 0.070]] as const;
const ENDS = [null, null, S, E, W, S, E, W].map((v, i) => (v ? [i > 4 ? -v.x : v.x, v.y, v.z] : [0, 0, 0]) as [number, number, number]);

interface Net {
  geo: THREE.BufferGeometry; /** the knots as sculpted */ at: Float32Array; bone: Uint8Array; share: Float32Array; /** 1: sewn to the body, 0: hangs free */ held: Float32Array; /** 1: over the left arm, 0: over the right one */ side: Float32Array;
  a: Uint16Array; b: Uint16Array; long: Float32Array; most: Float32Array; stiff: Float32Array; /** from here on they are the threads themselves, before that only what keeps it smooth */ thread: number;
  /** the coat right under a knot: a place, which way it faces, and how near the knot may come */ under: Float32Array; face: Float32Array; ubone: Uint8Array; ushare: Float32Array; gap: Float32Array; /** the same for each stick */ near: Float32Array; /** and how deep in the chest it may be, 1 is its skin */ deep: Float32Array;
}
/** The picture of the net as the graphics card reads it: straight lines between the knots, and nothing beyond the last one. */
function look(net: Float32Array, x: number, y: number, out: number[]) { const u = min(NU - 1, max(0, x)), v = min(NV - 1, max(0, y)), i = min(NU - 2, Math.floor(u)), j = min(NV - 2, Math.floor(v)), f = u - i, g = v - j, o = (j * NU + i) * 3; for (let k = 0; k < 3; k++) out[k] = (net[o + k]! * (1 - f) + net[o + 3 + k]! * f) * (1 - g) + (net[o + NU * 3 + k]! * (1 - f) + net[o + NU * 3 + 3 + k]! * f) * g; return out; }
const curve = (f: number) => [(1 - f) ** 3 / 6, (4 - 6 * f * f + 3 * f ** 3) / 6, (1 + 3 * f + 3 * f * f - 3 * f ** 3) / 6, f ** 3 / 6];
const cross = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!], dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;

/** The chest as a stack of flat rings: half as wide, half as deep, and how far forward each one sits. */
const LOW = 0.60, RING = 0.06, RINGS = 14; const chest = new Float32Array(RINGS * 3);
const ring = (x: number, y: number, z: number) => { const f = (y - LOW) / RING; if (f < 0 || f >= RINGS - 1) return 9; const i = Math.floor(f), t = f - i, at = (k: number) => chest[i * 3 + k]! * (1 - t) + chest[i * 3 + 3 + k]! * t, a = at(0), b = at(1); return a < 0.02 || b < 0.02 ? 9 : hypot(x / a, (z - at(2)) / b); };
const middle = (y: number) => { const f = min(RINGS - 1.001, max(0, (y - LOW) / RING)), i = Math.floor(f); return chest[i * 3 + 2]! * (1 - f + i) + chest[i * 3 + 5]! * (f - i); };
let made: Net | null = null;
function weave(cloth: THREE.Mesh, coat: THREE.BufferGeometry): Net {
  const geo = loosen(cloth), P = geo.attributes.position!.array, UV = geo.attributes.uv!, ix = geo.index!.array; const at = new Float32Array(N * 3), best = new Float32Array(N).fill(NONE);
  // where every knot lies in the sculpted sheet
  for (let t = 0; t < ix.length; t += 3) {
    const v = [ix[t]!, ix[t + 1]!, ix[t + 2]!], x = v.map((k) => UV.getX(k) * (NU - 1)), y = v.map((k) => UV.getY(k) * (NV - 1)); const d = (x[1]! - x[0]!) * (y[2]! - y[0]!) - (x[2]! - x[0]!) * (y[1]! - y[0]!); if (Math.abs(d) < 1e-9) continue;
    for (let j = max(0, Math.floor(min(...y))); j <= min(NV - 1, Math.ceil(max(...y))); j++) for (let i = max(0, Math.floor(min(...x))); i <= min(NU - 1, Math.ceil(max(...x))); i++) { const p = ((i - x[0]!) * (y[2]! - y[0]!) - (x[2]! - x[0]!) * (j - y[0]!)) / d, q = ((x[1]! - x[0]!) * (j - y[0]!) - (i - x[0]!) * (y[1]! - y[0]!)) / d, m = min(p, q, 1 - p - q), n = j * NU + i; if (m > best[n]!) { best[n] = m; for (let k = 0; k < 3; k++) at[n * 3 + k] = P[v[0]! * 3 + k]! * (1 - p - q) + P[v[1]! * 3 + k]! * p + P[v[2]! * 3 + k]! * q; } }
  }
  const bone = new Uint8Array(N * 4), share = new Float32Array(N * 4), held = new Float32Array(N), side = new Float32Array(N), under = new Float32Array(N * 3), face = new Float32Array(N * 3), ubone = new Uint8Array(N * 4), ushare = new Float32Array(N * 4), gap = new Float32Array(N).fill(NONE), near = new Float32Array(N * 4), deep = new Float32Array(N); const v = new THREE.Vector3();
  const cp = coat.attributes.position!.array, cn = coat.attributes.normal!.array, cb = coat.attributes.skinIndex!.array, cs = coat.attributes.skinWeight!.array; const trunk: number[] = []; for (let i = 0; i < cp.length / 3; i++) { let s = 0; for (let k = 0; k < 4; k++) if (cb[i * 4 + k]! < 2) s += cs[i * 4 + k]!; if (s > 0.6) trunk.push(i); }
  for (let r = 0; r < RINGS; r++) { let a = 0, lo = 9, hi = NONE; for (const c of trunk) { if (Math.abs(cp[c * 3 + 1]! - LOW - r * RING) > RING * 0.6) continue; const x = Math.abs(cp[c * 3]!), z = cp[c * 3 + 2]!; if (x < 0.2) a = max(a, x); if (x < 0.09) { lo = min(lo, z); hi = max(hi, z); } } chest.set(hi > lo ? [min(a, 0.19) * 1.04, (hi - lo) / 2 * 1.02, (hi + lo) / 2] : [0, 0, 0], r * 3); }
  for (let i = 0; i < N; i++) {
    const o = i * 3; v.fromArray(at, o); binding(v, true).forEach(([b, w], k) => { bone[i * 4 + k] = b; share[i * 4 + k] = w; }); held[i] = smooth(1.17, 1.33, v.y); side[i] = smooth(-0.06, 0.06, v.x);
    let w = 0, far = 1e9; for (const c of trunk) { const d = (cp[c * 3]! - v.x) ** 2 + (cp[c * 3 + 1]! - v.y) ** 2 + (cp[c * 3 + 2]! - v.z) ** 2; if (d < far) { far = d; w = c; } }
    for (let k = 0; k < 3; k++) { under[o + k] = cp[w * 3 + k]!; face[o + k] = cn[w * 3 + k]!; } for (let k = 0; k < 4; k++) { ubone[i * 4 + k] = cb[w * 4 + k]!; ushare[i * 4 + k] = cs[w * 4 + k]!; }
    const up = (v.x - under[o]!) * face[o]! + (v.y - under[o + 1]!) * face[o + 1]! + (v.z - under[o + 2]!) * face[o + 2]!; if (far < 0.13 ** 2 && up > 0) gap[i] = min(up * 0.92, 0.024); deep[i] = min(1, ring(v.x, v.y, v.z) * 0.98);
    STICKS.forEach(([a, b, r0, r1], s) => { const A = ENDS[a]!, B = ENDS[b]!, d = [0, 1, 2].map((k) => B[k]! - A[k]!), q = [v.x - A[0], v.y - A[1], v.z - A[2]], t = min(1, max(0, dot(q, d) / dot(d, d))); near[i * 4 + s] = min((hypot(...q.map((x, k) => x - d[k]! * t)) - r0 - (r1 - r0) * t) * 0.92, 0.022); });
  }
  const A: number[] = [], B: number[] = [], long: number[] = [], most: number[] = [], stiff: number[] = []; const tie = (i: number, j: number, p: number, q: number, k: number) => { if (i + p < 0 || i + p >= NU || j + q >= NV) return; const a = j * NU + i, b = (j + q) * NU + i + p; if (held[a]! > 0.999 && held[b]! > 0.999) return; const l = hypot(at[a * 3]! - at[b * 3]!, at[a * 3 + 1]! - at[b * 3 + 1]!, at[a * 3 + 2]! - at[b * 3 + 2]!); A.push(a); B.push(b); long.push(l); most.push(max(l, hypot(p * CU, q * CV) * 1.02)); stiff.push(k); };
  let thread = 0; for (const [p, q, k] of [[2, 0, 0.18], [0, 2, 0.18], [1, 1, 0.40], [-1, 1, 0.40], [1, 0, 0.30], [0, 1, 0.30]] as const) { if (p === 1 && !q) thread = A.length; for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) tie(i, j, p, q, k); }
  // what each point of the fine sheet is to the net: beside it, and above it
  const n = P.length / 3, U = new Float32Array(n * 3), V = new Float32Array(n * 3), IN = new Float32Array(n * 3), t0 = [0, 0, 0], t1 = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const x = UV.getX(i) * (NU - 1), y = UV.getY(i) * (NV - 1), diff = (p: number, q: number) => { look(at, x + p, y + q, t0); look(at, x - p, y - q, t1); return t0.map((c, k) => (c - t1[k]!) / 2); }; const du = diff(1, 0), dv = diff(0, 1), w = cross(du, dv), l = hypot(...w) || 1; for (let k = 0; k < 3; k++) w[k]! /= l;
    const fx = curve(x - Math.floor(x)), fy = curve(y - Math.floor(y)), r = [0, 0, 0]; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { look(at, Math.floor(x) + a - 1, Math.floor(y) + b - 1, t0); for (let k = 0; k < 3; k++) r[k]! += t0[k]! * fx[a]! * fy[b]!; } for (let k = 0; k < 3; k++) r[k] = P[i * 3 + k]! - r[k]!;
    const uu = dot(du, du), uv = dot(du, dv), vv = dot(dv, dv), g = max(uu * vv - uv * uv, 1e-9), ru = dot(r, du), rv = dot(r, dv), cap = (z: number) => min(1.2, max(-1.2, z)); U.set(du, i * 3); V.set(dv, i * 3); IN.set([cap((ru * vv - rv * uv) / g), cap((rv * uu - ru * uv) / g), dot(r, w)], i * 3);
  }
  for (const [k, a] of [['aU', U], ['aV', V], ['aIn', IN]] as const) geo.setAttribute(k, new THREE.BufferAttribute(a, 3));
  return { geo, at, bone, share, held, side, a: Uint16Array.from(A), b: Uint16Array.from(B), long: Float32Array.from(long), most: Float32Array.from(most), stiff: Float32Array.from(stiff), thread, under, face, ubone, ushare, gap, near, deep };
}

const KNIT = /* glsl */`uniform sampler2D uNet; attribute vec3 aU, aV, aIn;
  vec3 net(vec2 g){ return texture2D(uNet, (g + .5) / vec2(${NU}., ${NV}.)).xyz; }
  vec3 soft(vec2 g){ vec2 i = floor(g), f = g - i, f2 = f * f, f3 = f2 * f, a = (1. - f) * (1. - f) * (1. - f) / 6., b = (4. - 6. * f2 + 3. * f3) / 6., c = (1. + 3. * f + 3. * f2 - 3. * f3) / 6., d = f3 / 6., p = a + b, q = c + d, l = i - 1. + b / p, h = i + 1. + d / q; return p.y * (p.x * net(l) + q.x * net(vec2(h.x, l.y))) + q.y * (p.x * net(vec2(l.x, h.y)) + q.x * net(h)); }`;
const MOVE = /* glsl */`vec2 gN = uv * vec2(${NU - 1}., ${NV - 1}.); vec3 eU = (net(gN + vec2(1., 0.)) - net(gN - vec2(1., 0.))) * .5, eV = (net(gN + vec2(0., 1.)) - net(gN - vec2(0., 1.))) * .5; vec3 mU = aU + eU, mV = aV + eV; vec3 w0 = normalize(cross(aU, aV)), w1 = cross(mU, mV); w1 /= max(length(w1), 1e-7);`;
const TURN = /* glsl */`{ vec3 t0 = normalize(aU), t1 = normalize(mU), n0 = objectNormal; objectNormal = t1 * dot(n0, t0) + cross(w1, t1) * dot(n0, cross(w0, t0)) + w1 * dot(n0, w0); }`;
const PUT = 'transformed += soft(gN) + aIn.x * eU + aIn.y * eV + aIn.z * (w1 - w0);';
function alive<M extends THREE.Material>(m: M, uNet: THREE.IUniform, lit: boolean): M {
  const old = m.onBeforeCompile, key = lit ? m.customProgramCacheKey() : 'depth'; m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.uniforms.uNet = uNet; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n ${KNIT}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n ${lit ? '' : MOVE} ${PUT}`); if (lit) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n ${MOVE} ${TURN}`); };
  m.customProgramCacheKey = () => key + '-net'; return m;
}

export class Drape {
  readonly o: THREE.Mesh; private readonly net: Net; private readonly picture: THREE.DataTexture; private readonly half = new Uint16Array(N * 4);
  /** the knots, their speed, where they started this step */ private readonly x = new Float32Array(N * 3); private readonly v = new Float32Array(N * 3); private readonly o0 = new Float32Array(N * 3);
  /** where the body would carry them, now and a picture ago; the same for the coat under them */ private to = new Float32Array(N * 3); private was = new Float32Array(N * 3); private c = new Float32Array(N * 3); private c0 = new Float32Array(N * 3); private readonly n = new Float32Array(N * 3); private readonly hold = new Float32Array(N); private readonly rate = new Float32Array(N);
  private readonly bones: THREE.Matrix4[]; private readonly m = Array.from({ length: 8 }, () => new THREE.Matrix4()); private ends = new Float32Array(24); private ends0 = new Float32Array(24); private on = false; private far = 0; private readonly undo = new THREE.Matrix4();
  constructor(cloth: THREE.Mesh, coat: THREE.BufferGeometry, private readonly rig: Rig) {
    this.net = made ??= weave(cloth, coat); this.bones = rig.skeleton.boneInverses; const t = this.picture = new THREE.DataTexture(this.half, NU, NV, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; const u = { value: t }, m = cloth.material as THREE.MeshStandardMaterial;
    this.o = new THREE.Mesh(this.net.geo, alive(m, u, true)); this.o.customDepthMaterial = alive(new THREE.MeshDepthMaterial({ alphaMap: m.alphaMap, alphaTest: m.alphaTest, side: THREE.DoubleSide }), u, false); this.o.castShadow = this.o.receiveShadow = true; this.o.frustumCulled = false; this.o.userData.drape = this; rig.root.add(this.o);
  }
  /** Something tears at it: how fast it wants to carry everything away (the figure's own space). */
  blow(v: THREE.Vector3) { for (let i = 0; i < N; i++) { const k = (1 - this.net.held[i]!) * (0.55 + 0.45 * Math.sin(i * 1.7 + this.x[i * 3]! * 40)); this.v[i * 3]! += v.x * k; this.v[i * 3 + 1]! += v.y * k; this.v[i * 3 + 2]! += v.z * k; } this.far = 1; }
  /** The body has moved: bring the net after it. */
  tick(dt: number) {
    const { net, rig, m, x } = this; { const s = this.was; this.was = this.to; this.to = s; const c = this.c0; this.c0 = this.c; this.c = c; const e = this.ends0; this.ends0 = this.ends; this.ends = e; }
    const B = rig.skeleton.bones; for (const b of B) b.updateMatrix(); m[0]!.copy(B[0]!.matrix); m[1]!.multiplyMatrices(m[0]!, B[1]!.matrix); for (const a of [2, 5]) { m[a]!.multiplyMatrices(m[1]!, B[a]!.matrix); m[a + 1]!.multiplyMatrices(m[a]!, B[a + 1]!.matrix); m[a + 2]!.multiplyMatrices(m[a + 1]!, B[a + 2]!.matrix); }
    for (let b = 2; b < 8; b++) for (let k = 0; k < 3; k++) this.ends[b * 3 + k] = m[b]!.elements[12 + k]!; const back = m[1]!.elements.slice(); m.forEach((q, b) => q.multiply(this.bones[b]!)); this.undo.copy(m[1]!).invert();
    this.carry(net.at, net.bone, net.share, this.to, 1); this.carry(net.under, net.ubone, net.ushare, this.c, 1); this.carry(net.face, net.ubone, net.ushare, this.n, 0);
    // an arm that lies where it was sculpted lets the sheet lie so too
    const calm = [2, 5].map((a) => { const p = ENDS[a + 1]!, q = this.bones[1]!.elements, g = [0, 1, 2].map((k) => q[k]! * p[0] + q[4 + k]! * p[1] + q[8 + k]! * p[2] + q[12 + k]!), w = [0, 1, 2].map((k) => back[k]! * g[0]! + back[4 + k]! * g[1]! + back[8 + k]! * g[2]! + back[12 + k]!); return smooth(0.085, 0.030, hypot(...w.map((c, k) => c - this.ends[(a + 1) * 3 + k]!))); });
    let jump = 0; for (let i = 0; i < N * 3; i += 97) jump = max(jump, Math.abs(this.to[i]! - this.was[i]!));
    if (!this.on || jump > 0.22 || (min(...calm) > 0.999 && this.far < 3e-4)) { x.set(this.to); this.v.fill(0); this.on = true; }
    else if (dt > 0) { for (let i = 0; i < N; i++) { const s = net.side[i]!, c = calm[0]! * s + calm[1]! * (1 - s), h = net.held[i]!; this.hold[i] = h > 0.999 ? 1 : min(0.985, max(c, h)); this.rate[i] = 0.25 + 6 * c + 14 * h; } /* a slow phone gets longer steps, not more of them: more work for every late picture would make the next one later still */ const d = min(dt, 0.05), k = min(4, max(1, Math.round(d / STEP))); for (let i = 0; i < k; i++) this.step(d / k, i / k, (i + 1) / k); }
    this.far = 0; const { half } = this, f = THREE.DataUtils.toHalfFloat; for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const o = i * 3 + k; half[i * 4 + k] = f(x[o]! - net.at[o]!); this.far = max(this.far, Math.abs(x[o]! - this.to[o]!)); } this.picture.needsUpdate = true;
  }
  private carry(from: Float32Array, bone: Uint8Array, share: Float32Array, to: Float32Array, w: number) {
    for (let i = 0; i < N; i++) { const o = i * 3, a = from[o]!, b = from[o + 1]!, c = from[o + 2]!; let X = 0, Y = 0, Z = 0; for (let k = i * 4; k < i * 4 + 4; k++) { const s = share[k]!; if (!s) continue; const e = this.m[bone[k]!]!.elements; X += s * (e[0]! * a + e[4]! * b + e[8]! * c + e[12]! * w); Y += s * (e[1]! * a + e[5]! * b + e[9]! * c + e[13]! * w); Z += s * (e[2]! * a + e[6]! * b + e[10]! * c + e[14]! * w); } to[o] = X; to[o + 1] = Y; to[o + 2] = Z; }
  }
  private step(h: number, q0: number, q1: number) {
    const { net, x, v, o0, to, was, hold, rate, c, c0, n } = this, dq = q1 - q0, drag = exp(-1.3 * h), floor = this.rig.floor + 0.007;
    for (let i = 0; i < N; i++) {
      const o = i * 3, k = hold[i]!; if (k >= 1) { for (let d = o; d < o + 3; d++) { x[d] = o0[d] = was[d]! + (to[d]! - was[d]!) * q1; v[d] = 0; } continue; }
      v[o + 1]! -= 9.8 * h * (1 - k); const s = 1 - exp(-rate[i]! * h); for (let d = o; d < o + 3; d++) { o0[d] = x[d]! + (to[d]! - was[d]!) * dq * k; const p = o0[d]! + (v[d]! *= drag) * h; x[d] = p + (was[d]! + (to[d]! - was[d]!) * q1 - p) * s; }
    }
    // threads do not stretch; what is folded unfolds a little
    const { a, b, long, most, stiff } = net; for (let r = 0; r < ROUNDS; r++) for (let j = r ? net.thread : 0; j < a.length; j++) {
      const p = a[j]! * 3, q = b[j]! * 3, dx = x[q]! - x[p]!, dy = x[q + 1]! - x[p + 1]!, dz = x[q + 2]! - x[p + 2]!, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, wa = hold[a[j]!]! >= 1 ? 0 : 1, wb = hold[b[j]!]! >= 1 ? 0 : 1; if (!(wa + wb)) continue;
      const g = ((l > most[j]! ? l - most[j]! + (most[j]! - long[j]!) * stiff[j]! : (l - long[j]!) * stiff[j]!) / l) / (wa + wb); x[p]! += dx * g * wa; x[p + 1]! += dy * g * wa; x[p + 2]! += dz * g * wa; x[q]! -= dx * g * wb; x[q + 1]! -= dy * g * wb; x[q + 2]! -= dz * g * wb;
    }
    // what it lies on takes it along, and lets it out no faster than it can go: (g) too deep by so much, (m) how far the thing under it has moved
    const out = (o: number, nx: number, ny: number, nz: number, g: number, mx: number, my: number, mz: number, grip: number) => {
      const own = max(0, mx * nx + my * ny + mz * nz), go = min(g, own + 1.1 * h), quiet = max(0, go - own - 0.25 * h); x[o]! += nx * go; x[o + 1]! += ny * go; x[o + 2]! += nz * go; o0[o]! += nx * quiet; o0[o + 1]! += ny * quiet; o0[o + 2]! += nz * quiet;
      const sx = x[o]! - o0[o]! - mx, sy = x[o + 1]! - o0[o + 1]! - my, sz = x[o + 2]! - o0[o + 2]! - mz, d = sx * nx + sy * ny + sz * nz; x[o]! -= (sx - nx * d) * grip; x[o + 1]! -= (sy - ny * d) * grip; x[o + 2]! -= (sz - nz * d) * grip;
    };
    const { ends: e, ends0: e0 } = this; STICKS.forEach(([A, B, r0, r1], s) => {
      const p = [0, 1, 2].map((k) => e0[A * 3 + k]! + (e[A * 3 + k]! - e0[A * 3 + k]!) * q1), d = [0, 1, 2].map((k) => e0[B * 3 + k]! + (e[B * 3 + k]! - e0[B * 3 + k]!) * q1 - p[k]!), ll = dot(d, d); const [ax, ay, az] = p as [number, number, number], [dx, dy, dz] = d as [number, number, number];
      for (let i = 0; i < N; i++) {
        const k = 1 - hold[i]!; if (k <= 0) continue; const o = i * 3, wx = x[o]! - ax, wy = x[o + 1]! - ay, wz = x[o + 2]! - az, t = min(1, max(0, (wx * dx + wy * dy + wz * dz) / ll)), nx = wx - dx * t, ny = wy - dy * t, nz = wz - dz * t, l2 = nx * nx + ny * ny + nz * nz, R = r0 + (r1 - r0) * t + net.near[i * 4 + s]!; if (l2 >= R * R || l2 < 1e-8) continue;
        const l = Math.sqrt(l2), w = (z: number) => ((e[A * 3 + z]! - e0[A * 3 + z]!) * (1 - t) + (e[B * 3 + z]! - e0[B * 3 + z]!) * t) * dq * k; out(o, nx / l, ny / l, nz / l, R - l, w(0), w(1), w(2), 0.45);
      }
    });
    const u = this.undo.elements, f = this.m[1]!.elements; for (let i = 0; i < N; i++) {
      const k = 1 - hold[i]!, o = i * 3; if (k <= 0) continue; const mx = (c[o]! - c0[o]!) * dq * k, my = (c[o + 1]! - c0[o + 1]!) * dq * k, mz = (c[o + 2]! - c0[o + 2]!) * dq * k;
      // never into the chest, wherever it has slid to
      { const X = x[o]!, Y = x[o + 1]!, Z = x[o + 2]!, bx = u[0]! * X + u[4]! * Y + u[8]! * Z + u[12]!, by = u[1]! * X + u[5]! * Y + u[9]! * Z + u[13]!, bz = u[2]! * X + u[6]! * Y + u[10]! * Z + u[14]!, q = ring(bx, by, bz), least = net.deep[i]!; if (q < least && q > 1e-3) { const z = bz - middle(by), l = hypot(bx, z) || 1, a = bx / l, b = z / l; out(o, f[0]! * a + f[8]! * b, f[1]! * a + f[9]! * b, f[2]! * a + f[10]! * b, l * (least / q - 1), mx, my, mz, 0.3); } }
      const g = net.gap[i]!; if (g === NONE) continue; const px = c0[o]! + (c[o]! - c0[o]!) * q1, py = c0[o + 1]! + (c[o + 1]! - c0[o + 1]!) * q1, pz = c0[o + 2]! + (c[o + 2]! - c0[o + 2]!) * q1, dx = x[o]! - px, dy = x[o + 1]! - py, dz = x[o + 2]! - pz, d = dx * n[o]! + dy * n[o + 1]! + dz * n[o + 2]!; if (d < g && d > -0.10 && dx * dx + dy * dy + dz * dz - d * d < 0.0121) out(o, n[o]!, n[o + 1]!, n[o + 2]!, g - d, mx, my, mz, 0.45);
    }
    for (let i = 0; i < N; i++) { if (hold[i]! >= 1) continue; const o = i * 3; if (x[o + 2]! > 0.34 && x[o + 1]! < floor && x[o + 1]! > floor - 0.08) out(o, 0, 1, 0, floor - x[o + 1]!, 0, 0, 0, 0.5); let l = 0; for (let d = o; d < o + 3; d++) { v[d] = (x[d]! - o0[d]!) / h; l += v[d]! * v[d]!; } if (l > 49) { const g = 7 / Math.sqrt(l); v[o]! *= g; v[o + 1]! *= g; v[o + 2]! *= g; } }
  }
}
