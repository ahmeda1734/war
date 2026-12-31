// Everything along the river that does not move by itself: banks, date palms, reeds, rocks, reed houses, bridges, the landing place.
import * as THREE from 'three';
import { dice } from '../../shared/river.js';
import { C, V, at, box, join, landing, paint } from './shapes.js';
import { lively, personGeometry } from './people.js';

function wave(x, z) { return Math.sin(x * 1.7 + z * 0.9) * 0.5 + Math.sin(x * 0.6 - z * 1.3 + 2) * 0.5; }

/** date palm: a bent ringed trunk, a star of fronds, dates */
export function palmGeometry(seed) {
  const roll = dice(seed), parts = [], tall = 3.6 + roll() * 1.5, bend = 0.5 + roll() * 0.7, turn = roll() * 6.28, spine = (t) => V(Math.cos(turn) * bend * t * t, tall * t, Math.sin(turn) * bend * t * t);
  const rings = 11, side = 7, pos = [], col = [], dark = C('#7a5233'), light = C('#b98652');
  for (let r = 0; r < rings; r++) for (const top of [0, 1]) { const t = (r + top) / rings, p = spine(t), w = (0.27 - 0.1 * t) * (top ? 1.18 : 0.86) * (r === 0 && !top ? 1.4 : 1); for (let i = 0; i < side; i++) { const a = (i / side) * 6.283; pos.push(p.x + Math.cos(a) * w, p.y, p.z + Math.sin(a) * w); const c = top ? light : dark; col.push(c.r, c.g, c.b); } }
  const idx = []; for (let r = 0; r < rings * 2 - 1; r++) for (let i = 0; i < side; i++) { const a = r * side + i, b = r * side + ((i + 1) % side); idx.push(a, a + side, b, b, a + side, b + side); }
  const trunk = new THREE.BufferGeometry(); trunk.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); trunk.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); trunk.setIndex(idx); trunk.computeVertexNormals(); parts.push(trunk);
  const head = spine(1), many = 13, green = [C('#3f8f58'), C('#5fae62'), C('#8cc56a')];
  for (let f = 0; f < many; f++) {
    const up = f % 3 === 0 ? 1.15 : f % 3 === 1 ? 0.7 : 0.3, a = (f / many) * 6.283 * (1 + 0.0) + roll() * 0.25, long = 2.05 + roll() * 0.45, n = 7, fp = [], fc = [], fn = [], dir = V(Math.cos(a), 0, Math.sin(a)), cross = V(-dir.z, 0, dir.x);
    const rib = (t) => V(head.x, head.y, head.z).addScaledVector(dir, long * (t - 0.12 * t * t)).add(V(0, up * Math.sin(t * 1.9) * 0.85 - 1.55 * t * t, 0)), wide = (k) => { const t = k / n; return 0.40 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.1)) ** 0.7; };
    for (let k = 0; k < n; k++) { const p = rib(k / n), q = rib((k + 1) / n), w = wide(k), z = wide(k + 1), tone = green[f % 3]; for (const s of [-1, 1]) {
      const e = p.clone().addScaledVector(cross, s * w * 0.55).add(V(0, -w * 0.42, 0)), t = p.clone().lerp(q, 0.95).addScaledVector(cross, s * (z * 1.05 + 0.04)).add(V(0, -z * 0.62 - 0.03, 0));
      for (const [v, m] of [[p, 1.12], [q, 1.12], [t, 0.86], [p, 1.12], [t, 0.86], [e, 0.74]]) { fp.push(v.x, v.y, v.z); fc.push(tone.r * m, tone.g * m, tone.b * m); fn.push(cross.x * s * 0.45 + dir.x * 0.2, 0.85, cross.z * s * 0.45 + dir.z * 0.2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); parts.push(g);
  }
  for (let d = 0; d < 4; d++) { const a = d * 1.57 + roll(), r = 0.42; for (let k = 0; k < 2; k++) parts.push(at(paint(new THREE.IcosahedronGeometry(0.19 - k * 0.035, 0), k % 2 ? '#d9772a' : '#f09a35'), head.x + Math.cos(a) * (r + k * 0.05), head.y - 0.22 - k * 0.17, head.z + Math.sin(a) * (r + k * 0.05))); }
  return join(parts);
}
/** a clump of reeds with radius 1; dry ones are broken, golden and sharp */
export function reedGeometry(seed, dry) {
  const roll = dice(seed), p = [], n = [], c = [], low = C(dry ? '#c98a2c' : '#35764a'), high = C(dry ? '#ffd766' : '#9ccb68'), tip = C(dry ? '#e2482d' : '#bfe080'), parts = [];
  for (let i = 0; i < (dry ? 26 : 34); i++) {
    const a = roll() * 6.283, r = Math.sqrt(roll()) * 0.92, x = Math.cos(a) * r, z = Math.sin(a) * r, tall = (dry ? 0.75 + roll() * 0.75 : 1.35 + roll() * 0.95) * (1.1 - r * 0.25), lean = (dry ? 0.12 : 0.26) * (0.4 + r), w = dry ? 0.075 : 0.062, f = roll() * 6.283, side = V(Math.cos(f) * w, 0, Math.sin(f) * w), pt = (t) => V(x + Math.cos(a) * lean * t * t * tall, tall * t, z + Math.sin(a) * lean * t * t * tall), steps = dry ? 2 : 3;
    for (let k = 0; k < steps; k++) { const t0 = k / steps, t1 = (k + 1) / steps, A = pt(t0), B = pt(t1), s0 = 1 - t0 * 0.7, s1 = k === steps - 1 ? 0.0 : 1 - t1 * 0.7, c0 = low.clone().lerp(high, t0), c1 = k === steps - 1 ? tip : low.clone().lerp(high, t1);
      for (const [q, s, col] of [[A, -s0, c0], [A, s0, c0], [B, s1, c1], [A, -s0, c0], [B, s1, c1], [B, -s1, c1]]) { p.push(q.x + side.x * s, q.y, q.z + side.z * s); c.push(col.r, col.g, col.b); n.push(Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4); } }
    if (!dry && i % 6 === 0) { const q = pt(0.94); parts.push(at(paint(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 6), '#8a5a34'), q.x, q.y + 0.1, q.z)); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); parts.unshift(g); return join(parts);
}
export function rockGeometry(seed) {
  const roll = dice(seed), g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, a = V(), k = Array.from({ length: 7 }, () => { const d = V(roll() - 0.5, roll() * 0.8 - 0.15, roll() - 0.5).normalize(); return { d, h: 0.72 + roll() * 0.22 }; });
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).normalize(); let r = 1.06; for (const { d, h } of k) { const q = a.dot(d); if (q > 0.05) r = Math.min(r, h / q + 0.03); } a.multiplyScalar(r); a.y *= 0.82; p.setXYZ(i, a.x, a.y, a.z); }
  g.computeVertexNormals(); const dark = C('#7d6f68'), mid = C('#b3a295'), top = C('#e2d3bd'), wet = C('#5f625f');
  return paint(g, (q, n) => (q.y < 0.12 ? wet.clone().lerp(mid, Math.max(0, q.y / 0.12)) : dark.clone().lerp(n.y > 0.35 ? top : mid, Math.min(1, 0.45 + n.y * 0.8))));
}
/** المضيف: the arched reed house of the marshes */
export function mudhifGeometry() {
  const parts = [], arch = (r, y) => { const s = new THREE.Shape(); s.moveTo(-r, 0); for (let i = 0; i <= 14; i++) { const a = Math.PI - (i / 14) * Math.PI; s.lineTo(Math.cos(a) * r, Math.sin(a) ** 0.8 * r * y); } s.lineTo(r, 0); return s; };
  const long = 5.2, hull = new THREE.ExtrudeGeometry(arch(1.5, 1.25), { depth: long, bevelEnabled: false, curveSegments: 14 }); parts.push(paint(hull, (p) => C('#d9ac5c').lerp(C('#b98540'), 0.5 + 0.5 * Math.sin(p.z * 9 + p.y * 2))));
  for (let i = 0; i < 6; i++) for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI, b = ((k + 1) / 12) * Math.PI, f = (q) => V(Math.cos(q) * 1.6, Math.sin(q) ** 0.8 * 1.6 * 1.25, (i / 5) * long), p = f(a), q = f(b), l = p.distanceTo(q), g = paint(new THREE.CylinderGeometry(0.12, 0.12, l * 1.1, 6), k % 2 ? '#f0cd84' : '#c8954a'); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize())); parts.push(at(g, (p.x + q.x) / 2, (p.y + q.y) / 2, p.z)); }
  parts.push(at(paint(new THREE.ShapeGeometry(arch(0.5, 1.7), 8), '#4a2f22'), 0, 0.02, long + 0.03)); for (const s of [-1, 1]) parts.push(at(paint(new THREE.CylinderGeometry(0.13, 0.19, 3.1, 7), '#e4bb6e'), s * 1.5, 1.5, long + 0.1));
  return join(parts);
}
function bridgeGeometry(half) {
  const parts = [], wood = ['#9c6a3c', '#b47c48', '#8a5a34', '#c18d56'], w = half + 1.5; let i = 0;
  for (let x = -w; x <= w; x += 0.52, i++) { const lean = ((i * 37) % 9) / 9 - 0.45, broken = (i * 13) % 7 === 2; parts.push(box(0.46, 0.13, broken ? 0.85 : 1.55, wood[i % 4], x, 0.42 + lean * 0.12, broken ? 0.34 * (i % 2 ? 1 : -1) : 0, lean * 0.12, lean * 0.18, broken ? 0.3 : lean * 0.1)); }
  for (const z of [-0.62, 0.62]) parts.push(box(w * 2, 0.16, 0.16, '#7b4d2b', 0, 0.3, z));
  for (let x = -w + 0.8; x <= w; x += 2.35) for (const z of [-0.72, 0.72]) { const h = 1.2 + ((Math.round(x * 7) + 40) % 5) * 0.16; parts.push(at(paint(new THREE.CylinderGeometry(0.13, 0.16, h + 0.9, 7), '#6f4526'), x, h / 2 - 0.35, z, 0, 0, ((x * 3) % 1) * 0.12)); parts.push(at(paint(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 7), '#e5432d'), x, h * 0.99 + 0.03, z)); }
  return join(parts);
}
function landingGeometry(half) {
  const parts = []; for (const s of [-1, 1]) { const x = s * (half + 0.4); parts.push(at(paint(new THREE.CylinderGeometry(0.2, 0.27, 5.2, 8), '#a4703f'), x, 2.4, 0)); parts.push(at(paint(new THREE.SphereGeometry(0.34, 10, 8), '#f5b83d'), x, 5.1, 0)); }
  const flags = ['#e5432d', '#f5b83d', '#fff4dd', '#2f9a94', '#275b57']; const n = Math.round(half * 2.2);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = (t * 2 - 1) * (half + 0.3), y = 4.9 - Math.sin(t * Math.PI) * 1.15, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.4, 0, 0, 0, -0.9, 0.06, 0.4, 0, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0.8, 0.6, 0, 0.8, 0.6, 0, 0.8, 0.6], 3)); parts.push(at(paint(g, flags[i % 5]), x, y, 0, 0, 0, Math.cos(t * Math.PI) * 0.35)); }
  for (let i = 0; i < 9; i++) parts.push(box(0.5, 0.12, 2.6, i % 2 ? '#b47c48' : '#9c6a3c', half - 1.6 + i * 0.54, 0.35, 1.2)); return join(parts);
}

/** a tree trunk that drifts, lying along x: bark, pale ends with year rings, stubs and one green leaf that did not give up */
export function logGeometry(long, seed = 3) {
  const roll = dice(seed * 77 + 5), parts = [], g = new THREE.CylinderGeometry(0.35, 0.33, long, 13, Math.max(6, Math.round(long * 5)), true), p = g.attributes.position, bark = [C('#7a4d2c'), C('#a06b3f'), C('#5e3a21')];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.07 * Math.sin(a * 5 + y * 0.9) + 0.04 * Math.sin(y * 5 + a * 2); p.setXYZ(i, x * k, y, z * k); } g.computeVertexNormals();
  parts.push(paint(g, (q) => { const a = Math.atan2(q.z, q.x), w = Math.sin(a * 5 + q.y * 0.9) * 0.6 + Math.sin(q.y * 7 + a * 3) * 0.4; return bark[1].clone().lerp(w > 0 ? bark[0] : bark[2], Math.min(1, Math.abs(w))).lerp(C('#86b05a'), Math.max(0, Math.sin(q.y * 2.3 + 1) - 0.55) * Math.max(0, Math.sin(a * 1 + 0.8))); }));
  for (const e of [-1, 1]) for (const [r, c, h] of [[0.36, '#8a5a34', 0], [0.31, '#f0cd94', 0.012], [0.21, '#d39c5c', 0.02], [0.17, '#f3d7a2', 0.028], [0.08, '#d39c5c', 0.036]]) parts.push(at(paint(new THREE.CircleGeometry(r, 14), c), 0, e * (long / 2 + h), 0, e > 0 ? -Math.PI / 2 : Math.PI / 2));
  for (let i = 0; i < 2; i++) { const l = 0.34 + roll() * 0.2, stub = paint(new THREE.CylinderGeometry(0.07, 0.11, l, 7), (q) => C(q.y > l * 0.49 ? '#f0cd94' : '#7a4d2c')); at(stub, 0, l / 2 + 0.26, 0); stub.rotateX(-0.5); stub.rotateZ(-Math.PI / 2); stub.rotateY(i * 2.2 + 0.9); parts.push(at(stub, 0, (i ? -1 : 1) * long * (0.12 + roll() * 0.2), 0)); }
  const whole = join(parts); whole.rotateZ(Math.PI / 2); const leaf = at(paint(new THREE.SphereGeometry(0.17, 8, 6), '#8cc56a'), long * 0.18, 0.62, 0.05, 0.3, 0.6, 0.5, [1.5, 0.25, 0.8]), stem = at(paint(new THREE.CylinderGeometry(0.03, 0.04, 0.34, 5), '#5f8f45'), long * 0.12, 0.46, 0.03, 0, 0, -0.35); return join([whole, leaf, stem]);
}
/** the line of foam around it */
export function logFoam(long) { const s = new THREE.Shape(), r = 0.52, h = long / 2 - 0.05; s.absarc(h, 0, r, -Math.PI / 2, Math.PI / 2); s.absarc(-h, 0, r, Math.PI / 2, Math.PI * 1.5); const g = new THREE.ShapeGeometry(s, 9); g.rotateX(-Math.PI / 2); return g; }

/** leaves that move with the wind; bend comes from the height of a corner. `open`: both sides of a leaf take the light from above */
export function windy(strength, clock, open = false) { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { s.uniforms.uTime = clock; if (open) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec2 spot=vec2(instanceMatrix[3][0],instanceMatrix[3][2]);float bendy=position.y*position.y*${strength.toFixed(4)};transformed.x+=sin(uTime*1.35+spot.x*.7+spot.y*.4+position.x)*bendy;transformed.z+=cos(uTime*1.1+spot.y*.6+position.z)*bendy*.7;\n#endif`); }; m.customProgramCacheKey = () => `windy ${strength} ${open}`; return m; }

/** many copies of a few shapes along the river; only those near the raft are handed to the graphics chip */
class Scatter {
  constructor(group, shapes, material, places, { shadow = true, order = 0 } = {}) {
    const o = new THREE.Object3D(); this.at = null; this.byRef = [];
    this.parts = shapes.map((g, k) => {
      const list = places.filter((p, i) => (p.kind ?? i) % shapes.length === k).map((p) => { o.position.set(p.x, p.h ?? 0, -p.y); o.rotation.set(p.tilt ?? 0, p.r ?? 0, 0); if (p.s?.length) o.scale.set(...p.s); else o.scale.setScalar(p.s ?? 1); o.updateMatrix(); const q = { y: p.y, gone: false, matrix: o.matrix.clone() }; if (p.ref !== undefined) this.byRef[p.ref] = q; return q; }).sort((p, q) => p.y - q.y);
      let most = 1; for (let i = 0, j = 0; i < list.length; i++) { while (list[i].y - list[j].y > BEHIND + AHEAD) j++; most = Math.max(most, i - j + 1); }
      const m = new THREE.InstancedMesh(g, material, most); m.count = 0; m.castShadow = shadow; m.frustumCulled = false; m.renderOrder = order; group.add(m); return { m, list };
    });
  }
  show(y) { if (this.at !== null && Math.abs(y - this.at) < 3) return; this.at = y; for (const { m, list } of this.parts) { let n = 0; for (const p of list) if (p.y > y - BEHIND + 3 && p.y < y + AHEAD - 3 && !p.gone) m.setMatrixAt(n++, p.matrix); m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; } }
  remove(ref) { if (this.byRef[ref]) this.byRef[ref].gone = true; this.at = null; }
  restore() { for (const q of this.byRef) if (q) q.gone = false; this.at = null; }
}
const BEHIND = 16, AHEAD = 38;

export class Land {
  constructor(clock) {
    this.group = new THREE.Group(); this.leaf = windy(0.0042, clock); this.reedy = windy(0.022, clock, true); this.stone = new THREE.MeshLambertMaterial({ vertexColors: true }); this.wood = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); this.alive = lively(clock);
    this.made = { palm: [1, 2, 3].map(palmGeometry), reed: [4, 5].map((s) => reedGeometry(s, false)), dry: [6, 7].map((s) => reedGeometry(s, true)), rock: [11, 12, 13].map(rockGeometry), house: mudhifGeometry(), people: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [2, 6], [4, 7]].map(([k, n]) => personGeometry(k, n)) };
    const disc = new THREE.CircleGeometry(1, 36); disc.rotateX(-Math.PI / 2); this.disc = disc;
    const flat = (colour, wide) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: clock, uTone: { value: C(colour) }, uAlpha: { value: 1 } }, vertexShader: `uniform float uTime;void main(){vec4 w=instanceMatrix*vec4(position,1.);vec2 mid=instanceMatrix[3].xz;float a=atan(position.z,position.x);float k=${wide}+.045*sin(uTime*1.7+a*3.+mid.x*3.)+.035*sin(uTime*1.1-a*5.+mid.y);vec2 d=w.xz-mid;w.xz=mid+d+normalize(d+1e-5)*k*step(.5,length(position.xz));gl_Position=projectionMatrix*viewMatrix*modelMatrix*w;}`, fragmentShader: 'uniform vec3 uTone;uniform float uAlpha;void main(){gl_FragColor=vec4(uTone,uAlpha);\n#include <colorspace_fragment>\n}' });
    this.foam = flat('#f2fffb', '.26'); this.pond = flat('#8fd9c4', '.13');
  }
  clear() { for (const o of [...this.group.children]) { this.group.remove(o); if (o.isInstancedMesh) o.dispose(); else o.geometry.dispose(); } this.all = []; }
  #scatter(shapes, material, places, how) { if (!places.length) return null; const s = new Scatter(this.group, shapes, material, places, how); this.all.push(s); return s; }
  /** the raft is at y now */
  show(y) { for (const s of this.all) s.show(y); }
  build(river, chapter, look) {
    this.clear(); const roll = dice(chapter.id * 131 + 5), wet = C(look.wet), sand = C(look.sand), grass = C(look.grass), deep = C(look.under), offs = [-0.9, -0.15, 0.35, 1.1, 2.4, 4.6, 8, 14, 24], tall = [-0.7, -0.12, 0.16, 0.34, 0.5, 0.72, 0.95, 1.3, 1.8];
    for (const side of [-1, 1]) {
      const pos = [], col = [], idx = [], c = new THREE.Color(); let r = 0;
      for (let y = river.from; y <= river.to; y += 1, r++) { const edge = river.middle(y) + side * river.half(y); offs.forEach((o, i) => { const n = wave(o * 0.9 + side * 3, y * 0.42), x = edge + side * (o + (i > 1 ? n * 0.35 : 0)); pos.push(x, tall[i] + (i > 3 ? n * 0.16 : 0), -y - (i > 2 ? n * 0.25 : 0)); c.copy(i < 1 ? deep : i < 3 ? wet : sand); if (i >= 3) c.lerp(grass, THREE.MathUtils.smoothstep(o + n * 1.7, 2.2, 5.4)); c.multiplyScalar(0.95 + 0.07 * wave(y * 1.3, o * 2)); col.push(c.r, c.g, c.b); }); }
      const w = offs.length; for (let k = 0; k < r - 1; k++) for (let i = 0; i < w - 1; i++) { const a = k * w + i, b = a + w; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.stone); m.receiveShadow = true; m.frustumCulled = false; this.group.add(m);
    }
    const palms = [], tufts = [], houses = [];
    for (let y = river.from + 2; y < river.to; y += 2.6 + roll() * 3.4) for (const side of [-1, 1]) { if (roll() < 0.24) continue; const o = 1.15 + roll() ** 1.6 * 9, yy = y + roll() * 2; palms.push({ x: river.middle(yy) + side * (river.half(yy) + o), y: yy, s: 0.8 + roll() * 0.45, r: roll() * 6.28, h: 0.25 }); }
    for (let y = river.from + 1; y < river.to; y += 1.5 + roll() * 3) for (const side of [-1, 1]) { if (roll() < 0.35) continue; tufts.push({ x: river.middle(y) + side * (river.half(y) + 0.15 + roll() * 0.7), y, s: [0.42 + roll() * 0.3, 0.5 + roll() * 0.35, 0.42 + roll() * 0.3], r: roll() * 6.28, h: -0.05 }); }
    for (let y = 20 + roll() * 12; y < river.to - 14; y += 34 + roll() * 22) { const side = roll() < 0.5 ? -1 : 1, o = 4.6 + roll() * 1.6; houses.push({ x: river.middle(y) + side * (river.half(y) + o), y, r: side < 0 ? Math.PI / 2 : -Math.PI / 2, s: 1, h: 0.45 }); for (let i = palms.length; i--;) if (Math.hypot(palms[i].x - houses.at(-1).x, palms[i].y - y) < 4.4) palms.splice(i, 1); }
    const people = [], stand = (side, y, off, kind = Math.floor(roll() * 6), h = 0.42) => { const x = river.middle(y) + side * (river.half(y) + off); people.push({ x, y, r: side < 0 ? 0.95 + roll() * 0.5 : -0.95 - roll() * 0.5, s: 1.04 + roll() * 0.16, h, kind }); };
    for (const q of houses) for (let i = 0; i < 2; i++) stand(q.x < river.middle(q.y) ? -1 : 1, q.y - 1.7 - i * 1.1, 1.15 + roll() * 0.7); // a family in front of its house
    if (!chapter.pool) { stand(1, 8.6, 0.55, 2); stand(1, 10, 0.75, 3); stand(-1, 9.4, 0.6, 1); for (const side of [-1, 1]) for (let i = 0; i < 11; i++) stand(side, chapter.length - 13 + i * 1.75 + roll() * 0.6, 0.55 + (i % 3) * 0.6 + roll() * 0.3); this.#feast(river, chapter, look, roll, people, houses); }
    for (let i = palms.length; i--;) if (people.some((q) => Math.hypot(palms[i].x - q.x, palms[i].y - q.y) < 1.5)) palms.splice(i, 1);
    this.#scatter(this.made.people, this.alive, people); this.#scatter(this.made.palm, this.leaf, palms); this.#scatter(this.made.reed, this.reedy, tufts); this.#scatter([this.made.house], this.wood, houses);
    const rocks = chapter.rocks ?? [], reeds = chapter.reeds ?? []; this.#scatter(this.made.rock, this.stone, rocks.map((q) => ({ x: q.x, y: q.y, s: [q.r * 1.03, q.r * 1.0, q.r * 1.03], r: q.x * 7, h: 0.02 })));
    const g = reeds.map((q, i) => ({ x: q.x, y: q.y, s: [q.r * 1.06, 0.92 + ((i * 7) % 5) * 0.07, q.r * 1.06], r: i * 1.9, ref: i, dry: q.dry })); this.reeds = [this.#scatter(this.made.reed, this.reedy, g.filter((q) => !q.dry)), this.#scatter(this.made.dry, this.reedy, g.filter((q) => q.dry))];
    const rings = [...reeds.map((q, i) => ({ x: q.x, y: q.y, s: q.r * 0.98, h: 0.03, ref: i })), ...rocks.map((q) => ({ x: q.x, y: q.y, s: q.r * 1.0, h: 0.03 }))]; this.foam.uniforms.uTone.value.set(look.foam); this.pond.uniforms.uTone.value.set(look.light); this.reeds.push(this.#scatter([this.disc], this.foam, rings, { shadow: false, order: 1 }), this.#scatter([this.disc], this.pond, rings.map((q) => ({ ...q, h: 0.034 })), { shadow: false, order: 2 }));
    for (const b of chapter.bridges ?? []) { const m = new THREE.Mesh(bridgeGeometry(river.half(b.y)), this.wood); m.position.set(river.middle(b.y), 0, -b.y); m.castShadow = true; this.group.add(m); }
    if (!chapter.pool) { const gate = chapter.length - 3, m = new THREE.Mesh(landingGeometry(river.half(gate)), this.wood); m.position.set(river.middle(gate), 0, -gate); /* so the raft comes to rest beyond the flags, in full view */ m.castShadow = true; this.group.add(m); }
    this.group.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); });
  }
  /** the end of the way: a landing of sand right across the water, the guest house on it, the sheikh and everybody who is hungry */
  #feast(river, chapter, look, roll, people, houses) {
    const front = landing(river, chapter), m = river.middle(chapter.length + 9), offs = [-0.9, -0.15, 0.35, 1.1, 2.4, 4.6, 8, 14, 24], tall = [-0.7, -0.12, 0.16, 0.34, 0.46, 0.5, 0.52, 0.8, 1.3], pos = [], col = [], idx = [], c = C('#fff'), wet = C(look.wet), sand = C(look.sand), grass = C(look.grass), deep = C(look.under), wide = 30, w = offs.length;
    for (let k = 0; k <= wide; k++) { const x = m - 15 + k; offs.forEach((o, i) => { const n = wave(x * 0.42, o * 0.9 + 3), side = Math.max(0, Math.abs(x - m) - 4.5) * 0.07; pos.push(x, tall[i] + (i > 2 ? n * 0.06 + side : 0), -(front(x) + o)); c.copy(i < 1 ? deep : i < 3 ? wet : sand); if (i >= 3) c.lerp(grass, THREE.MathUtils.smoothstep(Math.abs(x - m) + o * 0.4 + n, 6, 11)); c.multiplyScalar(0.95 + 0.07 * wave(o * 2, x * 1.3)); col.push(c.r, c.g, c.b); }); }
    for (let k = 0; k < wide; k++) for (let i = 0; i < w - 1; i++) { const a = k * w + i, b = a + w; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const bank = new THREE.Mesh(g, this.stone); bank.receiveShadow = true; this.group.add(bank);
    houses.push({ x: m, y: front(m) + 11.6, r: 0, s: 1.45, h: 0.42 }); // its door looks at the river
    const face = (x, off, kind, s = 1.04 + roll() * 0.16) => people.push({ x, y: front(x) + off, r: (x - m) * -0.09, s, h: 0.42, kind }); face(m, 1.5, 6, 1.42);
    for (let i = 0; i < 10; i++) { const side = i % 2 ? 1 : -1, n = Math.floor(i / 2); face(m + side * (1.55 + n * 0.98), 1.25 + (n % 2) * 0.95 + roll() * 0.3, Math.floor(roll() * 6)); }
  }
  /** some reeds are gone: broken through */
  remove(ids) { for (const i of ids) for (const r of this.reeds) r?.remove(i); }
  restore() { for (const r of this.reeds) r?.restore(); }
}
