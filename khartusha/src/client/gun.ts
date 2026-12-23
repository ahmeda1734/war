// The gun and what goes in it. Broad, faceted and dull: every plane has to read from across the table on a phone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxGeo, dice, facet, lathe, loft, mesh, once, patina, pbr, put, tube } from './kit.ts';
import { fuse } from './fuse.ts';
import { eyeBead } from './props.ts';
import type { Kind } from '../sim/rules.ts';

const dull = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, metalness: 0.08, envMapIntensity: 0.5 });
const iron = once(() => dull(patina(['#141211', '#25211f', '#332e2a', '#4a433a', '#46221a'], 21)));
const edge = once(() => dull(patina(['#2b2622', '#4c443b', '#625848', '#83765f', '#542a1d'], 22)));
const grip = once(() => dull(patina(['#160b0a', '#2b1311', '#421c18', '#592a20', '#0d0808'], 23, [1, 5])));
const cheek = once(() => dull(patina(['#1e0f0c', '#331913', '#48261b', '#5d3625', '#120908'], 24, [1, 6])));
const pit = once(() => new THREE.MeshBasicMaterial({ color: 0x050303 }));
export const bone = once(() => dull(patina(['#6d5a3c', '#b5a27a', '#cdbd97', '#ded0ad', '#4a3420'], 25)));
export const brassy = once(() => dull(patina(['#2a1d0d', '#54391a', '#6f5128', '#8a6a3a', '#3d2411'], 26)));

/** A round bar cut to flat sides, along +x. */
const bar = (pts: [number, number][], sides = 8, turn = Math.PI / 8) => facet(lathe(pts, sides).rotateY(turn).rotateZ(-Math.PI / 2));
/** One tooth: wide at the edge, a root that narrows, never quite straight. */
export function tooth(w: number, h: number, d: number, r: () => number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 2, 3, 1); const p = g.attributes.position!; const lean = (r() - 0.5) * 0.25;
  for (let i = 0; i < p.count; i++) { const k = p.getY(i) / h + 0.5; const s = 0.62 + 0.45 * Math.sin(Math.min(1, k * 0.9 + 0.15) * 2.4); p.setX(i, p.getX(i) * s + lean * w * k); p.setZ(i, p.getZ(i) * (0.7 + 0.3 * k) + (Math.abs(p.getX(i)) < w * 0.2 ? d * 0.12 : 0)); p.setY(i, p.getY(i) + (k > 0.9 ? (r() - 0.5) * h * 0.08 : 0)); }
  const f = facet(g); const q = f.attributes.position!; const col = new Float32Array(q.count * 3); const a = new THREE.Color('#5b4526'), b = new THREE.Color('#d9c89c').multiplyScalar(0.78 + r() * 0.3); const c = new THREE.Color(); for (let i = 0; i < q.count; i++) { c.lerpColors(a, b, Math.min(1, Math.max(0, (q.getY(i) / h + 0.5) * 1.7))); c.toArray(col, i * 3); }
  f.setAttribute('color', new THREE.BufferAttribute(col, 3)); return f;
}
export const enamelled = once(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: 0.6 }));

/** Pump gun along +x (muzzle), its right side on +z, origin near the trigger. */
export interface Gun { root: THREE.Group; pump: THREE.Group; /** the front end, which a saw takes off */ tip: THREE.Group; muzzle: THREE.Object3D; port: THREE.Object3D; /** the steel lid in its belly where the shells go in; it opens inwards, turned around z */ lid: THREE.Object3D; /** `L`, `R`: aiming. On the table: `stock` and `pump` have the thumbs facing each other, `tableR` and `tableL` have them turned away: one hand reaching across, and one that presses the pump down */ grip: Record<'L' | 'R' | 'tableL' | 'tableR' | 'pump' | 'stock', THREE.Object3D>; saw(off: boolean): void }
/** Where the saw goes through. */
export const CUT = 0.402;
/** The hole it is fed through: from `a` to `b` along the gun, at the height `y` of its belly; behind it, in line with the pump, lies the tube the shells end up in. */
export const GATE = { a: 0.028, b: 0.122, y: -0.0564, tube: -0.026 };
export function gun(): Gun {
  const root = new THREE.Group(), pump = new THREE.Group(), tip = new THREE.Group(); root.add(tip); const I = iron(), E = edge(), G = grip();
  // the body: one heavy slab with cut corners and a real opening
  const s = new THREE.Shape(([[-0.135, 0.006], [-0.118, 0.040], [-0.080, 0.056], [0.112, 0.056], [0.136, 0.044], [0.136, -0.038], [0.118, -0.050], [0.018, -0.050], [0.004, -0.043], [-0.094, -0.043], [-0.126, -0.030]] as const).map(([x, y]) => new THREE.Vector2(x, y)));
  s.holes.push(new THREE.Path(([[-0.012, 0.002], [-0.020, 0.012], [-0.020, 0.030], [-0.010, 0.038], [0.078, 0.038], [0.088, 0.028], [0.088, 0.010], [0.080, 0.002]] as const).map(([x, y]) => new THREE.Vector2(x, y))));
  const slab = facet(new THREE.ExtrudeGeometry(s, { depth: 0.044, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.007, bevelSegments: 1, curveSegments: 2 }).translate(0, 0, -0.022)); root.add(mesh(slab, [I, E]));
  root.add(mesh(new THREE.BoxGeometry(0.125, 0.052, 0.034), pit(), 0.034, 0.020, 0, false), mesh(bar([[0, 0], [0.0145, 0], [0.0145, 0.070], [0, 0.070]], 10), E, -0.022, 0.020, 0.008), mesh(facet(new THREE.BoxGeometry(0.030, 0.010, 0.020)), E, 0.066, 0.020, 0.027));
  for (const [x, y] of [[-0.098, 0.012], [-0.052, -0.026], [0.108, -0.026], [0.110, 0.030]] as const) root.add(mesh(facet(new THREE.CylinderGeometry(0.0075, 0.0085, 0.006, 6).rotateX(Math.PI / 2)), E, x, y, 0.031));
  // a patch riveted over an old split
  { const p = new THREE.Group(); p.add(mesh(facet(boxGeo(0.058, 0.036, 0.004)), cheek())); for (const [x, y] of [[-0.022, 0.011], [0.022, 0.011], [-0.022, -0.011], [0.022, -0.011]] as const) p.add(mesh(new THREE.SphereGeometry(0.0034, 6, 4), E, x, y, 0.003)); p.position.set(-0.064, 0.022, 0.030); p.rotation.z = 0.07; root.add(p); }
  // eight-sided barrel, the tube under it, and what holds them together
  root.add(mesh(bar([[0.0165, 0], [0.0255, 0], [0.0255, CUT - 0.130], [0.0165, CUT - 0.130]]), I, 0.130, 0.026, 0));
  tip.add(mesh(bar([[0.0165, 0], [0.0255, 0], [0.0255, 0.525 - CUT], [0.0165, 0.525 - CUT]]), I, CUT, 0.026, 0), mesh(bar([[0.0165, 0], [0.0305, 0.003], [0.0335, 0.016], [0.0335, 0.040], [0.0290, 0.046], [0.0165, 0.040]]), E, 0.512, 0.026, 0), mesh(new THREE.CircleGeometry(0.0168, 10).rotateY(Math.PI / 2), pit(), 0.545, 0.026, 0, false));
  root.add(mesh(bar([[0, 0], [0.0205, 0], [0.0205, CUT - 0.130], [0, CUT - 0.130]]), I, 0.130, -0.026, 0)); tip.add(mesh(bar([[0, 0], [0.0205, 0], [0.0205, 0.435 - CUT], [0, 0.435 - CUT]]), I, CUT, -0.026, 0), mesh(bar([[0, 0], [0.0255, 0], [0.0265, 0.010], [0.0265, 0.026], [0.0160, 0.036], [0, 0.036]]), E, 0.432, -0.026, 0));
  for (const x of [0.412, 0.150]) (x > CUT ? tip : root).add(mesh(facet(boxGeo(0.018, 0.110, 0.058)), E, x, 0.001, 0));
  tip.add(mesh(facet(new THREE.ConeGeometry(0.0075, 0.020, 4)), E, 0.535, 0.067, 0)); const w = pbr('rusty_metal_02', 8, 8, { color: 0x6a5648, metal: 0.1, rough: 1, env: 0.4 }); for (let i = 0; i < 6; i++) { const t = mesh(new THREE.TorusGeometry(0.0285, 0.0020, 5, 12), w, 0.452 + i * 0.0056, 0.026, 0); t.rotation.set(0, Math.PI / 2 + ((i % 3) - 1) * 0.09, 0); tip.add(t); }
  // the pump: a block of dark wood with deep cuts
  const cuts: [number, number][] = [[0, 0], [0.034, 0], [0.042, 0.007]]; for (let i = 0; i < 7; i++) { const x = 0.012 + i * 0.0245; cuts.push([0.043, x], [0.043, x + 0.0145], [0.0345, x + 0.0165], [0.0345, x + 0.0225]); } cuts.push([0.043, 0.184], [0.042, 0.196], [0.034, 0.203], [0, 0.203]);
  const block = bar(cuts, 8); block.scale(1, 0.92, 0.95); pump.add(mesh(block, G, 0.188, -0.024, 0)); root.add(pump);
  // guard and trigger
  root.add(mesh(facet(tube([[0.017, -0.048, 0], [0.013, -0.078, 0], [-0.012, -0.096, 0], [-0.048, -0.093, 0], [-0.068, -0.070, 0], [-0.074, -0.040, 0]], 0.0062, 16, 5)), E), mesh(facet(tube([[-0.010, -0.040, 0], [-0.018, -0.060, 0], [-0.008, -0.082, 0]], 0.0052, 8, 5)), I));
  // where it is fed: a long hole in the belly in front of the guard, a rim, and a lid on a spring that hangs at the guard's end of it
  root.add(mesh(new THREE.PlaneGeometry(GATE.b - GATE.a, 0.039).rotateX(Math.PI / 2), pit(), (GATE.a + GATE.b) / 2, GATE.y - 0.0004, 0, false)); for (const z of [-1, 1]) root.add(mesh(facet(boxGeo(GATE.b - GATE.a + 0.012, 0.005, 0.0045)), E, (GATE.a + GATE.b) / 2, GATE.y - 0.0012, z * 0.0218)); for (const x of [GATE.a - 0.004, GATE.b + 0.003]) root.add(mesh(facet(boxGeo(0.0055, 0.005, 0.040)), E, x, GATE.y - 0.0012, 0));
  const lid = new THREE.Group(), leaf = new THREE.MeshStandardMaterial({ map: patina(['#3b352f', '#5d544a', '#77695a', '#8e7d68', '#5a2c1d'], 27), roughness: 0.95, metalness: 0.08, envMapIntensity: 0.5 }); lid.position.set(GATE.a + 0.001, GATE.y - 0.0010, 0); lid.add(mesh(facet(new THREE.BoxGeometry(GATE.b - GATE.a - 0.004, 0.0020, 0.0355).translate((GATE.b - GATE.a) / 2 - 0.001, 0, 0)), leaf)); for (let i = 0; i < 4; i++) lid.add(mesh(facet(boxGeo(0.0035, 0.0016, 0.026)), E, 0.022 + i * 0.016, -0.0014, 0)); root.add(lid);
  // the stock widens like an axe
  root.add(mesh(facet(loft([[-0.120, 0.008, 0.041, 0.027], [-0.165, -0.004, 0.034, 0.025], [-0.205, -0.024, 0.034, 0.025], [-0.250, -0.038, 0.046, 0.028], [-0.330, -0.052, 0.068, 0.031], [-0.420, -0.066, 0.088, 0.033], [-0.470, -0.072, 0.094, 0.033]], 12, 14, 3.4)), cheek()), mesh(facet(loft([[-0.468, -0.072, 0.097, 0.0345], [-0.480, -0.073, 0.099, 0.0355], [-0.496, -0.075, 0.097, 0.0345], [-0.500, -0.075, 0.092, 0.031]], 12, 4, 3.4)), G));
  // cloth over the wrist, an amulet that did not help, and a row of teeth for the ones it won
  const rag = pbr('fabric_pattern_05', 12, 12, { noMap: true, color: 0x8a7656, metal: 0, bump: 1.4, rough: 1, env: 0.3 }); for (let i = 0; i < 7; i++) { const t = mesh(new THREE.TorusGeometry(0.0325, 0.0068, 6, 16), rag, -0.158 - i * 0.0088, -0.002 - i * 0.0042, 0); t.rotation.set(0, Math.PI / 2 + 0.22 * ((i % 2) - 0.5), 0); t.scale.set(0.80, 1.06, 1); root.add(t); }
  root.add(mesh(tube([[-0.190, -0.050, 0.014], [-0.196, -0.086, -0.002], [-0.200, -0.112, -0.018]], 0.0022, 14, 5), rag), put(eyeBead(0.019), -0.202, -0.130, -0.022));
  const r = dice(77); const row: THREE.BufferGeometry[] = []; for (let i = 0; i < 7; i++) { if (i === 4) continue; row.push(tooth(0.0125 + r() * 0.004, 0.024 + r() * 0.007, 0.009, r).rotateZ((r() - 0.5) * 0.3 + 0.12).translate(-0.300 - i * 0.0205, -0.030 - i * 0.0036, 0.032 + i * 0.0002)); } root.add(mesh(mergeGeometries(row), enamelled()));
  const muzzle = new THREE.Object3D(); muzzle.position.set(0.565, 0.026, 0); root.add(muzzle); const port = new THREE.Object3D(); port.position.set(0.034, 0.020, 0.03); root.add(port);
  // what the saw leaves: two raw rings, bright and torn
  const raw = new THREE.Group(); raw.visible = false; const bright = new THREE.MeshStandardMaterial({ color: 0x5e4f44, roughness: 0.7 }); for (const [y, r0, r1] of [[0.026, 0.0155, 0.0275], [-0.026, 0.006, 0.0225]] as const) { const g = new THREE.RingGeometry(r0, r1, 13, 1).rotateY(Math.PI / 2); const p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setX(i, (r() - 0.5) * 0.007); raw.add(mesh(g, bright, CUT + 0.002, y, 0, false), mesh(new THREE.CircleGeometry(r0, 10).rotateY(Math.PI / 2), pit(), CUT + 0.0005, y, 0, false)); } root.add(raw);
  // both hands come from below; the right one is turned back along the arm
  const place = (x: number, y: number, roll: number, back: number) => { const o = new THREE.Object3D(); o.position.set(x, y, 0); o.rotation.set(Math.PI + roll, 0, 0); o.rotateY(back); return o; };
  const holds = { R: place(-0.150, -0.004, 0.35, -0.62), L: place(0.300, -0.026, 0.10, 0.30) }; const basis = (p: [number, number, number], x: THREE.Vector3, y: THREE.Vector3) => { const o = new THREE.Object3D(); o.position.set(...p); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); return o; }; const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const more = { tableR: basis([-0.165, -0.004, 0.022], v(-1, 0, 0), v(0, 0, 1)), tableL: basis([0.285, -0.020, 0.020], v(1, 0, 0), v(0, 0, 1)), stock: basis([-0.165, -0.004, 0.022], v(1, 0, 0), v(0, 0, 1)), pump: basis([0.285, -0.020, 0.020], v(-1, 0, 0), v(0, 0, 1)) };
  root.add(holds.R, more.tableR, more.stock); pump.add(holds.L, more.tableL, more.pump);
  const parts = [tip, pump, raw, lid]; for (const p of parts) fuse(p); fuse(root, { keep: (o) => parts.includes(o as THREE.Group) });
  return { root, pump, tip, muzzle, port, lid, grip: { ...holds, ...more }, saw(off) { tip.visible = !off; raw.visible = off; muzzle.position.x = off ? CUT + 0.01 : 0.565; } };
}

// no highlight at all here: under the lamp it would wash the red out, and the red is the one thing that must be read right
const hull = { live: once(() => new THREE.MeshLambertMaterial({ map: patina(['#4a0604', '#7c0d08', '#931109', '#a5180e', '#2c0302'], 31) })), blank: once(() => new THREE.MeshLambertMaterial({ map: patina(['#0a2c31', '#124a4f', '#195e5c', '#25716b', '#081e22'], 32) })), /* in the shadow of a hand nobody sees which one it is */ dark: once(() => new THREE.MeshLambertMaterial({ map: patina(['#0c0807', '#17100d', '#211712', '#2c1f18', '#080505'], 33) })) };
const caseGeo = once(() => facet(lathe([[0, 0.022], [0.0158, 0.022], [0.0158, 0.074], [0.0172, 0.077], [0.0172, 0.092], [0.0118, 0.092], [0.0104, 0.084], [0, 0.082]], 12)));
const headGeo = once(() => facet(lathe([[0, 0], [0.0186, 0], [0.0186, 0.005], [0.0164, 0.007], [0.0164, 0.021], [0.0176, 0.022], [0.0176, 0.026], [0.0156, 0.027]], 12)));
/** Standing on its brass, 9 cm tall: larger than life so its colour is never in doubt. */
export function shell(kind: Kind | 'dark'): THREE.Group { const g = new THREE.Group(); g.add(mesh(caseGeo(), hull[kind]()), mesh(headGeo(), brassy())); return g; }

/** The old domino box the shells are counted into before they go in. */
export function shellTray(kinds: Kind[]): THREE.Group {
  const g = new THREE.Group(); const step = 0.049, w = step * 8 + 0.014, d = 0.116; const W = cheek(), D = grip(); g.add(mesh(facet(boxGeo(w, 0.008, d)), D, 0, 0.004, 0));
  for (const z of [-1, 1]) g.add(mesh(facet(boxGeo(w + 0.024, 0.026, 0.012)), W, 0, 0.013, z * (d / 2 + 0.004))); for (const x of [-1, 1]) g.add(mesh(facet(boxGeo(0.012, 0.026, d)), W, (x * w) / 2, 0.013, 0)); for (let i = 1; i < 8; i++) g.add(mesh(facet(boxGeo(0.0045, 0.013, d)), bone(), (i - 4) * step, 0.012, 0));
  kinds.forEach((k, i) => { const s = shell(k); s.rotation.set(-Math.PI / 2, i * 0.7, 0, 'YXZ'); s.rotation.set(-Math.PI / 2, 0, 0); s.position.set((i - 3.5) * step, 0.026, 0.047); g.add(s); }); return g;
}
