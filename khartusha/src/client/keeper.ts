// The people at the table. One sculpted body; the beaten metal face, the cloth and the name make each of them somebody.
import * as THREE from 'three';
import { dice, flat, grime, mesh, paint, pbr, rawMesh, specks, tex, tube } from './kit.ts';

export interface Look { face: 'copper' | 'enamel' | 'tin' | 'brass'; cloth: 'black' | 'red' | 'mourning' | 'sand'; coat: number }
export const LOOKS: Look[] = [
  { face: 'copper', cloth: 'black', coat: 0x4a3d33 }, { face: 'enamel', cloth: 'red', coat: 0x34383a }, { face: 'tin', cloth: 'mourning', coat: 0x4a4436 }, { face: 'brass', cloth: 'sand', coat: 0x3a2c2c },
];
const EYES: [number, number][] = [[-0.040, 0.020], [0.040, 0.020]]; const MOUTH: [number, number] = [0.004, -0.058]; const R = 0.118;
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** A serving tray hammered over a face until it kept the shape. */
function trayGeo(seed: number): THREE.BufferGeometry {
  const rings = 90, seg = 144; const p: number[] = [], uv: number[] = [], id: number[] = []; const r = dice(seed); const dents = Array.from({ length: 46 }, () => [(r() - 0.5) * 0.22, (r() - 0.5) * 0.22, 0.006 + r() * 0.010, (r() - 0.6) * 0.0022] as const);
  const h = (x: number, y: number) => {
    const q = Math.hypot(x, y) / R; let z = 0.034 * (1 - q * q) + 0.004;
    z += 0.034 * bump(x, y, 0, -0.006, 0.0105, 0.031) + 0.017 * bump(x, y, 0, -0.027, 0.018, 0.010); // nose
    z += 0.019 * bump(x, y, -0.040, 0.047, 0.030, 0.0095) + 0.019 * bump(x, y, 0.040, 0.049, 0.030, 0.009) - 0.006 * bump(x, y, 0, 0.052, 0.008, 0.016); // a heavy brow
    for (const [ex, ey] of EYES) z -= 0.034 * bump(x, y, ex, ey, 0.023, 0.018);
    z += 0.017 * bump(x, y, -0.056, -0.018, 0.021, 0.014) + 0.017 * bump(x, y, 0.056, -0.018, 0.021, 0.014); // cheekbones
    z -= 0.017 * bump(x, y, -0.050, -0.056, 0.018, 0.024) + 0.017 * bump(x, y, 0.050, -0.056, 0.018, 0.024); // sunken cheeks
    z += 0.012 * bump(x, y, 0, -0.046, 0.032, 0.0055) + 0.012 * bump(x, y, 0, -0.076, 0.026, 0.007) + 0.010 * bump(x, y, 0, -0.095, 0.020, 0.010); // lips, chin
    z -= 0.022 * bump(x, y, MOUTH[0], MOUTH[1] - 0.002, 0.026, 0.0085);
    for (const [dx, dy, dr, dd] of dents) z += dd * bump(x, y, dx, dy, dr, dr);
    if (q > 0.9) z = z * (1 - (q - 0.9) * 6) + 0.010 * Math.sin(Math.min(1, (q - 0.9) * 10) * Math.PI) + (0.003 * (q - 0.9)) / 0.1;
    return z;
  };
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, q = (i / rings) * R; const x = Math.cos(a) * q, y = Math.sin(a) * q; const s = i === rings ? 1 + 0.004 * Math.sin(a * 24) : 1; p.push(x * s, y * s, h(x, y)); uv.push(x / R / 2 + 0.5, y / R / 2 + 0.5); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; id.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}
const U = (x: number, w: number) => (x / R / 2 + 0.5) * w; const V = (y: number, w: number) => (0.5 - y / R / 2) * w;
function hole(c: CanvasRenderingContext2D, w: number, x: number, y: number, rx: number, ry: number, seed: number, fill: string, edge: string) {
  const r = dice(seed); c.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI * 2, k = 0.8 + r() * 0.35; const px = U(x, w) + Math.cos(a) * rx * k * w, py = V(y, w) + Math.sin(a) * ry * k * w; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.lineWidth = w * 0.012; c.strokeStyle = edge; c.stroke(); c.fillStyle = fill; c.fill();
}
function engrave(c: CanvasRenderingContext2D, w: number, color: string, lw: number) {
  c.save(); c.translate(w / 2, w / 2); c.strokeStyle = color; c.lineWidth = lw; const ring = (q: number) => { c.beginPath(); c.arc(0, 0, q * w * 0.5, 0, Math.PI * 2); c.stroke(); };
  for (const q of [0.9, 0.875, 0.74, 0.725]) ring(q);
  for (let i = 0; i < 24; i++) { c.save(); c.rotate((i / 24) * Math.PI * 2); c.beginPath(); c.moveTo(0, -0.37 * w); c.quadraticCurveTo(0.036 * w, -0.40 * w, 0, -0.432 * w); c.quadraticCurveTo(-0.036 * w, -0.40 * w, 0, -0.37 * w); c.stroke(); c.beginPath(); c.arc(0.057 * w, -0.4 * w * 0.995, w * 0.006, 0, 7); c.stroke(); c.restore(); }
  // a small amulet between the brows
  c.beginPath(); c.moveTo(0, -0.225 * w); c.lineTo(0.022 * w, -0.185 * w); c.lineTo(0, -0.145 * w); c.lineTo(-0.022 * w, -0.185 * w); c.closePath(); c.stroke();
  c.restore();
}
const FACE = {
  copper: { base: ['#d98654', '#8a4524'], line: 'rgba(30,10,4,.75)', spot: ['#3f7a68', '#2b1208', '#d08a55'], stain: '24,60,48', metal: 0.72, rough: 0.40 },
  brass: { base: ['#d0a758', '#7a5a24'], line: 'rgba(28,18,4,.75)', spot: ['#2f4a30', '#1f1405', '#d9b56a'], stain: '20,30,14', metal: 0.72, rough: 0.38 },
  tin: { base: ['#a9a8a0', '#63605a'], line: 'rgba(20,18,16,.5)', spot: ['#7a3a16', '#a4561f', '#1b1512'], stain: '110,48,14', metal: 0.7, rough: 0.5 },
  enamel: { base: ['#d8d2c0', '#a59d86'], line: 'rgba(24,46,92,.85)', spot: ['#2a1a10', '#5a2c12', '#1a120c'], stain: '70,42,16', metal: 0.05, rough: 0.32 },
} as const;
function faceMat(kind: Look['face'], seed: number): THREE.MeshStandardMaterial {
  const f = FACE[kind]; const N = 1024;
  const map = paint(N, N, (c, w) => {
    const g = c.createRadialGradient(w * 0.5, w * 0.42, 0, w / 2, w / 2, w * 0.55); g.addColorStop(0, f.base[0]); g.addColorStop(1, f.base[1]); c.fillStyle = g; c.fillRect(0, 0, w, w);
    grime(c, w, w, 60, seed, '10,6,3', 0.45, 0.10); grime(c, w, w, 46, seed + 1, f.stain, 0.6, 0.07); engrave(c, w, f.line, w * 0.0035); specks(c, w, w, 5200, seed + 2, [...f.spot], 3);
    if (kind === 'enamel') { const r = dice(seed + 9); for (let i = 0; i < 26; i++) { const a = r() * 7, q = 0.3 + r() * 0.19; hole(c, w, Math.cos(a) * q * R * 2, Math.sin(a) * q * R * 2, 0.006 + r() * 0.02, 0.006 + r() * 0.014, i + seed, '#1c110a', '#6b3a1a'); } c.strokeStyle = '#1c2f63'; c.lineWidth = w * 0.028; c.beginPath(); c.arc(w / 2, w / 2, w * 0.482, 0, 7); c.stroke(); }
    // years of soot running from the holes
    const r = dice(seed + 4); for (const [x, y] of [...EYES, ...EYES, MOUTH]) for (let i = 0; i < 7; i++) { const px = U(x, w) + (r() - 0.5) * w * 0.07, l = w * (0.08 + r() * 0.22), y0 = V(y, w); const q = c.createLinearGradient(0, y0, 0, y0 + l); q.addColorStop(0, 'rgba(8,5,3,.75)'); q.addColorStop(1, 'rgba(8,5,3,0)'); c.fillStyle = q; c.fillRect(px, y0, w * (0.003 + r() * 0.010), l); }
    for (const [i, [x, y]] of EYES.entries()) { const q = c.createRadialGradient(U(x, w), V(y, w), 0, U(x, w), V(y, w), w * 0.075); q.addColorStop(0.35, 'rgba(6,3,2,.9)'); q.addColorStop(1, 'rgba(6,3,2,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); hole(c, w, x, y, 0.066, 0.050, seed + i, '#000', 'rgba(5,2,1,.9)'); }
    hole(c, w, MOUTH[0], MOUTH[1] - 0.002, 0.115, 0.030, seed + 7, '#000', 'rgba(5,2,1,.9)');
  });
  const bumpMap = paint(N, N, (c, w) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, w); const r = dice(seed + 5); for (let i = 0; i < 1500; i++) { const x = r() * w, y = r() * w, q = w * (0.006 + r() * 0.012); const g = c.createRadialGradient(x, y, 0, x, y, q); const d = r() < 0.7; g.addColorStop(0, d ? 'rgba(60,60,60,.5)' : 'rgba(180,180,180,.4)'); g.addColorStop(1, 'rgba(128,128,128,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); } engrave(c, w, 'rgba(10,10,10,.9)', w * 0.004); for (const [i, [x, y]] of EYES.entries()) hole(c, w, x, y, 0.066, 0.050, seed + i, '#000', '#e8e8e8'); hole(c, w, MOUTH[0], MOUTH[1] - 0.002, 0.115, 0.030, seed + 7, '#000', '#e8e8e8'); }, false);
  const rough = paint(512, 512, (c, w) => { c.fillStyle = `rgb(0,${Math.round(f.rough * 255)},${Math.round(f.metal * 255)})`; c.fillRect(0, 0, w, w); c.globalCompositeOperation = 'lighter'; grime(c, w, w, 90, seed + 6, '0,150,0', 0.6, 0.09); c.globalCompositeOperation = 'source-over'; for (const [i, [x, y]] of EYES.entries()) hole(c, w, x, y, 0.070, 0.054, seed + i, 'rgb(0,255,0)', 'rgb(0,255,0)'); hole(c, w, MOUTH[0], MOUTH[1] - 0.002, 0.115, 0.030, seed + 7, 'rgb(0,255,0)', 'rgb(0,255,0)'); }, false);
  return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 3.2, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 2.6 });
}
function clothMap(kind: Look['cloth']): THREE.Texture {
  const ink = { black: '#17130f', red: '#5e1512', mourning: '#0c0a09', sand: '#3a2a18' }[kind], base = { black: '#b9ad97', red: '#b7a58c', mourning: '#141211', sand: '#8d7650' }[kind];
  const t = paint(512, 512, (c, w) => {
    c.fillStyle = base; c.fillRect(0, 0, w, w); c.strokeStyle = ink; const n = 16, s = w / n; c.lineWidth = s * 0.17;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = i * s, y = j * s; if (kind === 'mourning') { if ((i + j) % 4 === 0) { c.globalAlpha = 0.5; c.strokeRect(x + s * 0.3, y + s * 0.3, s * 0.4, s * 0.4); c.globalAlpha = 1; } continue; } c.beginPath(); c.moveTo(x, y + s / 2); c.lineTo(x + s / 2, y); c.lineTo(x + s, y + s / 2); c.lineTo(x + s / 2, y + s); c.closePath(); c.stroke(); if ((i + j) % 2) { c.fillStyle = ink; c.fillRect(x + s * 0.36, y + s * 0.36, s * 0.28, s * 0.28); } }
    if (kind !== 'mourning') { c.fillStyle = ink; c.fillRect(0, 0, w, s * 0.5); c.fillRect(0, s * 1.2, w, s * 0.22); }
    grime(c, w, w, 70, 5, '34,22,10', 0.55, 0.12); c.globalCompositeOperation = 'multiply'; for (let i = 0; i < w; i += 2) { c.fillStyle = i % 4 ? 'rgba(210,210,210,1)' : 'rgba(255,255,255,1)'; c.fillRect(i, 0, 1, w); c.fillRect(0, i, w, 1); }
  }); t.repeat.set(1.35, 1.35); return t;
}
/** What sets each one apart, besides the metal: wire through the lips, a patch bolted on, a coin for the ferryman. */
function scars(kind: Look['face'], face: THREE.Object3D) {
  const wire = flat(0x3a2a20, 0.45, 0.8), iron = pbr('rusty_metal_02', 9, 9, { color: 0x8a7a6c, metal: 0.6, rough: 0.8, ao: 0, env: 2 }); const stitch = (x0: number, y0: number, x1: number, y1: number, z: number) => face.add(mesh(tube([[x0, y0, z - 0.012], [x0 * 0.9 + x1 * 0.1, y0 * 0.9 + y1 * 0.1, z + 0.002], [(x0 + x1) / 2, (y0 + y1) / 2, z + 0.004], [x0 * 0.1 + x1 * 0.9, y0 * 0.1 + y1 * 0.9, z + 0.002], [x1, y1, z - 0.012]], 0.0013, 20, 6), wire));
  if (kind === 'tin') { for (let i = -3; i <= 3; i++) stitch(i * 0.0095 - 0.002, -0.045 - Math.abs(i) * 0.001, i * 0.0095 + (i % 2 ? 0.003 : -0.002), -0.073 + Math.abs(i) * 0.001, 0.0455 - Math.abs(i) * 0.0016); const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.026, 0.027, 0.004, 6).rotateX(Math.PI / 2), iron)); for (let i = 0; i < 6; i++) g.add(mesh(new THREE.SphereGeometry(0.0028, 10, 8), wire, Math.cos(i * 1.047) * 0.021, Math.sin(i * 1.047) * 0.021, 0.0022)); g.position.set(0.041, 0.024, 0.036); g.rotation.set(0.05, 0.22, 0.3); face.add(g); }
  if (kind === 'enamel') { const [x, y] = EYES[0]!; stitch(x - 0.022, y + 0.018, x + 0.020, y - 0.018, 0.0345); stitch(x + 0.022, y + 0.017, x - 0.021, y - 0.016, 0.0350); for (let i = 0; i < 5; i++) { const px = 0.046 + i * 0.0065; if (i < 4) stitch(px, -0.018, px - 0.002, -0.042, 0.0318 - i * 0.0012); else stitch(px - 0.028, -0.038, px + 0.002, -0.022, 0.0335); } }
  if (kind === 'brass') { const coin = paint(256, 256, (c, w) => { c.fillStyle = '#a9a18f'; c.fillRect(0, 0, w, w); c.strokeStyle = '#2a241c'; c.lineWidth = 6; for (const r of [118, 104]) { c.beginPath(); c.arc(w / 2, w / 2, r, 0, 7); c.stroke(); } c.fillStyle = '#2a241c'; c.font = '700 120px "Aref Ruqaa"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('٥٠', w / 2, w / 2); grime(c, w, w, 40, 4, '20,14,8', 0.6, 0.1); }); const m = new THREE.MeshStandardMaterial({ map: coin, metalness: 0.6, roughness: 0.4, envMapIntensity: 2.4 }); const g = mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.0026, 40).rotateX(Math.PI / 2), [flat(0x8a8270, 0.4, 0.8), m, m], -0.041, 0.021, 0.0335); g.rotation.set(0.04, -0.2, 0.25); face.add(g); }
}
export interface Person { root: THREE.Group; head: THREE.Group; eyes: THREE.Mesh[]; mouth: THREE.Vector3; hands: THREE.Object3D[]; tick(t: number, dt: number): void }
let parts: Promise<THREE.Mesh[]> | null = null;
export async function person(look: Look, seed: number): Promise<Person> {
  parts ??= Promise.all(['keeper_coat', 'keeper_shirt', 'keeper_scarf', 'keeper_hand'].map(rawMesh));
  const [coat, shirt, scarf, hand] = (await parts).map((m) => m.clone()) as [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
  const root = new THREE.Group(), head = new THREE.Group(), body = new THREE.Group(); root.add(body); body.add(head);
  coat.material = pbr('fabric_pattern_07', 2.2, 2.2, { noMap: true, color: look.coat, vertexColors: true, metal: 0, bump: 1.3, rough: 1, env: 0.35 });
  shirt.material = pbr('fabric_pattern_05', 2.5, 2.5, { noMap: true, color: 0x8f8268, vertexColors: true, metal: 0, bump: 0.7, rough: 1, env: 0.35 });
  const sm = new THREE.MeshStandardMaterial({ map: clothMap(look.cloth), vertexColors: true, roughness: 0.95, metalness: 0, envMapIntensity: 0.35, normalMap: tex('fabric_pattern_05_n', 3, 3) }); scarf.material = sm;
  const skin = new THREE.MeshStandardMaterial({ color: 0x9a8a80, vertexColors: true, roughness: 0.62, normalMap: tex('fabric_leather_02_n', 2.2, 2.2), envMapIntensity: 0.5 }); skin.normalScale.set(0.7, 0.7);
  body.add(coat, shirt); head.add(scarf);
  // the rope that holds the cloth
  const rope = paint(256, 32, (c, w, h) => { c.fillStyle = '#0c0a09'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3a332c'; c.lineWidth = 3; for (let i = -h; i < w; i += 8) { c.beginPath(); c.moveTo(i, h); c.lineTo(i + h, 0); c.stroke(); } }); rope.repeat.set(10, 1);
  for (const [y, k] of [[1.603, 1], [1.625, 0.93]] as const) { const a = mesh(new THREE.TorusGeometry(0.121 * k, 0.0105, 12, 72), new THREE.MeshStandardMaterial({ map: rope, roughness: 0.9 }), 0, y, 0.028); a.rotation.x = Math.PI / 2 - 0.16; a.scale.set(1, 1.14, 1); head.add(a); }
  const face = mesh(trayGeo(seed), faceMat(look.face, seed)); face.position.set(0, 1.502, 0.142); face.rotation.set(0.05, 0, seed % 2 ? 0.05 : -0.04); face.scale.set(0.93, 1.06, 1); head.add(face);
  scars(look.face, face);
  const void_ = mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshBasicMaterial({ color: 0 }), 0, 1.5, 0.05, false); head.add(void_);
  // something burns very low behind the holes
  const ember = paint(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,190,110,1)'); g.addColorStop(0.18, 'rgba(255,96,24,.85)'); g.addColorStop(0.5, 'rgba(120,20,2,.35)'); g.addColorStop(1, 'rgba(60,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  const blind = { copper: -1, brass: 0, tin: 1, enamel: 0 }[look.face];
  const eyes = EYES.filter((_, i) => i !== blind).map(([x, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.019, 0.019), new THREE.MeshBasicMaterial({ map: ember, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.position.set(x * 1.02, y - 0.002, 0.0095); face.add(m); return m; });
  const hands = [1, -1].map((s) => { const h = hand.clone(); h.material = skin; const f = new THREE.Group(); f.scale.x = -s; f.add(h); const g = new THREE.Group(); g.add(f); g.position.set(s * 0.2, 0.772, 0.555); g.rotation.y = -s * 0.28; root.add(g); return g; });
  const mouth = new THREE.Vector3(MOUTH[0], 1.502 + MOUTH[1], 0.175);
  const off = seed * 1.7;
  return { root, head, eyes, mouth, hands, tick(t) {
    const b = Math.sin(t * 1.1 + off); body.scale.set(1 + b * 0.004, 1 + b * 0.003, 1 + b * 0.008);
    head.rotation.set(0, 0, 0); head.rotation.z = Math.sin(t * 0.23 + off) * 0.018; head.rotation.y = Math.sin(t * 0.17 + off * 2) * 0.05;
    const f = 0.75 + 0.25 * Math.sin(t * 5.3 + off) * Math.sin(t * 3.1); for (const e of eyes) (e.material as THREE.MeshBasicMaterial).color.setScalar(f);
  } };
}
/** The brass plate in front of each seat, with the name its player typed. */
export function namePlate(name: string): THREE.Mesh {
  const draw = (bump: boolean) => paint(512, 144, (c, w, h) => { if (bump) { c.fillStyle = '#999'; c.fillRect(0, 0, w, h); } else { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#b48a48'); g.addColorStop(0.5, '#d2aa66'); g.addColorStop(1, '#94702f'); c.fillStyle = g; c.fillRect(0, 0, w, h); grime(c, w, h, 40, 3, '18,10,4', 0.5, 0.1); } c.strokeStyle = bump ? '#222' : 'rgba(25,12,4,.8)'; c.lineWidth = 4; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = bump ? '#000' : 'rgba(18,8,3,.92)'; c.font = '700 74px "Aref Ruqaa"'; c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, h / 2 - 2, w - 60); for (const x of [30, w - 30]) { c.beginPath(); c.arc(x, h / 2, 8, 0, 7); c.fill(); } }, !bump);
  const face = new THREE.MeshStandardMaterial({ map: draw(false), bumpMap: draw(true), bumpScale: 2, metalness: 0.35, roughness: 0.45, envMapIntensity: 1.6 }); const side = flat(0x7a5a2a, 0.5, 0.6);
  return mesh(new THREE.BoxGeometry(0.19, 0.053, 0.006), [side, side, side, side, face, side]);
}
