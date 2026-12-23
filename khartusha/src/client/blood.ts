// Blood, the only wet thing in this place. Its shapes are painted once as heights; how far a stain has crept, where it is thin and red, thick and black, and where the lamp shines on it all come from the height.
import * as THREE from 'three';
import { dice, once } from './kit.ts';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Hills added into each other, the way drops run together. Places and sizes in shares of the width. */
class Hills {
  readonly h: Float32Array; readonly late: Float32Array;
  constructor(readonly w: number, readonly t: number) { this.h = new Float32Array(w * t); this.late = new Float32Array(w * t).fill(1); }
  /** `long`: stretched that much along the angle `a`; `at`: when it arrives, 0 to 1. */
  add(x: number, y: number, r: number, s = 1, long = 1, a = 0, at = 0) {
    const X = x * this.w, Y = y * this.w, R = r * this.w, far = Math.ceil(R * Math.max(1, long)), c = Math.cos(a), k = Math.sin(a);
    for (let j = Math.max(0, Math.floor(Y - far)); j <= Math.min(this.t - 1, Y + far); j++) for (let i = Math.max(0, Math.floor(X - far)); i <= Math.min(this.w - 1, X + far); i++) { const dx = i - X, dy = j - Y, u = (dx * c + dy * k) / (R * long), v = (dy * c - dx * k) / R, d = u * u + v * v; if (d >= 1) continue; const q = (1 - d) * (1 - d), n = j * this.w + i; this.h[n]! += s * q; if (q > 0.04) this.late[n] = Math.min(this.late[n]!, at); }
  }
  texture(mips: boolean): THREE.DataTexture { const n = this.h.length, d = new Uint16Array(n * 2); for (let i = 0; i < n; i++) { d[i * 2] = THREE.DataUtils.toHalfFloat(1 - Math.exp(-1.5 * this.h[i]!)); d[i * 2 + 1] = THREE.DataUtils.toHalfFloat(this.late[i]!); } const t = new THREE.DataTexture(d, this.w, this.t, THREE.RGFormat, THREE.HalfFloatType); t.magFilter = THREE.LinearFilter; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mips; t.anisotropy = mips ? 4 : 1; t.needsUpdate = true; return t; }
}
const COLS = 4, ROWS = 2;
/** What the eight pictures are. The slanted ones flew towards +x. */
const DROP = [0, 1, 2], SLANT = [3, 4], SPRAY = 5, POOL = 6, BURST = 7;
const shapes = once(() => {
  const q = 256, H = new Hills(q * COLS, q * ROWS), r = dice(61), S = 1 / COLS; let ox = 0, oy = 0; const cell = (i: number) => { ox = (i % COLS) * S; oy = Math.floor(i / COLS) * S; }; /** in a cell places run from -1 to 1 */ const add = (x: number, y: number, z: number, s = 1, long = 1, a = 0) => { const m = 0.97 - z * Math.max(1, long); if (Math.abs(x) > m || Math.abs(y) > m) return; H.add(ox + (x + 1) * S / 2, oy + (y + 1) * S / 2, z * S / 2, s, long, a); };
  for (const i of DROP) { cell(i); add(0, 0, 0.56, 1.2); for (let k = 0; k < 9; k++) { const a = r() * 6.28, d = 0.18 + r() * 0.22; add(Math.cos(a) * d, Math.sin(a) * d, 0.16 + r() * 0.22, 0.5); } for (let k = 0; k < 8 + i * 5; k++) { const a = r() * 6.28, d = 0.50 + r() ** 1.5 * 0.42, z = 0.03 + r() ** 2 * 0.08; add(Math.cos(a) * d, Math.sin(a) * d, z, 1.3, 1 + r(), a); if (r() < 0.4) for (let j = 0.42; j < d; j += 0.03) add(Math.cos(a) * j, Math.sin(a) * j, 0.030, 0.7); } }
  for (const i of SLANT) { cell(i); const l = i === 3 ? 0.55 : 0.75; for (let k = 0; k <= 16; k++) { const t = k / 16; add(-l * 0.72 + t * l * 1.35, (r() - 0.5) * 0.04, 0.30 * (1 - t) ** 0.7 + 0.045, 0.55, 1.25); } add(l * 0.62 + 0.10, 0.01, 0.055, 1.2, 1.6); add(l * 0.62 + 0.25, -0.02, 0.030, 1.2, 1.5); for (let k = 0; k < 7; k++) add(-0.1 + r() * 0.9, (r() - 0.5) * 0.7, 0.02 + r() * 0.035, 1.2, 1.8, (r() - 0.5) * 0.5); }
  cell(SPRAY); for (let k = 0; k < 130; k++) { const a = r() * 6.28, d = r() ** 0.7 * 0.9; add(Math.cos(a) * d, Math.sin(a) * d, 0.012 + r() ** 4 * 0.075, 1.4, 1 + r() * 1.6, a); }
  cell(POOL); for (let k = 0; k < 46; k++) { const a = r() * 6.28, d = r() ** 0.6 * 0.50; add(Math.cos(a) * d, Math.sin(a) * d * 0.8, 0.16 + r() * 0.22, 0.42); } for (let k = 0; k < 16; k++) { const a = r() * 6.28, d = 0.62 + r() * 0.3; add(Math.cos(a) * d, Math.sin(a) * d * 0.85, 0.02 + r() * 0.06, 1.2); }
  cell(BURST); add(0, 0, 0.34, 0.9); for (let k = 0; k < 34; k++) { const a = r() * 6.28, l = 0.32 + r() ** 1.4 * 0.62, z = 0.030 + r() * 0.045; for (let d = 0.08; d < l; d += 0.022) { const t = d / l; add(Math.cos(a + 0.10 * t * (r() - 0.5)) * d, Math.sin(a) * d, z * (1.5 - 1.05 * t), 0.40 * (0.7 + 0.6 * r()), 1.6, a); } add(Math.cos(a) * l, Math.sin(a) * l, z * (0.8 + r() * 0.9), 1.1, 1.3, a); if (r() < 0.6) add(Math.cos(a) * (l + 0.07), Math.sin(a) * (l + 0.07), z * 0.5, 1.2); }
  return H.texture(true);
});
/** Thin is red, thick is nearly black, and it has the shine nothing else here is allowed. */
const COLOUR = 'vec3 ink(float d){ return mix(vec3(.225, .0092, .0062), vec3(.052, .0017, .0019), smoothstep(0., .30, d)) * mix(.42, 1., smoothstep(0., .045, d)); }';
/** Writes the height `rise` into a material: `parts` says how to find it. */
function wetted(m: THREE.MeshStandardMaterial, key: string, uniforms: Record<string, THREE.IUniform>, parts: { vertexHead: string; vertex: string; head: string; /** the height at `p`, 0 where there is nothing */ rise: string; at: string; step: string; steep: string; age: string; /** how much of the light it gives back: the lamp hangs right over the table */ tone: string }) {
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n varying vec3 vAlong, vAcross; ${parts.vertexHead}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n ${parts.vertex}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vAlong, vAcross; ${parts.head} ${COLOUR} float rise(vec2 p){ ${parts.rise} }`)
      .replace('#include <map_fragment>', `vec2 here = ${parts.at}; float up = rise(here); if (up <= 0.) discard; float old = ${parts.age}; diffuseColor = vec4(ink(up) * ${parts.tone} * (1. - .45 * old), smoothstep(0., .03, up));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.17, .66, old);')
      .replace('#include <normal_fragment_maps>', `{ vec2 e = ${parts.step}; vec2 g = vec2(rise(here + vec2(e.x, 0.)) - rise(here - vec2(e.x, 0.)), rise(here + vec2(0., e.y)) - rise(here - vec2(0., e.y))) * ${parts.steep}; g /= 1. + length(g) * 1.6; normal = normalize(normal - normalize(vAlong) * g.x - normalize(vAcross) * g.y); }`)
      // a film does not glitter along its edge, only where it stands thick does the lamp find itself in it
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n { vec3 most = mix(vec3(.012, .0022, .0018), vec3(.30, .080, .056), smoothstep(.34, .70, up) * (1. - old)); reflectedLight.directSpecular = min(reflectedLight.directSpecular * .55, most); reflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, most * .5); }'); };
  m.customProgramCacheKey = () => key; m.userData.matte = true; return m;
}
const MOST = 200;
/** Stains on the table. They creep after they land, dry while the round goes on, and stay until somebody washes them off. */
export class Stains {
  readonly o: THREE.InstancedMesh; private n = 0; private readonly info = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); private readonly u = { uField: { value: shapes() }, uT: { value: 0 }, uFade: { value: 1 } }; private readonly M = new THREE.Matrix4(); private readonly Q = new THREE.Quaternion();
  constructor() {
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.setAttribute('info', this.info); const m = wetted(new THREE.MeshStandardMaterial({ roughness: 0.13, envMapIntensity: 0.45, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), 'stain', this.u, {
      vertexHead: 'attribute vec4 info; varying vec2 vCell; varying vec3 vLife;', vertex: `vCell = (vec2(mod(info.x, ${COLS}.), floor(info.x / ${COLS}.)) + .015 + uv * .97) * vec2(${1 / COLS}, ${1 / ROWS}); vLife = info.yzw; vAlong = normalMatrix * (mat3(instanceMatrix) * vec3(1., 0., 0.)); vAcross = normalMatrix * (mat3(instanceMatrix) * vec3(0., 0., -1.));`,
      head: 'uniform sampler2D uField; uniform float uT, uFade; varying vec2 vCell; varying vec3 vLife;', rise: 'float grown = vLife.z * uFade * (1. - exp(-max(0., uT - vLife.x) / vLife.y)); return max(0., texture2D(uField, p).r - mix(1.02, .07, grown));', at: 'vCell', step: `vec2(1.2 / ${COLS * 256}., 1.2 / ${ROWS * 256}.)`, steep: '4.5', age: 'clamp((uT - vLife.x - 8.) / 70., 0., 1.)', tone: '.30' });
    this.o = new THREE.InstancedMesh(g, m, MOST); this.o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.o.frustumCulled = false; this.o.receiveShadow = true; this.o.renderOrder = 2; this.o.count = 0;
  }
  tick(t: number) { this.u.uT.value = t; }
  /** `along`: which way it flew; `long`: how much longer than wide; `sec`: how slowly it creeps; `most`: how far. */
  add(shape: number, x: number, y: number, z: number, wide: number, along: number, long = 1, sec = 0.05, most = 1) {
    const i = this.n++ % MOST; this.M.compose(V(x, y, z), this.Q.setFromAxisAngle(V(0, 1, 0), along), V(wide * long, 1, wide)); this.o.setMatrixAt(i, this.M); this.info.setXYZW(i, shape, this.u.uT.value, sec, most); this.info.needsUpdate = this.o.instanceMatrix.needsUpdate = true; this.o.count = Math.min(MOST, Math.max(this.o.count, i + 1));
  }
  /** One drop comes down with this speed: straight down it is round, at an angle it is drawn out. */
  land(p: THREE.Vector3, v: THREE.Vector3, size: number, y: number, r: () => number) { const flat = Math.hypot(v.x, v.z), long = Math.min(3.2, Math.hypot(flat, v.y) / Math.max(0.2, Math.abs(v.y))), slant = long > 1.55; this.add(slant ? SLANT[r() < 0.5 ? 0 : 1]! : DROP[Math.floor(r() * 3)]!, p.x, y, p.z, size * (slant ? 9.5 : 11.5) * (0.42 + r() ** 2 * 1.35), flat > 0.05 ? Math.atan2(-v.z, v.x) + (slant ? 0 : r() * 6) : r() * 6, slant ? long * 0.72 : 1, 0.05 + r() * 0.05, 0.75 + r() * 0.25); }
  pool(x: number, y: number, z: number, r: number, turn: number, sec: number) { this.add(POOL, x, y, z, r * 2, turn, 1.25, sec, 1); }
  splash(x: number, y: number, z: number, r: number, turn: number, spray = false) { this.add(spray ? SPRAY : BURST, x, y, z, r * 2, turn, 1.15, 0.07, 0.95); }
  /** 1 all of it, 0 nothing */
  set left(v: number) { this.u.uFade.value = v; if (v <= 0) { this.n = 0; this.o.count = 0; this.u.uFade.value = 1; } }
  get any() { return this.o.count > 0; }
}
/** What is drawn in front of everything and stands in no depth: the pen must not draw the lines of what is behind it. It leaves its mark in the alpha of the picture. */
export const VEIL = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const;
interface Bead { p: THREE.Vector3; v: THREE.Vector3; s: number }
const FLY = 320;
/** What is still in the air: threads that tear into drops. */
export class Flying {
  readonly o: THREE.InstancedMesh; private readonly list: Bead[] = []; private readonly M = new THREE.Matrix4(); private readonly Q = new THREE.Quaternion(); private readonly S = V(); private readonly D = V(); private readonly X = V(1);
  constructor(private readonly hit: (b: Bead) => void, private readonly onTable: (x: number, z: number) => boolean, private readonly y: number) { /* dark whatever shines on it: drops that light up look like glass beads */ const m = new THREE.ShaderMaterial({ ...VEIL, vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix * mat3(instanceMatrix) * (normal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)))); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vN; void main(){ vec3 n = normalize(vN); gl_FragColor = vec4(mix(vec3(.036, .0012, .0013), vec3(.150, .0058, .0044), smoothstep(-.2, .9, n.y * .8 + n.z * .3)) + vec3(.60, .34, .24) * smoothstep(.93, .97, dot(n, vec3(-.27, .74, .61))), 1.); }' }); this.o = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), m, FLY); this.o.renderOrder = 6; this.o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.o.frustumCulled = false; this.o.count = 0; }
  throw(p: THREE.Vector3, v: THREE.Vector3, s: number) { if (this.list.length < FLY) this.list.push({ p: p.clone(), v: v.clone(), s }); }
  clear() { this.list.length = 0; this.o.count = 0; }
  tick(dt: number) {
    if (!this.list.length) { this.o.count = 0; return; } const slow = Math.exp(-dt * 0.55);
    for (let i = this.list.length - 1; i >= 0; i--) { const b = this.list[i]!; b.v.multiplyScalar(slow); b.v.y -= 9.2 * dt; b.p.addScaledVector(b.v, dt); const on = this.onTable(b.p.x, b.p.z); if (b.v.y < 0 && b.p.y < this.y && b.p.y > this.y - 0.16 - dt * 9 && on) { this.hit(b); this.list.splice(i, 1); } else if (b.p.y < 0) this.list.splice(i, 1); }
    this.list.forEach((b, i) => { const l = b.v.length(); this.Q.setFromUnitVectors(this.X, l > 0.01 ? this.D.copy(b.v).divideScalar(l) : this.X); this.S.set(b.s * (1 + l * 1.35), b.s * 0.80, b.s * 0.80); this.o.setMatrixAt(i, this.M.compose(b.p, this.Q, this.S)); }); this.o.count = this.list.length; this.o.instanceMatrix.needsUpdate = true;
  }
}
/** Blood in the air, the way a lead shot tears it out: hundreds of threads that run outwards, break into drops and are gone, and a mist between them. `blown` is where it was driven to on the picture; `mist` 1 is only the mist. */
export function sheet(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ ...VEIL, uniforms: { k: { value: 0 }, seed: { value: 0 }, mist: { value: 0 }, blown: { value: new THREE.Vector2() } }, side: THREE.DoubleSide, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: /* glsl */`
    uniform float k, seed, mist; uniform vec2 blown; varying vec2 vUv;
    float h(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(1., 0.); return mix(mix(mix(h(i), h(i + o.xyy), f.x), mix(h(i + o.yxy), h(i + o.xxy), f.x), f.y), mix(mix(h(i + o.yyx), h(i + o.xyx), f.x), mix(h(i + o.yxx), h(i + o.xxx), f.x), f.y), f.z); }
    void main(){
      vec2 p = vUv * 2. - 1.; p += (vec2(n(vec3(p * 3.1, seed)), n(vec3(p * 3.1, seed + 5.))) - .5) * .22; float r = length(p); vec2 d = p / max(r, 1e-4); float t = 1. - pow(1. - min(1., k * 2.4), 3.);
      // how far it was thrown is another matter in every direction, and most of it went the way the lead went
      float reach = (.20 + .52 * pow(n(vec3(d * 2.3, seed * 1.7)), 1.3) + .62 * pow(n(vec3(d * 6.5, seed + 2.)), 2.4)) * (.78 + .42 * dot(d, blown)); float x = r / max(.02, reach * (.22 + .78 * t));
      if (mist > .5) { float c = n(vec3(p * 3.4 - d * k, seed)) * .55 + n(vec3(p * 8.5 - d * k * 2., seed + 3.)) * .30 + n(vec3(p * 21., seed + 7.)) * .15; float a = smoothstep(.05, .95, (1. - x * .82) + (c - .5) * 1.7) * pow(1. - k, 1.5) * .80; if (a < .02) discard; gl_FragColor = vec4(mix(vec3(.150, .0066, .0050), vec3(.040, .0016, .0016), a), a); return; }
      float thread = n(vec3(d * 8.5, r * 2.0 - t * .9 + seed)) * .50 + n(vec3(d * 23., r * 4.6 - t * 1.7 + seed)) * .32 + n(vec3(d * 51., r * 9. - t * 3. + seed)) * .18; float drop = n(vec3(p * 30., seed)) * .6 + n(vec3(p * 62., seed + 1.)) * .4;
      float thick = (1. - x) * 1.05 + (thread - .5) * 2.7 + (drop - .5) * (.45 + 1.6 * k) - .28 - 1.05 * k * k - .30 * k - (1. - smoothstep(.02, .24 + .4 * k, r)) * (.30 + 1.5 * k); if (thick < 0.) discard;
      vec3 q = normalize(vec3(-dFdx(thick) * 2.2, -dFdy(thick) * 2.2, 1.)); float day = .50 + .75 * max(0., dot(q, normalize(vec3(-.3, .8, .5)))); vec3 c = mix(vec3(.215, .0092, .0068), vec3(.030, .0010, .0012), smoothstep(.02, .55, thick)) * day; c += vec3(.62, .30, .20) * pow(max(0., dot(q, normalize(vec3(-.25, .62, .75)))), 46.) * smoothstep(.10, .45, thick) * smoothstep(.16, .34, r) * .55;
      gl_FragColor = vec4(c, smoothstep(0., .07, thick)); }` });
}
export const SHEETS = { BURST, SPRAY, SLANT: SLANT[1]! };

// ---- on people ------------------------------------------------------------------------------------
/** How much of it somebody has on him: 0 clean, 1 dead of it. One for each body, shared by everything he wears. */
export interface Soak { k: THREE.IUniform<number>; from: THREE.IUniform<THREE.Vector3> }
export const soak = (): Soak => ({ k: { value: 0 }, from: { value: V(0.015, 1.215, 0.165) } });
const DAMP = /* glsl */`
  float s1(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float s2(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 o = vec2(1., 0.); return mix(mix(mix(s1(i), s1(i + o.xyy), f.x), mix(s1(i + o.yxy), s1(i + o.xxy), f.x), f.y), mix(mix(s1(i + o.yyx), s1(i + o.xyx), f.x), mix(s1(i + o.yxx), s1(i + o.xxx), f.x), f.y), f.z); }`;
/** Cloth that drinks it, skin it runs over. `far`: this is not near the wound, only drops reach it. */
export function drinks(m: THREE.MeshStandardMaterial, s: Soak, how: 'cloth' | 'far' | 'hand') {
  m.onBeforeCompile = (p) => { p.uniforms.uSoak = s.k; p.uniforms.uFrom = s.from;
    p.vertexShader = p.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vBind = position;');
    p.fragmentShader = p.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vBind; uniform float uSoak; uniform vec3 uFrom; ${DAMP}`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float damp = 0.; if (uSoak > 0.) { vec3 d = vBind - uFrom; float far = length(d); d.y *= d.y < 0. ? .46 : 1.7; float n = s2(vBind * 31.) * .6 + s2(vBind * 83.) * .4;
          ${how === 'cloth' ? 'damp = smoothstep(.014, -.010, length(d) + (n - .5) * .15 - uSoak * .37); damp = max(damp, .8 * smoothstep(.02, -.02, abs(d.x + .03 * sin(vBind.y * 21.)) - .010 - .02 * n) * step(d.y, 0.) * smoothstep(-.52 * uSoak - .06, -.52 * uSoak, d.y));' : ''}
          ${how === 'hand' ? 'damp = smoothstep(.012, -.012, vBind.y - .012 + (n - .5) * .05 - uSoak * .030) * smoothstep(.05, .5, uSoak);' : ''}
          float s = s2(vBind * ${how === 'cloth' ? '66.' : '95.'} + 7.3); damp = max(damp, smoothstep(0., .035, s - 1. + uSoak * ${how === 'cloth' ? '.52 * exp(-far * 2.6)' : how === 'far' ? '.30' : '.36'}));
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.120, .0060, .0045), vec3(.036, .0014, .0015), smoothstep(.45, 1., damp) * (.4 + .6 * n)), damp); }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, ${how === 'cloth' ? '.66' : '.46'}, damp);`); };
  m.customProgramCacheKey = () => `drinks-${how}`; return m;
}
/** What flew up over a face, and what comes out of the holes in it. One picture for all of them: they bleed alike. */
const faceMap = once(() => {
  const N = 384, H = new Hills(N, N), r = dice(83); /** down is towards smaller y: a face stands upright in its picture */ const run = (x: number, y: number, l: number, z: number, t0: number, t1: number) => { let px = x; for (let d = 0; d < l; d += z * 0.55) { const k = d / l; px += (r() - 0.5) * z * 0.45; H.add(px, y - d, z * (1.05 - 0.35 * k), 0.42, 1, 0, t0 + (t1 - t0) * k); } H.add(px, y - l, z * 1.45, 1.0, 1.25, Math.PI / 2, t1); };
  for (const x of [0.33, 0.67]) for (let i = 0; i < 4; i++) run(x + (i - 1.5) * 0.028 + (r() - 0.5) * 0.01, 0.555 - Math.abs(i - 1.5) * 0.012, 0.16 + r() * 0.34, 0.0095 + r() * 0.0065, 0.20 + r() * 0.2, 0.75 + r() * 0.25);
  for (let i = 0; i < 9; i++) run(0.30 + i * 0.05 + (r() - 0.5) * 0.02, 0.262 - 0.035 * (1 - ((i - 4) / 4) ** 2), 0.07 + r() * 0.17, 0.010 + r() * 0.008, 0.05 + r() * 0.2, 0.5 + r() * 0.4);
  for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 3.6, d = 0.12 + r() * 0.34, x = 0.5 + Math.cos(a) * d, y = 0.46 + Math.sin(a) * d * 1.1, z = 0.004 + r() ** 3 * 0.030, t = 0.02 + r() * 0.10; H.add(x, y, z, 1.2, 1 + r() * 0.8, a, t); if (z > 0.012 && r() < 0.7) run(x, y, 0.05 + r() * 0.20, z * 0.42, t + 0.12, 0.7 + r() * 0.3); }
  return H.texture(false);
});
/** The same skin once more, a hair above the first, with only the blood drawn. */
export function runs(face: THREE.BufferGeometry, s: Soak): THREE.Mesh {
  const g = face.clone(), p = g.attributes.position!, n = g.attributes.normal!; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.0009, p.getY(i) + n.getY(i) * 0.0009, p.getZ(i) + n.getZ(i) * 0.0009);
  const m = wetted(new THREE.MeshStandardMaterial({ roughness: 0.13, envMapIntensity: 1.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 'runs', { uField: { value: faceMap() }, uSoak: s.k }, { vertexHead: 'varying vec2 vSkin;', vertex: 'vSkin = uv; vAlong = normalMatrix * vec3(1., 0., 0.); vAcross = normalMatrix * vec3(0., 1., 0.);', head: 'uniform sampler2D uField; uniform float uSoak; varying vec2 vSkin;', rise: 'vec2 t = texture2D(uField, p).rg; return max(0., t.r * smoothstep(t.g, t.g + .05, uSoak * 1.25) - .16);', at: 'vSkin', step: 'vec2(1.3 / 384.)', steep: '7.', age: '0.', tone: '.75' });
  const o = new THREE.Mesh(g, m); o.renderOrder = 3; o.receiveShadow = true; o.visible = false; return o;
}
/** Drops on the eye itself: how thick (red), and how early each spot is wet (green). Wide like the picture. It came from the front, so everything is drawn out away from the middle, and the middle stays free. */
export const lens = once(() => {
  const w = 896, t = 504, H = new Hills(w, t), r = dice(47), A = t / w; const cx = 0.5, cy = A * 0.5;
  /** Down the glass: it hesitates, bends, and hangs in a drop at the end. */
  const run = (x: number, y: number, l: number, z: number, t0: number, t1: number) => { let px = x, lean = (r() - 0.5) * 0.5; for (let d = 0; d < l; d += z * 0.55) { const k = d / l; if (r() < 0.10) lean = (r() - 0.5) * 0.7; px += lean * z * 0.35; H.add(px, y - d, z * (0.75 + 0.45 * r()) * (1 - 0.25 * k), 0.30 + 0.25 * r(), 1.2, Math.PI / 2, t0 + (t1 - t0) * k); } H.add(px, y - l, z * 1.55, 0.9, 1.5, Math.PI / 2, t1); };
  /** One blow of it: torn threads and rags around a place, never a ball. */
  const rag = (x: number, y: number, size: number, v: number) => {
    const out = Math.atan2(y - cy, x - cx); const n = Math.round(26 + size * 420); for (let i = 0; i < n; i++) { const a = r() * 6.2832, d = size * r() ** 0.75, px = x + Math.cos(a) * d * 0.75, py = y + Math.sin(a) * d * 0.75, q = size * (0.05 + r() ** 2.2 * 0.24); H.add(px, py, q, 0.34 + r() * 0.5, 1.2 + r() * 2.2, out + (r() - 0.5) * 1.1, v + r() * 0.05); }
    for (let i = 0; i < 26; i++) { const a = out + (r() - 0.5) * 1.7, d = size * (0.8 + r() ** 1.6 * 3.4), q = size * (0.018 + r() ** 3 * 0.11); H.add(x + Math.cos(a) * d, y + Math.sin(a) * d, q, 1.1, 1.3 + r() * 3.2, a, Math.min(0.9, v + 0.03)); if (r() < 0.35) for (let j = 0.5; j < 1; j += 0.06) H.add(x + Math.cos(a) * d * j, y + Math.sin(a) * d * j, q * 0.42, 0.5, 2, a, v + 0.02); }
    for (let i = 0; i < 2 + size * 22; i++) run(x + (r() - 0.5) * size * 1.3, y - size * (0.2 + r() * 0.4), Math.min(y, 0.05 + r() * (0.10 + size * 2.4)), 0.0030 + r() ** 2 * 0.0052, v + 0.10 + r() * 0.1, Math.min(1, v + 0.45 + r() * 0.45));
  };
  for (const [x, y, size, v] of [[0.085, 0.36, 0.085, 0.02], [0.93, 0.20, 0.100, 0.04], [0.80, 0.50, 0.050, 0.10], [0.24, 0.045, 0.060, 0.16], [0.62, 0.035, 0.045, 0.24], [0.33, 0.535, 0.055, 0.30], [0.97, 0.43, 0.060, 0.40], [0.02, 0.12, 0.080, 0.46], [0.52, 0.55, 0.050, 0.56]] as const) rag(x, y, size, v);
  for (let i = 0; i < 230; i++) { const a = r() * 6.2832, e = 0.20 + r() ** 0.8 * 0.42, z = 0.0011 + r() ** 5 * 0.010; H.add(cx + Math.cos(a) * e, cy + Math.sin(a) * e * 0.62, z, 1.2, 1 + r() * 1.4, a, r() * 0.8); }
  return H.texture(false);
});
