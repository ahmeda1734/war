// The people at the table. One sculpted body; the beaten metal face, the cloth and the name make each of them somebody.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { drinks, runs, soak } from './blood.ts';
import { BAR, Fingers } from './fingers.ts';
import { Drape } from './drape.ts';
import { fuse } from './fuse.ts';
import { Follow, Glide, type Bow } from './glide.ts';
import { brassy, enamelled, tooth } from './gun.ts';
import { dice, flat, grime, mesh, paint, pbr, rawMesh, specks, tex, tube } from './kit.ts';
import { TY, around } from './table.ts';
import { HIP, JOINT, REST_POS, REST_TURN, loosen, rig, type Rig } from './rig.ts';

export interface Look { face: 'copper' | 'enamel' | 'tin' | 'brass'; head: 'cloth' | 'hat' | 'nails' | 'sidara'; coat: number }
export const LOOKS: Look[] = [
  { face: 'copper', head: 'cloth', coat: 0x4a3a30 }, { face: 'enamel', head: 'hat', coat: 0x40342c }, { face: 'tin', head: 'nails', coat: 0x4a4036 }, { face: 'brass', head: 'sidara', coat: 0x3a2826 },
];
const EYES: [number, number][] = [[-0.040, 0.020], [0.040, 0.020]]; const MOUTH: [number, number] = [0.004, -0.058]; const GRIN = 0.058; const lip = (t: number) => -0.062 + 0.026 * t * t, gape = (t: number) => 0.0225 * Math.max(0, 1 - t ** 4) ** 0.6; const R = 0.118;
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));

/** A serving tray hammered over a face until it kept the shape. */
function surface(seed: number): (x: number, y: number) => number {
  const r = dice(seed); const dents = Array.from({ length: 46 }, () => [(r() - 0.5) * 0.22, (r() - 0.5) * 0.22, 0.006 + r() * 0.010, (r() - 0.6) * 0.0022] as const);
  return (x, y) => {
    const q = Math.hypot(x, y) / R; let z = 0.034 * (1 - q * q) + 0.004;
    z += 0.034 * bump(x, y, 0, -0.006, 0.0105, 0.031) + 0.017 * bump(x, y, 0, -0.027, 0.018, 0.010); // nose
    z += 0.019 * bump(x, y, -0.040, 0.047, 0.030, 0.0095) + 0.019 * bump(x, y, 0.040, 0.049, 0.030, 0.009) - 0.006 * bump(x, y, 0, 0.052, 0.008, 0.016); // a heavy brow
    for (const [ex, ey] of EYES) z -= 0.034 * bump(x, y, ex, ey, 0.023, 0.018);
    z += 0.017 * bump(x, y, -0.056, -0.018, 0.021, 0.014) + 0.017 * bump(x, y, 0.056, -0.018, 0.021, 0.014); // cheekbones
    z -= 0.017 * bump(x, y, -0.050, -0.056, 0.018, 0.024) + 0.017 * bump(x, y, 0.050, -0.056, 0.018, 0.024); // sunken cheeks
    z += 0.012 * bump(x, y, 0, -0.098, 0.022, 0.010); // chin
    { const t = x / GRIN, d = (y - lip(t)) / (gape(Math.min(1, Math.abs(t))) + 0.006); if (Math.abs(t) < 1.15) z += 0.010 * Math.exp(-(((Math.abs(d) - 1.15) / 0.35) ** 2)) - 0.020 * Math.exp(-(d ** 4)) * Math.max(0, 1 - Math.abs(t) ** 3); } // the metal torn open and curled back
    for (const [dx, dy, dr, dd] of dents) z += dd * bump(x, y, dx, dy, dr, dr);
    if (q > 0.9) z = z * (1 - (q - 0.9) * 6) + 0.010 * Math.sin(Math.min(1, (q - 0.9) * 10) * Math.PI) + (0.003 * (q - 0.9)) / 0.1;
    return z;
  };
}
function trayGeo(h: (x: number, y: number) => number): THREE.BufferGeometry {
  const rings = 52, seg = 96; const p: number[] = [], uv: number[] = [], id: number[] = [];
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= seg; j++) { const a = (j / seg) * Math.PI * 2, q = (i / rings) * R; const x = Math.cos(a) * q, y = Math.sin(a) * q; const s = i === rings ? 1 + 0.004 * Math.sin(a * 24) : 1; p.push(x * s, y * s, h(x, y)); uv.push(x / R / 2 + 0.5, y / R / 2 + 0.5); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; id.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); return g;
}
const U = (x: number, w: number) => (x / R / 2 + 0.5) * w; const V = (y: number, w: number) => (0.5 - y / R / 2) * w;
function hole(c: CanvasRenderingContext2D, w: number, x: number, y: number, rx: number, ry: number, seed: number, fill: string, edge: string) {
  const r = dice(seed); c.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI * 2, k = 0.8 + r() * 0.35; const px = U(x, w) + Math.cos(a) * rx * k * w, py = V(y, w) + Math.sin(a) * ry * k * w; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.lineWidth = w * 0.012; c.strokeStyle = edge; c.stroke(); c.fillStyle = fill; c.fill();
}
function grin(c: CanvasRenderingContext2D, w: number, seed: number, fill: string, edge: string) {
  const r = dice(seed); c.beginPath(); const n = 22; for (let i = 0; i <= n * 2; i++) { const up = i <= n; const t = (up ? i / n : 2 - i / n) * 2 - 1; const j = 0.82 + r() * 0.42; const px = U(t * GRIN, w), py = V(lip(t) + (up ? 1 : -1) * gape(t) * j, w); if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.lineWidth = w * 0.014; c.strokeStyle = edge; c.stroke(); c.fillStyle = fill; c.fill();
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
  copper: { base: ['#c4764a', '#6b3319'], line: 'rgba(30,10,4,.75)', spot: ['#3f7a68', '#2b1208', '#d08a55'], stain: '24,60,48', metal: 0.72, rough: 0.40 },
  brass: { base: ['#d0a758', '#7a5a24'], line: 'rgba(28,18,4,.75)', spot: ['#2f4a30', '#1f1405', '#d9b56a'], stain: '20,30,14', metal: 0.72, rough: 0.38 },
  tin: { base: ['#a9a8a0', '#63605a'], line: 'rgba(20,18,16,.5)', spot: ['#7a3a16', '#a4561f', '#1b1512'], stain: '110,48,14', metal: 0.7, rough: 0.5 },
  enamel: { base: ['#d8d2c0', '#a59d86'], line: 'rgba(24,46,92,.85)', spot: ['#2a1a10', '#5a2c12', '#1a120c'], stain: '70,42,16', metal: 0.05, rough: 0.32 },
} as const;
function faceMat(kind: Look['face'], seed: number): THREE.MeshStandardMaterial {
  const f = FACE[kind]; const N = 1024;
  const map = paint(N, N, (c, w) => {
    const g = c.createRadialGradient(w * 0.5, w * 0.42, 0, w / 2, w / 2, w * 0.55); g.addColorStop(0, f.base[0]); g.addColorStop(1, f.base[1]); c.fillStyle = g; c.fillRect(0, 0, w, w);
    grime(c, w, w, 60, seed, '10,6,3', 0.45, 0.10); grime(c, w, w, 54, seed + 1, f.stain, 0.62, 0.07); engrave(c, w, f.line, w * 0.0035); specks(c, w, w, 5200, seed + 2, [...f.spot], 3);
    if (kind === 'enamel') { const r = dice(seed + 9); for (let i = 0; i < 26; i++) { const a = r() * 7, q = 0.3 + r() * 0.19; hole(c, w, Math.cos(a) * q * R * 2, Math.sin(a) * q * R * 2, 0.006 + r() * 0.02, 0.006 + r() * 0.014, i + seed, '#1c110a', '#6b3a1a'); } c.strokeStyle = '#1c2f63'; c.lineWidth = w * 0.028; c.beginPath(); c.arc(w / 2, w / 2, w * 0.482, 0, 7); c.stroke(); }
    // years of soot running from the holes
    const r = dice(seed + 4); for (const [x, y] of [...EYES, ...EYES, MOUTH]) for (let i = 0; i < 7; i++) { const px = U(x, w) + (r() - 0.5) * w * 0.07, l = w * (0.08 + r() * 0.22), y0 = V(y, w); const q = c.createLinearGradient(0, y0, 0, y0 + l); q.addColorStop(0, 'rgba(8,5,3,.75)'); q.addColorStop(1, 'rgba(8,5,3,0)'); c.fillStyle = q; c.fillRect(px, y0, w * (0.003 + r() * 0.010), l); }
    for (const [i, [x, y]] of EYES.entries()) { const q = c.createRadialGradient(U(x, w), V(y, w), 0, U(x, w), V(y, w), w * 0.075); q.addColorStop(0.35, 'rgba(6,3,2,.9)'); q.addColorStop(1, 'rgba(6,3,2,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); hole(c, w, x, y, 0.082, 0.064, seed + i, '#000', 'rgba(5,2,1,.9)'); }
    grin(c, w, seed + 7, '#000', 'rgba(5,2,1,.9)');
  });
  const bumpMap = paint(N, N, (c, w) => { c.fillStyle = '#808080'; c.fillRect(0, 0, w, w); const r = dice(seed + 5); for (let i = 0; i < 1500; i++) { const x = r() * w, y = r() * w, q = w * (0.006 + r() * 0.012); const g = c.createRadialGradient(x, y, 0, x, y, q); const d = r() < 0.7; g.addColorStop(0, d ? 'rgba(60,60,60,.5)' : 'rgba(180,180,180,.4)'); g.addColorStop(1, 'rgba(128,128,128,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); } engrave(c, w, 'rgba(10,10,10,.9)', w * 0.004); for (const [i, [x, y]] of EYES.entries()) hole(c, w, x, y, 0.082, 0.064, seed + i, '#000', '#e8e8e8'); grin(c, w, seed + 7, '#000', '#e8e8e8'); }, false);
  const rough = paint(512, 512, (c, w) => { c.fillStyle = `rgb(0,${Math.round(f.rough * 255)},${Math.round(f.metal * 255)})`; c.fillRect(0, 0, w, w); c.globalCompositeOperation = 'lighter'; grime(c, w, w, 90, seed + 6, '0,150,0', 0.6, 0.09); c.globalCompositeOperation = 'source-over'; for (const [i, [x, y]] of EYES.entries()) hole(c, w, x, y, 0.086, 0.068, seed + i, 'rgb(0,255,0)', 'rgb(0,255,0)'); grin(c, w, seed + 7, 'rgb(0,255,0)', 'rgb(0,255,0)'); }, false);
  return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: 3.2, roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, side: THREE.DoubleSide, envMapIntensity: 2.6 });
}
/** The whole sheet on one picture, so its border, its mends and its fringe are each in one place only. */
function sheet(seed: number): THREE.MeshStandardMaterial {
  const base = '#40352c', ink = '#1a1411', edge = '#8a7355';
  const N = 1024, n = 44, s = N / n; const map = paint(N, N, (c, w) => {
    const r = dice(seed + 60); c.fillStyle = base; c.fillRect(0, 0, w, w); c.strokeStyle = c.fillStyle = ink; c.lineWidth = s * 0.20;
    for (let i = 3; i < n - 3; i++) for (let j = 3; j < n - 3; j++) { const x = i * s, y = j * s; if (r() < 0.05) continue; c.globalAlpha = 0.45 + r() * 0.5; c.beginPath(); c.moveTo(x, y + s / 2); c.lineTo(x + s / 2, y); c.lineTo(x + s, y + s / 2); c.stroke(); if ((i + j) % 2) c.fillRect(x + s * 0.34, y + s * 0.34, s * 0.32, s * 0.32); }
    c.globalAlpha = 0.85; c.strokeStyle = edge; for (const [q, l] of [[1.5, 0.75], [2.5, 0.24], [0.6, 0.2]] as const) { c.lineWidth = s * l; c.strokeRect(q * s, q * s, w - 2 * q * s, w - 2 * q * s); } c.globalAlpha = 1;
    grime(c, w, w, 80, seed, '20,11,6', 0.7, 0.13); grime(c, w, w, 26, seed + 3, '60,14,8', 0.55, 0.05);
    // mended by somebody in a hurry
    for (let i = 0; i < 5; i++) { const k = s * (1.1 + r()), h = k * (0.7 + r() * 0.5); c.save(); c.translate(r() * w, r() * w); c.rotate(r() * 3); c.fillStyle = r() < 0.5 ? '#21150f' : '#4a3626'; c.beginPath(); for (const [x, y] of [[-k, -h], [k, -h], [k, h], [-k, h]] as const) c.lineTo(x + (r() - 0.5) * s * 0.7, y + (r() - 0.5) * s * 0.7); c.fill(); c.strokeStyle = '#8a7355'; c.lineWidth = 1.6; for (const [x, y, q] of [[0, -h, 0], [0, h, 0], [-k, 0, 1], [k, 0, 1]] as const) for (let j = -3; j <= 3; j++) { if (r() < 0.2) continue; const u = (j / 3.4) * (q ? h : k), o = (r() - 0.5) * 5; c.beginPath(); if (q) { c.moveTo(x - 5, u + o); c.lineTo(x + 6, u - o); } else { c.moveTo(u + o, y - 5); c.lineTo(u - o, y + 6); } c.stroke(); } c.restore(); }
    c.globalCompositeOperation = 'multiply'; for (let i = 0; i < w; i += 4) { c.fillStyle = 'rgba(205,205,205,1)'; c.fillRect(i, 0, 1, w); c.fillRect(0, i, w, 1); }
  });
  const holes = paint(N, N, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); const r = dice(seed + 80); c.fillStyle = '#000';
    for (const [ox, oy, a] of [[0, 0, 0], [w, 0, Math.PI / 2], [w, w, Math.PI], [0, w, -Math.PI / 2]] as const) { c.save(); c.translate(ox, oy); c.rotate(a); for (let t = 0; t < w;) { const gap = 3 + r() * 3; c.fillRect(t, -4, gap, 13 + r() * 9); t += gap + 5 + r() * 5; if (r() < 0.12) { const l = 8 + r() * 14; c.fillRect(t, -4, l, 9 + r() * 8); t += l; } } c.restore(); } // a knotted fringe with threads missing
    for (let i = 0; i < 7; i++) { const x = w * (0.1 + r() * 0.8), y = w * (0.1 + r() * 0.8), q = 3 + r() * 5; c.beginPath(); c.ellipse(x, y, q, q * 0.7, r() * 3, 0, 7); c.fill(); }
  }, false);
  for (const t of [map, holes]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); }
  return new THREE.MeshStandardMaterial({ map, alphaMap: holes, alphaTest: 0.5, vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.3, side: THREE.DoubleSide, normalMap: tex('fabric_pattern_05_n', 9, 9) });
}
/** A coarse black cord, twice around, lying exactly where the cloth lets it. */
function cord(cloth: THREE.Mesh, seed: number): THREE.Group {
  const p = cloth.geometry.attributes.position!; cloth.updateMatrix(); const g = new THREE.Group(), r = dice(seed + 90); const M = 30, tilt = 0.16, cz = 0.030, v = new THREE.Vector3();
  const rope = paint(64, 64, (c, w) => { c.fillStyle = '#17110e'; c.fillRect(0, 0, w, w); for (let i = -w; i < w; i += 16) { c.strokeStyle = '#5a483a'; c.lineWidth = 5; c.beginPath(); c.moveTo(i, w); c.lineTo(i + w, 0); c.stroke(); c.strokeStyle = '#080504'; c.lineWidth = 3; c.beginPath(); c.moveTo(i + 6, w); c.lineTo(i + 6 + w, 0); c.stroke(); } }); rope.repeat.set(46, 2); const m = new THREE.MeshStandardMaterial({ map: rope, roughness: 1 });
  for (const [y0, k] of [[1.606, 0], [1.624, 1]] as const) {
    const far = new Float32Array(M); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(cloth.matrix); const z = v.z - cz; if (Math.abs(v.y - y0 - z * tilt) > 0.013) continue; const a = Math.floor(((Math.atan2(v.x, z) / (Math.PI * 2)) + 1) * M) % M; const d = Math.hypot(v.x, z); if (d < 0.17) far[a] = Math.max(far[a]!, d); }
    for (let i = 0; i < M; i++) if (!far[i]) far[i] = far[(i + M - 1) % M] || 0.125; const at = (i: number) => (far[(i + M - 1) % M]! + 2 * far[i]! + far[(i + 1) % M]!) / 4;
    const c = new THREE.CatmullRomCurve3(Array.from({ length: M }, (_, i) => { const a = ((i + 0.5) / M) * Math.PI * 2, d = at(i) + 0.0035, z = Math.cos(a) * d; return new THREE.Vector3(Math.sin(a) * d, y0 + z * tilt + (r() - 0.5) * 0.004, z + cz); }), true); g.add(mesh(new THREE.TubeGeometry(c, 120, 0.0088 - k * 0.0008, 7, true), m));
  } return g;
}
/** Too many teeth, and not all of them from the same mouth. */
function teeth(kind: Look['face'], face: THREE.Object3D, h: (x: number, y: number) => number, seed: number) {
  const r = dice(seed + 40); const own: THREE.BufferGeometry[] = [], gold: THREE.BufferGeometry[] = [];
  for (const up of [1, -1]) for (let t = -0.90; t < 0.92;) { const w = 0.0068 + r() * 0.0042, step = w / GRIN; const m = t + step / 2; if (m > 0.93) break; const l = gape(m) * (0.80 + r() * 0.34); if (r() > 0.09) { const y = lip(m) + up * (gape(m) + 0.002 - l / 2); const g = tooth(w * 0.96, l, 0.0065, r); if (up > 0) g.rotateZ(Math.PI); g.rotateZ((r() - 0.5) * 0.22 - up * m * 0.22).translate(m * GRIN, y, h(m * GRIN, lip(m)) + 0.0075 + r() * 0.002); (kind === 'brass' && r() < 0.35 ? gold : own).push(g); } t += step; }
  face.add(mesh(mergeGeometries(own), enamelled())); if (gold.length) face.add(mesh(mergeGeometries(gold), brassy()));
}
/** What sets each one apart, besides the metal: wire through the lips, a patch bolted on, a coin for the ferryman. */
function scars(kind: Look['face'], face: THREE.Object3D) {
  const wire = flat(0x1d1411, 1), iron = pbr('rusty_metal_02', 9, 9, { color: 0x8a7a6c, metal: 0.6, rough: 0.8, ao: 0, env: 2 }); const stitch = (x0: number, y0: number, x1: number, y1: number, z: number) => face.add(mesh(tube([[x0, y0, z - 0.012], [x0 * 0.9 + x1 * 0.1, y0 * 0.9 + y1 * 0.1, z + 0.002], [(x0 + x1) / 2, (y0 + y1) / 2, z + 0.004], [x0 * 0.1 + x1 * 0.9, y0 * 0.1 + y1 * 0.9, z + 0.002], [x1, y1, z - 0.012]], 0.0019, 20, 6), wire));
  if (kind === 'tin') { for (let i = -3; i <= 3; i++) { const t = i / 3.7, y = lip(t); stitch(i * 0.0155 - 0.003, y + 0.029, i * 0.0155 + (i % 2 ? 0.005 : -0.004), y - 0.028, 0.0535 - Math.abs(i) * 0.0028); } const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.026, 0.027, 0.004, 6).rotateX(Math.PI / 2), iron)); for (let i = 0; i < 6; i++) g.add(mesh(new THREE.SphereGeometry(0.0028, 10, 8), wire, Math.cos(i * 1.047) * 0.021, Math.sin(i * 1.047) * 0.021, 0.0022)); g.position.set(0.041, 0.024, 0.036); g.rotation.set(0.05, 0.22, 0.3); face.add(g); }
  if (kind === 'enamel') { const [x, y] = EYES[0]!; stitch(x - 0.022, y + 0.018, x + 0.020, y - 0.018, 0.0345); stitch(x + 0.022, y + 0.017, x - 0.021, y - 0.016, 0.0350); for (let i = 0; i < 5; i++) { const px = 0.046 + i * 0.0065; if (i < 4) stitch(px, -0.018, px - 0.002, -0.042, 0.0318 - i * 0.0012); else stitch(px - 0.028, -0.038, px + 0.002, -0.022, 0.0335); } }
  if (kind === 'brass') { const coin = paint(256, 256, (c, w) => { c.fillStyle = '#a9a18f'; c.fillRect(0, 0, w, w); c.strokeStyle = '#2a241c'; c.lineWidth = 6; for (const r of [118, 104]) { c.beginPath(); c.arc(w / 2, w / 2, r, 0, 7); c.stroke(); } c.fillStyle = '#2a241c'; c.font = '700 120px "Aref Ruqaa"'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('٥٠', w / 2, w / 2); grime(c, w, w, 40, 4, '20,14,8', 0.6, 0.1); }); const m = new THREE.MeshStandardMaterial({ map: coin, metalness: 0.6, roughness: 0.4, envMapIntensity: 2.4 }); const g = mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.0026, 40).rotateX(Math.PI / 2), [flat(0x8a8270, 0.4, 0.8), m, m], -0.041, 0.021, 0.0335); g.rotation.set(0.04, -0.2, 0.25); face.add(g); }
}
/** Hair, or what he has in its place. Most were driven in; some have come through from the other side. */
function nails(seed: number): THREE.Group {
  const r = dice(seed + 70); const shank = new THREE.CylinderGeometry(0.0034, 0.0026, 1, 5).translate(0, 0.5, 0), cap = new THREE.CylinderGeometry(0.0098, 0.0082, 0.0044, 8), point = new THREE.CylinderGeometry(0.0004, 0.0044, 1, 5).translate(0, 0.5, 0);
  const iron = new THREE.MeshStandardMaterial({ roughness: 1 }); const at: { m: THREE.Matrix4; h: THREE.Matrix4 | null; c: THREE.Color }[] = []; const up = new THREE.Vector3(0, 1, 0), N = 190;
  for (let i = 0; i < N; i++) { const y = 1 - ((i + 0.5) / N) * 1.15, a = i * 2.39996, q = Math.sqrt(1 - y * y); const n = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); if (n.z > 0.62) continue; const p = new THREE.Vector3(n.x * 0.104, 1.512 + n.y * 0.144, 0.026 + n.z * 0.122); if (p.y < 1.46) continue;
    const d = new THREE.Vector3(n.x / 0.106, n.y / 0.146, n.z / 0.124).normalize().add(new THREE.Vector3((r() - 0.5) * 0.5, 0.18 + (r() - 0.5) * 0.4, -0.10 + (r() - 0.5) * 0.4)).normalize(); const out = r() < 0.34; const l = out ? 0.07 + r() * 0.075 : 0.035 + r() * 0.065; const k = new THREE.Quaternion().setFromUnitVectors(up, d); const w = 0.85 + r() * 0.5;
    const c = new THREE.Color([0x8d7a6a, 0x7a4a34, 0x5a3426, 0xa8927a][Math.floor(r() * 4)]!); at.push({ m: new THREE.Matrix4().compose(p, k, new THREE.Vector3(w, l, w)), h: out ? null : new THREE.Matrix4().compose(p.clone().addScaledVector(d, l), k, new THREE.Vector3(w, 1, w)), c }); }
  const g = new THREE.Group(); const put = (geo: THREE.BufferGeometry, list: [THREE.Matrix4, THREE.Color][]) => { const im = new THREE.InstancedMesh(geo, iron, list.length); list.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, c); }); im.castShadow = im.receiveShadow = true; g.add(im); };
  put(shank, at.filter((o) => o.h).map((o) => [o.m, o.c])); put(cap, at.filter((o) => o.h).map((o) => [o.h!, o.c])); put(point, at.filter((o) => !o.h).map((o) => [o.m, o.c])); return g;
}
/** A thin black tie, pulled loose and left like that. */
function tie(): THREE.Mesh {
  const front = (y: number) => { const t = Math.min(1, Math.max(0, (y - 0.75) / 0.55)); return 0.176 * Math.sqrt(Math.max(0, 1 - ((y - 0.88) / 0.52) ** 2)) + t * t * (3 - 2 * t) * 0.05 + 0.009; }; const rows: [number, number, number][] = [[1.262, 0.013, 0.010], [1.236, 0.017, 0.012], [1.228, 0.009, 0.004], [1.16, 0.014, 0], [1.05, 0.020, 0.002], [0.93, 0.026, 0], [0.895, 0.001, 0]];
  const p: number[] = [], id: number[] = []; rows.forEach(([y, w, o], i) => { const x = 0.010 * Math.sin(i * 1.1), z = front(y) + o; p.push(x - w, y, z - 0.004, x, y, z + 0.004, x + w, y, z - 0.004); if (i) { const a = i * 3 - 3; id.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); const f = g.toNonIndexed(); f.computeVertexNormals(); const m = flat(0x3a100c, 1); m.side = THREE.DoubleSide; return mesh(f, m);
}
const UP = new THREE.Vector3(0, 1, 0), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(); const HALF_TURN = new THREE.Quaternion(0, 1, 0, 0);
/** Where a hand should be: resting on the table, or around something. `grab` is an object whose x axis runs towards the thumb and whose y points out of the back of the hand. */
export class Hand {
  readonly root = new THREE.Group(); readonly way = new Glide(); grab: THREE.Object3D | null = null; /** where it lies when nobody needs it (its own figure's space) */ readonly calm = new THREE.Vector3(); /** how far the whole figure has come forward: a hand that lies on the table stays where it lies */ slid = 0; private lies = true; /** how hard it shuts: 2 is a fist around a bar */ firm = 2; /** how far its thumb is stretched out to push something */ push = 0;
  private readonly still = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; private readonly to = { p: new THREE.Vector3(), q: new THREE.Quaternion() }; private high = 0.05; private had = false; private readonly shut = [0, 1, 2, 3, 4].map(() => new Follow()); private readonly curl = new Float32Array(5); private t = 0;
  constructor(readonly side: 1 | -1, readonly fingers: Fingers) { this.root.add(fingers.root); this.calm.set(REST_POS.x * side, REST_POS.y, REST_POS.z); this.home(this.still); this.way.set(this.still.p, this.still.q); fingers.bend(this.curl); }
  private home(o: { p: THREE.Vector3; q: THREE.Quaternion }) { o.p.copy(this.calm); o.q.setFromAxisAngle(UP, -this.side * REST_TURN); }
  /** Let go and go back to the table, or to a point given in the figure's own space. */
  rest(sec = 0.6, at?: THREE.Vector3, turn = 0) { this.begin(sec, 0.05, null); this.home(this.still); if (at) { this.still.p.copy(at); this.still.q.setFromAxisAngle(UP, -this.side * REST_TURN + turn); } this.lies = this.still.p.y > 0.70; }
  /** An open hand anywhere, turned any way (figure's own space: fingers along z, back of the hand along y). */
  place(sec: number, p: THREE.Vector3, q: THREE.Quaternion) { this.begin(sec, 0.02, null); this.still.p.copy(p); this.still.q.copy(q); this.lies = false; }
  take(o: THREE.Object3D, sec = 0.5) { this.begin(sec, 0.07, o); }
  private begin(sec: number, high: number, o: THREE.Object3D | null) { this.had = !!this.grab; this.high = high; this.grab = o; this.way.go(sec); if (sec < 0.03) { this.goal(null); this.way.set(this.to.p, this.to.q); for (const f of this.shut) { f.x = o ? this.firm : 0; f.v = 0; } } }
  get there() { return this.way.k >= 1; }
  get p() { return this.way.p; }
  get q() { return this.way.q; }
  /** 0 flat on the table, 2 a fist */
  get state() { return this.shut[1]!.x; }
  private goal(root: THREE.Object3D | null) {
    const { p, q } = this.to; if (!this.grab || !root) { p.copy(this.still.p); q.copy(this.still.q); if (this.lies) p.z -= this.slid; return; }
    this.grab.updateWorldMatrix(true, false); m1.copy(root.matrixWorld).invert().multiply(this.grab.matrixWorld).decompose(p, q, v1); if (this.side > 0) q.multiply(HALF_TURN); p.sub(v1.copy(BAR).applyQuaternion(q));
  }
  /** The way bows upwards; a hand that turns over goes round its own side of the thing instead of through it. */
  private body: THREE.Object3D | null = null;
  private readonly bow: Bow = (angle, far) => { if (this.body) { const r = around(v1.copy(this.way.p).applyMatrix4(this.body.matrixWorld), v2.copy(this.to.p).applyMatrix4(this.body.matrixWorld)); if (r) return v3.copy(r).applyQuaternion(this.body.getWorldQuaternion(q1).invert()); } const over = Math.min(1, Math.max(0, (angle - 1.2) / 1.2)); return v3.set(this.side * 0.05 * over, this.high * Math.min(1, 0.35 + far * 2.2) * (1 - over * 0.7), -0.085 * over); };
  /** What a wrist cannot do: turn over with the thumb pointing down, or point back at its own shoulder. */
  private readonly odd = (mid: THREE.Quaternion) => { const f = v1.set(0, 0, 1).applyQuaternion(mid), y = v2.set(0, 1, 0).applyQuaternion(mid); const back = Math.max(0, 0.25 - f.z) + Math.max(0, f.y - 0.35); const u = v3.copy(UP).addScaledVector(f, -f.y); if (u.lengthSq() < 1e-4) return back; u.normalize(); return back + 0.8 * this.side * f.dot(v3.copy(u).cross(y)); };
  /** Moves the hand and answers where its wrist is. */
  step(dt: number, root: THREE.Object3D): THREE.Vector3 {
    this.body = root; this.goal(root); this.t += dt; const w = this.way; w.step(dt, this.to.p, this.to.q, this.bow, this.odd); const k = w.k;
    // fingers open on the way and shut around the thing one after the other, the little one first
    const loose = this.grab ? (k >= 1 ? this.firm : k > 0.74 ? this.firm : this.had ? 1.25 : k > 0.06 ? 0.92 : 0.2) : this.had && k < 0.25 ? 1.0 : k < 0.72 ? 0.45 : 0; const alive = 0.03 * Math.sin(this.t * 0.9 + this.side);
    for (let i = 0; i < 5; i++) { const late = i === 4 ? 0.8 : 1.12 - Math.abs(3 - i) * 0.10; const a = this.shut[i]!.step(dt, loose + (loose < 0.1 ? alive * (i % 2 ? 1 : -0.6) : 0), (this.grab ? 26 : 15) * late); if (Math.abs(a - this.curl[i]!) > 1e-4) this.curl[i] = a; } this.fingers.bend(this.curl, this.push);
    this.root.position.copy(w.p); this.root.quaternion.copy(w.q); return JOINT.clone().applyQuaternion(w.q).add(w.p);
  }
  /** The arm could only come this far, and its elbow is there (figure's own space). */
  settle(short: THREE.Vector3 | null, elbow: THREE.Vector3) { if (short) this.root.position.add(short); this.fingers.flex(v1.copy(JOINT).applyQuaternion(this.root.quaternion).add(this.root.position).negate().add(elbow).applyQuaternion(q1.copy(this.root.quaternion).invert())); }
}
/** How somebody sits right now; every number is eased towards by `Person.tick`. */
export interface Pose { lean: number; twist: number; roll: number; yaw: number; nod: number; tilt: number; glow: number }
export interface Person { root: THREE.Group; rig: Rig; head: THREE.Group; face: THREE.Group; eyes: THREE.Mesh[]; mouth: THREE.Vector3; hands: { L: Hand; R: Hand }; pose: Pose; /** how fast the pose follows, per second */ speed: number; now: Pose; /** how much blood he has on him, 0 to 1 */ wound: number; /** the first of it is there at once, the rest creeps */ soak(k: number): void; /** something tears at what hangs on him, this fast */ blow(v: THREE.Vector3): void; headless(on: boolean): void; /** how far chest and shoulders reach in a direction, both in the figure's own space */ reaches(n: THREE.Vector3): number; tick(t: number, dt: number): void }
export const SIT = (): Pose => ({ lean: 0, twist: 0, roll: 0, yaw: 0, nod: 0, tilt: 0, glow: 1 });
let parts: Promise<THREE.Mesh[]> | null = null; let shirtGeo: THREE.BufferGeometry | null = null;
/** The shirt in metres, so that a place on it means the same as on the coat. */
const unsqueezed = (m: THREE.Mesh) => { shirtGeo ??= loosen(m); m.position.set(0, 0, 0); m.quaternion.identity(); m.scale.set(1, 1, 1); m.matrix.identity(); return shirtGeo; };
/** The outermost points of chest and shoulders towards the front and the top, seen from the hip. */
function bulk(g: THREE.BufferGeometry): THREE.Vector3[] {
  const p = g.attributes.position!, I = g.attributes.skinIndex!, K = g.attributes.skinWeight!, all: THREE.Vector3[] = []; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); let own = 0; for (let j = 0; j < 4; j++) if (I.getComponent(i, j) < 2) own += K.getComponent(i, j); if (v.y > 0.95 && (own > 0.5 || (v.y > 1.10 && Math.abs(v.x) < 0.33))) all.push(v.sub(HIP)); }
  const best = new Set<THREE.Vector3>(); for (let a = 0; a <= 110; a += 10) for (const x of [-0.35, 0, 0.35]) { const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180); let m = -9, b = all[0]!; for (const v of all) { const d = v.x * x + v.y * c + v.z * s; if (d > m) { m = d; b = v; } } best.add(b); } return [...best];
}
/** `mine`: your own body, seen from inside, so it has no head. */
export async function person(look: Look, seed: number, mine = false): Promise<Person> {
  parts ??= Promise.all(['keeper_coat', 'keeper_shirt', 'keeper_neck', 'keeper_half', 'keeper_cloth', 'keeper_skull', 'keeper_hat', 'keeper_sidara', 'keeper_collar'].map(rawMesh));
  const [coat, shirt, neck, hand, cloth, skull, hat, sidara, collar] = (await parts).map((m) => m.clone()) as [THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh, THREE.Mesh];
  const bones = rig(); bones.floor = TY; if (mine) { bones.shy = 0.45; bones.long = 1.45; } const root = bones.root, body = bones.up, head = new THREE.Group(), pivot = new THREE.Group(); const NECK = 1.40; pivot.position.y = NECK; head.position.y = -NECK; pivot.add(head); body.add(pivot);
  coat.material = pbr('fabric_pattern_07', 2.2, 2.2, { noMap: true, color: look.coat, vertexColors: true, metal: 0, bump: 1.3, rough: 1, env: 0.35 });
  shirt.material = pbr('fabric_pattern_05', 2.5, 2.5, { noMap: true, color: 0x8f8268, vertexColors: true, metal: 0, bump: 0.7, rough: 1, env: 0.35 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x9a8a80, vertexColors: true, roughness: 0.62, normalMap: tex('fabric_leather_02_n', 2.2, 2.2), envMapIntensity: 0.5 }); skin.normalScale.set(0.7, 0.7);
  if (mine) (coat.material as THREE.MeshStandardMaterial).color.multiplyScalar(1.7); neck.material = skull.material = skin; const red = soak(), palms = drinks(skin.clone(), red, 'hand'); drinks(skin, red, 'far'); drinks(coat.material as THREE.MeshStandardMaterial, red, mine ? 'far' : 'cloth'); drinks(shirt.material as THREE.MeshStandardMaterial, red, 'cloth'); shirt.geometry = unsqueezed(shirt); const worn = bones.wear(coat, 'coat'); let shawl: Drape | null = null; body.add(shirt); if (mine) (shirt.material as THREE.MeshStandardMaterial).color.set(0x2c1d17); if (!mine) body.add(neck); const felt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, normalMap: tex('fabric_pattern_05_n', 3, 3), side: THREE.DoubleSide }); hat.material = sidara.material = felt;
  const wear = (m: THREE.Mesh, y: number, z: number, rx: number, rz: number) => { const g = new THREE.Group(); g.add(m); g.position.set(0, y, z); g.rotation.set(rx, 0, rz); head.add(g); };
  let mask: THREE.Mesh | null = null; const face = new THREE.Group(); const eyes: THREE.Mesh[] = []; const mouth = new THREE.Vector3(MOUTH[0], 1.502 + MOUTH[1], 0.175);
  if (!mine) {
  if (look.head === 'cloth') { cloth.material = drinks(sheet(seed), red, 'cloth'); shawl = new Drape(cloth, worn.geometry, bones); body.add(cord(cloth, seed)); } else head.add(skull);
  if (look.head === 'hat') { wear(hat, 1.627, 0.048, 0.07, -0.06); collar.material = coat.material; body.add(collar); }
  if (look.head === 'nails') head.add(nails(seed));
  if (look.head === 'sidara') { wear(sidara, 1.624, 0.040, 0.02, 0.10); body.add(tie()); }
  const h = surface(seed); const tray = trayGeo(h); mask = runs(tray, red); face.add(mesh(tray, faceMat(look.face, seed)), mask); face.position.set(0, 1.502, 0.142); face.rotation.set(0.05, 0, seed % 2 ? 0.05 : -0.04); face.scale.set(1.0, 1.12, 1.1); head.add(face); teeth(look.face, face, h, seed);
  { const g = new THREE.Group(); scars(look.face, g); face.add(fuse(g)); }
  const void_ = mesh(new THREE.SphereGeometry(0.09, 20, 14), new THREE.MeshBasicMaterial({ color: 0 }), 0, 1.5, 0.05, false); head.add(void_);
  // something burns very low behind the holes
  const ember = paint(64, 64, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); g.addColorStop(0, 'rgba(255,190,110,1)'); g.addColorStop(0.18, 'rgba(255,96,24,.85)'); g.addColorStop(0.5, 'rgba(120,20,2,.35)'); g.addColorStop(1, 'rgba(60,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); });
  const blind = { copper: -1, brass: 0, tin: 1, enamel: 0 }[look.face];
  eyes.push(...EYES.filter((_, i) => i !== blind).map(([x, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.022), new THREE.MeshBasicMaterial({ map: ember, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.position.set(x * 1.02, y - 0.002, 0.0095); face.add(m); return m; }));
  if (look.face === 'copper') { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.120, 0.075), new THREE.MeshBasicMaterial({ map: ember, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.position.set(0, lip(0) + 0.004, h(0, lip(0)) + 0.006); face.add(m); eyes.push(m); } // coals where the tongue was
  }
  const make = (side: 1 | -1) => { const h = new Hand(side, new Fingers(hand, palms, side)); root.add(h.root); return h; };
  const hands = { L: make(1), R: make(-1) }; const pose = SIT(), now = SIT(); const off = seed * 1.7; const keys = Object.keys(pose) as (keyof Pose)[]; const soft = keys.map((k) => new Follow(now[k]));
  // with the cloth on, the head may only turn as far as the cloth forgives
  const loose = look.head === 'cloth' ? 0.35 : 1; const cold = !mine;
  let trunk: THREE.Vector3[] | null = null;
  const self: Person = { root, rig: bones, head: pivot, face, eyes, mouth, hands, pose, now, speed: 5, wound: 0, soak(k) { self.wound = k; red.k.value = k ? Math.max(red.k.value, k * 0.45) : 0; }, blow(v) { shawl?.blow(v1.copy(v).applyQuaternion(q1.copy(root.quaternion).invert())); }, headless(on) { head.visible = !on; }, reaches(n) { trunk ??= bulk(worn.geometry); let m = -9; for (const p of trunk) m = Math.max(m, v1.copy(p).applyQuaternion(bones.back.quaternion).add(HIP).dot(n)); return m; }, tick(t, dt) {
    keys.forEach((k, i) => { const s = soft[i]!; if (s.x !== now[k]) { s.x = now[k]; s.v = 0; } now[k] = s.step(dt, pose[k], 1.6 * self.speed); });
    const b = Math.sin(t * 1.1 + off); bones.back.scale.set(1 + b * 0.004, 1 + b * 0.003, 1 + b * 0.008); bones.back.rotation.set(now.lean + b * 0.004, now.twist, now.roll, 'YXZ');
    pivot.rotation.set(now.nod * loose, (now.yaw + Math.sin(t * 0.17 + off * 2) * 0.03) * loose, now.tilt * loose, 'YXZ');
    root.updateWorldMatrix(true, false); for (const h of [hands.L, hands.R]) h.settle(bones.reach(h.side, h.step(dt, root), h.q, dt), bones.elbow(h.side)); shawl?.tick(dt);
    if (red.k.value !== self.wound) { red.k.value += (self.wound - red.k.value) * (1 - Math.exp(-dt * 0.8)); if (Math.abs(red.k.value - self.wound) < 0.002) red.k.value = self.wound; } if (mask) mask.visible = red.k.value > 0;
    if (cold) { const f = (0.75 + 0.25 * Math.sin(t * 5.3 + off) * Math.sin(t * 3.1)) * now.glow; for (const e of eyes) (e.material as THREE.MeshBasicMaterial).color.setScalar(f); }
  } };
  self.tick(0, 1); return self;
}
/** The brass plate in front of each seat, with the name its player typed. */
export function namePlate(name: string): THREE.Mesh {
  const draw = (bump: boolean) => paint(512, 144, (c, w, h) => { if (bump) { c.fillStyle = '#999'; c.fillRect(0, 0, w, h); } else { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#7a5a2c'); g.addColorStop(0.5, '#937140'); g.addColorStop(1, '#64481c'); c.fillStyle = g; c.fillRect(0, 0, w, h); grime(c, w, h, 40, 3, '18,10,4', 0.5, 0.1); } c.strokeStyle = bump ? '#222' : 'rgba(25,12,4,.8)'; c.lineWidth = 4; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = bump ? '#000' : 'rgba(18,8,3,.92)'; c.font = '700 74px "Aref Ruqaa"'; c.direction = 'rtl'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, w / 2, h / 2 - 2, w - 60); for (const x of [30, w - 30]) { c.beginPath(); c.arc(x, h / 2, 8, 0, 7); c.fill(); } }, !bump);
  const face = new THREE.MeshStandardMaterial({ map: draw(false), bumpMap: draw(true), bumpScale: 2, metalness: 0.35, roughness: 0.45, envMapIntensity: 1.6 }); const o = mesh(new THREE.BoxGeometry(0.19, 0.053, 0.006), flat(0x7a5a2a, 0.5, 0.6)); o.add(mesh(new THREE.PlaneGeometry(0.19, 0.053), face, 0, 0, 0.0031, false)); return o;
}
