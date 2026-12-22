// Who is in the game: clothes, tools and every movement, frame by frame. Bodies come from people.js.
import * as THREE from 'three';
import { C, ball, box, cone, cyl, grp, mat, rot, team } from './kit.js';
import { LOAD, SHIELD, TOOL, falcon, aim, gold, horse, iron, person, stand, star8, steel, stride, sweep } from './people.js';

const PI = Math.PI, lin = (c) => mat(c, { map: ['linen', 1, 1] }), tc = () => team({ map: ['linen', 1, 1] }), hide = (c) => mat(c, { rough: 0.7 }), mail = () => mat('#a3abb3', { metal: 0.3, rough: 0.55, map: ['mail', 3, 2] });
const add = (p, d, k) => { const l = Math.hypot(...d); return p.map((q, i) => q + (d[i] / l) * k); };

// ---- workers. Chest space: y 0 is the belt, the shoulders are at 0.36, z points ahead, x < 0 is the right hand
/** both hands on one shaft: the left low, the right further up */
const two = (tool, { p, d, face, ...o }) => ({ ...o, hands: [add(p, d, 0.23), p], things: aim(tool, p, d, face) });
const one = (tool, { p, d, face, left = [0.21, 0.06, 0.1], ...o }) => ({ ...o, hands: [p, left], things: aim(tool, p, d, face) });
const WIDE = [[-0.12, 0, -0.13], [0.11, 0, 0.13]];
const CHOP = [
  { p: [0.05, 0.1, 0.25], d: [-0.35, 0.6, 0.7], face: [0.7, -0.3, 0.6], twist: -0.1, lean: 0.08 },
  { p: [-0.04, 0.18, 0.25], d: [-0.75, 0.7, 0.05], face: [0.5, 0, 0.9], twist: -0.4, lean: 0.02 },
  { p: [-0.07, 0.27, 0.22], d: [-0.72, 0.62, -0.35], face: [0.3, 0.1, 1], twist: -0.62, lean: -0.04 },
  { p: [0.05, 0.09, 0.28], d: [0.02, -0.02, 1], face: [1, -0.15, 0], twist: 0.3, lean: 0.26, hip: 0.545 },
  { p: [0.05, 0.1, 0.27], d: [-0.2, 0.22, 1], face: [1, -0.2, 0.2], twist: 0.14, lean: 0.18, hip: 0.55 },
];
const DIG = [
  { p: [0.02, 0.07, 0.27], d: [-0.12, 0.5, 0.8], face: [0, -0.8, 0.5], lean: 0.12 },
  { p: [0.0, 0.24, 0.27], d: [-0.12, 1, 0.2], face: [0, -0.2, 1], lean: 0 },
  { p: [-0.02, 0.4, 0.2], d: [-0.05, 0.75, -0.65], face: [0, 0.65, 0.75], lean: -0.12, look: [-0.1, 0] },
  { p: [0.0, 0.0, 0.3], d: [0, -0.3, 1], face: [0, -1, -0.3], lean: 0.46, hip: 0.525, look: [0.15, 0] },
  { p: [0.0, 0.04, 0.29], d: [0, 0.05, 1], face: [0, -1, 0], lean: 0.32, hip: 0.54, look: [0.1, 0] },
];
const NAIL = [
  { p: [-0.16, 0.14, 0.25], d: [0.05, 0.85, 0.5], lean: 0.12 }, { p: [-0.23, 0.29, 0.2], d: [0, 1, 0], lean: 0.05, twist: -0.14 }, { p: [-0.25, 0.4, 0.11], d: [0, 0.85, -0.5], lean: 0, twist: -0.28 },
  { p: [-0.07, 0.1, 0.33], d: [0.1, 0.05, 1], lean: 0.26, twist: 0.16 }, { p: [-0.1, 0.13, 0.31], d: [0.05, 0.4, 0.9], lean: 0.2, twist: 0.08 },
].map((q) => ({ ...q, face: [0, -0.7, 0.7], left: [0.12, 0.06, 0.3], look: [0.2, 0] }));
const REAP = [ // bent over the crop, the sickle sweeps from the right to the left
  { p: [-0.27, 0.02, 0.26], d: [0.5, -0.1, 0.8], left: [0.12, 0.02, 0.35], twist: -0.12 }, { p: [-0.32, -0.02, 0.22], d: [0.1, -0.45, 0.8], left: [0.14, 0.02, 0.35], twist: -0.28 }, { p: [-0.33, -0.04, 0.17], d: [-0.2, -0.6, 0.7], left: [0.15, 0.02, 0.35], twist: -0.36 },
  { p: [-0.05, 0.0, 0.35], d: [0.9, -0.1, 0.45], left: [0.17, 0.04, 0.34], twist: 0.12 }, { p: [-0.02, 0.05, 0.33], d: [0.95, 0.1, 0.3], left: [0.2, 0.12, 0.3], twist: 0.18 },
].map((q) => ({ ...q, face: [1, 0, -0.1], lean: 0.7, hip: 0.53, back: -0.13, look: [0.1, 0], feet: [[-0.12, 0, -0.12], [0.11, 0, 0.12]] }));
const sheaf = (p) => grp([-2, -1, 0, 1, 2].map((i) => { const a = [p[0] + i * 0.006, p[1] - 0.12, p[2] + 0.05], b = [p[0] + i * 0.03, p[1] + 0.16, p[2] + 0.02 + (i % 2) * 0.02]; return [sweep([a, b], [0.007, 0.007], mat('#c9a24a'), { seg: 5 }), sweep([b, [b[0] + i * 0.012, b[1] + 0.075, b[2]]], [0.017, 0.008], mat('#e2bd5e'), { seg: 6 })]; }));

const cream = () => lin('#dfd3b8'), apr = () => hide('#6f4829');
const MAN = { hair: 'brown', beard: 0.7, sleeve: cream(), cuff: cream(), neck: cream(), pants: '#5f4b38', trim: hide('#5a3a24'), pouch: 1 };
const WOMAN = { sex: 'f', hair: 'brown', hat: 'scarf', skin: '#dcab86', nose: '#d39c77', sleeve: cream(), cuff: cream(), neck: cream(), apron: cream(), lace: true, under: '#c9b48c', boot: '#5c3b26' };
/** the same person dresses for the job */
const GEAR = {
  m: { plain: {}, wood: { vest: hide('#73492b'), brace: '#5a3822' }, mine: { bib: apr(), apron: apr(), beard: 1.2, glove: '#573722' }, build: { top: cream(), skirt: lin('#85684a'), trim: null, bib: tc(), apron: tc(), hat: 'band', pouch: 2 }, farm: { hat: 'straw', vest: hide('#8a653e'), open: 0.55 } },
  f: { plain: {}, wood: { vest: hide('#73492b'), open: 0.5, lace: false, glove: '#6a4529' }, mine: { apron: apr(), bib: apr(), glove: '#573722', lace: false, scarf: '#b9653f' }, build: { apron: apr(), pouch: 2, scarf: '#d9c08a' }, farm: {} },
};
const JOB = { idle: 'plain', walk: 'plain', chop: 'wood', wood: 'wood', mine: 'mine', gold: 'mine', stone: 'mine', build: 'build', hoe: 'farm', food: 'farm' };
const worker = (base, sex) => (anim, f) => {
  const k = { ...base, ...GEAR[sex][JOB[anim]] }, w = stride(f, 0.165), { sw } = w;
  if (anim === 'idle') return person(k, stand(sex === 'f' ? { hands: [[-0.1, 0.03, 0.17], [0.11, 0.03, 0.17]], feet: [[-0.07, 0, 0], [0.07, 0, 0.03]] } : { hands: [[-0.235, 0.0, 0.04], [0.19, 0.075, 0.05]], elbow: [null, [1, 0.05, -0.5]] }));
  if (anim === 'walk') return person(k, { ...w, hands: [[-0.215, 0.04 + Math.max(0, -sw) * 0.05, 0.05 - sw * 0.13], [0.215, 0.04 + Math.max(0, sw) * 0.05, 0.05 + sw * 0.13]] });
  if (anim === 'wood') return person(k, { ...w, lean: 0.12, tilt: 0.05, twist: w.twist * 0.5, hands: [[-0.14, 0.4, 0.2], [0.215, 0.05, 0.05 + sw * 0.12]], elbow: [[-0.6, -0.8, 0.5], null], things: LOAD.log() });
  if (anim === 'food') return person(k, { ...w, twist: w.twist * 0.4, lean: 0.0, hands: [[-0.12, 0.03, 0.23], [0.16, 0.01, 0.23]], things: at(LOAD.basket('wheat'), 0.02, 0.07, 0.27) });
  if (anim === 'gold') return person(k, { ...w, twist: w.twist * 0.4, lean: 0.0, hands: [[-0.11, -0.01, 0.25], [0.12, -0.01, 0.25]], things: at(LOAD.sack(), 0.0, 0.08, 0.27) });
  if (anim === 'stone') return person(k, { ...w, twist: w.twist * 0.3, lean: -0.04, hands: [[-0.13, -0.02, 0.23], [0.14, -0.02, 0.23]], things: at(LOAD.stones(), 0, 0.04, 0.28) });
  if (anim === 'hoe') { const q = one(TOOL.sickle(), REAP[f]); q.things.parent?.remove(q.things); q.things = grp(q.things, sheaf(REAP[f].left)); if (sex === 'f') q.feet = [[-0.08, 0, -0.05], [0.08, 0, 0.05]]; return person(k, { hip: 0.53, ...q }); }
  const P = anim === 'chop' ? two(TOOL.axe(), CHOP[f]) : anim === 'mine' ? two(TOOL.pick(), DIG[f]) : one(TOOL.hammer(), NAIL[f]);
  return person(k, { hip: 0.56, feet: WIDE, ...P });
};
/** calm portraits for buttons */
export const PORTRAIT = { man: () => person(MAN, stand({ hands: [[-0.235, 0.0, 0.04], [0.19, 0.075, 0.05]], elbow: [null, [1, 0.05, -0.5]] })), woman: () => person(WOMAN, stand({ feet: [[-0.07, 0, 0], [0.07, 0, 0.03]], hands: [[-0.12, 0.03, 0.23], [0.16, 0.01, 0.23]], things: at(LOAD.basket('wheat'), 0.02, 0.07, 0.27) })) };
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

// ---- soldiers
const arm = (tool, q, shield, o = {}) => { const L = q.left ?? [0.17, 0.15, 0.21]; return { ...o, ...q, hands: [q.p, L], things: grp(aim(tool, q.p, q.d, q.face ?? [0, -0.6, 0.8]), shield ? aim(shield, [L[0] + 0.02, L[1] + 0.02, L[2] + 0.06], [0, 1, 0.06], q.sh ?? [0.35, 0, 1]) : null) }; };
const SLASH = [
  { p: [-0.21, 0.13, 0.22], d: [-0.05, 0.9, 0.45], lean: 0.05 }, { p: [-0.26, 0.31, 0.13], d: [-0.35, 0.9, -0.15], twist: -0.3, lean: 0 }, { p: [-0.24, 0.42, 0.05], d: [-0.3, 0.75, -0.65], twist: -0.45, lean: -0.08 },
  { p: [-0.03, 0.13, 0.35], d: [0.3, -0.12, 1], twist: 0.35, lean: 0.24, hip: 0.54, face: [1, -0.4, 0] }, { p: [0.0, 0.08, 0.33], d: [0.55, -0.1, 0.8], twist: 0.25, lean: 0.16, face: [0.8, -0.4, -0.5] },
];
const STAB = [
  { p: [-0.22, 0.17, 0.08], d: [0.05, 0.12, 1], lean: 0.06 }, { p: [-0.25, 0.2, -0.02], d: [0.05, 0.1, 1], twist: -0.2, lean: 0.02 }, { p: [-0.26, 0.22, -0.09], d: [0.06, 0.08, 1], twist: -0.35, lean: 0 },
  { p: [-0.14, 0.2, 0.33], d: [0.05, -0.04, 1], twist: 0.3, lean: 0.28, hip: 0.53 }, { p: [-0.18, 0.18, 0.22], d: [0.05, 0.02, 1], twist: 0.12, lean: 0.18, hip: 0.55 },
];
const LUNGE = [[-0.12, 0, -0.16], [0.1, 0, 0.17]];
const soldier = (k, tool, shield, rest, march, act) => (anim, f) => {
  if (anim === 'idle') return person(k, arm(tool(), rest, shield?.(), stand()));
  if (anim === 'walk') { const w = stride(f, 0.175), q = { ...march, p: [march.p[0], march.p[1], march.p[2] - w.sw * 0.04] }; return person(k, arm(tool(), q, shield?.(), { ...w, twist: w.twist * 0.6 })); }
  return person(k, arm(tool(), act[f], shield?.(), { hip: 0.56, feet: LUNGE }));
};
const AIMING = -1.05; // the chest turns side-on to the target
const archer = (k) => (anim, f) => {
  const pull = [0, 0.55, 1, 0, 0][f], A = -AIMING, dir = [Math.sin(A), 0, Math.cos(A)];
  if (anim !== 'act') { const w = anim === 'walk' ? stride(f, 0.175) : stand(), sw = w.sw ?? 0, L = [0.215, 0.04, 0.12 + sw * 0.05], d = [0.12, 0.85, 0.5]; return person(k, { ...w, hands: [[-0.22, 0.03, 0.05 - sw * 0.13], L], things: aim(at(TOOL.bow(0), 0, 0, -0.12), L, d, [0.3, -0.5, 0.85]) }); }
  const L = [0.163 + dir[0] * 0.37, [0.24, 0.32, 0.35, 0.35, 0.32][f], dir[2] * 0.37], b = L.map((q, i) => q - dir[i] * 0.12), back = [0, 0.55, 1, 0.95, 0.5][f], R = L.map((q, i) => q - dir[i] * (0.17 + back * 0.27));
  return person(k, { hip: 0.565, feet: [[-0.13, 0, -0.14], [0.1, 0, 0.12]], twist: AIMING, look: [0, A], hands: [R, L], elbow: [[-0.8, 0.15, -0.8], [0.3, -1, 0]], things: aim(TOOL.bow(pull), b, [0, 1, 0], dir) });
};
const mounted = (k, h, tool, shield, rest, act) => (anim, f) => {
  const m = anim === 'walk', H = horse(h, f, m), ride = { ride: true, hip: 0.57, feet: [[-0.255, 0.14, 0.1], [0.255, 0.14, 0.1]], toe: 0.1, cape: m ? 0.42 : 0.12, lean: m ? 0.12 : 0.02 };
  const q = anim === 'act' ? act[f] : rest, P = arm(tool(), { left: shield ? undefined : [0.08, 0.1, 0.24], ...q }, shield?.(), ride); P.hip = 0.57; P.feet = ride.feet; P.lean = (q.lean ?? 0) + (m ? 0.12 : 0);
  const r = person(k, P); r.position.y = H.userData.seat - 0.57 + 0.055; const g = grp(H, r); if (anim === 'act') g.rotation.x = [0, -0.05, -0.1, 0.05, 0.01][f]; return grp(g);
};
/** a bow from the saddle */
const horseArcher = (k, h) => (anim, f) => {
  const m = anim === 'walk', H = horse(h, f, m), act = anim === 'act', T = act ? -0.95 : 0, A = -T, dir = [Math.sin(A), 0.06, Math.cos(A)], pull = act ? [0, 0.55, 1, 0, 0][f] : 0;
  const P = { ride: true, hip: 0.57, feet: [[-0.255, 0.14, 0.1], [0.255, 0.14, 0.1]], toe: 0.1, cape: m ? 0.42 : 0.12, lean: m ? 0.12 : 0.02 };
  if (act) { const L = [0.163 + dir[0] * 0.37, [0.24, 0.32, 0.35, 0.35, 0.32][f], dir[2] * 0.37], b = L.map((q, i) => q - dir[i] * 0.12), back = [0, 0.55, 1, 0.95, 0.5][f], R = L.map((q, i) => q - dir[i] * (0.17 + back * 0.27)); Object.assign(P, { twist: T, look: [0, A], hands: [R, L], elbow: [[-0.8, 0.15, -0.8], [0.3, -1, 0]], things: aim(TOOL.bow(pull), b, [0, 1, 0], dir) }); }
  else { const L = [0.23, 0.13, 0.17]; Object.assign(P, { hands: [[-0.08, 0.1, 0.24], L], things: aim(at(TOOL.bow(0), 0, 0, -0.12), L, [0.12, 0.92, 0.36], [0.3, -0.4, 0.85]) }); }
  const r = person(k, P); r.position.y = H.userData.seat - 0.57 + 0.055; const g = grp(H, r); if (act) g.rotation.x = [0, -0.02, -0.03, 0.01, 0][f]; return grp(g);
};
/** throwing: what is in the hand leaves it on the fourth picture */
const thrower = (k, tool, shield, rest, march, act) => (anim, f) => {
  if (anim === 'idle') return person(k, arm(tool(), rest, shield?.(), stand()));
  if (anim === 'walk') { const w = stride(f, 0.175); return person(k, arm(tool(), { ...march, p: [march.p[0], march.p[1], march.p[2] - w.sw * 0.04] }, shield?.(), { ...w, twist: w.twist * 0.6 })); }
  return person(k, arm(f > 2 ? grp() : tool(), act[f], shield?.(), { hip: 0.56, feet: LUNGE }));
};
const THROW = [
  { p: [-0.25, 0.34, 0.06], d: [0.08, 0.22, 1], twist: -0.2, lean: 0.02 }, { p: [-0.28, 0.45, -0.06], d: [0.1, 0.26, 1], twist: -0.45, lean: -0.08 }, { p: [-0.28, 0.5, -0.14], d: [0.12, 0.3, 1], twist: -0.62, lean: -0.15 },
  { p: [-0.06, 0.4, 0.33], d: [0.05, -0.1, 1], twist: 0.35, lean: 0.26, hip: 0.53 }, { p: [-0.02, 0.2, 0.33], d: [0.05, -0.3, 1], twist: 0.3, lean: 0.24, hip: 0.54 },
];
const withBird = (make) => (anim, f) => { const fly = anim === 'act' && f > 0 && f < 4, b = falcon(fly ? [0, 0.45, 0.15, -0.3][f] : 0); if (fly) b.position.set(-0.1, 1.72 + f * 0.05, -0.05); else b.position.set(anim === 'act' ? 0.05 : 0.17, 1.075, anim === 'act' ? -0.19 : -0.02); b.rotation.x = fly ? 0.1 : -0.5; b.scale.setScalar(1.25); return grp(make(anim, f), b); };
const chestStar = (k, P) => { const g = person(k, P); return g; }; void chestStar;

const SWORD = { hat: 'helm', beard: 0.6, hair: 'dark', top: mail(), sleeve: mail(), long2: true, glove: '#4c3120', vest: tc(), open: 0.0001, tabard: tc(), skirt: mail(), len: 0.3, pads: steel(), pants: '#4b4038', boot: '#4c3323', strap: true };
const SPEAR = { hat: 'kettle', beard: 0.4, hair: 'red', top: lin('#8a6540'), vest: hide('#6d472b'), open: 0.2, sleeve: tc(), long2: true, brace: '#4c3120', skirt: tc(), trim: hide('#5a3a24'), pants: '#6b573f', pouch: 1, glove: '#5a3822' };
const ARCHER = { hat: 'hood', hair: 'fair', mantle: tc(), top: lin('#66703f'), sleeve: lin('#66703f'), long2: true, brace: '#6b4327', skirt: lin('#66703f'), trim: tc(), vest: hide('#7a5533'), open: 0.45, pants: '#5a4a36', quiver: true, strap: true, len: 0.24 };
const RIDER = { hat: 'kettle', beard: 0.5, hair: 'dark', top: lin('#8a6540'), vest: hide('#6d472b'), open: 0.25, sleeve: cream(), brace: '#4c3120', long2: true, skirt: tc(), cape: true, pants: '#5a4a3a', glove: '#5a3822', len: 0.2 };
const KNIGHT = { hat: 'great', plate: true, top: steel(), sleeve: steel(), long2: true, vest: tc(), open: 0.0001, skirt: tc(), pads: steel(), cape: true, len: 0.22, belt: '#3a2415' };
const BEARER = { hat: 'crown', beard: 1, hair: 'dark', top: mail(), sleeve: mail(), long2: true, vest: tc(), open: 0.0001, skirt: mail(), tabard: tc(), pads: gold(), cape: true, glove: '#4c3120', len: 0.22, pants: '#4b4038' };
// each people's own
const REAPER = { hat: 'turban', beard: 0.8, hair: 'dark', top: lin('#d9c79c'), sleeve: lin('#d9c79c'), long2: true, brace: '#5a3822', vest: tc(), open: 0.3, skirt: lin('#d9c79c'), trim: tc(), apron: tc(), pants: '#7a6242', boot: '#6b4327', len: 0.32, strap: true, pouch: 1 };
const HAWKER = { hat: 'cap', beard: 0.45, hair: 'dark', mantle: hide('#7a5533'), top: tc(), sleeve: tc(), long2: true, brace: '#5a3822', glove: '#6a4529', skirt: lin('#ded2b4'), trim: tc(), vest: hide('#5f4330'), open: 0.45, pants: '#4d4336', quiver: true, strap: true, cape: true, len: 0.28 };
const AXEMAN = { hat: 'helm', beard: 1.35, hair: 'red', top: mail(), sleeve: mail(), long2: true, glove: '#4c3120', vest: hide('#5f4330'), open: 0.25, mantle: mat('#8d8177', { rough: 0.95, map: ['thatch', 2, 1] }), skirt: tc(), trim: hide('#4a3020'), pads: steel(), pants: '#4b4038', boot: '#4c3323', len: 0.3, belt: '#3a2415' };
const HORSEBOW = { hat: 'turban', beard: 0.5, hair: 'dark', top: tc(), sleeve: cream(), long2: true, brace: '#5a3822', vest: hide('#7a5533'), open: 0.35, skirt: tc(), cape: true, quiver: true, strap: true, pants: '#6b573f', glove: '#5a3822', len: 0.2 };
const JAVELIN = { hat: 'band', beard: 0.35, hair: 'brown', top: cream(), sleeve: cream(), cuff: tc(), brace: '#6b4327', vest: tc(), open: 0.5, skirt: tc(), trim: cream(), pants: '#5b5a4c', boot: '#6b4a2f', len: 0.26, strap: true, pouch: 1 };
const FIREPOT = { hat: 'hood', beard: 0.6, hair: 'dark', mantle: tc(), top: lin('#4a3f38'), sleeve: lin('#4a3f38'), long2: true, glove: '#3a2519', bib: hide('#5a3622'), apron: hide('#5a3622'), skirt: lin('#4a3f38'), trim: tc(), pants: '#3d342d', boot: '#33241a', len: 0.3, pouch: 2 };
const MAUL = CHOP.map((q, i) => ({ ...q, p: [q.p[0], q.p[1] + (i === 2 ? 0.08 : 0.02), q.p[2]], lean: (q.lean ?? 0) * 1.15 }));
const axeman = (k) => (anim, f) => {
  if (anim === 'act') return person(k, { hip: 0.56, feet: WIDE, ...two(TOOL.greataxe(), MAUL[f]) });
  const w = anim === 'walk' ? stride(f, 0.165) : stand(); return person(k, { ...w, twist: (w.twist ?? 0) * 0.5, ...two(TOOL.greataxe(), { p: [-0.12, 0.13, 0.24], d: [-0.62, 0.78, 0.12], face: [0.3, 0.1, 1], lean: 0.03 }) });
};
const FOOT = { idle: 1, walk: 6, act: 5 }, WORK = { idle: 1, walk: 6, chop: 5, mine: 5, hoe: 5, build: 5, wood: 6, food: 6, gold: 6, stone: 6 };
const WAVE = [{ p: [-0.16, 0.12, 0.24], d: [-0.05, 1, 0.12] }, { p: [-0.18, 0.24, 0.22], d: [-0.1, 1, -0.05] }, { p: [-0.2, 0.34, 0.18], d: [-0.12, 1, -0.2] }, { p: [-0.12, 0.2, 0.3], d: [0, 0.9, 0.55], lean: 0.1 }, { p: [-0.14, 0.15, 0.27], d: [0, 1, 0.3], lean: 0.05 }].map((q) => ({ ...q, face: [0, 0, 1] }));

/** Every sprite set: { anim: frames } and a builder (anim, frame) -> Object3D facing +z */
export const UNIT = {
  worker0: { anims: WORK, make: worker(MAN, 'm') },
  worker1: { anims: WORK, make: worker(WOMAN, 'f') },
  sword: { anims: FOOT, make: soldier(SWORD, TOOL.sword, SHIELD.kite, { p: [-0.23, 0.08, 0.17], d: [-0.12, 0.9, 0.4] }, { p: [-0.23, 0.12, 0.14], d: [-0.15, 1, 0.15] }, SLASH) },
  spear: { anims: FOOT, make: soldier(SPEAR, TOOL.spear, SHIELD.round, { p: [-0.24, 0.16, 0.13], d: [-0.03, 1, 0.05], face: [0, 0, 1] }, { p: [-0.23, 0.16, 0.14], d: [-0.05, 0.93, 0.3], face: [0, -0.3, 1] }, STAB.map((q) => ({ ...q, face: [0, 1, 0] }))) },
  archer: { anims: FOOT, make: archer(ARCHER) },
  rider: { anims: FOOT, make: mounted(RIDER, { coat: '#8a5532', mane: '#2c1b13', blaze: true, socks: true }, TOOL.spear, SHIELD.round, { p: [-0.24, 0.12, 0.15], d: [-0.1, 0.9, 0.45], face: [0, -0.4, 1] }, STAB.map((q) => ({ ...q, d: [q.d[0], q.d[1] - 0.22, 1], face: [0, 1, 0], hip: undefined }))) },
  knight: { anims: FOOT, make: mounted(KNIGHT, { coat: '#d9d2c4', mane: '#efe8da', muzzle: '#9a8d80', drape: true }, TOOL.sword, SHIELD.kite, { p: [-0.24, 0.1, 0.18], d: [-0.1, 0.92, 0.38] }, SLASH.map((q) => ({ ...q, d: [q.d[0], q.d[1] - (q.lean > 0.1 ? 0.3 : 0), q.d[2]], hip: undefined }))) },
  bearer: { anims: FOOT, make: mounted(BEARER, { coat: '#39302f', mane: '#141010', muzzle: '#1c1615', drape: true }, TOOL.banner, null, { p: [-0.17, 0.12, 0.22], d: [-0.05, 1, 0.06], face: [0.5, 0, 0.8] }, WAVE.map((q) => ({ ...q, face: [0.5, 0, 0.8] }))) },
  reaper: { anims: FOOT, make: soldier(REAPER, TOOL.hook, TOOL.hook, { p: [-0.23, 0.08, 0.17], d: [-0.2, 0.9, 0.35], face: [0, -0.4, 1], left: [0.23, 0.07, 0.13], sh: [0.2, 0, 1] }, { p: [-0.23, 0.12, 0.14], d: [-0.2, 1, 0.15], face: [0, -0.2, 1], left: [0.23, 0.09, 0.13], sh: [0.2, 0, 1] }, SLASH.map((q, i) => ({ ...q, face: q.face ?? [0, -0.3, 1], left: [[0.2, 0.15, 0.2], [0.1, 0.16, 0.3], [0.05, 0.15, 0.32], [0.26, 0.24, 0.02], [0.24, 0.18, 0.1]][i], sh: [0.3, 0, 1] }))) },
  hawker: { anims: FOOT, make: withBird(archer(HAWKER)) },
  axeman: { anims: FOOT, make: axeman(AXEMAN) },
  horsebow: { anims: FOOT, make: horseArcher(HORSEBOW, { coat: '#c79a5e', mane: '#f0e2c2', socks: true, blaze: true }) },
  javelin: { anims: FOOT, make: thrower(JAVELIN, TOOL.javelin, SHIELD.river, { p: [-0.24, 0.16, 0.13], d: [-0.03, 1, 0.05], face: [0, 0, 1] }, { p: [-0.23, 0.16, 0.14], d: [-0.05, 0.9, 0.4], face: [0, -0.4, 1] }, THROW.map((q) => ({ ...q, face: [0, 1, 0] }))) },
  firepot: { anims: FOOT, make: thrower(FIREPOT, TOOL.ember, null, { p: [-0.12, 0.12, 0.27], d: [0, 1, 0], face: [0, 0, 1], left: [0.1, 0.1, 0.27] }, { p: [-0.12, 0.14, 0.27], d: [0, 1, 0.05], face: [0, 0, 1], left: [0.1, 0.12, 0.27] }, THROW.map((q, i) => ({ ...q, d: [0, 1, 0.1], face: [0, 0, 1], left: i < 3 ? [0.16, 0.26, 0.3] : [0.22, 0.05, 0.02] }))) },
  ram: { anims: { idle: 1, walk: 4, act: 5 }, make: (a, f) => { const g = grp(), roll = a === 'walk' ? (f / 4) * (PI / 3) : 0, off = a === 'act' ? [0, -0.16, -0.3, 0.32, 0.12][f] : 0; for (const s of [-1, 1]) for (const z of [-0.42, 0.42]) { const w = grp(rot(cyl(0.2, 0.2, 0.08, mat(C.woodDark), 0, 0, 0, 16), 0, 0, PI / 2), [0, 1, 2].map((i) => { const b = box(0.1, 0.34, 0.05, mat(C.wood), 0, -0.17, 0); const q = grp(b); q.rotation.x = (i * PI) / 3; return q; })); w.position.set(0.36 * s, 0.2, z); w.rotation.x = roll; g.add(w); }
    g.add(box(0.58, 0.08, 1.25, mat(C.wood, { map: ['plank', 1, 2] }), 0, 0.26, 0)); for (const s of [-1, 1]) for (const z of [-0.5, 0.5]) g.add(box(0.07, 0.5, 0.07, mat(C.woodDark), 0.25 * s, 0.3, z)); for (const s of [-1, 1]) { const r = box(0.5, 0.05, 1.42, mat('#8a5f38', { map: ['plank', 2, 1] }), 0.2 * s, 0, 0); r.position.y = 0.88; r.rotation.z = -0.72 * s; g.add(r); } g.add(box(0.1, 0.07, 1.46, team(), 0, 1.02, 0), ...[-1, 1].map((s) => { const q = grp(box(0.36, 0.02, 0.5, team(), 0, 0.03, 0)); q.position.set(0.2 * s, 0.88, 0); q.rotation.z = -0.72 * s; return q; }));
    const l = grp(rot(cyl(0.1, 0.1, 1.45, mat(C.woodLight), 0, -0.72, 0, 12), PI / 2), rot(cone(0.14, 0.3, mat('#7b848d', { metal: 0.5, rough: 0.35 }), 0, 0, 0, 12), PI / 2).translateY(0.7), rot(cyl(0.14, 0.14, 0.1, gold(), 0, 0, 0, 12), PI / 2).translateY(0.6)); l.position.set(0, 0.5, 0.15 + off); g.add(l); return g; } },
  catapult: { anims: { idle: 1, walk: 4, act: 5 }, make: (a, f) => { const g = grp(), roll = a === 'walk' ? (f / 4) * (PI / 3) : 0, ang = a === 'act' ? [-1.15, -1.3, -1.3, 0.35, -0.3][f] : -1.15; for (const s of [-1, 1]) { g.add(box(0.1, 0.12, 1.25, mat(C.wood), 0.27 * s, 0.2, 0)); for (const z of [-0.42, 0.42]) { const w = grp(rot(cyl(0.21, 0.21, 0.08, mat(C.woodDark), 0, 0, 0, 16), 0, 0, PI / 2), rot(cyl(0.07, 0.07, 0.1, gold(), 0, 0, 0, 10), 0, 0, PI / 2), box(0.1, 0.36, 0.05, mat(C.woodLight), 0, -0.18, 0)); w.position.set(0.38 * s, 0.21, z); w.rotation.x = roll; g.add(w); } const p = box(0.08, 0.62, 0.09, mat(C.wood), 0.27 * s, 0.3, 0.22); g.add(p, rot(box(0.06, 0.62, 0.06, mat(C.woodDark), 0, -0.31, 0), 0.85).translateX(0.27 * s).translateY(0.28).translateZ(0.1)); }
    g.add(box(0.64, 0.09, 0.09, team(), 0, 0.88, 0.22), box(0.5, 0.06, 0.4, team(), 0, 0.3, -0.42), rot(cyl(0.06, 0.06, 0.6, mat('#e6d6ae'), 0, -0.3, 0, 10), 0, 0, PI / 2).translateX(0.36)); const arm = grp(box(0.075, 1.0, 0.075, mat(C.woodLight), 0, 0, 0), ball(0.14, mat(C.woodDark), 0, 1.0, 0.02, 1, 0.6, 1)); if (a !== 'act' || f < 3) arm.add(ball(0.11, mat('#8f949c', { flat: true }), 0, 1.06, 0.06)); arm.position.set(0, 0.42, 0.12); arm.rotation.x = ang; g.add(arm); return g; } },
};
void [ball, cone, THREE, iron, star8, C];
