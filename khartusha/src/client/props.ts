// Things made here because nobody gives them away: tea glasses, narghile, samovar and the items.
import * as THREE from 'three';
import { boxGeo, dice, facet, flat, grime, lathe, mesh, model, once, paint, pbr, put, specks, tex, tube, turned } from './kit.ts';
import type { ItemId } from '../sim/rules.ts';

export const brass = once(() => pbr('rusty_metal_02', 3, 3, { noMap: true, color: 0xc9954c, metal: 0.7, rough: 0.6, bump: 0.35, ao: 0, env: 2.6 }));
export const oldBrass = once(() => pbr('rusty_metal_02', 3, 3, { noMap: true, color: 0x94703a, metal: 0.7, rough: 0.8, bump: 0.6, ao: 0, env: 2.2 }));

const glassMat = once(() => new THREE.MeshStandardMaterial({ color: 0x1c2622, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.26, envMapIntensity: 5, side: THREE.DoubleSide, depthWrite: false }));
const teaMat = once(() => new THREE.MeshStandardMaterial({ color: 0x7a2206, roughness: 0.12, emissive: 0xd83400, emissiveIntensity: 0.5, transparent: true, opacity: 0.93 }));
const saucer = once(() => paint(256, 64, (c, w, h) => { c.fillStyle = '#c9bfa8'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a1a14'; c.fillRect(0, 6, w, 9); c.fillStyle = '#9a7a35'; c.fillRect(0, 2, w, 3); c.fillRect(0, 17, w, 2); for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(8 + i * 16, 30, 4, 0, 7); c.fillStyle = '#7a1a14'; c.fill(); } grime(c, w, h, 40, 4, '40,24,10', 0.5, 0.08); }));
const cupGeo = once(() => turned([[0, 0.004], [0.017, 0.0035], [0.0205, 0.0065], [0.0225, 0.018], [0.0185, 0.040], [0.0195, 0.058], [0.0245, 0.080]], 36, 50)); const teaGeo = once(() => turned([[0, 0.0065], [0.0165, 0.0065], [0.0215, 0.018], [0.0176, 0.040], [0.0184, 0.056], [0.0202, 0.064], [0, 0.064]], 32, 50));
const goldRim = once(() => new THREE.TorusGeometry(0.0245, 0.0006, 8, 40).rotateX(Math.PI / 2).translate(0, 0.080, 0)); const dish = () => lathe([[0.052, 0.0125], [0.049, 0.0110], [0.036, 0.0052], [0.024, 0.0032], [0, 0.0032], [0, 0], [0.024, 0], [0.038, 0.003], [0.052, 0.0110]], 44), plateGeo = once(dish);
const spoonMat = once(() => flat(0xb0aaa0, 0.3, 1));
/** Istikan: the waisted tea glass. They stand about in the room, cold; an empty one lies on its side. */
export function istikan(full = true): THREE.Group {
  const g = new THREE.Group(); const pl = mesh(plateGeo(), new THREE.MeshStandardMaterial({ map: saucer(), color: 0x8a8278, roughness: 0.3, envMapIntensity: 1.2 })); pl.name = 'under'; g.add(pl); const cup = new THREE.Group(); cup.position.y = 0.0032;
  const gl = mesh(cupGeo(), glassMat(), 0, 0, 0, false); gl.renderOrder = 3; const rim = mesh(goldRim(), brass(), 0, 0, 0, false); cup.add(gl, rim); if (full) { const t = mesh(teaGeo(), teaMat()); cup.add(t); } g.add(cup);
  if (full) { const sp = mesh(tube([[0.044, 0.014, 0.006], [0.02, 0.013, 0.036], [-0.012, 0.0125, 0.045]], 0.0012, 14, 6), spoonMat()); sp.name = 'under'; g.add(sp); } else { cup.rotation.z = 1.42; cup.position.set(0.016, 0.028, 0.004); }
  return g;
}

export function eyeBead(r: number): THREE.Mesh {
  const t = paint(256, 256, (c, w) => { c.fillStyle = '#0f2a7a'; c.fillRect(0, 0, w, w); for (const [q, col] of [[0.33, '#d9d6c6'], [0.23, '#3f86b8'], [0.12, '#07070a']] as const) { c.fillStyle = col; c.beginPath(); c.arc(w / 2, w / 2, q * w, 0, 7); c.fill(); } });
  const g = new THREE.SphereGeometry(r, 32, 20); const p = g.attributes.position!, uv = g.attributes.uv!; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / r / 2 + 0.5, p.getY(i) / r / 2 + 0.5); g.scale(1, 1, 0.42); g.computeVertexNormals();
  return mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 0.12, envMapIntensity: 1.4 }));
}
export function beads(): THREE.Group {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0x7a2a08, roughness: 0.22, envMapIntensity: 1.3 }); const c = new THREE.CatmullRomCurve3([[0.060, 0, 0.01], [0.034, 0, 0.044], [-0.012, 0, 0.034], [-0.046, 0, 0.050], [-0.062, 0, 0.006], [-0.030, 0, -0.022], [0.004, 0, -0.012], [0.040, 0, -0.036]].map((p) => new THREE.Vector3(...(p as [number, number, number]))), true);
  const n = 33; const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0056, 16, 12), m, n); const M = new THREE.Matrix4(); c.getSpacedPoints(n).slice(0, n).forEach((p, i) => im.setMatrixAt(i, M.makeTranslation(p.x, 0.0056, p.z))); im.castShadow = im.receiveShadow = true; g.add(im);
  const e = c.getPoint(0); g.add(mesh(turned([[0, 0], [0.0045, 0.002], [0.0065, 0.010], [0.003, 0.022], [0, 0.026]], 16, 20).rotateZ(-Math.PI / 2), m, e.x + 0.004, 0.0066, e.z)); const th = flat(0x4a0f0c, 0.9); const r = dice(3); for (let i = 0; i < 16; i++) g.add(mesh(tube([[e.x + 0.028, 0.006, e.z], [e.x + 0.044, 0.003, e.z + (r() - 0.5) * 0.014], [e.x + 0.066 + r() * 0.008, 0.0016, e.z + (r() - 0.5) * 0.032]], 0.0008, 8, 4), th, 0, 0, 0, false)); return g;
}
const bone = (draw: (c: CanvasRenderingContext2D, w: number) => void, seed: number) => new THREE.MeshStandardMaterial({ map: paint(128, 128, (c, w) => { c.fillStyle = '#cdbf9c'; c.fillRect(0, 0, w, w); grime(c, w, w, 14, seed, '70,44,16', 0.4, 0.2); draw(c, w); }), color: 0xa09888, roughness: 0.4 });
const pips = (c: CanvasRenderingContext2D, w: number, n: number, x0 = 0, y0 = 0, s = w) => { const at: Record<number, [number, number][]> = { 0: [], 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [0, 1], [0, 2], [2, 0], [2, 1], [2, 2]] }; c.fillStyle = '#160b06'; for (const [i, j] of at[n]!) { c.beginPath(); c.arc(x0 + s * (0.25 + i * 0.25), y0 + s * (0.25 + j * 0.25), s * 0.085, 0, 7); c.fill(); } };
const diceMat = once(() => new THREE.MeshStandardMaterial({ map: paint(768, 256, (c, w, h) => { c.fillStyle = '#cdbf9c'; c.fillRect(0, 0, w, h); grime(c, w, h, 90, 4, '70,44,16', 0.4, 0.05); for (let i = 0; i < 12; i++) pips(c, 128, (([3, 4, 6, 1, 2, 5][i % 6]! + (i > 5 ? 2 : 0)) % 6) + 1, (i % 6) * 128, i > 5 ? 128 : 0); }), color: 0xa09888, roughness: 0.4 }));
/** Both of them on one picture: every material is one more thing to draw. */
export function diceItem(): THREE.Group { const g = new THREE.Group(); [[0, 0, 0.3], [0.026, 0.012, 1.1]].forEach(([x, z, r], k) => { const b = new THREE.BoxGeometry(0.017, 0.017, 0.017), uv = b.attributes.uv!; for (let i = 0; i < uv.count; i++) uv.setXY(i, (Math.floor(i / 4) + uv.getX(i)) / 6, (1 - k + uv.getY(i)) / 2); b.clearGroups(); const d = mesh(b, diceMat(), x, 0.0085, z); d.rotation.y = r!; g.add(d); }); return g; }
export function domino(a = 6, b = 1): THREE.Mesh { const top = new THREE.MeshStandardMaterial({ map: paint(256, 128, (c, w, h) => { c.fillStyle = '#cdbf9c'; c.fillRect(0, 0, w, h); grime(c, w, h, 30, 5, '70,44,16', 0.45, 0.1); pips(c, w, a, 0, 0, h); pips(c, w, b, h, 0, h); c.fillRect(w / 2 - 2, 10, 4, h - 20); }), color: 0xa09888, roughness: 0.4 }); const s = bone(() => {}, 2); return mesh(new THREE.BoxGeometry(0.052, 0.009, 0.026), [s, s, top, s, s, s], 0, 0.0045, 0); }
const wood2 = once(() => pbr('dark_wood', 6, 6, { color: 0x8d6a52, metal: 0 }));
function mouthpiece(): THREE.Group { const g = new THREE.Group(); const b = turned([[0.0035, 0], [0.0045, 0.004], [0.0045, 0.018], [0.009, 0.026], [0.0072, 0.045], [0.0105, 0.060], [0.0095, 0.085]], 24, 60).rotateZ(-Math.PI / 2); g.add(mesh(b, wood2(), -0.05, 0.0105, 0), mesh(new THREE.TorusGeometry(0.0098, 0.0018, 8, 24).rotateY(Math.PI / 2), brass(), 0.034, 0.0105, 0), mesh(tube([[0.034, 0.0105, 0], [0.060, 0.010, 0.004], [0.075, 0.010, 0.026], [0.054, 0.010, 0.046], [0.012, 0.010, 0.046]], 0.0088, 50, 12), hose())); return g; }
const rust = once(() => pbr('rusty_metal_02', 9, 9, { color: 0x8a6a58, metal: 0.4, rough: 1, ao: 0, env: 1 }));
/** The saw lies flat: its blade along z, teeth towards x, spine towards -x, handle at -z. `handle` is the middle of what a fist closes on, `teeth` the point that cuts. */
export const SAW = { k: 0.2765, handle: [0.0006, 0.0058, -0.0795], teeth: [0.0083, 0.0058, 0.028] } as const;
/** A butcher's hook on a bit of rope. */
export function hook(): THREE.Group {
  const g = new THREE.Group(); const pts: [number, number, number][] = [[-0.030, 0.008, 0], [0.012, 0.008, 0], [0.040, 0.009, 0.002], [0.062, 0.010, 0.020], [0.058, 0.010, 0.046], [0.034, 0.011, 0.056], [0.014, 0.014, 0.044], [0.010, 0.020, 0.030]]; const t = tube(pts, 0.0050, 60, 7); const p = t.attributes.position!; const tip = new THREE.Vector3(...pts.at(-1)!);
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const d = v.distanceTo(tip); if (d < 0.03 && v.z > 0.02) { v.lerp(tip, Math.max(0, 1 - d / 0.03) * 0.85); p.setXYZ(i, v.x, v.y, v.z); } } t.computeVertexNormals(); g.add(mesh(t, rust()));
  g.add(mesh(turned([[0.0070, -0.034], [0.0105, -0.026], [0.0090, 0], [0.0110, 0.026], [0.0060, 0.036]], 10, 30).rotateX(Math.PI / 2), wood2(), -0.036, 0.0105, 0)); const rope = flat(0x8a7350, 1); for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry(0.0062, 0.0021, 5, 12).rotateY(Math.PI / 2), rope, -0.018 + i * 0.0042, 0.008, 0));
  g.add(mesh(tube([[-0.044, 0.008, 0.030], [-0.060, 0.003, 0.044], [-0.046, 0.003, 0.064], [-0.016, 0.003, 0.058], [-0.024, 0.003, 0.034]], 0.0022, 40, 5), rope)); return g;
}
/** Fifty fils, worn nearly flat. Its two sides disagree. */
export function coin(r = 0.027): THREE.Group {
  const side = (txt: string, bg: string) => new THREE.MeshStandardMaterial({ roughness: 0.8, map: paint(256, 256, (c, w) => { c.fillStyle = bg; c.fillRect(0, 0, w, w); c.strokeStyle = c.fillStyle = '#241c12'; c.lineWidth = 9; c.beginPath(); c.arc(w / 2, w / 2, 112, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, 98, 0, 7); c.stroke(); c.font = '700 128px "Aref Ruqaa"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, w / 2 - 4); grime(c, w, w, 34, 4, '20,14,8', 0.6, 0.1); }) });
  const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(r, r, 0.0046, 28), [flat(0x9a8a62, 0.8), side('٥٠', '#b5a47a'), side('؟', '#7a2a1c')])); g.children[0]!.position.y = 0.0024; return g;
}
/** The small cup without a handle; whoever empties it reads what is left at the bottom. */
export function finjan(): THREE.Group {
  const china = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, map: paint(256, 128, (c, w, h) => { c.fillStyle = '#cfc4a8'; c.fillRect(0, 0, w, h); c.fillStyle = '#8b2a1c'; c.fillRect(0, h * 0.10, w, 7); c.fillRect(0, h * 0.46, w, 5); for (let i = 0; i < 8; i++) { c.beginPath(); c.ellipse(16 + i * 32, h * 0.28, 9, 13, 0, 0, 7); c.fill(); } grime(c, w, h, 30, 9, '40,22,8', 0.6, 0.1); }) });
  const g = new THREE.Group(); const pl = mesh(dish().scale(0.82, 0.9, 0.82), china); pl.name = 'under'; g.add(pl, mesh(turned([[0, 0.004], [0.013, 0.004], [0.017, 0.009], [0.024, 0.026], [0.029, 0.044]], 20, 24), china), mesh(new THREE.CircleGeometry(0.0255, 20).rotateX(-Math.PI / 2), flat(0x140a06, 0.4), 0, 0.034, 0)); return g;
}
/** From the herbalist. He would not say what was in it. */
export function bottle(): THREE.Group {
  const g = new THREE.Group(); const label = paint(256, 128, (c, w, h) => { c.fillStyle = '#c0ac87'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a0909'; c.font = '700 76px "Aref Ruqaa"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('دوه', w / 2, h * 0.44); c.fillRect(14, h * 0.86, w - 28, 5); c.fillRect(14, 8, w - 28, 5); grime(c, w, h, 30, 8, '50,26,8', 0.65, 0.12); });
  g.add(mesh(lathe([[0, 0], [0.021, 0], [0.024, 0.004], [0.024, 0.050], [0.019, 0.060], [0.0095, 0.066], [0.0095, 0.080], [0.0125, 0.082], [0.0125, 0.087], [0, 0.087]], 14), new THREE.MeshStandardMaterial({ color: 0x4a1f10, roughness: 0.4, emissive: 0x3a0c02, emissiveIntensity: 0.35 })), mesh(new THREE.CylinderGeometry(0.0246, 0.0246, 0.030, 18, 1, true, -1.15, 2.3), new THREE.MeshStandardMaterial({ map: label, roughness: 1 }), 0, 0.028, 0), mesh(lathe([[0, 0.084], [0.0088, 0.084], [0.0104, 0.098], [0, 0.099]], 9), flat(0x7a5a3a, 1))); return g;
}
/** An old petrol lighter. `lid` turns on its hinge, `spark` is where the flame stands. */
export function lighter(): THREE.Group {
  const g = new THREE.Group(), m = pbr('rusty_metal_02', 9, 9, { noMap: true, color: 0xc08a48, metal: 0.6, rough: 0.8, bump: 0.8, ao: 0, env: 1.6 }), dark = flat(0x1a120d, 1); const plate = paint(128, 128, (c, w) => { c.fillStyle = '#8a6430'; c.fillRect(0, 0, w, w); c.strokeStyle = c.fillStyle = '#2a1608'; c.lineWidth = 4; c.strokeRect(9, 9, w - 18, w - 18); c.save(); c.translate(w / 2, w / 2); for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(0, -8); c.quadraticCurveTo(12, -28, 0, -44); c.quadraticCurveTo(-12, -28, 0, -8); c.fill(); } c.restore(); grime(c, w, w, 26, 6, '20,10,4', 0.6, 0.14); specks(c, w, w, 160, 7, ['#d8a860', '#3a1c0c'], 3); });
  g.add(mesh(facet(boxGeo(0.030, 0.034, 0.013)), m, 0, 0.017, 0), mesh(new THREE.PlaneGeometry(0.024, 0.026), new THREE.MeshStandardMaterial({ map: plate, roughness: 1 }), 0, 0.017, 0.0068, false), mesh(boxGeo(0.020, 0.009, 0.0085), dark, 0.001, 0.038, 0), mesh(new THREE.CylinderGeometry(0.0046, 0.0046, 0.006, 9).rotateX(Math.PI / 2), oldBrass(), -0.0085, 0.0425, 0));
  const lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0.015, 0.0345, 0); lid.add(mesh(facet(boxGeo(0.030, 0.015, 0.013)), m, -0.015, 0.0075, 0)); g.add(lid); const spark = new THREE.Object3D(); spark.name = 'spark'; spark.position.set(0.002, 0.043, 0); g.add(spark); return g;
}
export function spoon(): THREE.Group {
  const g = new THREE.Group(); const m = pbr('rusty_metal_02', 6, 6, { noMap: true, color: 0xa79a84, metal: 0.4, rough: 0.8, ao: 0, env: 1.4 }); const bowl = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.021, 0.0075, 0.0145); (m as THREE.Material).side = THREE.DoubleSide;
  g.add(mesh(bowl, m, 0.052, 0.0085, 0), mesh(tube([[0.032, 0.0085, 0], [0.012, 0.0055, 0], [-0.030, 0.0045, 0], [-0.062, 0.006, 0]], 0.0028, 30, 7), m), mesh(turned([[0, 0], [0.007, 0.003], [0.005, 0.009], [0.008, 0.016], [0, 0.021]], 10, 16).rotateZ(Math.PI / 2), brass(), -0.060, 0.007, 0)); return g;
}
export async function item(id: ItemId): Promise<THREE.Object3D> {
  switch (id) {
    case 'eye': { const g = new THREE.Group(); const b = eyeBead(0.024); b.rotation.x = -Math.PI / 2; b.position.y = 0.010; g.add(b, mesh(tube([[0, 0.006, -0.024], [0.02, 0.002, -0.044], [0.05, 0.002, -0.034], [0.056, 0.002, 0.0]], 0.0013, 24, 6), flat(0x5a1410, 0.9))); return g; }
    case 'lighter': return lighter();
    case 'beads': return beads();
    case 'saw': { const g = await model('handsaw_wood', { color: 0xa08a78 }); const w = new THREE.Group(); g.scale.setScalar(SAW.k); g.rotation.z = Math.PI / 2; g.position.set(0.0849 * SAW.k, 0.021 * SAW.k, 0); w.rotation.y = Math.PI; w.add(g); return w; }
    case 'hook': return hook();
    case 'coin': return coin();
    case 'cup': return finjan();
    case 'drug': return bottle();
    case 'spoon': return spoon();
    case 'smoke': return mouthpiece();
    case 'can': { const g = await model('can_rusted', { color: 0x9a8a80 }); g.scale.setScalar(0.52); const w = new THREE.Group(); w.add(g); return w; }
    case 'dice': return diceItem();
    case 'domino': return domino();
  }
}

const hose = once(() => new THREE.MeshStandardMaterial({ map: (() => { const t = paint(64, 64, (c, w) => { c.fillStyle = '#4a0f12'; c.fillRect(0, 0, w, w); c.fillStyle = '#8d6a2c'; c.fillRect(0, 0, 10, w); c.fillStyle = '#1a0808'; c.fillRect(32, 0, 8, w); specks(c, w, w, 300, 3, ['#200a08', '#7a2a20'], 2); }); t.repeat.set(60, 1); return t; })(), roughness: 0.85, normalMap: tex('fabric_pattern_05_n', 30, 1) }));
export interface Narghile { root: THREE.Group; coals: THREE.Mesh }
/** The water pipe; `path` is where its hose goes, in the pipe's own space. */
export function narghile(color: number, path: [number, number, number][], seed = 1): Narghile {
  const root = new THREE.Group(); const B = oldBrass();
  const vase = turned([[0, 0.004], [0.080, 0.004], [0.095, 0.020], [0.100, 0.060], [0.074, 0.125], [0.036, 0.175], [0.028, 0.215], [0.034, 0.245], [0.032, 0.262]], 48, 70);
  const deco = paint(1024, 512, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b08a3a'; c.fillStyle = '#b08a3a'; c.lineWidth = 5; for (let i = 0; i < 16; i++) { const x = (i + 0.5) * (w / 16); c.beginPath(); c.ellipse(x, h * 0.62, 24, 52, 0, 0, 7); c.stroke(); c.beginPath(); c.arc(x, h * 0.62, 9, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 32, h * 0.44); c.lineTo(x, h * 0.38); c.lineTo(x + 32, h * 0.44); c.stroke(); } for (const y of [0.30, 0.33, 0.78, 0.81]) c.fillRect(0, h * y, w, 5); grime(c, w, h, 60, seed, '20,16,10', 0.7, 0.06); });
  root.add(mesh(vase, new THREE.MeshStandardMaterial({ map: deco, color, roughness: 0.14, transparent: true, opacity: 0.90, envMapIntensity: 1.8 })));
  const stem = turned([[0.034, 0.250], [0.038, 0.268], [0.020, 0.280], [0.016, 0.300], [0.030, 0.322], [0.034, 0.345], [0.017, 0.365], [0.012, 0.385], [0.024, 0.410], [0.012, 0.432], [0.010, 0.470], [0.021, 0.490], [0.025, 0.512], [0.012, 0.535], [0.010, 0.575], [0.019, 0.592], [0.010, 0.610], [0.010, 0.640]], 32, 150); root.add(mesh(stem, B));
  root.add(mesh(lathe([[0.010, 0.612], [0.060, 0.616], [0.088, 0.622], [0.092, 0.629], [0.089, 0.629], [0.060, 0.620], [0.010, 0.617]], 48), B)); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; root.add(mesh(tube([[Math.cos(a) * 0.089, 0.622, Math.sin(a) * 0.089], [Math.cos(a) * 0.091, 0.606, Math.sin(a) * 0.091]], 0.0008, 4, 4), B, 0, 0, 0, false), mesh(new THREE.SphereGeometry(0.0032, 8, 6), B, Math.cos(a) * 0.091, 0.603, Math.sin(a) * 0.091, false)); }
  root.add(mesh(turned([[0.010, 0.636], [0.016, 0.650], [0.013, 0.664], [0.030, 0.685], [0.036, 0.706], [0.031, 0.712], [0.026, 0.706], [0, 0.703]], 32, 60), flat(0x6b3a24, 0.95)));
  const ash = paint(128, 128, (c, w) => { c.fillStyle = '#26211e'; c.fillRect(0, 0, w, w); grime(c, w, w, 30, seed, '190,180,170', 0.5, 0.1); }); const glow = paint(128, 128, (c, w) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, w); grime(c, w, w, 26, seed + 3, '255,90,16', 1, 0.10); specks(c, w, w, 90, seed, ['#ffb060', '#ff6a18'], 4); });
  const coalM = new THREE.MeshStandardMaterial({ map: ash, emissiveMap: glow, emissive: 0xffffff, emissiveIntensity: 3.2, roughness: 1 }); const lumps: THREE.Mesh[] = []; const r = dice(seed + 20); for (let i = 0; i < 5; i++) { const g = new THREE.DodecahedronGeometry(0.0105, 1); const p = g.attributes.position!; for (let k = 0; k < p.count; k++) { const q = 0.85 + 0.3 * Math.abs(Math.sin(p.getX(k) * 900 + p.getY(k) * 700 + i)); p.setXYZ(k, p.getX(k) * q, p.getY(k) * q, p.getZ(k) * q); } g.computeVertexNormals(); const a = i * 1.3; const m = mesh(g, coalM, i ? Math.cos(a) * 0.017 : 0, i ? 0.716 : 0.728, i ? Math.sin(a) * 0.017 : 0); m.rotation.set(r() * 3, r() * 3, 0); lumps.push(m); root.add(m); }
  root.add(mesh(lathe([[0.012, 0], [0.012, 0.03], [0.015, 0.034], [0.011, 0.05]], 20).rotateZ(-Math.PI / 2 + 0.4), B, 0.026, 0.330, 0)); root.add(mesh(tube([[0.07, 0.350, 0], ...path], 0.0092, 140, 12), hose())); return { root, coals: lumps[0]! };
}
export function samovar(): THREE.Group {
  const g = new THREE.Group(); const B = brass(), O = oldBrass();
  g.add(mesh(turned([[0.02, 0.045], [0.050, 0.055], [0.062, 0.075], [0.105, 0.100], [0.135, 0.170], [0.142, 0.260], [0.128, 0.330], [0.102, 0.362], [0.100, 0.372]], 56, 90), B), mesh(lathe([[0.075, 0], [0.105, 0], [0.105, 0.012], [0.080, 0.020], [0.060, 0.034], [0.050, 0.055]], 48), O), mesh(lathe([[0.112, 0.366], [0.114, 0.374], [0.095, 0.382], [0.055, 0.392], [0.052, 0.440], [0.062, 0.444], [0.062, 0.450], [0, 0.450]], 48), O));
  for (const y of [0.125, 0.300, 0.322]) g.add(mesh(new THREE.TorusGeometry(y < 0.2 ? 0.1215 : y < 0.31 ? 0.1365 : 0.131, 0.0028, 8, 56).rotateX(Math.PI / 2), O, 0, y, 0));
  for (const s of [-1, 1]) g.add(mesh(tube([[s * 0.128, 0.300, 0], [s * 0.176, 0.318, 0], [s * 0.186, 0.270, 0], [s * 0.140, 0.236, 0]], 0.0062, 40, 10), O), mesh(new THREE.CylinderGeometry(0.0112, 0.0112, 0.045, 16), wood2(), s * 0.185, 0.286, 0));
  g.add(mesh(tube([[0, 0.130, 0.110], [0, 0.128, 0.165], [0, 0.118, 0.186], [0, 0.098, 0.190]], 0.0082, 30, 12), O), mesh(tube([[0, 0.130, 0.160], [0, 0.160, 0.160], [-0.016, 0.172, 0.160], [0.018, 0.172, 0.160]], 0.0042, 24, 8), O));
  // teapot keeping warm on top
  const pot = new THREE.Group(); const E = new THREE.MeshStandardMaterial({ map: paint(512, 256, (c, w, h) => { c.fillStyle = '#4a1a12'; c.fillRect(0, 0, w, h); specks(c, w, h, 1600, 5, ['#d8cdb0', '#1c0c08'], 3); grime(c, w, h, 50, 5, '12,8,5', 0.85, 0.09); }), roughness: 0.3 });
  pot.add(mesh(turned([[0, 0], [0.050, 0.001], [0.066, 0.020], [0.062, 0.052], [0.040, 0.078], [0.036, 0.084]], 40, 40), E), mesh(turned([[0.038, 0.083], [0.030, 0.095], [0.008, 0.102], [0.006, 0.108], [0.010, 0.116], [0, 0.122]], 32, 30), E), mesh(tube([[0.056, 0.030, 0], [0.086, 0.046, 0], [0.096, 0.078, 0], [0.112, 0.090, 0]], 0.0090, 24, 12), E), mesh(tube([[-0.056, 0.066, 0], [-0.096, 0.074, 0], [-0.098, 0.034, 0], [-0.060, 0.022, 0]], 0.0052, 30, 8), E)); pot.position.y = 0.450; g.add(pot); return g;
}
/** Tawli: the backgammon board left open in the middle of a game. */
export function tawli(): THREE.Group {
  const g = new THREE.Group(); const top = paint(1024, 512, (c, w, h) => { c.fillStyle = '#5a3218'; c.fillRect(0, 0, w, h); for (let k = 0; k < 2; k++) for (let i = 0; i < 6; i++) for (const up of [0, 1]) { const x0 = k * (w / 2) + 34 + i * 74, y0 = up ? 26 : h - 26, y1 = up ? h * 0.44 : h * 0.56; c.fillStyle = (i + up) % 2 ? '#c2a468' : '#1c0e07'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + 74, y0); c.lineTo(x0 + 37, y1); c.fill(); } c.strokeStyle = '#c2a468'; c.lineWidth = 5; for (const k of [0, 1]) { c.strokeRect(k * (w / 2) + 22, 14, w / 2 - 44, h - 28); } grime(c, w, h, 90, 6, '14,8,3', 0.6, 0.07); });
  const W = wood2(); g.add(mesh(new THREE.BoxGeometry(0.50, 0.012, 0.25), [W, W, new THREE.MeshStandardMaterial({ map: top, roughness: 0.6 }), W, W, W], 0, 0.006, 0)); for (const z of [-0.128, 0.128]) g.add(mesh(boxGeo(0.516, 0.030, 0.008), W, 0, 0.015, z)); for (const x of [-0.254, 0, 0.254]) g.add(mesh(boxGeo(x ? 0.008 : 0.016, 0.030, 0.25), W, x, 0.015, 0));
  const r = dice(12); const a = flat(0xcdbf9c, 0.5), b = flat(0x1a0d08, 0.5); for (let i = 0; i < 22; i++) { const q = Math.floor(r() * 6), k = r() < 0.5 ? -1 : 1, up = r() < 0.5 ? -1 : 1; g.add(mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.006, 24), i % 2 ? a : b, k * (0.030 + q * 0.036 + 0.012), 0.015 + (i % 5 === 0 ? 0.006 : 0), up * (0.105 - Math.floor(r() * 3) * 0.029))); } g.add(put(diceItem(), 0.06, 0.012, 0.004)); return g;
}

