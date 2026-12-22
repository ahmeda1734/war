// Small modelling kit: primitives, procedural textures and the sprite camera.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// The view: a tile is a diamond 92 wide and 60 high (src/client/iso.ts uses the same two numbers).
export const HW = 46, HH = 30;
export const PPT = HW * Math.SQRT2; // baked pixels per tile edge
const SS = 3; // supersampling
const PITCH = Math.asin(HH / HW);

let seed = 7;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const reseed = (s) => { seed = s; };
export const rr = (a, b) => a + rnd() * (b - a);

// ------------------------------------------------------------------ textures
function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const shade = (v) => `rgb(${v},${v},${v})`;
const texCache = new Map();
/** Grey detail maps: the material colour tints them. */
export function detail(kind, rx = 1, ry = 1) {
  const key = `${kind}|${rx}|${ry}`;
  if (texCache.has(key)) return texCache.get(key);
  reseed(kind.length * 977 + 13);
  const N = 256, INK = 'rgba(38,24,18,';
  const t = tex(N, N, (g, w, h) => {
    const wash = (n = 60, a = 0.07) => { for (let i = 0; i < n; i++) { g.globalAlpha = a; g.fillStyle = rnd() > 0.5 ? '#4a3524' : '#fff'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rr(10, 60), rr(6, 30), rnd() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; };
    const hatch = (n, len, a = 0.22) => { g.lineWidth = 1.3; for (let i = 0; i < n; i++) { g.strokeStyle = `${INK}${a * rr(0.4, 1)})`; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(len * 0.4, len), y + rr(-1.5, 1.5)); g.stroke(); } };
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.lineJoin = 'round';
    if (kind === 'stone' || kind === 'brick') {
      const rows = kind === 'stone' ? 9 : 12, rh = h / rows; g.fillStyle = '#8d8478'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < rows; y++) { let x = y % 2 ? -14 : 0; while (x < w) { const bw = kind === 'stone' ? rr(26, 46) : 30, v = 196 + rnd() * 59; g.fillStyle = `rgb(${v | 0},${(v * 0.985) | 0},${(v * 0.95) | 0})`; g.beginPath(); g.roundRect(x + 1, y * rh + 1, bw - 2, rh - 2, 3); g.fill(); g.strokeStyle = `${INK}.5)`; g.lineWidth = 1.5; g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x + 4, y * rh + 4); g.lineTo(x + bw - 6, y * rh + 4); g.stroke(); x += bw; } }
      hatch(70, 12, 0.35); wash(50, 0.06);
    } else if (kind === 'plank') {
      for (let x = 0; x < 8; x++) { const v = 190 + rnd() * 65; g.fillStyle = shade(v | 0); g.fillRect(x * 32, 0, 32, h); g.strokeStyle = `${INK}.3)`; g.lineWidth = 1.2; for (let k = 0; k < 4; k++) { const px = x * 32 + 5 + rnd() * 22; g.beginPath(); g.moveTo(px, 0); g.bezierCurveTo(px + 4, 80, px - 4, 170, px + 1, h); g.stroke(); } }
      g.fillStyle = `${INK}.75)`; for (let x = 0; x < 8; x++) g.fillRect(x * 32 - 1.2, 0, 2.4, h);
    } else if (kind === 'tile') { // wooden shingles
      const rows = 9, rh = h / rows; g.fillStyle = '#6f6257'; g.fillRect(0, 0, w, h);
      for (let y = rows; y >= -1; y--) { let x = -rnd() * 20; while (x < w) { const bw = rr(15, 25), v = 178 + rnd() * 77; g.fillStyle = `rgb(${v | 0},${(v * 0.97) | 0},${(v * 0.92) | 0})`; g.beginPath(); g.rect(x, y * rh, bw - 1, rh + rr(1, 5)); g.fill(); g.strokeStyle = `${INK}.42)`; g.lineWidth = 1.4; g.stroke(); x += bw; } g.fillStyle = `${INK}.4)`; g.fillRect(0, y * rh - 1.5, w, 2.6); }
      hatch(40, 9, 0.3); wash(46, 0.07);
    } else if (kind === 'thatch') {
      g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 165 + rnd() * 90; g.strokeStyle = rnd() > 0.86 ? `${INK}.4)` : shade(v | 0); g.lineWidth = 1.5; const x = rnd() * w, y = rnd() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-4, 4), y + 22); g.stroke(); }
    } else if (kind === 'stripe') {
      for (let x = 0; x < 4; x++) { g.fillStyle = x % 2 ? '#fff' : '#a9a39a'; g.fillRect(x * 64, 0, 64, h); g.fillStyle = `${INK}.35)`; g.fillRect(x * 64, 0, 2, h); } wash(30, 0.06);
    } else if (kind === 'plaster') {
      wash(90, 0.06); g.fillStyle = `${INK}.22)`; for (let i = 0; i < 26; i++) g.fillRect(rnd() * w, rnd() * h, rr(4, 14), 2); hatch(40, 14, 0.16);
    } else if (kind === 'soil') {
      wash(60, 0.09); for (let i = 0; i < 1500; i++) { const v = 130 + rnd() * 125; g.fillStyle = shade(v | 0); g.fillRect(rnd() * w, rnd() * h, rr(1.5, 5), rr(1.5, 3)); } hatch(120, 7, 0.4);
    } else if (kind === 'leaf') { // scalloped clumps, drawn like a pen would
      g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 420; i++) { const x = rnd() * w, y = rnd() * h, r = rr(6, 13), v = 178 + rnd() * 77; for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.fillStyle = shade(v | 0); g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(18,34,16,.42)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + ox, y + oy, r, 0.35, 2.5); g.stroke(); } }
    } else if (kind === 'dome') {
      for (let x = 0; x < 8; x++) { g.fillStyle = x % 2 ? '#fff' : '#dadada'; g.fillRect(x * 32, 0, 32, h); g.fillStyle = `${INK}.4)`; g.fillRect(x * 32, 0, 2, h); }
    } else if (kind === 'mail') { // rows of small rings
      g.fillStyle = '#8b8b8b'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 17; x++) { g.strokeStyle = y % 2 ? '#fff' : '#dcdcdc'; g.lineWidth = 3.4; g.beginPath(); g.arc(x * 16 + (y % 2) * 8, y * 16 + 8, 6.5, 0.5, 5.6); g.stroke(); }
    } else if (kind === 'wicker') {
      g.fillStyle = '#6d6258'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 205 + rnd() * 50; g.fillStyle = shade(v | 0); g.beginPath(); g.roundRect(x * 32 + (y % 2) * 16 - 15, y * 32 + 4, 30, 24, 9); g.fill(); if (x === 7) { g.beginPath(); g.roundRect(-32 + (y % 2) * 16 + 17, y * 32 + 4, 30, 24, 9); g.fill(); } }
    } else if (kind === 'bark') {
      g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = rnd() * w, y = rnd() * h, l = rr(50, 150); g.strokeStyle = `${INK}${rr(0.25, 0.6)})`; g.lineWidth = rr(2, 5); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 7, y + l * 0.3, x - 7, y + l * 0.6, x + 3, y + l); g.stroke(); }
    } else if (kind === 'linen') { wash(34, 0.028); hatch(34, 12, 0.1);
    } else if (kind === 'cloth') { wash(50, 0.06); hatch(60, 10, 0.12); }
  }, rx, ry);
  texCache.set(key, t);
  return t;
}

// ------------------------------------------------------------------ materials
const mats = new Map();
export function mat(color, o = {}) {
  const key = JSON.stringify([color, o]);
  if (mats.has(key)) return mats.get(key);
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.92, metalness: (o.metal ?? 0) * 0.6, flatShading: !!o.flat, side: o.double ? THREE.DoubleSide : THREE.FrontSide }); m.shadowSide = THREE.DoubleSide;
  if (o.map) { const [k, x, y] = o.map; m.map = detail(k, x ?? 1, y ?? 1); }
  if (o.glow) { m.emissive = new THREE.Color(o.glow); m.emissiveIntensity = o.gi ?? 1; }
  m.userData.team = !!o.team;
  mats.set(key, m);
  return m;
}
export const team = (o = {}) => mat(o.color ?? '#f4f4f4', { ...o, team: true });
export const C = {
  mud: '#dcc7a0', mudDark: '#b99a6e', cream: '#ece0c4', stone: '#aba497', stoneDark: '#857d72', stoneLight: '#c4bdb0', wood: '#8a5f3a', woodDark: '#573823', woodLight: '#b08655', roof: '#8c5c38', roofRed: '#94533a', roofDark: '#6e4a31',
  gold: '#e0a92e', turq: '#4a8f8a', skin: '#d6a07a', skin2: '#b67e55', steel: '#b9c1c9', dark: '#33271f', leather: '#6f4629', hay: '#d3ae55', leaf: '#5d8a38', white: '#efe7d6',
};

// ------------------------------------------------------------------ meshes
export function mesh(geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }
/** y is the bottom of the piece everywhere below. */
export const box = (w, h, d, m, x = 0, y = 0, z = 0, r = 0) => mesh(r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
export const cyl = (r0, r1, h, m, x = 0, y = 0, z = 0, seg = 20) => mesh(new THREE.CylinderGeometry(r1, r0, h, seg), m, x, y + h / 2, z);
export const cone = (r, h, m, x = 0, y = 0, z = 0, seg = 20) => mesh(new THREE.ConeGeometry(r, h, seg), m, x, y + h / 2, z);
export const ball = (r, m, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const o = mesh(new THREE.SphereGeometry(r, 22, 16), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
export const cap = (r, l, m, x = 0, y = 0, z = 0) => mesh(new THREE.CapsuleGeometry(r, l, 5, 14), m, x, y, z);
export const grp = (...k) => { const g = new THREE.Group(); for (const o of k.flat(9)) if (o) g.add(o); return g; };
export const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };
export const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };

/** Onion dome on a drum, with a gold finial. */
export function dome(r, m, x, y, z, k = 1.15) {
  const pts = [];
  for (let i = 0; i <= 18; i++) { const t = i / 18, a = t * Math.PI * 0.5; pts.push(new THREE.Vector2(Math.max(0.001, r * Math.cos(a) * (1 + 0.1 * Math.sin(t * Math.PI * 1.1))), r * k * Math.sin(a) + (t > 0.8 ? (t - 0.8) * r * 0.9 : 0))); }
  const d = mesh(new THREE.LatheGeometry(pts, 28), m, x, y, z);
  const top = y + r * k + 0.18 * r;
  return grp(d, cyl(r * 1.05, r * 1.05, r * 0.14, mat(C.gold, { metal: 0.4, rough: 0.4 }), x, y - r * 0.08, z, 28), ball(r * 0.13, mat(C.gold, { metal: 0.4, rough: 0.35 }), x, top + r * 0.02, z), cone(r * 0.06, r * 0.42, mat(C.gold, { metal: 0.4, rough: 0.35 }), x, top + r * 0.08, z, 8));
}
/** Gable roof, ridge along x. */
export function gable(w, d, h, m, x, y, z, ry = 0) {
  const g = new THREE.BufferGeometry(), a = w / 2, b = d / 2, t = 0.07;
  const s = Math.hypot(b, h);
  const mk = (dir) => { const p = new THREE.PlaneGeometry(w, s, 1, 1); const o = new THREE.Mesh(new THREE.BoxGeometry(w, t, s), m); o.castShadow = o.receiveShadow = true; o.position.set(0, h / 2, (dir * b) / 2); o.rotation.x = dir * Math.atan2(h, b); p.dispose(); const uv = o.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 0.9, (dir > 0 ? 1 - uv.getY(i) : uv.getY(i)) * s * 0.9); return o; };
  const tri = new THREE.Shape(); tri.moveTo(-b + 0.05, 0); tri.lineTo(b - 0.05, 0); tri.lineTo(0, h - 0.04);
  const endG = new THREE.ShapeGeometry(tri), em = mat(C.mudDark, { double: true });
  const e1 = mesh(endG, em, a - 0.1, 0, 0), e2 = mesh(endG, em, -a + 0.1, 0, 0); e1.rotation.y = e2.rotation.y = Math.PI / 2;
  const ridge = mesh(new THREE.CylinderGeometry(0.06, 0.06, w + 0.04, 8), mat(C.woodDark), 0, h + 0.04, 0); ridge.rotation.z = Math.PI / 2;
  g.dispose();
  return at(grp(mk(1), mk(-1), e1, e2, ridge), x, y, z, ry);
}
/** Hipped roof (pyramid when w = d). */
export function hip(w, d, h, m, x, y, z, cut = 0.5) {
  const a = w / 2, b = d / 2, r = Math.max(0, a - b) + 0.02, q = Math.max(0, b - a) + 0.02, v = [], uv = [];
  const P = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-r, h, -q], [r, h, -q], [r, h, q], [-r, h, q]];
  const face = (i, j, k, l) => { const A = P[i], B = P[j], D = P[k], E = P[l]; const len = Math.hypot(B[0] - A[0], B[2] - A[2]), hh = Math.hypot(h, Math.min(a, b)); const U = (p) => { const t = ((p[0] - A[0]) * (B[0] - A[0]) + (p[2] - A[2]) * (B[2] - A[2])) / (len * len); return [t * len * 0.9, (p[1] / h) * hh * 0.9]; }; for (const p of [A, B, D, A, D, E]) { v.push(...p); uv.push(...U(p)); } };
  face(3, 2, 6, 7); face(1, 0, 4, 5); face(2, 1, 5, 6); face(0, 3, 7, 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  void cut;
  return grp(mesh(g, m, x, y, z), box(w + 0.02, 0.07, d + 0.02, mat(C.woodDark), x, y - 0.07, z));
}
/** Battlements around a rectangle. */
export function merlons(w, d, y, m, s = 0.17, gap = 0.3) {
  const g = grp(), add = (x, z) => g.add(box(s, s * 1.1, s, m, x, y, z));
  const nx = Math.max(2, Math.round(w / gap)), nz = Math.max(2, Math.round(d / gap));
  for (let i = 0; i <= nx; i++) { const x = -w / 2 + s / 2 + ((w - s) * i) / nx; add(x, -d / 2 + s / 2); add(x, d / 2 - s / 2); }
  for (let i = 1; i < nz; i++) { const z = -d / 2 + s / 2 + ((d - s) * i) / nz; add(-w / 2 + s / 2, z); add(w / 2 - s / 2, z); }
  return g;
}
export function ring(r, y, m, n = 10, s = 0.15) { const g = grp(); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, b = box(s, s * 1.2, s, m, Math.cos(a) * r, y, Math.sin(a) * r); b.rotation.y = -a; g.add(b); } return g; }
/** Pointed arch opening on a south facing wall. */
export function arch(w, h, m, x, y, z, ry = 0) {
  const s = new THREE.Shape(), a = w / 2, k = h * 0.55; s.moveTo(-a, 0); s.lineTo(-a, k); s.quadraticCurveTo(-a, h * 0.86, 0, h); s.quadraticCurveTo(a, h * 0.86, a, k); s.lineTo(a, 0);
  const o = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 10 }), m, x, y, z); o.rotation.y = ry; return o;
}
export const door = (w, h, x, y, z, ry = 0) => { const g = grp(arch(w * 1.35, h * 1.18, mat(C.cream), 0, 0, 0), arch(w, h, mat(C.dark), 0, 0, 0.03), box(w * 0.08, h * 0.8, 0.03, mat(C.gold), 0, 0, 0.08)); return at(g, x, y, z, ry); };
export const windowP = (x, y, z, ry = 0, s = 0.17) => at(grp(arch(s * 1.5, s * 1.9, mat(C.cream), 0, -s * 0.2, 0), arch(s, s * 1.4, mat('#33424d', { rough: 0.3 }), 0, 0, 0.02)), x, y, z, ry);
export function flag(x, y, z, h = 1.1, s = 1) {
  const pole = cyl(0.025, 0.02, h, mat(C.woodDark), 0, 0, 0, 8);
  const g = new THREE.PlaneGeometry(0.62 * s, 0.36 * s, 10, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (0.62 * s) + 0.5; p.setZ(i, Math.sin(u * 5.5) * 0.06 * s * u); p.setY(i, p.getY(i) * (1 - 0.0 * u) - u * 0.05 * s); }
  g.computeVertexNormals();
  return at(grp(pole, mesh(g, team({ double: true }), 0.32 * s, h - 0.2 * s, 0), ball(0.045, mat(C.gold, { metal: 0.4, rough: 0.4 }), 0, h + 0.03, 0)), x, y, z, Math.PI / 4);
}
/** Cloth awning over a door, sloping south. */
export function awning(w, d, x, y, z, o = {}) { const m = mesh(new THREE.BoxGeometry(w, 0.035, d), team({ map: ['stripe', Math.max(1, Math.round(w * 1.4)), 1] }), x, y, z); m.rotation.x = o.tilt ?? 0.42; return grp(m, o.posts === false ? null : [cyl(0.025, 0.025, y - 0.1, mat(C.woodDark), x - w / 2 + 0.05, 0, z + d * 0.42, 6), cyl(0.025, 0.025, y - 0.1, mat(C.woodDark), x + w / 2 - 0.05, 0, z + d * 0.42, 6)]); }
export const barrel = (x, z, s = 1, y = 0) => at(grp(cyl(0.12 * s, 0.12 * s, 0.28 * s, mat(C.wood), 0, 0, 0, 12), cyl(0.13 * s, 0.13 * s, 0.04 * s, mat(C.dark), 0, 0.06 * s, 0, 12), cyl(0.13 * s, 0.13 * s, 0.04 * s, mat(C.dark), 0, 0.19 * s, 0, 12)), x, y, z);
export const crate = (x, z, s = 0.28, y = 0, ry = 0.2) => { const o = box(s, s, s, mat(C.woodLight, { map: ['plank', 0.5, 0.5] }), x, y, z, 0.02); o.rotation.y = ry; return o; };
export const log = (l, r, x, y, z, ry = 0) => { const o = grp(rot(cyl(r, r, l, mat(C.wood), 0, -l / 2, 0, 10), 0, 0, 0), cyl(r * 0.8, r * 0.8, 0.012, mat('#dcb27a'), 0, l / 2, 0, 10), cyl(r * 0.8, r * 0.8, 0.012, mat('#dcb27a'), 0, -l / 2 - 0.012, 0, 10)); o.rotation.set(0, ry, Math.PI / 2); o.position.set(x, y + r, z); return o; };
export const pot = (x, z, s = 1, c = '#b8683c') => at(grp(ball(0.11 * s, mat(c), 0, 0.1 * s, 0, 1, 1, 1), cyl(0.06 * s, 0.075 * s, 0.06 * s, mat(c), 0, 0.17 * s, 0, 12)), x, 0, z);
export function rock(r, m, x, y, z, k = 0.22) { const g = new THREE.IcosahedronGeometry(r, 1), p = g.attributes.position, s = new Map(); for (let i = 0; i < p.count; i++) { const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; if (!s.has(key)) s.set(key, 1 + rr(-k, k)); const f = s.get(key); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.85, p.getZ(i) * f); } g.computeVertexNormals(); const o = mesh(g, m, x, y, z); o.rotation.y = rnd() * 6; return o; }
export function tuft(x, z, c = '#688a3a', s = 1) { const g = grp(); for (let i = 0; i < 5; i++) { const b = cone(0.03 * s, rr(0.14, 0.28) * s, mat(c), rr(-0.07, 0.07) * s, 0, rr(-0.07, 0.07) * s, 5); b.rotation.set(rr(-0.4, 0.4), 0, rr(-0.4, 0.4)); g.add(b); } return at(g, x, 0, z); }

/** Plastered wall block with a timber frame on the two faces that show (+x and +z). */
export function frameWall(w, h, d, x, y, z, o = {}) {
  const pl = mat(o.color ?? C.cream, { map: ['plaster', Math.max(0.5, w * 0.6), h * 0.6] }), tb = mat(C.woodDark), t = o.t ?? 0.075, g = grp(box(w, h, d, pl, 0, 0, 0)), k = 0.025;
  const face = (len, rotY, off) => { const f = grp(), n = o.posts ?? Math.max(2, Math.round(len / 0.55)); f.add(box(len + 0.04, t, 0.05, tb, 0, 0, k), box(len + 0.04, t, 0.05, tb, 0, h - t, k), box(len + 0.04, t * 0.8, 0.045, tb, 0, h * 0.48, k)); for (let i = 0; i <= n; i++) f.add(box(t, h, 0.05, tb, -len / 2 + (len * i) / n, 0, k)); if (o.brace !== false) for (const s of [-1, 1]) { const b = box(t * 0.8, h * 0.62, 0.045, tb, 0, -h * 0.31, 0), q = grp(b); q.position.set(s * (len / 2 - len / n / 2), h * 0.25, k); q.rotation.z = s * 0.7; f.add(q); } f.position.set(rotY ? off : 0, 0, rotY ? 0 : off); f.rotation.y = rotY; return f; };
  g.add(face(w, 0, d / 2), face(d, Math.PI / 2, w / 2));
  return at(g, x, y, z);
}
/** Cloth hanging on a wall, facing +z (ry 0) or +x (ry PI/2). */
export function drape(w, h, x, y, z, ry = 0) { const s = new THREE.Shape(); s.moveTo(-w / 2, h); s.lineTo(w / 2, h); s.lineTo(w / 2, h * 0.2); s.lineTo(0, 0); s.lineTo(-w / 2, h * 0.2); const m = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), team({ map: ['cloth', 1, 1] })); return at(grp(m, box(w * 1.25, 0.04, 0.05, mat(C.woodDark), 0, h, 0.01), mesh(new THREE.CircleGeometry(w * 0.22, 8), mat(C.gold), 0, h * 0.55, 0.035)), x, y, z, ry); }

// ------------------------------------------------------------------ sprite camera
const INK_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tC, tN, tD, tI;
uniform vec2 px;
uniform float ink, outer, range, seams;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1./2.4)) - 0.055, step(0.0031308, c)); }
void main(){
  // a slightly unsteady hand
  vec2 wob = (vec2(vn(gl_FragCoord.xy / 34.), vn(gl_FragCoord.xy / 34. + 40.)) - .5) * 2.2 * px;
  vec2 u = vUv + wob;
  vec4 c = texture2D(tC, u);
  float d0 = texture2D(tD, u).r; vec3 n0 = texture2D(tN, u).xyz * 2. - 1.;
  float press = .65 + .7 * vn(gl_FragCoord.xy / 21.);
  float r = ink * press, e = 0., far = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 o = (i == 0 ? vec2(1,0) : i == 1 ? vec2(0,1) : i == 2 ? vec2(.7,.7) : vec2(.7,-.7)) * px * r;
    float a = texture2D(tD, u + o).r, b = texture2D(tD, u - o).r;
    float aa = texture2D(tC, u + o).a, ba = texture2D(tC, u - o).a;
    if (aa > .5 && ba > .5 && c.a > .5) {
      e = max(e, smoothstep(.055, .16, abs(a + b - 2. * d0) * range));
      vec3 na = texture2D(tN, u + o).xyz * 2. - 1., nb = texture2D(tN, u - o).xyz * 2. - 1.;
      e = max(e, smoothstep(.28, .62, 1. - dot(normalize(na), normalize(nb))) * .85);
      // where one material meets another
      if (seams > 0.) e = max(e, smoothstep(.06, .2, length(texture2D(tI, u + o * .62).rgb - texture2D(tI, u - o * .62).rgb)) * seams);
    }
  }
  float near = 0.;
  for (int i = 0; i < 12; i++) { float t = float(i) * .5236; vec2 o = vec2(cos(t), sin(t)) * px * outer * (.75 + .5 * press); near = max(near, texture2D(tC, u + o).a); far = max(far, 1. - texture2D(tC, u + o * .5).a); }
  vec3 col = srgb(clamp(c.rgb / max(c.a, .001), 0., 1.));
  // watercolour: light in soft steps, washes of pigment, a little grain
  float l = dot(col, vec3(.3, .59, .11)), q = floor(l * 9. + .5) / 9.;
  col *= mix(1., q / max(l, .02), .42);
  col *= 1. + (vn(gl_FragCoord.xy / 46.) - .5) * .12 + (h(floor(gl_FragCoord.xy / 3.)) - .5) * .055;
  col = mix(vec3(dot(col, vec3(.3, .59, .11))), col, 1.04);
  col = mix(col, vec3(.15, .098, .075), e * .84);
  float a = step(.5, c.a);
  vec4 outc = vec4(col, 1.) * a;
  if (a < .5 && near > .5) outc = vec4(vec3(.13, .085, .07) * .92, .92);
  gl_FragColor = outc;
}`;
export class Studio {
  constructor() {
    this.r = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
    this.r.setClearColor(0x000000, 0);
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    // light comes from the upper left of the picture
    const L = new THREE.Vector3(-1, 0, 1).normalize(), F = new THREE.Vector3(1, 0, 1).normalize();
    const from = (l, u, f) => new THREE.Vector3().addScaledVector(L, l).addScaledVector(F, f).add(new THREE.Vector3(0, u, 0)).normalize().multiplyScalar(11);
    this.hemi = new THREE.HemisphereLight('#e6ecff', '#b89a70', 2.05);
    this.sun = new THREE.DirectionalLight('#fff3da', 3.15); this.sun.position.copy(from(1.0, 1.75, 0.12)); this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.02; this.sun.shadow.radius = 2;
    const s = this.sun.shadow.camera; s.left = s.bottom = -5.5; s.right = s.top = 5.5; s.near = 1; s.far = 26;
    this.fill = new THREE.DirectionalLight('#c9d8ff', 0.5); this.fill.position.copy(from(-1, 0.8, 1));
    this.scene.add(this.hemi, this.sun, this.fill);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.4, color: '#1d1a12' })); this.ground.rotation.x = -Math.PI / 2; this.ground.receiveShadow = true;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 41);
    const hide = (o) => Object.assign(new THREE.MeshBasicMaterial(o), { shadowSide: THREE.DoubleSide });
    this.hold = hide({ color: 0, transparent: true, opacity: 0, blending: THREE.NoBlending, side: THREE.DoubleSide }); this.ghost = hide({ colorWrite: false, depthWrite: false }); this.nrm = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
    this.cuts = new Map(); this.r.localClippingEnabled = true; this.neutral = new Map(); this.ids = new Map(); this.sunAt = [this.sun.position.clone(), from(0.85, 1.5, 0.95)];
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: INK_FRAG, uniforms: { tC: { value: null }, tN: { value: null }, tD: { value: null }, tI: { value: null }, seams: { value: 0 }, px: { value: new THREE.Vector2() }, ink: { value: 1 }, outer: { value: 1 }, range: { value: 40 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending }));
    this.flat = new THREE.Scene(); this.flat.add(this.quad); this.fcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.rt = {};
  }
  /** a flat colour for each material, only used to find the seams between them */
  idOf(m) { const key = m.uuid; let q = this.ids.get(key); if (!q) { const i = this.ids.size + 1, f = (k) => (i * k) % 1; q = Object.assign(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), { shadowSide: THREE.DoubleSide }); q.color.setRGB(f(0.618), f(0.4142), f(0.732)); this.ids.set(key, q); } return q; }
  target(k, w, h, depth) { let t = this.rt[k]; if (!t) { t = this.rt[k] = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: depth ? 0 : 0 }); if (depth) { t.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; } } else if (t.width !== w || t.height !== h) t.setSize(w, h); return t; }
  /** the same material, sliced flat at height y: how a building looks before it is finished */
  sliced(m, y) { const key = `${m.uuid}/${y}`; let q = this.cuts.get(key); if (!q) { q = m.clone(); q.side = THREE.DoubleSide; q.shadowSide = THREE.DoubleSide; q.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), y)]; q.clipShadows = true; this.cuts.set(key, q); } return q; }
  /**
   * Draws `obj` (origin on the ground, tile edges along x and z) into w×h tile lengths; the
   * origin lands at (ax, ay). Returns {body, mask} canvases: mask is the part that takes team colour.
   */
  shoot(obj, w, h, ax, ay, o = {}) {
    const ppt = o.ppt ?? PPT, W = Math.round(w * ppt), H = Math.round(h * ppt), c = this.cam, R = this.r, S = this.scene, RW = W * SS, RH = H * SS;
    R.setSize(RW, RH, false);
    c.left = -ax; c.right = w - ax; c.top = ay; c.bottom = -(h - ay);
    const k = Math.cos(PITCH) / Math.SQRT2; c.position.set(k, Math.sin(PITCH), k).multiplyScalar(20); c.lookAt(0, 0, 0); c.updateProjectionMatrix();
    S.add(obj);
    const list = []; obj.traverse((q) => { if (q.isMesh) list.push([q, q.material]); });
    const wear = (q, m) => { q.material = o.cut && !q.userData.whole ? this.sliced(m, o.cut) : m; };
    const teamy = list.some(([, m]) => m.userData.team);
    const N = this.target('n', RW, RH, true), A = this.target('c', RW, RH);
    for (const [q] of list) wear(q, this.nrm); R.setRenderTarget(N); R.clear(); R.render(S, c);
    const U = this.quad.material.uniforms; U.tN.value = N.texture; U.tD.value = N.depthTexture; U.px.value.set(1 / RW, 1 / RH); U.range.value = c.far - c.near;
    const down = () => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(R.domElement, 0, 0, W, H); return cv; };
    const inked = (ink, outer) => { U.tC.value = A.texture; U.ink.value = ink * SS * 0.5; U.outer.value = outer * SS; R.setRenderTarget(null); R.clear(); R.render(this.flat, this.fcam); return down(); };
    U.seams.value = o.seams ?? 0; if (o.seams) { const I = this.target('i', RW, RH); for (const [q, m] of list) q.material = this.idOf(m); R.setRenderTarget(I); R.clear(); R.render(S, c); U.tI.value = I.texture; }
    this.sun.position.copy(this.sunAt[o.front ? 1 : 0]);
    const lw = o.line ?? 1;
    for (const [q, m] of list) if (m.userData.team) { let n = this.neutral.get(m); if (!n) { n = m.clone(); n.color.set('#8f8a84'); n.shadowSide = THREE.DoubleSide; this.neutral.set(m, n); } wear(q, n); } else wear(q, m);
    R.setRenderTarget(A); R.clear(); R.render(S, c); const body = inked(1.25 * lw, 1.25 * lw);
    let mask = null;
    if (teamy) { for (const [q, m] of list) wear(q, m.userData.team ? m : this.hold); R.setRenderTarget(A); R.clear(); R.render(S, c); mask = inked(1.25 * lw, 0.001); }
    const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
    this.sun.position.copy(this.sunAt[0]);
    if (o.shadow !== false) {
      // only the ground is drawn: the model still blocks the light
      if (o.shadow === 'only') { mask = null; body.width = 1; }
      for (const [q] of list) wear(q, this.ghost); S.add(this.ground); R.setRenderTarget(null); R.clear(); R.render(S, c); g.drawImage(down(), 0, 0); S.remove(this.ground);
    }
    g.drawImage(body, 0, 0);
    for (const [q, m] of list) q.material = m;
    S.remove(obj);
    return { body: out, mask, pivot: { x: ax / w, y: ay / h } };
  }
}

// ------------------------------------------------------------------ atlas
function bounds(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 6) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
export class Atlas {
  constructor(name) { this.name = name; this.items = []; }
  add(key, shot) { for (const [suffix, c] of [['', shot.body], ['+', shot.mask]]) if (c) { const b = bounds(c); const k = document.createElement('canvas'); k.width = b.w; k.height = b.h; k.getContext('2d').drawImage(c, -b.x, -b.y); this.items.push({ key: key + suffix, c: k, ...b, W: c.width, H: c.height, pivot: shot.pivot }); } }
  pack(size = 2048) {
    const it = this.items.slice().sort((a, b) => b.h - a.h || b.w - a.w), pages = []; let pg = null, x = 0, y = 0, row = 0;
    const open = () => { const c = document.createElement('canvas'); c.width = size; c.height = size; pg = { c, g: c.getContext('2d'), frames: {}, maxY: 0 }; pages.push(pg); x = y = 2; row = 0; };
    open();
    for (const i of it) {
      if (x + i.w + 2 > size) { x = 2; y += row + 2; row = 0; }
      if (y + i.h + 2 > size) open();
      pg.g.drawImage(i.c, x, y);
      pg.frames[i.key] = { frame: { x, y, w: i.w, h: i.h }, rotated: false, trimmed: true, spriteSourceSize: { x: i.x, y: i.y, w: i.w, h: i.h }, sourceSize: { w: i.W, h: i.H }, pivot: { x: +i.pivot.x.toFixed(4), y: +i.pivot.y.toFixed(4) } };
      x += i.w + 2; row = Math.max(row, i.h); pg.maxY = Math.max(pg.maxY, y + i.h + 2);
    }
    return pages.map((p, n) => { const h = 2 ** Math.ceil(Math.log2(Math.min(size, p.maxY))), c = document.createElement('canvas'); c.width = size; c.height = h; c.getContext('2d').drawImage(p.c, 0, 0); return { name: `${this.name}${n}`, url: c.toDataURL('image/webp', 0.86), json: { frames: p.frames, meta: { size: { w: size, h }, scale: '1' } } }; });
  }
}
