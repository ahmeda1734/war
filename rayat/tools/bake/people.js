// People and horses: bodies lofted from cross-sections, limbs solved from where hands and feet should be.
// A figure looks along +z, y is up, its left hand is at +x. One unit is a tile edge; a person is about 1.3 high.
import * as THREE from 'three';
import { C, ball, box, cone, cyl, grp, mat, mesh, reseed, rock, rr, team } from './kit.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), v3 = (a) => (a.isVector3 ? a.clone() : V(...a));
export const steel = () => mat('#b4bdc6', { metal: 0.45, rough: 0.36 });
export const iron = () => mat('#7f8993', { metal: 0.4, rough: 0.45 });
export const gold = () => mat(C.gold, { metal: 0.4, rough: 0.4 });
const mail = () => mat('#a3abb3', { metal: 0.3, rough: 0.55, map: ['mail', 3, 2] });
const linen = (c) => cloth(c), cloth = (c) => mat(c, { map: ['linen', 1, 1] });
const tcloth = (o = {}) => team({ map: ['linen', 1, 1], ...o });
const leather = (c = '#6b4327') => mat(c, { rough: 0.7 });

// ---- surfaces
function surface(rows, m, closed) { // rows of points, each row the same length
  const n = rows[0].length, pos = [], uv = [], idx = [];
  rows.forEach((r, j) => r.forEach((p, i) => { pos.push(p.x, p.y, p.z); uv.push(i / (n - 1), j / (rows.length - 1)); }));
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (closed) { const N = g.attributes.normal; for (let j = 0; j < rows.length; j++) { const a = j * n, b = a + n - 1, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); } }
  return mesh(g, m);
}
/** Stacked rings [y, rx, rz, cz = 0, cx = 0] from the bottom up. Angle 0 faces +z. o: arc [from, to], folds [count, depth at the lowest ring, power], seg */
export function loft(rings, m, o = {}) {
  const [a0, a1] = o.arc ?? [0, PI * 2], seg = o.seg ?? 26, full = !o.arc, [fn, fd, fp] = o.folds ?? [0, 0, 1], N = rings.length - 1;
  const mm = o.arc ? mat2(m) : m;
  return surface(rings.map(([y, rx, rz, cz = 0, cx = 0], j) => Array.from({ length: seg + 1 }, (_, i) => { const t = a0 + ((a1 - a0) * i) / seg, k = 1 + (fn ? Math.sin(t * fn + 0.7) * fd * (1 - j / N) ** fp : 0); return V(cx + Math.sin(t) * rx * k, y + (o.dip ? o.dip(t, j / N) : 0), cz + Math.cos(t) * rz * k); })), mm, full);
}
const twoSided = new Map();
/** The same material, seen from both sides (open pieces of cloth). */
function mat2(m) { let q = twoSided.get(m); if (!q) { q = m.clone(); q.side = THREE.DoubleSide; q.shadowSide = THREE.DoubleSide; q.userData = { ...m.userData }; twoSided.set(m, q); } return q; }
/** A round body along a line of points; radii are numbers or [across, up]. The ends are rounded off. */
export function sweep(pts, rad, m, o = {}) {
  if (o.smooth) { const C3 = new THREE.CatmullRomCurve3(pts.map(v3)), n = (pts.length - 1) * o.smooth, L = pts.length - 1, at = (i) => { const t = (i / n) * L, a = Math.min(L - 1, Math.floor(t)), k = t - a, mix = (p, q) => p + (q - p) * k; return Array.isArray(rad[a]) ? rad[a].map((q, j) => mix(q, rad[a + 1][j])) : mix(rad[a], rad[a + 1]); }; return sweep(Array.from({ length: n + 1 }, (_, i) => C3.getPoint(i / n)), Array.from({ length: n + 1 }, (_, i) => at(i)), m, { ...o, smooth: 0 }); }
  const P = pts.map(v3), seg = o.seg ?? 14, rows = [], up0 = v3(o.up ?? [0, 0, 1]);
  const ring = (c, t, r) => { const [ra, rb] = Array.isArray(r) ? r : [r, r], x = V(0, 0, 0).crossVectors(up0, t); if (x.lengthSq() < 1e-5) x.set(1, 0, 0); x.normalize(); const y = V(0, 0, 0).crossVectors(t, x).normalize(); return Array.from({ length: seg + 1 }, (_, i) => { const a = (i / seg) * PI * 2; return c.clone().addScaledVector(x, Math.cos(a) * ra).addScaledVector(y, Math.sin(a) * rb); }); };
  const tan = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)]; return b.clone().sub(a).normalize(); }, mul = (r, k) => (Array.isArray(r) ? r.map((q) => q * k) : r * k), big = (r) => (Array.isArray(r) ? Math.min(...r) : r);
  const caps = o.caps ?? 1, end = (i, s) => { const t = tan(i), r = rad[i], out = []; for (const [k, d] of [[0.001, 1], [0.5, 0.87], [0.86, 0.5]]) out.push(ring(P[i].clone().addScaledVector(t, s * d * big(r) * caps), t, mul(r, k))); return out; };
  rows.push(...end(0, -1)); P.forEach((p, i) => rows.push(ring(p, tan(i), rad[i]))); rows.push(...end(P.length - 1, 1).reverse());
  return surface(rows, m, true);
}
/** Puts o at p with its +y along `y` and its +z towards `z`. */
export function aim(o, p, y, z = [0, 0, 1]) { const Y = v3(y).normalize(), X = V(0, 0, 0).crossVectors(Y, v3(z)); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); const Z = V(0, 0, 0).crossVectors(X, Y), g = grp(o); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); g.position.copy(v3(p)); return g; }
function bend(a, b, l1, l2, pole) { // where the elbow or knee goes
  const A = v3(a), d = v3(b).sub(A), L = Math.min(d.length(), (l1 + l2) * 0.998), D = d.normalize(), c = Math.min(1, Math.max(-1, (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L))), h = l1 * Math.sqrt(1 - c * c), p = v3(pole); p.addScaledVector(D, -p.dot(D)).normalize();
  return { mid: A.clone().addScaledVector(D, l1 * c).addScaledVector(p, h), end: A.clone().addScaledVector(D, L), dir: D };
}

// ---- tools and arms: the grip is the origin, the tool points along +y, its edge along +z
const shaft = (l, y0, r = 0.021, c = '#7d5431') => cyl(r, r * 0.92, l, mat(c), 0, y0, 0, 8);
export const TOOL = {
  axe: () => grp(shaft(0.74, -0.14), mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[-0.045, -0.05], [0.05, -0.05], [0.19, -0.12], [0.215, 0], [0.19, 0.11], [0.05, 0.05], [-0.045, 0.05]].map((p) => new THREE.Vector2(...p))), { depth: 0.036, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }), steel()).translateY(0.52).translateX(0.018).rotateY(-PI / 2)),
  pick: () => grp(shaft(0.74, -0.14), sweep([[0, 0.47, 0.33], [0, 0.55, 0.17], [0, 0.575, 0], [0, 0.55, -0.17], [0, 0.47, -0.31]], [0.01, 0.024, 0.034, 0.024, 0.01], steel(), { up: [1, 0, 0], seg: 8, smooth: 3 }), box(0.07, 0.09, 0.08, iron(), 0, 0.53, 0)),
  hammer: () => grp(shaft(0.46, -0.1), box(0.1, 0.1, 0.23, iron(), 0, 0.29, 0, 0.015), box(0.112, 0.112, 0.04, steel(), 0, 0.284, 0.09, 0.01)),
  sickle: () => grp(cyl(0.022, 0.026, 0.16, mat('#7d5431'), 0, -0.08, 0, 8), sweep([[0, 0.08, 0], [0, 0.15, -0.035], [0, 0.23, -0.025], [0, 0.285, 0.035], [0, 0.285, 0.115], [0, 0.235, 0.17]], [0.011, 0.016, 0.018, 0.017, 0.013, 0.004], steel(), { up: [1, 0, 0], seg: 6, smooth: 3 })),
  sword: () => grp(box(0.062, 0.62, 0.02, steel(), 0, 0.06, 0, 0.008), box(0.014, 0.5, 0.026, iron(), 0, 0.08, 0), cone(0.034, 0.09, steel(), 0, 0.675, 0, 4), box(0.21, 0.036, 0.045, gold(), 0, 0.045, 0, 0.01), cyl(0.02, 0.02, 0.12, leather('#4a2c1a'), 0, -0.08, 0, 8), ball(0.03, gold(), 0, -0.1, 0)),
  spear: () => grp(shaft(1.75, -0.72, 0.019), mesh(new THREE.ExtrudeGeometry(new THREE.Shape([[-0.018, 0], [-0.05, 0.08], [0, 0.27], [0.05, 0.08], [0.018, 0]].map((p) => new THREE.Vector2(...p))), { depth: 0.014, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.008, bevelSegments: 1 }), steel(), 0, 1.03, -0.007), cyl(0.026, 0.024, 0.09, iron(), 0, 0.97, 0, 8), ribbon(0.3, 0.13, 0.86)),
  bow(pull = 0) {
    const g = grp(sweep([[0, -0.47, -0.02], [0, -0.38, 0.05], [0, -0.2, 0.115], [0, 0, 0.12], [0, 0.2, 0.115], [0, 0.38, 0.05], [0, 0.47, -0.02]], [0.009, 0.016, 0.02, 0.022, 0.02, 0.016, 0.009], mat('#6d4526'), { up: [1, 0, 0], seg: 8, smooth: 3 }), cyl(0.026, 0.026, 0.1, leather('#3f2716'), 0, -0.05, 0.12, 8)), z = -0.03 - pull * 0.27, S = mat('#efe6d0');
    g.add(sweep([[0, -0.47, -0.02], [0, 0, z], [0, 0.47, -0.02]], [0.006, 0.006, 0.006], S, { up: [1, 0, 0], seg: 5 }));
    if (pull > 0.1) g.add(aim(ARROW(), [0, 0, z], [0, 0, 1], [0, 1, 0])); return g;
  },
  /** a long hooked blade, the harvest tool made for war */
  hook: () => grp(cyl(0.022, 0.026, 0.2, leather('#5a3822'), 0, -0.1, 0, 8), cyl(0.036, 0.036, 0.025, gold(), 0, 0.095, 0, 12), sweep([[0, 0.1, 0], [0, 0.22, -0.045], [0, 0.36, -0.05], [0, 0.49, 0.01], [0, 0.55, 0.11], [0, 0.52, 0.22]], [0.016, 0.026, 0.032, 0.032, 0.022, 0.004], steel(), { up: [1, 0, 0], seg: 6, smooth: 3 })),
  greataxe() { const S = new THREE.Shape([[-0.03, -0.05], [0.05, -0.06], [0.2, -0.2], [0.27, -0.09], [0.285, 0.02], [0.27, 0.12], [0.2, 0.2], [0.05, 0.06], [-0.03, 0.05]].map((p) => new THREE.Vector2(...p))), o = { depth: 0.036, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 1 }, a = mesh(new THREE.ExtrudeGeometry(S, o), steel(), 0, 0.62, -0.018), b = grp(mesh(new THREE.ExtrudeGeometry(S, o), steel(), 0, 0.62, -0.018)); a.scale.setScalar(1); b.rotation.y = PI; b.scale.set(0.8, 1, 1); return grp(shaft(1.0, -0.22, 0.024), a, b, cyl(0.04, 0.04, 0.16, gold(), 0, 0.54, 0, 12), cone(0.03, 0.12, steel(), 0, 0.77, 0, 6)); },
  javelin: () => { const g = TOOL.spear(); g.scale.set(1.05, 0.74, 1.05); return g; },
  /** a clay jar of embers, burning at the neck */
  ember: () => grp(ball(0.115, mat('#8a4326'), 0, 0.03, 0, 1, 1.05, 1), cyl(0.06, 0.075, 0.07, mat('#6b3018'), 0, 0.12, 0, 14), cyl(0.118, 0.118, 0.03, tcloth(), 0, 0.02, 0, 18), ball(0.055, mat('#ffb347', { glow: '#ff7a1c', gi: 1.6 }), 0, 0.2, 0, 1, 1.1, 1), cone(0.05, 0.2, mat('#ff8a2c', { glow: '#ff5a1c', gi: 1.5 }), 0.004, 0.2, 0, 8), cone(0.026, 0.13, mat('#ffe08a', { glow: '#ffc04a', gi: 1.7 }), 0.02, 0.21, 0.02, 7)),
  banner() { return grp(shaft(1.95, -0.5, 0.022, C.woodDark), flagCloth(), ball(0.05, gold(), 0, 1.48, 0), cone(0.03, 0.14, gold(), 0, 1.5, 0, 6)); },
};
/** the falconer's bird: wings folded (0) or raised by an angle */
export function falcon(up = 0) {
  const b = mat('#6b4a30'), w = mat('#8a6644'), l = mat('#efe2c6'), g = grp(ball(0.062, l, 0, 0, 0, 0.9, 0.95, 1.5), ball(0.058, b, 0, 0.022, -0.02, 0.98, 0.8, 1.5), ball(0.046, b, 0, 0.075, 0.085), ball(0.03, l, 0, 0.06, 0.105), cone(0.014, 0.045, gold(), 0, 0.06, 0.125, 6), box(0.075, 0.012, 0.15, b, 0, -0.01, -0.17));
  for (const s of [-1, 1]) { const q = grp(up ? sweep([[0, 0, 0], [0.1 * s, 0.01, 0.025], [0.2 * s, 0.01, 0], [0.29 * s, 0, -0.06]], [[0.075, 0.014], [0.09, 0.013], [0.07, 0.01], [0.012, 0.006]].map((r) => r[0] * 0.8), w, { up: [0, 1, 0], seg: 6, smooth: 2 }) : ball(0.05, w, 0.02 * s, 0.005, -0.045, 0.45, 0.85, 2.1)); q.scale.y = up ? 0.35 : 1; const h = grp(q); h.position.set(0.035 * s, 0.03, 0); h.rotation.z = up * s; g.add(h); }
  return g;
}
const ARROW = () => grp(cyl(0.008, 0.008, 0.56, mat('#c39a62'), 0, 0, 0, 5), cone(0.02, 0.07, steel(), 0, 0.55, 0, 5), box(0.035, 0.09, 0.006, mat(C.white), 0, 0.01, 0), box(0.006, 0.09, 0.035, mat(C.white), 0, 0.01, 0));
function ribbon(w, h, y) { return surface(Array.from({ length: 4 }, (_, j) => Array.from({ length: 8 }, (_, i) => { const u = i / 7; return V(0.02 + u * w, y + (j / 3 - 0.5) * h * (1 - u * 0.75) - u * 0.07, Math.sin(u * 6) * 0.035 * u); })), mat2(tcloth())); }
function flagCloth() { return grp(surface(Array.from({ length: 9 }, (_, j) => Array.from({ length: 12 }, (_, i) => { const u = i / 11, v = j / 8, tail = v < 0.2 ? Math.abs(u - 0.5) * 0.34 - 0.17 : 0; return V(0.03 + u * 0.6, 0.58 + v * 0.78 + (v === 0 ? tail : 0), Math.sin(u * 5 + v * 1.5) * 0.05 * (0.3 + u)); })), mat2(tcloth())), box(0.6, 0.03, 0.03, gold(), 0.33, 1.35, 0), star8(0.33, 1.0, 0.05, 0.2)); }
/** eight-pointed star, the sign of the banners */
export const star8 = (x, y, z, w) => { const s = new THREE.Shape(); for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2, r = i % 2 ? w * 0.36 : w * 0.56; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); } return mesh(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false }), gold(), x, y, z); };
function plate(shape, m, d = 0.03) { return mesh(new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 14 }), m, 0, 0, -d / 2); }
const kite = (k) => { const s = new THREE.Shape(); s.moveTo(0, -0.36 * k); s.quadraticCurveTo(0.2 * k, -0.12 * k, 0.19 * k, 0.17 * k); s.quadraticCurveTo(0.1 * k, 0.25 * k, 0, 0.26 * k); s.quadraticCurveTo(-0.1 * k, 0.25 * k, -0.19 * k, 0.17 * k); s.quadraticCurveTo(-0.2 * k, -0.12 * k, 0, -0.36 * k); return s; };
/** Shields face +z. */
export const SHIELD = {
  kite: () => grp(plate(kite(1.1), iron(), 0.024), plate(kite(0.97), tcloth(), 0.04), star8(0, 0.03, 0.035, 0.17)),
  /** long river shield, a boat stood on end */
  river: () => { const s = new THREE.Shape(); s.moveTo(0, -0.4); s.quadraticCurveTo(0.24, -0.12, 0.2, 0.16); s.quadraticCurveTo(0.14, 0.34, 0, 0.42); s.quadraticCurveTo(-0.14, 0.34, -0.2, 0.16); s.quadraticCurveTo(-0.24, -0.12, 0, -0.4); const q = plate(s, tcloth(), 0.03), r = plate(s, mat('#e9dcc0'), 0.02); r.scale.set(1.1, 1.08, 1); return grp(r, q, box(0.026, 0.66, 0.02, gold(), 0, -0.33, 0.02), ball(0.055, steel(), 0, 0.03, 0.03, 1, 1, 0.6)); },
  round: () => { const d = (r, h, m, z) => { const c = cyl(r, r, h, m, 0, 0, 0, 26), g = grp(c); g.rotation.x = PI / 2; g.position.z = z; return g; }; return grp(d(0.215, 0.03, mat('#8a5c36', { map: ['plank', 1, 1] }), -0.01), mesh(new THREE.TorusGeometry(0.213, 0.019, 8, 28), iron(), 0, 0, 0.006), mesh(new THREE.TorusGeometry(0.135, 0.034, 6, 26), tcloth(), 0, 0, 0.012), ball(0.055, steel(), 0, 0, 0.026, 1, 1, 0.7)); },
};

// ---- heads
const HAIR = { brown: '#4b3020', dark: '#2c1e17', red: '#7d4425', grey: '#8f877b', fair: '#a67d45' };
function hair(k, m, o = {}) { // shell over the skull, open at the face
  reseed(k.seed ?? 31); const g = grp(loft([[0.036, 0.094, 0.103, -0.006], [0.07, 0.088, 0.096, -0.008], [0.1, 0.066, 0.074, -0.01], [0.119, 0.036, 0.04, -0.012], [0.126, 0.002, 0.002, -0.012]], m), loft([[o.low ?? -0.065, 0.08, 0.075, -0.026], [-0.03, 0.093, 0.09, -0.02], [0.04, 0.096, 0.104, -0.008]], m, { arc: [PI * 0.36, PI * 1.64] }));
  if (o.curls !== false) for (let i = 0; i < 15; i++) { const a = rr(-1.5, 1.5), y = rr(0.06, 0.095); g.add(ball(rr(0.02, 0.03), m, Math.sin(a) * (0.1 - y * 0.2), y, Math.cos(a) * (0.104 - y * 0.25) - 0.006)); }
  return g;
}
function beard(m, l = 1) { return grp(loft([[-0.128 - 0.03 * l, 0.022, 0.026, 0.046], [-0.112, 0.055, 0.056, 0.032], [-0.07, 0.08, 0.079, 0.017], [-0.028, 0.089, 0.082, 0.006]], m, { arc: [-PI * 0.56, PI * 0.56], dip: (t, v) => (v > 0.9 ? Math.abs(Math.sin(t)) * 0.035 - 0.02 : 0) }), box(0.062, 0.014, 0.02, m, 0, -0.053, 0.084, 0.006)); }
const SHELL = [[0.03, 0.1, 0.11, -0.004], [0.075, 0.094, 0.102, -0.008], [0.108, 0.068, 0.075, -0.01], [0.127, 0.035, 0.04, -0.012], [0.134, 0.002, 0.002, -0.012]];
export const HAT = {
  // cloth tied behind the neck
  scarf: (k) => { const m = cloth(k.scarf ?? '#e8dfcc'), h = mat(HAIR[k.hair ?? 'brown']); return grp(loft([[0.028, 0.098, 0.1, -0.012], ...SHELL.slice(1)], m, { dip: (t, v) => (v < 0.1 ? Math.max(0, Math.cos(t)) * 0.032 : 0) }), loft([[-0.11, 0.07, 0.062, -0.045], [-0.05, 0.096, 0.094, -0.028], [0.045, 0.1, 0.106, -0.01]], m, { arc: [PI * 0.42, PI * 1.58] }), ball(0.026, m, 0, -0.055, -0.128), sweep([[0, -0.06, -0.13], [0.03, -0.13, -0.15], [0.045, -0.2, -0.14]], [0.02, 0.024, 0.012], m, { seg: 8 }), sweep([[0, -0.06, -0.13], [-0.025, -0.12, -0.145], [-0.03, -0.17, -0.14]], [0.02, 0.022, 0.012], m, { seg: 8 }), [-1, 1].map((s) => sweep([[0.004 * s, 0.078, 0.088], [0.05 * s, 0.06, 0.082], [0.084 * s, 0.0, 0.046], [0.086 * s, -0.075, 0.02]], [0.011, 0.017, 0.017, 0.008], h, { seg: 8 }))); },
  straw: () => { const m = mat('#d9b35a', { map: ['thatch', 2, 1] }); return grp(loft([[0.03, 0.205, 0.215, 0], [0.052, 0.15, 0.16, 0], [0.066, 0.102, 0.11, -0.004], [0.115, 0.086, 0.092, -0.006], [0.14, 0.05, 0.055, -0.006], [0.145, 0.002, 0.002, -0.006]], m, { dip: (t, v) => (v < 0.05 ? Math.sin(t * 2 + 0.5) * 0.012 : 0) }), loft([[0.064, 0.106, 0.114, -0.004], [0.09, 0.1, 0.107, -0.005]], tcloth())); },
  band: () => loft([[0.05, 0.103, 0.112, -0.006], [0.078, 0.1, 0.107, -0.007]], tcloth()),
  cap: () => grp(loft([[0.04, 0.104, 0.113, -0.004], [0.08, 0.108, 0.115, -0.012], [0.115, 0.08, 0.088, -0.02], [0.13, 0.002, 0.002, -0.02]], cloth('#6d4c30')), loft([[0.03, 0.107, 0.116, -0.004], [0.058, 0.107, 0.116, -0.004]], mat('#8b6641'))),
  // iron hats
  kettle: () => grp(loft([[0.028, 0.168, 0.178, 0], [0.045, 0.112, 0.121, 0], [0.085, 0.104, 0.112, -0.004], [0.125, 0.07, 0.076, -0.006], [0.145, 0.002, 0.002, -0.006]], steel()), loft([[0.044, 0.116, 0.125, 0], [0.062, 0.114, 0.122, 0]], iron()), coif(leather('#5b3a22'))),
  helm: () => grp(loft([[0.02, 0.105, 0.115, 0], [0.07, 0.1, 0.11, -0.003], [0.12, 0.07, 0.077, -0.006], [0.165, 0.03, 0.033, -0.008], [0.19, 0.002, 0.002, -0.008]], steel()), loft([[0.015, 0.11, 0.12, 0], [0.043, 0.11, 0.12, 0]], gold()), box(0.02, 0.1, 0.018, gold(), 0, -0.055, 0.11, 0.004), coif(mail())),
  great: () => grp(loft([[-0.13, 0.085, 0.1, 0.012], [-0.05, 0.105, 0.12, 0.006], [0.07, 0.106, 0.118, 0], [0.12, 0.08, 0.09, -0.004], [0.145, 0.002, 0.002, -0.004]], steel()), box(0.15, 0.017, 0.03, mat('#181d22'), 0, 0.004, 0.108), box(0.018, 0.16, 0.026, gold(), 0, -0.12, 0.112, 0.004), [-1, 1].map((s) => [0, 1, 2].map((i) => box(0.011, 0.011, 0.02, mat('#181d22'), 0.035 * s, -0.045 - i * 0.026, 0.112))), sweep([[0, 0.13, 0.02], [0, 0.21, -0.03], [0, 0.22, -0.12], [0, 0.13, -0.2], [0, 0.02, -0.215]], [0.02, 0.042, 0.05, 0.042, 0.014], tcloth(), { up: [1, 0, 0], smooth: 3 })),
  // pointed hood with a cape over the shoulders
  hood: () => grp(loft([[0.03, 0.105, 0.108, -0.014], [0.08, 0.098, 0.104, -0.02], [0.118, 0.068, 0.076, -0.03], [0.142, 0.002, 0.002, -0.045]], tcloth(), { dip: (t, v) => (v < 0.1 ? Math.max(0, Math.cos(t)) * 0.036 : 0) }), loft([[-0.12, 0.078, 0.078, -0.02], [-0.05, 0.103, 0.1, -0.022], [0.045, 0.107, 0.112, -0.014]], tcloth(), { arc: [PI * 0.33, PI * 1.67] }), sweep([[0, 0.1, -0.09], [0, 0.06, -0.15], [0, -0.03, -0.18]], [0.05, 0.034, 0.012], tcloth(), { up: [1, 0, 0] })),
  turban: () => { const m = cloth('#efe7d6'); return grp([0, 1, 2].map((i) => { const t = mesh(new THREE.TorusGeometry(0.088 - i * 0.012, 0.034, 8, 24), i === 1 ? tcloth() : m, 0, 0.055 + i * 0.03, -0.006); t.rotation.x = PI / 2 + (i % 2 ? 0.14 : -0.1); return t; }), ball(0.075, m, 0, 0.11, -0.008, 1, 0.7, 1), sweep([[0, 0.02, -0.1], [0.01, -0.07, -0.13], [0.02, -0.17, -0.14]], [0.035, 0.034, 0.014], m)); },
  crown: () => grp(HAT.helm(), Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * PI * 2; return cone(0.02, 0.07, gold(), Math.sin(a) * 0.108, 0.04, Math.cos(a) * 0.118, 5); }), sweep([[0, 0.17, 0], [0, 0.26, -0.04], [0, 0.27, -0.13], [0, 0.18, -0.2]], [0.012, 0.036, 0.04, 0.012], mat('#fbf4e4'), { up: [1, 0, 0], smooth: 3 })),
};
/** mail or leather hanging from a helmet to the shoulders */
function coif(m) { return loft([[-0.17, 0.15, 0.13, -0.005], [-0.12, 0.1, 0.098, -0.006], [-0.05, 0.1, 0.1, -0.012], [0.035, 0.104, 0.11, -0.006]], m, { arc: [PI * 0.25, PI * 1.75] }); }
function head(k) {
  const s = mat(k.skin ?? C.skin), dk = mat('#231712'), h = mat(HAIR[k.hair ?? 'brown']), f = k.sex === 'f', g = grp();
  if (k.hat === 'great') return HAT.great();
  g.add(loft([[-0.12, 0.024, 0.03, 0.036], [-0.108, 0.045, 0.05, 0.03], [-0.07, f ? 0.066 : 0.072, 0.075, 0.016], [-0.03, 0.079, 0.086, 0.006], [0.02, 0.085, 0.094, 0], [0.07, 0.077, 0.087, -0.005], [0.1, 0.05, 0.058, -0.008], [0.115, 0.002, 0.002, -0.008]], s));
  g.add(grp(sweep([[0, 0.008, 0.09], [0, -0.028, 0.104]], [f ? 0.007 : 0.009, f ? 0.0115 : 0.0135], mat(k.nose ?? '#cb9470')), [-1, 1].map((q) => [ball(0.0115, dk, 0.034 * q, -0.002, 0.084, 1, 1.15, 0.7), ball(0.02, s, 0.086 * q, -0.012, -0.004, 0.6, 1.2, 0.9), (() => { const b = box(0.034, f ? 0.007 : 0.011, 0.014, h, 0, 0, 0); b.rotation.z = (f ? -0.1 : 0.08) * q; b.position.set(0.035 * q, f ? 0.029 : 0.023, 0.087); return b; })()]), box(f ? 0.028 : 0.034, 0.008, 0.012, mat(f ? '#b0524a' : '#8d4a3c'), 0, -0.071, 0.086)));
  if (k.beard) g.add(beard(h, k.beard)); if (k.hat !== 'scarf' && k.hat !== 'hood') g.add(hair(k, h, { low: k.long ? -0.13 : -0.065, curls: !k.hat || k.hat === 'band' })); if (k.hat) g.add(HAT[k.hat](k));
  return g;
}

// ---- body
const TORSO = { m: [[-0.02, 0.122, 0.096], [0.07, 0.113, 0.086], [0.18, 0.137, 0.101, 0.002], [0.29, 0.158, 0.112, 0.004], [0.36, 0.156, 0.1, 0], [0.405, 0.105, 0.08, -0.004], [0.435, 0.058, 0.058, -0.004]], f: [[-0.02, 0.118, 0.098], [0.075, 0.091, 0.074], [0.17, 0.112, 0.091, 0.008], [0.25, 0.125, 0.108, 0.014], [0.32, 0.13, 0.092, 0.002], [0.37, 0.09, 0.07, -0.004], [0.405, 0.05, 0.05, -0.004]] };
const grow = (r, d, a = 0, b = 99) => r.slice(a, b).map(([y, x, z, c = 0]) => [y, x + d, z + d, c]);
/**
 * k — who it is: sex, skin, hair, beard, hat, top (material of shirt), sleeve, cuff, vest, bib, skirt, pants, boot, armour parts
 * P — the pose. feet: [[x,y,z,pitch] right, left] on the ground; hip height; lean, twist, tilt of the chest;
 *     hands [right, left] and things in chest space; look: [down, aside]
 */
export function person(k, P) {
  const f = k.sex === 'f', g = grp(), hip = P.hip ?? 0.57, T = TORSO[f ? 'f' : 'm'], pants = cloth(k.pants ?? '#5d4a38'), boot = leather(k.boot ?? '#5a3822'), top = k.top ?? tcloth(), skin = mat(k.skin ?? C.skin);
  // legs
  const LEG = [];
  P.feet.forEach(([x, y, z, pitch = 0], i) => {
    const s = i ? 1 : -1, H = V(0.066 * s, hip - 0.01, P.back ?? 0), A = V(x, y + 0.075, z), { mid, end } = bend(H, A, 0.262, 0.262, P.ride ? [s * 0.8, 0.3, 0.6] : [s * 0.12, 0, 1]);
    LEG.push([H, mid, end]); g.add(sweep([H, mid, end], k.plate ? [0.074, 0.056, 0.045] : [0.082, 0.063, 0.05], k.plate ? iron() : pants));
    const sh = end.clone().sub(mid).normalize(), top0 = end.clone().addScaledVector(sh, -0.15), bm = k.plate ? steel() : boot;
    g.add(sweep([top0, end.clone().addScaledVector(sh, -0.05), end], [0.06, 0.05, 0.047], bm), sweep([top0.clone().addScaledVector(sh, -0.012), top0.clone().addScaledVector(sh, 0.022)], [0.068, 0.066], k.plate ? gold() : leather(k.cuffB ?? '#7d5636'), { caps: 0.2 }));
    if (k.plate) g.add(ball(0.06, steel(), mid.x, mid.y, mid.z + 0.02, 1, 1.1, 0.9));
    const ft = grp(ball(0.05, bm, 0, -0.026, 0.045, 0.92, 0.72, 1.75), box(0.082, 0.02, 0.17, mat('#2d1c12'), 0, -0.075, 0.042, 0.008)); ft.position.copy(end); ft.rotation.set(pitch, (P.toe ?? 0.18) * s, 0); g.add(ft);
  });
  // what hangs from the waist
  const ride = P.ride, low = grp(); low.position.set(0, hip, P.back ?? 0); low.rotation.set((P.lean ?? 0) * 0.12, (P.twist ?? 0) * 0.3, 0);
  /** how far the legs push the cloth out at a height below the belt */
  const reach = (y) => { let x = 0, z0 = 9, z1 = -9; const Y = hip + y; for (const L of LEG) for (let i = 0; i < 2; i++) for (let j = 0; j <= 8; j++) { const p = L[i].clone().lerp(L[i + 1], j / 8); if (Math.abs(p.y - Y) > 0.05 && p.y > Y) continue; if (p.y < Y - 0.05) continue; const r = i ? 0.062 : 0.084; x = Math.max(x, Math.abs(p.x) + r); z0 = Math.min(z0, p.z - (P.back ?? 0) - r); z1 = Math.max(z1, p.z - (P.back ?? 0) + r); } return [x, z0, z1]; };
  const swing = (len, r0, r1, n, m, arc, from = 0) => { let zm = -9, zn = 9, xm = 0; const T7 = [0, 0.14, 0.3, 0.46, 0.64, 0.82, 1], rings = T7.map((t) => { const y = 0.05 - len * t, base = r0 + (r1 - r0) * t, ex = base - 0.125 + (r0 - 0.115) * 0, [x, z0, z1] = ride || t < 0.1 ? [0, 9, -9] : reach(y); void ex; const pad = (r0 - 0.108) * 0.9; xm = Math.max(xm, x + pad); if (z1 > -9) { zm = Math.max(zm, z1 + pad); zn = Math.min(zn, z0 - pad); } const rz = base * 0.86, front = Math.max(rz, zm * 1.06), backz = Math.min(-rz, zn * 1.06); return [y, Math.max(base + (ride ? 0.05 * t * t : 0), xm), (front - backz) / 2, (front + backz) / 2]; }); return loft(rings.slice(from).reverse(), m, { folds: [n, from ? 0.066 : 0.07, from ? 0.6 : 1.2], seg: 40, arc }); };
  if (f) { low.add(swing(0.5, 0.115, 0.205, 9, k.skirt ?? top), swing(0.53, 0.104, 0.188, 9, linen(k.under ?? '#d9ccb2'), undefined, 5)); if (k.apron) low.add(swing(0.44, 0.128, 0.212, 9, k.apron, [-0.95, 0.95])); }
  else { const L = k.len ?? 0.27; low.add(swing(L, 0.125, 0.18, 8, k.skirt ?? top)); if (k.trim) low.add(swing(L + 0.006, 0.135, 0.192, 8, k.trim, undefined, 5)); if (k.apron) low.add(swing(L + 0.03, 0.139, 0.196, 8, k.apron, [-1.15, 1.15])); if (k.tabard) for (const c of [0, PI]) low.add(swing(L + 0.07, 0.141, 0.196, 8, k.tabard, [c - 0.75, c + 0.75])); }
  g.add(low);
  // chest
  const up = grp(); up.position.copy(low.position); up.rotation.set(P.lean ?? 0, P.twist ?? 0, P.tilt ?? 0); g.add(up);
  up.add(loft(T, top), sweep([[0, f ? 0.38 : 0.41, -0.004], [0, f ? 0.46 : 0.49, 0.004]], [0.043, 0.041], skin));
  const bw = f ? 0.006 : 0.012, bt = mat(k.belt ?? '#4a2d1a', { rough: 0.6 }); up.add(loft([[0.028, T[1][1] + bw + 0.006, T[1][2] + bw + 0.006], [0.05, T[1][1] + bw, T[1][2] + bw], [0.078, T[1][1] + bw, T[1][2] + bw]], bt), box(0.05, 0.046, 0.02, gold(), 0, 0.03, T[1][2] + bw + 0.002, 0.006));
  if (k.neck) up.add(loft([[f ? 0.29 : 0.31, 0.03, 0.115, 0.004], [f ? 0.35 : 0.385, 0.055, 0.1, -0.004], [f ? 0.392 : 0.42, 0.07, 0.076, -0.004]], k.neck, { arc: [-0.8, 0.8] })); // the shirt under the collar
  if (k.vest) up.add(loft(grow(T, 0.012, 0, 6), k.vest, { arc: [k.open ?? 0.4, PI * 2 - (k.open ?? 0.4)] }));
  if (k.bib) { up.add(loft([[-0.03, T[0][1] + 0.022, T[0][2] + 0.026], [0.09, T[1][1] + 0.02, T[1][2] + 0.026], [0.2, T[2][1] + 0.008, T[2][2] + 0.02, 0.002], [0.29, T[3][1] - 0.01, T[3][2] + 0.014, 0.004]], k.bib, { arc: [-0.72, 0.72] })); for (const s of [-1, 1]) up.add(sweep([[0.085 * s, 0.275, 0.108], [0.09 * s, 0.37, 0.078], [0.08 * s, 0.4, 0], [0.05 * s, 0.33, -0.1], [-0.05 * s, 0.1, -0.1]], [0.014, 0.014, 0.014, 0.014, 0.014], k.bib, { seg: 6 })); }
  if (k.lace) for (let i = 0; i < 3; i++) up.add(box(0.05, 0.008, 0.012, mat('#efe6d2'), 0, 0.14 + i * 0.045, 0.094 + i * 0.012));
  if (k.pouch) for (const s of k.pouch === 2 ? [-1, 1] : [1]) up.add(box(0.055, 0.075, 0.045, leather('#7a4f2e'), 0.118 * s, -0.045, 0.05, 0.014), box(0.058, 0.03, 0.05, leather('#5c3a20'), 0.118 * s, 0.008, 0.05, 0.01));
  if (k.strap) up.add(sweep([[0.1, 0.385, 0.03], [0.05, 0.28, 0.124], [-0.05, 0.14, 0.108], [-0.115, 0.04, 0.03]], [0.017, 0.017, 0.017, 0.017], leather('#5c3a20'), { seg: 6 }), sweep([[0.1, 0.385, 0.02], [0.03, 0.28, -0.12], [-0.06, 0.14, -0.106], [-0.115, 0.04, -0.02]], [0.017, 0.017, 0.017, 0.017], leather('#5c3a20'), { seg: 6 }));
  if (k.cape) { const w = P.cape ?? 0.1; up.add(loft([[-0.42, 0.24, 0.12 + w * 0.5, -0.06 - w * 0.75], [-0.2, 0.21, 0.125, -0.03 - w * 0.36], [0.1, 0.185, 0.13, -0.012 - w * 0.08], [0.3, 0.19, 0.128, -0.004], [0.39, 0.12, 0.1, 0]], tcloth(), { arc: [PI * 0.6, PI * 1.4], folds: [11, 0.06, 1.1], seg: 34 })); }
  if (k.mantle) up.add(loft([[0.25, 0.215, 0.15, 0], [0.32, 0.2, 0.136, 0], [0.39, 0.125, 0.098, 0], [0.44, 0.066, 0.068, 0]], k.mantle, { folds: [9, 0.05, 1] }));
  if (k.quiver) { const q = grp(cyl(0.042, 0.052, 0.36, leather('#6b4327'), 0, -0.17, 0, 12), cyl(0.056, 0.056, 0.035, leather('#8d623c'), 0, 0.16, 0, 12), [[-0.022, 0.012], [0.02, 0.018], [0, -0.02], [0.024, -0.012]].map(([x, z], i) => [cyl(0.005, 0.005, 0.12, mat('#c39a62'), x, 0.16, z, 5), box(0.032, 0.075, 0.007, i % 2 ? tcloth() : mat(C.white), x, 0.24, z), box(0.007, 0.075, 0.032, mat(C.white), x, 0.24, z)])); q.position.set(-0.06, 0.22, -0.155); q.rotation.set(0.1, 0, 0.42); up.add(q); }
  const hd = head(k); hd.position.set(0, f ? 0.565 : 0.6, 0.012); hd.rotation.set((P.look?.[0] ?? 0) - 0.16 - (P.lean ?? 0) * 0.5, P.look?.[1] ?? 0, 0); hd.scale.setScalar(1.06); up.add(hd);
  // arms
  P.hands.forEach((h, i) => {
    const s = i ? 1 : -1, S = V((f ? 0.132 : 0.163) * s, f ? 0.322 : 0.355, 0), { mid, end, dir } = bend(S, h, 0.2, 0.195, P.elbow?.[i] ?? [s * 0.7, -0.75, -0.45]); void dir;
    const fw = end.clone().sub(mid).normalize(), slv = k.sleeve ?? top, r = f ? 1.08 : 1; const at = (t) => mid.clone().addScaledVector(fw, t);
    up.add(sweep([S, S.clone().lerp(mid, 0.5), mid, at(k.long2 ? 0.14 : 0.045)], [0.062 * r, 0.06 * r, 0.051 * r, k.long2 ? 0.043 : 0.054 * r], slv));
    if (!k.long2) up.add(sweep([at(0.03), at(0.06)], [0.058 * r, 0.056 * r], k.cuff ?? slv, { caps: 0.35 }));
    const glove = k.glove, fm = glove ? leather(glove) : k.brace && k.long2 ? leather(k.brace) : skin; up.add(sweep([at(0.03), at(0.1), end], [0.037, 0.034, 0.026], k.plate ? steel() : fm)); if (glove || k.brace) up.add(sweep([at(0.075), at(0.135)], [0.046, 0.038], k.plate ? steel() : leather(glove ?? k.brace), { caps: 0.3 }));
    if (k.pads) up.add(ball(0.082, k.pads, S.x + 0.012 * s, S.y + 0.022, 0, 1, 0.82, 1.08), ball(0.074, k.pads, S.x + 0.034 * s, S.y - 0.03, 0, 0.9, 0.7, 1.05));
    const hm = k.plate ? iron() : glove ? leather(glove) : skin, hand = grp(ball(0.036, hm, 0, 0.022, 0, 0.92, 1.12, 1), sweep([[0.02 * -s, 0.01, 0.02], [0.018 * -s, 0.045, 0.034]], [0.012, 0.01], hm, { seg: 6 })); up.add(aim(hand, end, fw, [0, 0, 1]));
  });
  if (P.things) up.add(P.things); return g;
}

// ---- walking and standing
export const stand = (o = {}) => ({ feet: [[-0.095, 0, -0.03], [0.095, 0, 0.05]], hip: 0.575, hands: [[-0.235, 0.03, 0.05], [0.235, 0.03, 0.05]], ...o });
/** foot planted while it goes back, lifted while it comes forward */
export function stride(f, amp = 0.17, n = 6) { const ph = (f / n) * PI * 2, leg = (p, x) => { const c = Math.cos(p), s = Math.sin(p); return [x, Math.max(0, -s) * 0.085, c * amp, s < 0 ? 0.45 * Math.max(0, -c) + 0.1 : c < -0.5 ? 0.35 : -0.12 * Math.max(0, c)]; }; return { feet: [leg(ph, -0.075), leg(ph + PI, 0.075)], hip: 0.562 + Math.abs(Math.sin(ph)) * 0.016, twist: Math.cos(ph) * 0.13, lean: 0.07, sw: Math.cos(ph) }; }

// ---- what workers carry (chest space)
export const LOAD = {
  log: () => { const l = grp(cyl(0.088, 0.082, 0.98, mat('#76492a', { map: ['bark', 1, 1] }), 0, -0.52, 0, 14), cyl(0.074, 0.074, 0.012, mat('#d9ad72'), 0, 0.46, 0, 14), cyl(0.045, 0.045, 0.014, mat('#b98a52'), 0, 0.462, 0, 12), cyl(0.08, 0.08, 0.012, mat('#d9ad72'), 0, -0.532, 0, 14), sweep([[0.07, 0.2, 0], [0.15, 0.27, 0.02]], [0.026, 0.02], mat('#76492a'))); return aim(l, [-0.13, 0.48, 0.02], [0.1, 0.06, 1], [0, 1, 0]); },
  basket(kind) { reseed(5 + kind.length); const w = mat('#a8763f', { map: ['wicker', 3, 1] }), g = grp(loft([[-0.09, 0.002, 0.002], [-0.09, 0.09, 0.08], [-0.02, 0.115, 0.1], [0.07, 0.135, 0.12]], w), loft([[0.055, 0.143, 0.128], [0.085, 0.146, 0.131], [0.085, 0.12, 0.105]], mat('#c08d50')), ball(0.12, mat('#5c4020'), 0, 0.045, 0, 1, 0.3, 0.88)); for (let i = 0; i < 17; i++) { const a = rr(0, 6.3), r = rr(0.01, 0.075), h = rr(0.16, 0.27), t = V(Math.cos(a) * r * 2.1, h, Math.sin(a) * r * 2.1), b = V(Math.cos(a) * r, 0.03, Math.sin(a) * r); g.add(sweep([b, t], [0.006, 0.006], mat('#c9a24a'), { seg: 5 }), sweep([t, t.clone().multiplyScalar(1.28)], [0.017, 0.008], mat(i % 3 ? '#e2bd5e' : '#d3a743'), { seg: 6 })); } for (let i = 0; i < 6; i++) g.add(ball(0.026, mat(i % 2 ? '#b8323c' : '#8d2a4a'), Math.cos(i * 1.05) * 0.09, 0.085, Math.sin(i * 1.05) * 0.075)); return g; },
  sack() { reseed(12); const m = mat('#b08a5a', { map: ['linen', 1, 1] }), g = grp(loft([[-0.13, 0.002, 0.002], [-0.125, 0.07, 0.062], [-0.07, 0.125, 0.108], [0.0, 0.122, 0.106], [0.05, 0.094, 0.082], [0.075, 0.112, 0.098]], m, { folds: [7, 0.04, 0.2] }), ball(0.1, mat('#6b4a1c'), 0, 0.05, 0, 1, 0.35, 0.88)); for (let i = 0; i < 13; i++) { const a = rr(0, 6.3), r = i < 8 ? 0.065 : 0.028; g.add(rock(rr(0.028, 0.042), mat(i % 3 ? '#e9b733' : '#f3cf5c', { metal: 0.3, rough: 0.4 }), Math.cos(a) * r, i < 8 ? 0.088 : 0.12, Math.sin(a) * r * 0.9)); } return g; },
  stones() { reseed(4); const m = mat('#a39d92', { flat: true }), n = mat('#b8b2a6', { flat: true }); return grp(rock(0.13, m, 0.01, 0, 0, 0.12), rock(0.095, n, -0.09, 0.09, 0.02, 0.14), rock(0.085, n, 0.095, 0.085, -0.01, 0.14), rock(0.06, m, 0.01, 0.14, 0.03, 0.12)); },
};

// ---- horse
const HOOF = '#2b211b';
/** f frame of a six step canter, or null when it stands. top: where the rider sits. */
export function horse(k, f, moving) {
  const coat = mat(k.coat), dk = mat(k.mane ?? '#2a1b14'), muz = mat(k.muzzle ?? '#4a3024'), g = grp(), ph = ((f ?? 0) / 6) * PI * 2, bob = moving ? Math.sin(ph) * 0.03 : 0, pit = moving ? Math.cos(ph) * 0.045 : 0;
  const b = grp(); b.position.y = bob; b.rotation.x = pit; g.add(b);
  const B = [[-0.53, 0.8, 0.06, 0.07], [-0.47, 0.8, 0.14, 0.15], [-0.34, 0.79, 0.182, 0.19], [-0.16, 0.755, 0.172, 0.182], [0.04, 0.745, 0.176, 0.19], [0.22, 0.765, 0.176, 0.198], [0.36, 0.8, 0.152, 0.185], [0.47, 0.83, 0.08, 0.11]];
  b.add(sweep(B.map(([z, y]) => [0, y, z]), B.map(([, , x, y]) => [x, y]), coat, { up: [0, 1, 0], seg: 22, caps: 0.4 }));
  const N = [[0, 0.86, 0.33], [0, 1.0, 0.47], [0, 1.14, 0.57], [0, 1.25, 0.63]]; b.add(sweep(N, [[0.112, 0.17], [0.083, 0.14], [0.066, 0.11], [0.06, 0.088]], coat, { up: [0, 0.6, -0.8], seg: 16 }));
  const H = grp(sweep([[0, 0, -0.02], [0, -0.03, 0.07], [0, -0.1, 0.18], [0, -0.155, 0.265]], [[0.07, 0.085], [0.066, 0.082], [0.048, 0.056], [0.043, 0.044]], coat, { up: [0, 1, 0] }), sweep([[0, -0.145, 0.25], [0, -0.168, 0.29]], [[0.045, 0.047], [0.04, 0.038]], muz, { up: [0, 1, 0] }), [-1, 1].map((s) => [sweep([[0.04 * s, 0.065, -0.02], [0.05 * s, 0.13, -0.012]], [0.021, 0.007], coat), ball(0.014, mat('#140d0a'), 0.062 * s, -0.012, 0.085), ball(0.009, mat('#140d0a'), 0.034 * s, -0.16, 0.305)])); H.position.set(0, 1.28, 0.64); H.rotation.x = moving ? -0.12 : 0.12; b.add(H);
  if (k.blaze) H.add(sweep([[0, 0.062, 0.05], [0, -0.03, 0.17], [0, -0.09, 0.25]], [[0.02, 0.012], [0.015, 0.012], [0.02, 0.012]], mat('#f1eadc'), { up: [0, 1, 0], seg: 8 }));
  const lift = moving ? 0.05 : 0; for (let i = 0; i < 7; i++) { const t = i / 6, y = 1.33 - t * 0.33, z = 0.6 - t * 0.27; b.add(sweep([[0.0, y, z], [0.055, y - 0.05 + lift * 0.5, z - 0.05 - lift * 0.5], [0.085, y - 0.15 + lift, z - 0.03 - lift]], [0.03, 0.032, 0.01], dk, { seg: 8 }), ball(0.034, dk, 0, y + 0.004, z)); } H.add(sweep([[0, 0.085, 0], [0.01, 0.04, 0.09], [0.012, 0, 0.11]], [0.026, 0.022, 0.006], dk, { seg: 8 }));
  const w = moving ? 1 : 0; b.add(sweep([[0, 0.89, -0.53], [0, 0.88 + w * 0.02, -0.63], [0, 0.72 + w * 0.14, -0.72 - w * 0.08], [0, 0.5 + w * 0.2, -0.72 - w * 0.2], [0, 0.36 + w * 0.22, -0.68 - w * 0.28]], [0.032, 0.046, 0.06, 0.05, 0.012], dk, { up: [1, 0, 0], smooth: 3 }));
  // legs: [x, z, phase, front]
  for (const [x, z, p, fr] of [[-0.095, 0.33, 0, 1], [0.095, 0.33, 0.9, 1], [-0.1, -0.36, 3.3, 0], [0.1, -0.36, 4.2, 0]]) {
    const q = ph + p, A = V(x, 0.7, z), t = moving ? V(x * 0.9, 0.075 + Math.max(0, -Math.sin(q)) * 0.2, z + Math.cos(q) * 0.27) : V(x, 0.07, z + (fr ? 0.01 : -0.03)); if (moving) A.y += bob;
    const { mid, end } = bend(A, t, 0.33, 0.33, fr ? [0, 0, 1] : [0, 0, -1]), sh = end.clone().sub(mid).normalize(), sock = k.socks ? mat('#efe8da') : coat;
    g.add(sweep([A, A.clone().lerp(mid, 0.5), mid], fr ? [0.078, 0.06, 0.042] : [0.105, 0.076, 0.045], coat), sweep([mid, mid.clone().lerp(end, 0.55), end], [0.041, 0.028, 0.032], coat), sweep([mid.clone().lerp(end, 0.55), end], [0.03, 0.034], sock), sweep([end, end.clone().addScaledVector(sh, 0.03)], [0.036, 0.044], mat(HOOF), { caps: 0.4 }));
  }
  // saddle and harness
  const arcB = (z0, z1, d, m, a, n = 5) => { const at = (z) => { let i = 0; while (i < B.length - 2 && B[i + 1][0] < z) i++; const t = (z - B[i][0]) / (B[i + 1][0] - B[i][0]), q = (j) => B[i][j] + (B[i + 1][j] - B[i][j]) * t; return [q(1), q(2) + d, q(3) + d]; }; return surface(Array.from({ length: n }, (_, j) => { const z = z0 + ((z1 - z0) * j) / (n - 1), [y, rx, ry] = at(z); return Array.from({ length: 23 }, (_, i) => { const t = -a + (2 * a * i) / 22; return V(Math.sin(t) * rx, y + Math.cos(t) * ry, z); }); }), mat2(m)); };
  if (k.drape) { // cloth to the knees, cut open at the chest
    const dr = (z0, z1, low, m, d, n = 9) => surface(Array.from({ length: n }, (_, j) => { const u = j / (n - 1), z = z0 + (z1 - z0) * u; let i = 0; while (i < B.length - 2 && B[i + 1][0] < z) i++; const t = Math.min(1, Math.max(0, (z - B[i][0]) / (B[i + 1][0] - B[i][0]))), q = (c) => B[i][c] + (B[i + 1][c] - B[i][c]) * t, y = q(1), rx = q(2) + d, ry = q(3) + d; const pts = []; for (let e = 0; e < 27; e++) { const s = (e / 26) * 2 - 1, a = Math.abs(s), sg = Math.sign(s); if (a < 0.5) { const t2 = (s / 0.5) * PI * 0.52; pts.push(V(Math.sin(t2) * rx, y + Math.cos(t2) * ry, z)); } else { const v = (a - 0.5) / 0.5; pts.push(V(sg * (rx + v * 0.045 + Math.sin(u * 17) * 0.018 * v), y - v * (y - low), z + (moving ? -0.06 * v : 0))); } } return pts; }), mat2(m));
    b.add(dr(-0.5, -0.1, 0.4, tcloth(), 0.018), dr(0.14, 0.44, 0.42, tcloth(), 0.018), dr(-0.51, -0.09, 0.37, gold(), 0.01), dr(0.13, 0.445, 0.39, gold(), 0.01), sweep(N, [[0.122, 0.18], [0.093, 0.15], [0.076, 0.12], [0.068, 0.095]], tcloth(), { up: [0, 0.6, -0.8], seg: 16 }));
    H.add(sweep([[0, 0.045, 0.02], [0, -0.015, 0.12], [0, -0.085, 0.215]], [[0.062, 0.05], [0.056, 0.045], [0.034, 0.03]], steel(), { up: [0, 1, 0] }), cone(0.014, 0.09, gold(), 0, 0.055, 0.06, 6)); for (const s of [-1, 1]) b.add(star8(0.225 * s, 0.6, -0.3, 0.13).rotateY((s * PI) / 2));
  } else b.add(arcB(-0.3, 0.16, 0.012, gold(), 1.95), arcB(-0.275, 0.135, 0.02, tcloth(), 1.88), arcB(0.3, 0.335, 0.012, leather('#4a2d1a'), 2.6, 2));
  b.add(arcB(-0.17, 0.1, 0.034, leather('#7a4a28'), 1.0), sweep([[-0.09, 0.95, 0.12], [0, 0.99, 0.135], [0.09, 0.95, 0.12]], [0.022, 0.03, 0.022], leather('#5a3520')), sweep([[-0.1, 0.96, -0.2], [0, 1.0, -0.215], [0.1, 0.96, -0.2]], [0.022, 0.032, 0.022], leather('#5a3520')), arcB(-0.03, 0.01, 0.03, leather('#4a2d1a'), 2.9, 2));
  const rein = leather('#3d2516'); for (const s of [-1, 1]) H.add(sweep([[0.055 * s, -0.03, 0.2 - 0.02], [0.074 * s, 0.0, 0.05], [0.07 * s, 0.06, -0.03]], [0.009, 0.009, 0.009], rein, { seg: 5 })), b.add(sweep([[0.05 * s, 1.16, 0.83], [0.11 * s, 1.1, 0.55], [0.06 * s, 1.09, 0.24]], [0.008, 0.008, 0.008], rein, { seg: 5 })); H.add(mesh(new THREE.TorusGeometry(0.056, 0.009, 6, 18), rein, 0, -0.105, 0.185));
  g.userData.seat = 0.95 + bob; g.userData.pitch = pit; return g;
}
void cone;
