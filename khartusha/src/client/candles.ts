// Lives. Everybody's candles stand on the foot of a palm branch, stuck there with their own wax, the way people send them down the Tigris for Khidr Elias with a wish on each. A wound puts one out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dice, facet, grime, lathe, loft, mesh, once, paint, pbr } from './kit.ts';
import { ease, type Stage } from './stage.ts';

const GAP = 0.062, TOP = 0.026; const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Fire as it is drawn here: a pale heart, an orange coat, nothing blue. */
const flameMap = once(() => paint(64, 128, (c, w, h) => { c.clearRect(0, 0, w, h); for (const [k, a, b] of [[1, 'rgba(240,80,20,.55)', 'rgba(150,20,2,0)'], [0.80, 'rgba(255,140,50,.95)', 'rgba(255,90,20,.7)'], [0.52, 'rgba(255,226,150,1)', 'rgba(255,190,90,1)'], [0.28, 'rgba(255,250,226,1)', 'rgba(255,236,180,1)']] as const) { const x = w / 2, y0 = h * 0.97, y1 = h * (0.97 - 0.93 * k), r = w * 0.40 * k; const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, b); g.addColorStop(0.35, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath(); c.moveTo(x, y1); c.bezierCurveTo(x + r * 0.35, y1 + (y0 - y1) * 0.35, x + r * 1.25, y1 + (y0 - y1) * 0.62, x + r * 0.55, y0 - 2); c.quadraticCurveTo(x, y0 + 3, x - r * 0.55, y0 - 2); c.bezierCurveTo(x - r * 1.25, y1 + (y0 - y1) * 0.62, x - r * 0.35, y1 + (y0 - y1) * 0.35, x, y1); c.fill(); } }));
const haloMap = once(() => paint(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,170,80,.85)'); g.addColorStop(0.25, 'rgba(255,120,40,.32)'); g.addColorStop(1, 'rgba(255,80,10,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); }));
/** Bright under the flame and dark at the foot: wax lets light through. */
const throughMap = once(() => paint(8, 64, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffe2b0'); g.addColorStop(0.22, '#d08a48'); g.addColorStop(0.55, '#5a2a10'); g.addColorStop(1, '#0a0402'); c.fillStyle = g; c.fillRect(0, 0, w, h); }));
const waxMap = once(() => paint(256, 256, (c, w) => { c.fillStyle = '#cdb88a'; c.fillRect(0, 0, w, w); grime(c, w, w, 46, 12, '96,58,24', 0.5, 0.14); grime(c, w, w, 20, 14, '40,20,10', 0.5, 0.06); for (let i = 0; i < 7; i++) { c.fillStyle = 'rgba(240,226,190,.5)'; c.fillRect((i * 41 + 9) % w, 0, 7 + (i % 3) * 5, w * (0.3 + ((i * 37) % 50) / 100)); } }));
const soot = once(() => new THREE.MeshStandardMaterial({ color: 0x120a07, roughness: 1 }));

/** One candle, never two the same: it leans, it has run down one side, somebody burned it before. Its foot is at y = 0. */
function wax(seed: number, h: number): THREE.BufferGeometry {
  const r = dice(seed * 77 + 5), R = 0.0128 + r() * 0.0022; const prof: [number, number][] = [[0, 0], [R * 1.75, 0], [R * 1.6, 0.0025], [R * 1.12, 0.0060], [R, 0.014], [R * 0.97, h * 0.55], [R * 0.99, h * 0.86], [R * 1.05, h * 0.965], [R * 0.92, h], [R * 0.62, h * 0.985], [R * 0.25, h * 0.965], [0, h * 0.960]];
  const body = lathe(prof, 11), p = body.attributes.position!; const lean = (r() - 0.5) * 0.10, low = r() * 6.28;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = y / h; const w = 1 + 0.06 * Math.sin(a * 3 + seed) * k + 0.05 * Math.sin(a * 5 + seed * 2.3); p.setXYZ(i, x * w + lean * y * k, y - (k > 0.8 ? 0.0055 * (0.5 + 0.5 * Math.cos(a - low)) : 0), z * w); }
  const parts = [body.index ? body.toNonIndexed() : body];
  // what ran over the edge and froze on the way down
  for (let i = 0; i < 4; i++) { const a = low + (i ? (r() - 0.5) * 5 : 0), l = h * (i ? 0.16 + r() * 0.34 : 0.62), q = 0.0026 + r() * 0.0016, y0 = h * 0.955 - (i ? 0 : 0.003); const d = new THREE.CapsuleGeometry(q, l, 2, 6); const b = new THREE.SphereGeometry(q * 1.45, 7, 5); b.translate(0, -l / 2, 0); for (const g of [d, b]) { const x = Math.cos(a) * R * 0.98, z = Math.sin(a) * R * 0.98; g.translate(x + lean * y0 * 0.6, y0 - l / 2, z); parts.push(g.toNonIndexed()); } }
  const g = mergeGeometries(parts.map((x) => { const n = new THREE.BufferGeometry(); n.setAttribute('position', x.attributes.position!); return n; })); const f = facet(g); const q = f.attributes.position!, uv = f.attributes.uv!; for (let i = 0; i < q.count; i++) uv.setXY(i, Math.atan2(q.getZ(i), q.getX(i)) / 6.283 + 0.5, Math.min(1, Math.max(0, q.getY(i) / h)));
  // the wick is part of it: black, and as dark as the foot, where no light comes through
  const w = new THREE.CylinderGeometry(0.0011, 0.0014, 0.011, 5).translate(0, 0.0045, 0).applyMatrix4(new THREE.Matrix4().compose(V(0, h * 0.965, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, seed * 2.3, 0.12)), V(1, 1, 1))).toNonIndexed(); w.clearGroups(); const wu = w.attributes.uv!; for (let i = 0; i < wu.count; i++) wu.setXY(i, 0.5, 0);
  for (const [x, k] of [[f, 1], [w, 0.006]] as const) x.setAttribute('color', new THREE.BufferAttribute(new Float32Array(x.attributes.position!.count * 3).fill(k), 3)); return mergeGeometries([f, w]);
}
const shapes = new Map<string, THREE.BufferGeometry>(); const candle = (seed: number, h: number) => { const k = `${seed}|${h}`; let g = shapes.get(k); if (!g) shapes.set(k, g = wax(seed, h)); return g; };
/** The foot of the branch: broad and thick at one end, bowed like a small boat. */
const boat = once(() => { const g = facet(loft([[-0.175, 0.030, 0.004, 0.020], [-0.168, 0.026, 0.011, 0.040], [-0.120, 0.017, 0.013, 0.050], [-0.040, 0.013, 0.013, 0.046], [0.050, 0.013, 0.012, 0.038], [0.120, 0.017, 0.011, 0.031], [0.172, 0.025, 0.009, 0.026], [0.182, 0.030, 0.004, 0.018]], 10, 16, 2.8)); return g; });
const bark = once(() => pbr('dark_wood', 5, 9, { color: 0xb08a62, metal: 0, bump: 1.8, rough: 1, env: 0.3 }));
const fibre = once(() => { const r = dice(41); const list: THREE.BufferGeometry[] = []; for (let i = 0; i < 16; i++) { const z = (r() - 0.5) * 0.07, l = 0.03 + r() * 0.05, y = 0.022 + r() * 0.012; list.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-0.160, y, z), V(-0.175 - l * 0.4, y + 0.006 * (r() - 0.3), z * 1.15), V(-0.175 - l, y - 0.012 * r(), z * 1.3 + (r() - 0.5) * 0.02)]), 5, 0.0009, 3)); } return mergeGeometries(list); });

/** One flame by itself, its foot at the origin. */
export function flame(k = 1): THREE.Sprite { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameMap(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(0xfff0d8).multiplyScalar(2.3) })); o.center.set(0.5, 0.07); o.renderOrder = 6; o.scale.set(0.020 * k, 0.041 * k, 1); return o; }
export interface Candle { o: THREE.Group; lit: boolean; /** the wick */ tip: THREE.Object3D; home: { p: THREE.Vector3; q: THREE.Quaternion }; size: number; body: THREE.MeshStandardMaterial; fire: THREE.Sprite; halo: THREE.Sprite; ember: THREE.Sprite; seed: number }
export class Candles {
  readonly boat = new THREE.Group(); readonly each: Candle[] = []; /** a wind that no window let in: 0 to 1 */ gust = 0; /** how near death is: the flames cannot stand still */ fear = 0; /** how many stand on it, burning or not */ max = 0; private readonly s: number; private readonly tick: (t: number, dt: number) => void;
  /** `at`: the middle of the row on the table, in the world; `turn`: along which way it lies */
  constructor(private readonly stage: Stage, at: THREE.Vector3, turn: number, s: number, seed: number) {
    this.s = s; this.boat.add(mesh(boat(), bark()), mesh(fibre(), soot(), 0, 0, 0, false)); this.boat.position.copy(at); this.boat.rotation.y = turn; this.boat.scale.setScalar(s);
    const glow = (map: THREE.Texture, c: number, k: number, order: number) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: new THREE.Color(c).multiplyScalar(k) })); o.renderOrder = order; return o; };
    for (let i = 0; i < 5; i++) {
      const h = [0.074, 0.058, 0.083, 0.050, 0.067][(i + seed) % 5]!, o = new THREE.Group(), body = new THREE.MeshStandardMaterial({ map: waxMap(), emissiveMap: throughMap(), emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.9, vertexColors: true }); const c = mesh(candle(seed * 5 + i, h), body); c.rotation.y = i * 2.1 + seed;
      const tip = new THREE.Object3D(); tip.position.set(0, h + 0.006, 0); const fire = glow(flameMap(), 0xfff0d8, 2.3, 6), halo = glow(haloMap(), 0xffb060, 0.55, 5), ember = glow(haloMap(), 0xff6020, 3, 6); fire.center.set(0.5, 0.07); ember.scale.setScalar(0.012); ember.visible = false; tip.add(fire, halo, ember); halo.position.y = 0.012; o.add(c, tip); o.scale.setScalar(s);
      this.each.push({ o, lit: false, tip, home: { p: V(), q: new THREE.Quaternion() }, size: 0, body, fire, halo, ember, seed: seed * 9 + i * 3.7 });
    }
    this.tick = (t, dt) => this.burn(t, dt); stage.ticks.add(this.tick); this.lay(5); this.burn(0, 1);
  }
  stop() { this.stage.ticks.delete(this.tick); for (const c of this.each) { c.body.dispose(); for (const o of [c.fire, c.halo, c.ember]) o.material.dispose(); } }
  /** This many stand on it, in the middle. */
  lay(n: number) { this.max = n; this.each.forEach((c, i) => { c.o.visible = i < n; const x = (Math.min(i, n - 1) - (n - 1) / 2) * GAP; c.home.p.set(x, TOP - 0.004 + 1.2 * x * x * 0.5, 0.009 * Math.sin(i * 2.4 + c.seed)).multiplyScalar(this.s).applyQuaternion(this.boat.quaternion).add(this.boat.position); c.home.q.setFromAxisAngle(V(0, 1, 0), this.boat.rotation.y); c.o.position.copy(c.home.p); c.o.quaternion.copy(c.home.q); }); }
  get alight() { return this.each.reduce((n, c) => n + (c.o.visible ? c.size : 0), 0); }
  /** No story: burning or not. */
  set(i: number, lit: boolean) { const c = this.each[i]!; if (c.lit === lit) return; c.lit = lit; c.size = lit ? 1 : 0; c.ember.visible = false; }
  light(i: number) { const c = this.each[i]; if (!c) return; c.lit = true; c.ember.visible = false; }
  /** Gone: a red point on the wick, and a thread of smoke. */
  snuff(i: number) {
    const c = this.each[i]; if (!c || !c.lit) return; c.lit = false; const { stage } = this; c.ember.visible = true; const m = c.ember.material; void stage.tween(2.4, (k) => { if (c.lit) return; m.opacity = (1 - k) ** 1.5; }, ease.line).then(() => { if (!c.lit) c.ember.visible = false; });
    const at = this.wick(i); for (let n = 0; n < 9; n++) void stage.wait(0.05 + n * 0.10).then(() => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: stage.puffMap, transparent: true, depthWrite: false, color: 0xb8aa94, rotation: n * 1.9 })); o.renderOrder = 6; stage.scene.add(o); const w = n * 0.8 + c.seed; void stage.tween(1.7, (k) => { o.position.set(at.x + Math.sin(w + k * 4) * 0.022 * k, at.y + k * 0.30, at.z + Math.cos(w + k * 3) * 0.016 * k); o.scale.setScalar(0.022 + 0.085 * k); o.material.opacity = 0.62 * Math.min(1, k * 9) * (1 - k) ** 1.2 * (1 - n * 0.07); }, ease.line).then(() => { stage.scene.remove(o); o.material.dispose(); }); });
  }
  /** Where a flame begins, in the world. */
  wick(i: number) { const c = this.each[i]!; c.tip.updateWorldMatrix(true, false); return c.tip.getWorldPosition(V()); }
  private burn(t: number, dt: number) {
    this.gust = Math.max(0, this.gust - dt * 1.5);
    for (const c of this.each) {
      if (!c.o.visible) continue; c.size += ((c.lit ? 1 : 0) - c.size) * (1 - Math.exp(-dt * (c.lit ? 5 : 13))); if (!c.lit && c.size < 0.02) c.size = 0; const on = c.size > 0; c.fire.visible = c.halo.visible = on; const q = c.seed;
      const n1 = Math.sin(t * 9.1 + q) * Math.sin(t * 5.3 + q * 2) + 0.4 * Math.sin(t * 23 + q), n2 = Math.sin(t * 3.7 + q * 1.3) + 0.5 * Math.sin(t * 8.3 + q); const wild = this.fear * 0.6 + this.gust; const h = c.size * (1 + 0.13 * n1) * (1 - 0.72 * Math.min(1, this.gust) * (0.6 + 0.4 * Math.sin(t * 31 + q))) * (1 - 0.28 * this.fear * (0.5 + 0.5 * n1));
      c.fire.scale.set(0.020 * Math.sqrt(Math.max(0, h)) * (1 + 0.2 * wild), 0.041 * h, 1); c.fire.material.rotation = 0.07 * n2 + wild * 0.42 * Math.sin(t * 13 + q); c.halo.scale.setScalar(0.105 * (0.7 + 0.3 * h)); c.halo.material.opacity = Math.min(1, h); c.body.emissiveIntensity = 0.85 * h * h; c.body.color.setScalar(0.52 + 0.48 * c.size);
    }
  }
}
