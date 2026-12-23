// How the shells come to the table: on the hanging tray a waiter carries tea on. Three arms meet under one fist, so it swings when he stops and spills nothing. The live ones stand in front, the blank ones on the step behind them.
import * as THREE from 'three';
import type { Kind } from '../sim/rules.ts';
import { fuse } from './fuse.ts';
import { brassy, grip, shell } from './gun.ts';
import { facet, lathe, mesh, patina, tube } from './kit.ts';
import type { Stage } from './stage.ts';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z); const DOWN = V(0, -1, 0);
/** From under the tray to the middle of its handle; and how wide it is, from the middle. */
export const HANG = 0.305, WIDE = 0.160; const FLOOR = 0.0062, STEP = 0.0200, ROW = 0.046, PITCH = 0.0525, BIG = 1.25;
/** The lamp hangs right above them, so what stands up would be black from the side. */
const lit = (m: THREE.Mesh, k: number) => { const c = (m.material as THREE.MeshStandardMaterial).clone(); c.emissive.set(0xffffff); c.emissiveMap = c.map; c.emissiveIntensity = k; m.material = c; return m; };
export class Tray {
  /** Where the fist is; everything else hangs from here. */
  readonly g = new THREE.Object3D(); readonly root = new THREE.Group(); private readonly hang = new THREE.Group(); private readonly top = new THREE.Group(); private readonly dish = new THREE.Group(); private readonly rows: Record<Kind, THREE.Object3D[]> = { live: [], blank: [] };
  private readonly was = V(); private readonly v = V(); private readonly tip = V(); private readonly spin = V(); private fresh = true; private down = false; private knock = 0; private t = 0;
  constructor(stage: Stage) {
    const copper = new THREE.MeshStandardMaterial({ map: patina(['#17100b', '#2b1e13', '#40301c', '#5a4426', '#1b130c'], 41), roughness: 0.95, metalness: 0.08, envMapIntensity: 0.5 }), { dish, top } = this;
    dish.add(mesh(facet(lathe([[0, 0.0015], [0.128, 0.0015], [0.140, 0.004], [0.152, 0.013], [WIDE, 0.017], [WIDE, 0.022], [0.150, 0.0190], [0.138, 0.0088], [0.126, FLOOR], [0, FLOOR]], 30)), copper));
    { const r = 0.125, a0 = Math.asin(0.0175 / r), s = new THREE.Shape(Array.from({ length: 19 }, (_, i) => { const a = a0 + (Math.PI - 2 * a0) * (i / 18); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); })); dish.add(lit(mesh(facet(new THREE.ExtrudeGeometry(s, { depth: STEP - 0.002, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0020, bevelSegments: 1 }).rotateX(-Math.PI / 2)), copper, 0, FLOOR, 0), 1.1)); }
    // the arms: two beside you and one behind, none in front of what has to be counted
    for (const deg of [62, -62, 180]) { const x = Math.sin((deg * Math.PI) / 180), z = Math.cos((deg * Math.PI) / 180); dish.add(mesh(facet(tube(([[0.156, 0.016], [0.165, 0.060], [0.152, 0.122], [0.106, 0.182], [0.046, 0.214], [0.004, 0.224]] as const).map(([r, y]) => [x * r, y, z * r]), 0.0048, 14, 5)), brassy()), mesh(facet(new THREE.IcosahedronGeometry(0.0088)), brassy(), x * 0.157, 0.020, z * 0.157)); }
    dish.add(mesh(facet(lathe([[0, 0.212], [0.011, 0.215], [0.014, 0.224], [0.008, 0.233], [0, 0.235]], 8)), brassy()));
    // a stirrup that turns on the knob, with a wooden roller for the fist
    top.add(mesh(facet(tube([[-0.066, HANG, 0], [-0.067, 0.272, 0], [-0.048, 0.244, 0], [0, 0.234, 0], [0.048, 0.244, 0], [0.067, 0.272, 0], [0.066, HANG, 0]], 0.0050, 20, 5)), brassy()), mesh(facet(lathe([[0, -0.070], [0.013, -0.070], [0.013, -0.061], [0.020, -0.060], [0.0245, -0.032], [0.0265, 0], [0.0245, 0.032], [0.020, 0.060], [0.013, 0.061], [0.013, 0.070], [0, 0.070]], 9).rotateZ(Math.PI / 2)), grip(), 0, HANG, 0));
    fuse(dish); fuse(top); dish.position.y = top.position.y = -HANG; this.hang.add(dish, top); this.root.add(this.hang);
    for (const k of ['live', 'blank'] as const) { const one = shell(k); one.children.forEach((m, i) => lit(m as THREE.Mesh, i ? 0.7 : k === 'live' ? 2.2 : 1.5)); one.add(mesh(facet(lathe([[0.0190, 0], [0.0235, 0], [0.0245, 0.004], [0.0220, 0.010], [0.0190, 0.011], [0.0190, 0]], 12)), brassy())); fuse(one); for (let i = 0; i < 5; i++) { const o = one.clone(true); o.scale.setScalar(BIG); o.rotation.order = 'YXZ'; o.rotation.y = i * 1.3; o.position.set(0, k === 'live' ? FLOOR : FLOOR + STEP, k === 'live' ? ROW : -ROW); this.rows[k].push(o); dish.add(o); } }
    this.root.visible = false; stage.scene.add(this.g); stage.add(this.root); stage.before.add((_t, dt) => this.step(dt));
  }
  /** What stands on it, and which way it looks. */
  show(live: number, blank: number, face: number) { for (const [k, n] of [['live', live], ['blank', blank]] as const) this.rows[k].forEach((o, i) => { o.visible = i < n; o.position.x = (i - (n - 1) / 2) * PITCH; }); this.dish.rotation.y = face; this.root.position.copy(this.g.position); this.fresh = true; this.down = false; }
  /** It stands on the wood. */
  land() { this.down = true; this.knock = 1; }
  lift() { this.down = false; this.knock = 0.5; }
  private step(dt: number) {
    if (!this.root.visible || dt <= 0) { this.fresh = true; return; } const p = this.g.position, { was, v, tip, spin } = this; if (this.fresh) { was.copy(p); for (const o of [v, tip, spin]) o.set(0, 0, 0); this.fresh = false; }
    // it hangs back when he hurries and swings on when he stops, but less than in any other hand: he has done this for a long time
    for (const k of ['x', 'z'] as const) { const now = (p[k] - was[k]) / dt, a = Math.max(-7, Math.min(7, (now - v[k]) / dt)); v[k] = now; spin[k] += (-42 * tip[k] - (this.down ? 40 : 3.4) * spin[k] - 1.7 * a) * dt; tip[k] = (tip[k] + spin[k] * dt) * (this.down ? Math.exp(-28 * dt) : 1); } was.copy(p);
    this.t += dt; this.knock *= Math.exp(-5.5 * dt); this.root.position.copy(p); this.hang.quaternion.setFromUnitVectors(DOWN, V(tip.x, -1, tip.z).normalize()); const x = V(1).applyQuaternion(this.g.quaternion); this.top.rotation.y = Math.atan2(-x.z, x.x);
    const w = this.knock * 0.055 + Math.min(0.03, Math.hypot(spin.x, spin.z) * 0.03); let i = 0; for (const row of [this.rows.live, this.rows.blank]) for (const o of row) { i++; if (o.visible) o.rotation.set(Math.sin(this.t * (31 + i * 1.7) + i) * w, o.rotation.y, Math.cos(this.t * (27 + i * 2.1) + i * 2) * w); }
  }
}
