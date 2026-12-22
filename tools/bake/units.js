// Soldiers built from a few rounded parts and posed by code. Facing 0 = east, clockwise on screen.
import * as THREE from 'three';
import { C, ball, box, cap, cone, cyl, grp, mat, mesh, rot, team } from './kit.js';

const steel = () => mat(C.steel, { metal: 0.45, rough: 0.35 });
const gold = () => mat(C.gold, { metal: 0.4, rough: 0.4 });
const lerp = (a, b, t) => a + (b - a) * t;
const PI = Math.PI;

// ---- hand tools: the grip is the origin, the tool points along +y
export const TOOL = {
  sword: () => grp(box(0.07, 0.62, 0.025, steel(), 0, 0.08, 0, 0.01), cone(0.036, 0.1, steel(), 0, 0.7, 0, 4), box(0.24, 0.05, 0.06, gold(), 0, 0.05, 0), cyl(0.025, 0.025, 0.14, mat(C.leather), 0, -0.09, 0, 8), ball(0.04, gold(), 0, -0.11, 0)),
  spear: () => grp(cyl(0.024, 0.024, 1.65, mat(C.wood), 0, -0.6, 0, 8), cone(0.06, 0.26, steel(), 0, 1.04, 0, 6), cyl(0.035, 0.035, 0.05, team(), 0, 0.98, 0, 8)),
  axe: () => grp(cyl(0.024, 0.024, 0.62, mat(C.wood), 0, -0.1, 0, 8), box(0.05, 0.22, 0.24, steel(), 0, 0.36, 0.1, 0.02)),
  pick: () => grp(cyl(0.024, 0.024, 0.62, mat(C.wood), 0, -0.1, 0, 8), box(0.06, 0.07, 0.56, steel(), 0, 0.46, 0, 0.02)),
  hammer: () => grp(cyl(0.024, 0.024, 0.46, mat(C.wood), 0, -0.1, 0, 8), box(0.15, 0.15, 0.28, mat('#6d747c', { metal: 0.4, rough: 0.4 }), 0, 0.32, 0, 0.02)),
  hoe: () => grp(cyl(0.022, 0.022, 0.85, mat(C.wood), 0, -0.2, 0, 8), box(0.17, 0.03, 0.16, steel(), 0, 0.62, 0.07)),
  bow: (pull = 0) => { const s = new THREE.CatmullRomCurve3([[0, -0.42, 0.02], [0, -0.26, 0.15], [0, 0, 0.19], [0, 0.26, 0.15], [0, 0.42, 0.02]].map((p) => new THREE.Vector3(...p))); const st = (y) => { const L = Math.hypot(0.42, 0.02 + pull * 0.26), q = cyl(0.007, 0.007, L, mat('#f7f2e6'), 0, 0, 0, 4); const h = grp(q); h.rotation.x = y > 0 ? Math.atan2(0.02 + pull * 0.26, 0.42) : PI - Math.atan2(0.02 + pull * 0.26, 0.42); h.position.set(0, 0, -pull * 0.26); return h; }; const g = grp(mesh(new THREE.TubeGeometry(s, 14, 0.022, 6), mat(C.woodDark)), st(1), st(-1)); if (pull > 0.1) g.add(rot(cyl(0.01, 0.01, 0.55, mat(C.woodLight), 0, 0, 0, 5), PI / 2).translateY(-pull * 0.26), rot(cone(0.025, 0.07, steel(), 0, 0, 0, 5), PI / 2).translateY(0.55 - pull * 0.26)); return g; },
  banner: () => { const g = new THREE.PlaneGeometry(0.58, 0.72, 10, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.58 + 0.5, v = 0.5 - p.getY(i) / 0.72; p.setZ(i, Math.sin(u * 5 + 0.6) * 0.06 * u); if (v > 0.99) p.setY(i, p.getY(i) + Math.abs(u - 0.5) * 0.28 - 0.14); } g.computeVertexNormals(); return grp(cyl(0.026, 0.022, 1.75, mat(C.woodDark), 0, -0.4, 0, 8), mesh(g, team({ double: true }), 0.31, 0.95, 0), ball(0.1, gold(), 0.31, 0.98, 0.05, 1, 1, 0.25), ball(0.06, gold(), 0, 1.4, 0), cone(0.03, 0.14, gold(), 0, 1.44, 0, 6)); },
};
/** eight-pointed star */
export const star8 = (x, y, z, w) => grp([0, PI / 4].map((a) => { const b = box(w, w, 0.03, gold(), 0, -w / 2, 0); const q = grp(b); q.position.set(x, y, z); q.rotation.z = a; return q; }), ball(w * 0.28, team(), x, y, z + 0.015, 1, 1, 0.5));
export const SHIELD = { round: () => grp(rot(cyl(0.24, 0.24, 0.05, team(), 0, -0.02, 0, 22), PI / 2), rot(cyl(0.26, 0.26, 0.03, mat(C.woodDark), 0, -0.03, 0, 22), PI / 2), ball(0.07, gold(), 0, 0, 0.03, 1, 1, 0.6)), kite: () => { const s = new THREE.Shape(); s.moveTo(0, -0.34); s.quadraticCurveTo(0.22, -0.08, 0.2, 0.2); s.quadraticCurveTo(0, 0.3, -0.2, 0.2); s.quadraticCurveTo(-0.22, -0.08, 0, -0.34); return grp(mesh(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.018, bevelThickness: 0.015, bevelSegments: 2 }), team()), star8(0, 0.02, 0.055, 0.17)); } };
export const HAT = {
  wrap: () => grp(ball(0.185, mat(C.white), 0, 0.05, -0.01, 1.05, 0.72, 1.05), mesh(new THREE.TorusGeometry(0.155, 0.05, 8, 18), team(), 0, 0.03, 0).rotateX(PI / 2)),
  straw: () => grp(cone(0.3, 0.16, mat(C.hay), 0, 0.05, 0, 18), ball(0.12, mat('#d2a63e'), 0, 0.14, 0)),
  helm: () => grp(ball(0.19, steel(), 0, 0.03, -0.01, 1, 0.98, 1.03), cone(0.045, 0.18, gold(), 0, 0.2, 0, 8), mesh(new THREE.TorusGeometry(0.182, 0.02, 6, 20), gold(), 0, 0.02, 0).rotateX(PI / 2), box(0.17, 0.2, 0.05, mat('#8b98a6', { metal: 0.4, rough: 0.45 }), 0, -0.17, -0.15, 0.02)),
  cap: () => grp(ball(0.182, mat('#8d9aa8', { metal: 0.4, rough: 0.4 }), 0, 0.05, -0.01, 1.02, 0.85, 1.02), cyl(0.26, 0.23, 0.03, mat('#8d9aa8', { metal: 0.4, rough: 0.4 }), 0, 0.04, 0, 20)),
  hood: () => grp(ball(0.2, team(), 0, 0.02, -0.035, 1, 1.02, 1.02), cone(0.1, 0.18, team(), 0, 0.1, -0.13, 10).rotateX(-0.7)),
  great: () => grp(cyl(0.19, 0.18, 0.31, steel(), 0, -0.13, 0, 16), ball(0.19, steel(), 0, 0.17, 0, 1, 0.45, 1), box(0.24, 0.035, 0.04, mat('#20262c'), 0, 0.04, 0.17), box(0.03, 0.2, 0.04, gold(), 0, -0.06, 0.175), ball(0.07, team(), 0, 0.3, -0.04, 0.8, 1.5, 1.4)),
  crown: () => grp(ball(0.195, mat(C.white), 0, 0.04, -0.01, 1.05, 0.8, 1.05), mesh(new THREE.TorusGeometry(0.16, 0.055, 8, 18), team(), 0, 0.03, 0).rotateX(PI / 2), ball(0.05, gold(), 0, 0.12, 0.17), cone(0.04, 0.22, mat('#fff6df'), 0, 0.12, 0.12, 8)),
};
/** Limb from joint a, bent by angles: positive swings forward. */
function limb(len, r, m, ax, az, tip) { const g = grp(cap(r, len - r, m, 0, -len / 2, 0)); if (tip) { tip.position.y = -len; g.add(tip); } g.rotation.x = -ax; g.rotation.z = az; return g; }

/**
 * pose: { leg, bob, lean, twist, ra:[fwd,out], la:[fwd,out], tool: tilt }
 * The figure looks along +z.
 */
function man(k, P, o = {}) {
  const skin = mat(k.skin ?? C.skin), pants = mat(k.pants ?? '#5f5040'), boot = mat(k.boot ?? '#4b3222'), sleeve = k.sleeve === 'team' ? team() : mat(k.sleeve ?? C.cream);
  const g = grp(), hip = 0.56;
  if (!o.rider) for (const s of [-1, 1]) { const l = limb(0.52, 0.068, pants, P.leg * s, 0, grp(cyl(0.075, 0.07, 0.2, boot, 0, -0.02, 0, 10), ball(0.075, boot, 0, -0.015, 0.045, 0.9, 0.7, 1.6))); l.position.set(0.082 * s, hip, 0); g.add(l); }
  else for (const s of [-1, 1]) { const l = limb(0.46, 0.07, pants, 0.5, 0.55 * s, grp(cyl(0.075, 0.07, 0.18, boot, 0, -0.02, 0, 10), ball(0.072, boot, 0, -0.015, 0.045, 0.9, 0.7, 1.5))); l.position.set(0.1 * s, hip, 0); g.add(l); }
  const up = grp(); up.position.y = hip + (P.bob ?? 0); up.rotation.set(P.lean ?? 0, P.twist ?? 0, 0);
  const torso = k.armor ? steel() : team(), skirt = k.long ? 0.4 : 0.24;
  up.add(cap(0.142, 0.22, torso, 0, 0.27, 0), cyl(k.long ? 0.2 : 0.185, 0.14, skirt, team(), 0, 0.12 - skirt, 0, 14), mesh(new THREE.TorusGeometry(0.142, 0.026, 6, 16), mat(k.belt ?? C.leather), 0, 0.12, 0).rotateX(PI / 2));
  if (k.armor) up.add(box(0.17, 0.4, 0.03, team(), 0, 0.02, 0.145, 0.01)); if (k.apron) up.add(box(0.2, 0.42, 0.025, mat(C.white), 0, -0.08, 0.155, 0.01));
  if (k.cape) { const c = grp(mesh(new THREE.CylinderGeometry(0.15, 0.27, 0.66, 12, 1, true, PI * 0.66, PI * 0.68), team({ double: true }), 0, -0.33, 0.02)); c.position.set(0, 0.45, -0.02); c.rotation.x = 0.1 + (P.cape ?? 0); up.add(c); }
  if (k.pads) for (const s of [-1, 1]) up.add(ball(0.09, steel(), 0.18 * s, 0.42, 0, 1, 0.8, 1));
  if (k.quiver) { const q = grp(cyl(0.055, 0.065, 0.36, mat(C.leather), 0, -0.15, 0, 10), [0, 1, 2].map((i) => box(0.018, 0.12, 0.045, mat(C.white), -0.025 + i * 0.025, 0.18, 0))); q.position.set(-0.05, 0.3, -0.17); q.rotation.z = 0.45; up.add(q); }
  const head = grp(ball(0.112, skin, 0, 0, 0, 0.95, 1.12, 1), cyl(0.055, 0.055, 0.1, skin, 0, -0.17, 0, 8)); if (k.beard) head.add(ball(0.085, mat('#3b271d'), 0, -0.06, 0.05, 1, 0.95, 0.9));
  if (k.hat) { const h = HAT[k.hat](); h.scale.setScalar(k.hat === 'straw' ? 0.66 : 0.68); h.position.y = 0.03; head.add(h); } head.position.set(0, 0.66, 0.015); up.add(head);
  const arm = (s, [f, out], hold, tilt, roll = 0) => { const hand = grp(ball(0.05, skin)); if (hold) { const h = grp(hold); h.rotation.set(tilt, 0, roll); hand.add(h); } hand.scale.setScalar(hold ? 1.02 : 1); const a = limb(0.37, 0.053, sleeve, f, out * s, hand); a.position.set(0.178 * s, 0.42, 0); up.add(a); };
  arm(-1, P.ra ?? [0, 0.12], o.right, P.tool ?? 1.2, P.roll ?? 0); arm(1, P.la ?? [0, 0.12], o.left, P.off ?? 0, 0);
  g.add(up); if (o.back) up.add(o.back); return g;
}
function horse(c, f, moving, o = {}) {
  const m = mat(c), dk = mat(o.mane ?? '#3a2419'), g = grp(), sw = moving ? 0.62 : 0, ph = (f / 6) * PI * 2, bob = moving ? Math.abs(Math.sin(ph)) * 0.05 : 0; const b = grp(rot(cap(0.2, 0.62, m), PI / 2), ball(0.22, m, 0, 0.02, -0.32, 1, 1.02, 1.05), ball(0.21, m, 0, 0.02, 0.32)); b.position.y = 0.74 + bob; g.add(b);
  const neck = rot(cap(0.1, 0.38, m), 0.62); neck.position.set(0, 1.0 + bob, 0.54); const hd = grp(ball(0.13, m, 0, 0, 0, 0.9, 0.95, 1), rot(cap(0.082, 0.18, m), PI / 2 + 0.5).translateY(0.1), cone(0.035, 0.11, m, -0.06, 0.09, -0.03, 6), cone(0.035, 0.11, m, 0.06, 0.09, -0.03, 6), ball(0.02, mat('#1c1412'), -0.095, 0.03, 0.07), ball(0.02, mat('#1c1412'), 0.095, 0.03, 0.07)); hd.position.set(0, 1.26 + bob, 0.7); hd.scale.setScalar(0.86);
  const mane = rot(box(0.06, 0.46, 0.13, dk, 0, -0.23, 0, 0.03), 0.62); mane.position.set(0, 1.08 + bob, 0.44); const tail = rot(cap(0.06, 0.34, dk), -0.35 - (moving ? 0.35 : 0)); tail.position.set(0, 0.6 + bob, -0.62); g.add(neck, hd, mane, tail);
  [[-0.13, 0.32, 0], [0.13, 0.32, PI * 0.85], [-0.13, -0.32, PI * 1.05], [0.13, -0.32, PI * 0.15]].forEach(([x, z, p]) => { const l = limb(0.58, 0.055, m, Math.sin(ph + p) * sw, 0, cyl(0.062, 0.055, 0.09, dk, 0, 0, 0, 8)); l.position.set(x * 0.9, 0.66 + bob, z * 1.1); g.add(l); });
  g.add(box(0.4, 0.05, 0.5, team(), 0, 0.92 + bob, -0.02, 0.02), box(0.04, 0.3, 0.5, team(), -0.205, 0.64 + bob, -0.02, 0.015), box(0.04, 0.3, 0.5, team(), 0.205, 0.64 + bob, -0.02, 0.015), box(0.24, 0.09, 0.3, mat(C.leather), 0, 0.93 + bob, -0.02, 0.03));
  if (o.armor) g.add(box(0.26, 0.34, 0.08, steel(), 0, 0.68 + bob, 0.53, 0.03), (() => { const q = grp(box(0.13, 0.27, 0.05, steel(), 0, -0.13, 0, 0.02)); q.position.set(0, 1.24 + bob, 0.8); q.rotation.x = -0.75; return q; })()); g.userData.top = 0.62 + bob; return g;
}

// ---- pose tables. walk: 6 frames; act: 5 frames (0 ready, 1 raise, 2 top, 3 strike, 4 recover)
const walk = (f, amp = 0.62) => { const s = Math.sin((f / 6) * PI * 2); return { leg: s * amp, bob: Math.abs(Math.cos((f / 6) * PI * 2)) * 0.045 - 0.01, twist: s * 0.12, lean: 0.1, cape: 0.25 }; };
const A = (tb, f) => tb[f];
// the tool's own angle is tilt - arm: 0 = upright, PI/2 = straight ahead
const SWING = [[0.5, 0.35, 1.1], [1.9, 0.4, 1.6], [2.75, 0.25, 1.7], [1.05, -0.1, 2.6], [0.7, 0.1, 2.3]];
const CHOP = [[0.9, 0, 1.5], [1.9, 0.05, 1.7], [2.6, 0.05, 1.6], [1.15, -0.12, 2.9], [0.8, -0.05, 2.4]];

function foot(k, tools) {
  return (anim, f) => {
    let P = { leg: 0, bob: 0 }, right = tools.right?.(), left = tools.left?.();
    const rest = tools.rest ?? { ra: [0.35, 0.2], tool: 0.75, la: [0.45, 0.25] };
    if (anim === 'idle') P = { ...P, ...rest, bob: f ? -0.012 : 0 };
    if (anim === 'walk') { P = { ...rest, ...walk(f) }; P.ra = [rest.ra[0] - P.leg * 0.4, rest.ra[1]]; P.la = [rest.la[0] + P.leg * 0.4, rest.la[1]]; }
    if (anim === 'act') P = { ...rest, ...tools.act(f) };
    if (tools.bow) right = null, left = TOOL.bow(anim === 'act' ? [0, 0.5, 1, 0, 0][f] : 0);
    const m = man(k, P, { right, left });
    return m;
  };
}
const swing = (tb, o = {}) => (f) => { const [a, b, t] = A(tb, f); return { ra: [a, b], tool: t, twist: [0.1, 0.35, 0.5, -0.35, -0.2][f], lean: [0.05, -0.05, -0.12, 0.28, 0.18][f], leg: [0.2, 0.25, 0.3, -0.35, -0.2][f], la: o.two ? [a * 0.92, 0.55 - b] : [0.75, 0.15] }; };
const thrust = (f) => ({ ra: [[0.7, 0.2], [0.35, 0.25], [0.1, 0.3], [1.35, -0.05], [1.05, 0.05]][f], tool: [1.7, 1.65, 1.55, 2.8, 2.4][f], la: [0.8, 0.2], twist: [0, 0.3, 0.45, -0.4, -0.2][f], lean: [0.05, 0, -0.05, 0.3, 0.2][f], leg: [0.1, 0.2, 0.25, -0.5, -0.3][f] });
const draw = (f) => ({ la: [1.5, -0.05], ra: [[1.1, -0.2], [1.35, 0.15], [1.4, 0.55], [1.3, 0.7], [1.0, 0.4]][f], off: 1.5, twist: [0.1, 0.25, 0.4, 0.35, 0.2][f], lean: [0, -0.02, -0.06, 0.02, 0][f], leg: 0.2 });

const WK = { hat: 'straw', sleeve: C.cream, pants: '#7b6549', apron: true, long: true };
const load = { wood: () => grp([0, 1, 2].map((i) => { const l = rot(cyl(0.055, 0.055, 0.55, mat(C.wood), 0, -0.27, 0, 8), 0, 0, PI / 2); const q = grp(l); q.position.set(0, 0.28 + (i === 2 ? 0.1 : 0), -0.27 - (i % 2) * 0.09); return q; })), food: () => grp(ball(0.17, mat('#a87a45'), 0, 0.25, -0.28, 1.1, 0.95, 0.9), [0, 1, 2, 3].map((i) => ball(0.055, mat(i % 2 ? '#e0344c' : '#e8c042'), -0.1 + i * 0.07, 0.4, -0.27))), gold: () => grp(ball(0.17, mat('#7d5a36'), 0, 0.22, -0.28), [0, 1, 2, 3].map((i) => ball(0.06, gold(), -0.1 + i * 0.07, 0.36, -0.27 - (i % 2) * 0.05))), stone: () => grp(ball(0.17, mat('#7d5a36'), 0, 0.22, -0.28), [0, 1, 2].map((i) => ball(0.07, mat('#b9bcc4', { flat: true }), -0.08 + i * 0.08, 0.36, -0.28))) };

/** Every sprite set: { anim: frames } and a builder (anim, frame) -> Object3D facing +z */
export const UNIT = {
  worker: { anims: { idle: 1, walk: 6, chop: 5, mine: 5, hoe: 5, build: 5, wood: 6, food: 6, gold: 6, stone: 6 }, make(anim, f) {
    if (load[anim]) { const w = walk(f, 0.5); return man(WK, { ...w, lean: 0.24, ra: [0.5 - w.leg * 0.2, 0.2], la: [0.5 + w.leg * 0.2, 0.2] }, { back: load[anim]() }); }
    const tl = { chop: 'axe', mine: 'pick', hoe: 'hoe', build: 'hammer' }[anim];
    return foot(WK, { right: tl ? TOOL[tl] : undefined, rest: { ra: [0.1, 0.14], la: [0.1, 0.14], tool: 0.6 }, act: swing(CHOP, { two: anim !== 'build' }) })(tl ? 'act' : anim, f); } },
  sword: { anims: { idle: 1, walk: 6, act: 5 }, make: foot({ hat: 'helm', pads: true, sleeve: C.mudDark, pants: '#5a4a3f', beard: true }, { right: TOOL.sword, left: SHIELD.round, rest: { ra: [0.6, 0.3], tool: 0.55, la: [0.95, 0.05], off: 1.0 }, act: (f) => ({ ...swing(SWING)(f), off: 1.0, la: [0.9, 0.15] }) }) },
  spear: { anims: { idle: 1, walk: 6, act: 5 }, make: foot({ hat: 'cap', sleeve: 'team', pants: '#7a6a55', skin: C.skin2 }, { right: TOOL.spear, left: SHIELD.kite, rest: { ra: [0.55, 0.32], tool: 0.55, la: [0.9, 0.05], off: 1.0 }, act: (f) => ({ ...thrust(f), off: 1.0, la: [0.9, 0.15] }) }) },
  archer: { anims: { idle: 1, walk: 6, act: 5 }, make: foot({ hat: 'hood', sleeve: '#5d7a4a', pants: '#6d5a48', quiver: true }, { bow: true, rest: { ra: [0.3, 0.2], la: [0.9, 0.12], off: 1.15, tool: 0 }, act: draw }) },
  rider: { anims: { idle: 1, walk: 6, act: 5 }, make: (a, f) => mounted({ hat: 'wrap', sleeve: C.white, pants: '#5a4a3f', beard: true, cape: true }, '#7b4e30', TOOL.spear, SHIELD.round, a, f, thrust, { ra: [0.6, 0.3], tool: 0.75, la: [0.9, 0.1], off: 1 }) },
  knight: { anims: { idle: 1, walk: 6, act: 5 }, make: (a, f) => mounted({ hat: 'great', armor: true, pads: true, sleeve: '#aeb9c4', pants: '#7f8a95', cape: true }, '#cfc6b6', TOOL.sword, SHIELD.kite, a, f, swing(SWING), { ra: [0.7, 0.3], tool: 0.4, la: [0.9, 0.1], off: 1 }, { armor: true, mane: '#c9bfae' }) },
  bearer: { anims: { idle: 1, walk: 6, act: 5 }, make: (a, f) => mounted({ hat: 'crown', armor: true, pads: true, sleeve: C.white, pants: '#5a4a3f', beard: true, cape: true }, '#2f2a2e', TOOL.banner, null, a, f, () => ({ ra: [[0.9, 0.2], [1.3, 0.2], [1.7, 0.15], [1.2, 0], [1.0, 0.1]][f], tool: [0.9, 1.2, 1.5, 1.1, 1.0][f], lean: 0.05, la: [0.7, 0.1] }), { ra: [0.95, 0.2], tool: 0.95, la: [0.7, 0.1] }, { mane: '#111' }) },
  ram: { anims: { idle: 1, walk: 4, act: 5 }, make: (a, f) => { const g = grp(), roll = a === 'walk' ? (f / 4) * (PI / 3) : 0, off = a === 'act' ? [0, -0.16, -0.3, 0.32, 0.12][f] : 0; for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) { const w = grp(rot(cyl(0.2, 0.2, 0.08, mat(C.woodDark), 0, 0, 0, 16), 0, 0, PI / 2), [0, 1, 2].map((i) => { const b = box(0.1, 0.34, 0.05, mat(C.wood), 0, -0.17, 0); const q = grp(b); q.rotation.x = (i * PI) / 3; return q; })); w.position.set(0.36 * s, 0.2, z); w.rotation.x = roll; g.add(w); }
    g.add(box(0.58, 0.08, 1.25, mat(C.wood, { map: ['plank', 1, 2] }), 0, 0.26, 0)); for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) g.add(box(0.07, 0.5, 0.07, mat(C.woodDark), 0.25 * s, 0.3, z)); for (const s of [-1, 1]) { const r = box(0.5, 0.05, 1.42, mat('#8a5f38', { map: ['plank', 2, 1] }), 0.2 * s, 0, 0); r.position.y = 0.88; r.rotation.z = -0.72 * s; g.add(r); } g.add(box(0.1, 0.07, 1.46, team(), 0, 1.02, 0), ...[-1, 1].map((s) => { const q = grp(box(0.36, 0.02, 0.5, team(), 0, 0.03, 0)); q.position.set(0.2 * s, 0.88, 0); q.rotation.z = -0.72 * s; return q; }));
    const l = grp(rot(cyl(0.1, 0.1, 1.45, mat(C.woodLight), 0, -0.72, 0, 12), PI / 2), rot(cone(0.14, 0.3, mat('#7b848d', { metal: 0.5, rough: 0.35 }), 0, 0, 0, 12), PI / 2).translateY(0.7), rot(cyl(0.14, 0.14, 0.1, gold(), 0, 0, 0, 12), PI / 2).translateY(0.6)); l.position.set(0, 0.5, 0.15 + off); g.add(l); return g; } },
  catapult: { anims: { idle: 1, walk: 4, act: 5 }, make: (a, f) => { const g = grp(), roll = a === 'walk' ? (f / 4) * (PI / 3) : 0, ang = a === 'act' ? [-1.15, -1.3, -1.3, 0.35, -0.3][f] : -1.15; for (const s of [-1, 1]) { g.add(box(0.1, 0.12, 1.25, mat(C.wood), 0.27 * s, 0.2, 0)); for (const z of [-0.42, 0.42]) { const w = grp(rot(cyl(0.21, 0.21, 0.08, mat(C.woodDark), 0, 0, 0, 16), 0, 0, PI / 2), rot(cyl(0.07, 0.07, 0.1, gold(), 0, 0, 0, 10), 0, 0, PI / 2), box(0.1, 0.36, 0.05, mat(C.woodLight), 0, -0.18, 0)); w.position.set(0.38 * s, 0.21, z); w.rotation.x = roll; g.add(w); } const p = box(0.08, 0.62, 0.09, mat(C.wood), 0.27 * s, 0.3, 0.22); g.add(p, rot(box(0.06, 0.62, 0.06, mat(C.woodDark), 0, -0.31, 0), 0.85).translateX(0.27 * s).translateY(0.28).translateZ(0.1)); }
    g.add(box(0.64, 0.09, 0.09, team(), 0, 0.88, 0.22), box(0.5, 0.06, 0.4, team(), 0, 0.3, -0.42), rot(cyl(0.06, 0.06, 0.6, mat('#e6d6ae'), 0, -0.3, 0, 10), 0, 0, PI / 2).translateX(0.36)); const arm = grp(box(0.075, 1.0, 0.075, mat(C.woodLight), 0, 0, 0), ball(0.14, mat(C.woodDark), 0, 1.0, 0.02, 1, 0.6, 1)); if (a !== 'act' || f < 3) arm.add(ball(0.11, mat('#8f949c', { flat: true }), 0, 1.06, 0.06)); arm.position.set(0, 0.42, 0.12); arm.rotation.x = ang; g.add(arm); return g; } },
};
function mounted(k, coat, right, left, anim, f, act, rest, ho = {}) {
  const h = horse(coat, f, anim === 'walk', ho); let P = { ...rest };
  if (anim === 'walk') P = { ...rest, lean: 0.18, cape: 0.5 }; if (anim === 'act') { P = { ...rest, ...act(f), off: rest.off }; P.leg = 0; if (left) P.la = [0.9, 0.15]; }
  const m = man(k, P, { rider: true, right: right(), left: left?.() }); m.position.y = h.userData.top - 0.2; const g = grp(h, m); if (anim === 'act') g.rotation.x = [0, -0.05, -0.1, 0.04, 0][f]; return grp(g);
}
void lerp;
