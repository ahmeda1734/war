// Buildings, nature and props. Origin = centre of the footprint; +x and +z are the two faces that show,
// the corner (+x, +z) is the one nearest the viewer.
import { C, arch, at, awning, ball, barrel, box, cap, cone, crate, cyl, door, drape, flag, frameWall, gable, grp, hip, log, mat, merlons, mesh, pot, reseed, ring, rnd, rock, rot, rr, team, tuft, windowP } from './kit.js';
import * as THREE from 'three';

const Q = Math.PI / 2;
const stone = (x = 1.5, y = 1, c = C.stone) => mat(c, { map: ['stone', x, y] });
const wood = (x = 1, y = 1, c = C.wood) => mat(c, { map: ['plank', x, y] });
const roof = (c = C.roof) => mat(c, { map: ['tile', 1, 1] });
const cloth = (n = 2) => team({ map: ['stripe', n, 1] });
const gold = () => mat(C.gold, { metal: 0.4, rough: 0.4 });
const iron = () => mat('#565b61', { metal: 0.4, rough: 0.45 });
/** Floors are painted by the ground shader, so buildings sit in the land instead of on a plate. */
const slab = () => grp();
const yard = () => grp();
const beam = (w, h, d, x, y, z, m = mat(C.woodDark)) => box(w, h, d, m, x, y, z);
const post = (h, x, z, y = 0.03, t = 0.09) => beam(t, h, t, x, y, z);
const stack = (x, z, r = 0.32, h = 0.55) => grp(box(r, h, r, stone(0.6, 0.6), x, 0, z), box(r * 1.22, 0.09, r * 1.22, mat(C.stoneDark), x, h, z), box(r * 0.6, 0.04, r * 0.6, mat('#1b1512'), x, h + 0.07, z));
const doorR = (w, h, x, y, z) => door(w, h, x, y, z, Q); // on a +x face
const winR = (x, y, z, s) => windowP(x, y, z, Q, s);
const fence = (len, x, z, ry = 0) => { const g = grp(), n = Math.max(1, Math.round(len / 0.45)); for (let i = 0; i <= n; i++) g.add(beam(0.06, 0.36, 0.06, -len / 2 + (i * len) / n, 0, 0)); g.add(beam(len, 0.045, 0.04, 0, 0.26, 0, mat(C.wood)), beam(len, 0.045, 0.04, 0, 0.13, 0, mat(C.wood))); return at(g, x, 0.02, z, ry); };
/** Open shed: posts under a gable roof whose ridge runs along x. */
const arcade = (len, dep, h, x, z, ry = 0, rh = 0.42, m = roof()) => { const g = grp(), n = Math.max(1, Math.round(len / 0.75)); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) g.add(post(h, -len / 2 + 0.08 + (i * (len - 0.16)) / n, s * (dep / 2 - 0.08))); g.add(beam(len, 0.08, 0.08, 0, h - 0.03, dep / 2 - 0.08), beam(len, 0.08, 0.08, 0, h - 0.03, -dep / 2 + 0.08), gable(len + 0.16, dep + 0.22, rh, m, 0, h, 0)); return at(g, x, 0, z, ry); };
const stair = (x, z, ry = 0) => at(grp(box(0.5, 0.07, 0.3, stone(0.5, 0.3), 0, 0, 0), box(0.5, 0.07, 0.17, stone(0.5, 0.3), 0, 0.07, -0.06)), x, 0.03, z, ry);
const dummy = (x, z) => grp(beam(0.05, 0.55, 0.05, x, 0.03, z), rot(beam(0.44, 0.045, 0.045, 0, 0, 0), 0, 0.78, 0).translateX(x * 0.7071 - z * 0.7071).translateY(0.42).translateZ(x * 0.7071 + z * 0.7071), ball(0.09, mat(C.hay), x, 0.66, z), cap(0.095, 0.14, mat(C.hay), x, 0.37, z));
const wheel = (x, y, z, r = 0.3, ry = 0) => at(grp(mesh(new THREE.TorusGeometry(r, 0.045, 8, 20), mat(C.woodDark)), ball(0.06, iron()), [0, 1, 2].map((i) => { const q = grp(box(r * 1.9, 0.045, 0.04, mat(C.wood), 0, -0.02, 0)); q.rotation.z = (i * Math.PI) / 3; return q; })), x, y, z, ry);
const butt = (x, z, ry = 0) => { const t = grp(rot(cyl(0.25, 0.25, 0.12, mat(C.hay, { map: ['thatch', 1, 1] }), 0, -0.06, 0, 24), Q), [[0.21, '#efe7d6'], [0.15, '#b8402f'], [0.09, '#efe7d6'], [0.045, '#b8402f']].map(([r, c], i) => rot(cyl(r, r, 0.012, mat(c), 0, 0.06 + i * 0.008, 0, 24), Q)), rot(cyl(0.011, 0.011, 0.28, mat(C.woodDark), 0.05, 0.05, -0.04, 6), Q)); t.rotation.x = -0.25; t.position.y = 0.4; return at(grp(t, beam(0.045, 0.55, 0.045, -0.17, 0, -0.1), beam(0.045, 0.55, 0.045, 0.17, 0, -0.1)), x, 0.03, z, ry); };

export const BUILD = {
  hall() {
    reseed(11);
    return grp(slab(3.9, 3.9), box(2.0, 0.72, 2.0, stone(2, 0.8), -0.42, 0.05, -0.42), frameWall(2.16, 0.78, 2.16, -0.42, 0.77, -0.42, { posts: 4 }), hip(2.62, 2.62, 0.95, roof(), -0.42, 1.58, -0.42),
      frameWall(0.62, 0.34, 0.62, -0.42, 2.26, -0.42, { posts: 1, brace: false }), hip(0.86, 0.86, 0.6, roof(C.roofRed), -0.42, 2.63, -0.42), flag(-0.42, 3.16, -0.42, 0.72, 1.05),
      arcade(2.5, 0.92, 0.66, -0.55, 1.32), arcade(2.5, 0.92, 0.66, 1.32, -0.55, Q),
      door(0.4, 0.58, -0.05, 0.05, 0.59), doorR(0.4, 0.58, 0.59, 0.05, -0.05), windowP(-0.95, 1.0, 0.7, 0, 0.17), windowP(-0.42, 1.0, 0.7, 0, 0.17), windowP(0.12, 1.0, 0.7, 0, 0.17), winR(0.7, 1.0, -0.95, 0.17), winR(0.7, 1.0, -0.42, 0.17), winR(0.7, 1.0, 0.12, 0.17),
      drape(0.3, 0.66, 0.42, 0.98, 0.7), drape(0.3, 0.66, 0.7, 0.98, 0.42, Q), stack(-1.3, -0.1, 0.3, 2.15),
      crate(-1.35, 1.32, 0.26, 0.05), crate(-1.05, 1.42, 0.22, 0.05, 0.6), barrel(-0.55, 1.4, 0.9, 0.05), pot(0.1, 1.42, 1), crate(1.32, -1.3, 0.26, 0.05), barrel(1.4, -0.85, 0.95, 0.05), barrel(1.25, -0.62, 0.8, 0.05), pot(1.42, -0.05, 1),
      // a well in the court
      cyl(0.27, 0.27, 0.26, stone(1.4, 0.3), 1.12, 0.05, 1.12, 18), cyl(0.2, 0.2, 0.02, mat('#2c5f86', { rough: 0.2 }), 1.12, 0.3, 1.12, 18), post(0.72, 0.88, 1.12, 0.05, 0.06), post(0.72, 1.36, 1.12, 0.05, 0.06), gable(0.66, 0.5, 0.24, roof(C.roofRed), 1.12, 0.76, 1.12),
      flag(1.78, 0.05, 1.05, 1.15, 0.9), flag(1.05, 0.05, 1.78, 1.15, 0.9), tuft(-1.82, 1.85), tuft(1.85, -1.85, '#7f9a45'), tuft(0.42, 0.95, '#6b8c3c', 0.8));
  },
  house(f = 0) {
    reseed(21 + f);
    const R = [C.roof, C.roofRed, C.roofDark][f];
    if (f === 1) return grp(yard(1.86), box(1.42, 0.2, 1.0, stone(1.2, 0.2), -0.05, 0.03, -0.25), frameWall(1.36, 0.5, 0.94, -0.05, 0.23, -0.25, { posts: 3 }), gable(1.62, 1.2, 0.62, roof(R), -0.05, 0.73, -0.25), door(0.27, 0.48, 0.12, 0.05, 0.25), windowP(-0.42, 0.4, 0.26, 0, 0.13), winR(0.67, 0.42, -0.25, 0.14), stack(-0.45, -0.42, 0.24, 1.5), awning(0.5, 0.3, 0.12, 0.62, 0.42, { posts: false, tilt: 0.5 }), fence(0.8, -0.45, 0.84), barrel(0.72, 0.32, 0.8, 0.03), tuft(-0.75, 0.5), tuft(0.6, 0.75), crate(0.45, 0.72, 0.2, 0.03));
    if (f === 2) return grp(yard(1.86), frameWall(1.02, 0.66, 1.02, -0.3, 0.03, -0.25, { posts: 2 }), frameWall(1.12, 0.42, 1.12, -0.3, 0.69, -0.25, { posts: 2, brace: false }), hip(1.4, 1.4, 0.66, roof(R), -0.3, 1.12, -0.25), door(0.26, 0.46, -0.3, 0.03, 0.27), windowP(-0.52, 0.8, 0.33, 0, 0.12), windowP(-0.08, 0.8, 0.33, 0, 0.12), winR(0.28, 0.8, -0.25, 0.12), winR(0.23, 0.3, -0.4, 0.12), arcade(0.95, 0.62, 0.42, 0.62, -0.25, Q, 0.26, roof(R)), log(0.6, 0.07, 0.62, 0.03, -0.45, Q), log(0.6, 0.07, 0.72, 0.03, -0.35, Q), drape(0.17, 0.36, -0.62, 0.22, 0.27), pot(-0.72, 0.55, 0.9), pot(0.1, 0.62, 0.8, '#b98a4b'), fence(0.7, 0.5, 0.84), tuft(-0.8, 0.8));
    return grp(yard(1.86), box(1.02, 0.18, 1.3, stone(1, 0.2), -0.28, 0.03, -0.14), frameWall(0.96, 0.52, 1.24, -0.28, 0.21, -0.14, { posts: 2 }), gable(1.5, 1.24, 0.64, roof(R), -0.28, 0.73, -0.14, Q), frameWall(0.62, 0.46, 0.66, 0.46, 0.03, -0.32, { posts: 1 }), gable(0.78, 0.86, 0.4, roof(R), 0.5, 0.49, -0.32), door(0.27, 0.46, -0.28, 0.05, 0.5), windowP(-0.28, 0.84, 0.5, 0, 0.12), winR(0.78, 0.25, -0.32, 0.13), winR(0.21, 0.42, 0.25, 0.12), stack(-0.5, -0.5, 0.24, 1.55), awning(0.46, 0.3, -0.28, 0.6, 0.66, { posts: false, tilt: 0.5 }), barrel(0.12, 0.55, 0.8, 0.03), barrel(0.3, 0.68, 0.7, 0.03), fence(0.75, 0.84, 0.42, Q), pot(-0.72, 0.7, 0.9), tuft(0.62, 0.78), tuft(-0.86, 0.2, '#7f9a45'));
  },
  store() {
    reseed(31);
    return grp(slab(1.86, 1.86, wood(1.4, 1.4, '#9b7147'), 0.05), arcade(1.62, 1.0, 0.72, -0.05, -0.35, 0, 0.5), box(1.5, 0.62, 0.05, wood(1.4, 0.7), -0.05, 0.05, -0.8), box(0.05, 0.62, 0.8, wood(0.8, 0.7), -0.8, 0.05, -0.38),
      [0, 1, 2].map((i) => log(0.72, 0.09, -0.48 , 0.05, 0.38 + i * 0.19)), [0, 1].map((i) => log(0.72, 0.09, -0.48, 0.2, 0.47 + i * 0.19)), log(0.72, 0.09, -0.48, 0.35, 0.57), crate(-0.4, -0.35, 0.3, 0.05), crate(-0.05, -0.5, 0.28, 0.05, -0.2), crate(-0.2, -0.42, 0.22, 0.34, 0.4), barrel(0.35, -0.45, 1, 0.05), barrel(0.55, -0.25, 0.9, 0.05),
      [...Array(7)].map(() => rock(0.075, gold(), 0.45 + rr(-0.13, 0.13), 0.1, 0.32 + rr(-0.12, 0.12))), [...Array(6)].map(() => rock(0.1, mat(C.stoneLight, { flat: true }), 0.5 + rr(-0.14, 0.14), 0.12, 0.7 + rr(-0.1, 0.1))), post(1.25, 0.8, 0.05, 0.05, 0.08), rot(beam(0.07, 0.07, 0.8, 0, 0, 0.2), 0.25, 0, 0).translateX(0.8).translateY(1.22), cyl(0.012, 0.012, 0.42, mat('#d8c79e'), 0.8, 0.7, 0.5, 6), flag(-0.82, 0.05, 0.86, 0.95, 0.75));
  },
  mill(f = 0) {
    reseed(41);
    const bl = grp(); for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2 + 0.35 + (f / 6) * (Math.PI / 2); const arm = grp(box(0.05, 1.05, 0.04, mat(C.woodDark), 0, 0, 0), i % 2 ? box(0.24, 0.78, 0.015, team({ map: ['cloth', 1, 1] }), 0.14, 0.22, 0) : box(0.24, 0.78, 0.015, mat(C.white, { map: ['cloth', 1, 1] }), 0.14, 0.22, 0), box(0.025, 0.8, 0.03, mat(C.wood), 0.26, 0.21, 0), [0, 1, 2, 3, 4].map((k) => box(0.26, 0.022, 0.035, mat(C.wood), 0.13, 0.24 + k * 0.18, 0.004))); arm.rotation.z = a; bl.add(arm); }
    bl.add(rot(cyl(0.09, 0.07, 0.14, iron(), 0, -0.02, 0, 12), Q)); bl.position.set(0.16, 1.42, 0.52); bl.rotation.y = 0.42;
    return grp(yard(1.86), cyl(0.62, 0.52, 0.75, stone(2.4, 0.8), -0.15, 0.03, -0.15, 20), cyl(0.52, 0.42, 0.72, mat(C.cream, { map: ['plaster', 2, 1] }), -0.15, 0.78, -0.15, 20), cyl(0.55, 0.55, 0.06, mat(C.woodDark), -0.15, 0.76, -0.15, 20), cyl(0.47, 0.47, 0.06, mat(C.woodDark), -0.15, 1.47, -0.15, 20), cone(0.6, 0.62, roof(C.roofRed), -0.15, 1.5, -0.15, 20), ball(0.05, gold(), -0.15, 2.14, -0.15),
      door(0.26, 0.44, -0.3, 0.03, 0.42, -0.25), windowP(0.27, 1.02, 0.12, 0.98, 0.11), windowP(-0.42, 1.02, 0.2, -0.5, 0.11), bl, [[0.62, 0.3], [0.72, 0.52], [0.5, 0.62]].map(([x, z]) => grp(ball(0.13, mat('#d9c398'), x, 0.14, z, 1, 1.05, 1), cyl(0.045, 0.03, 0.06, mat('#b89a62'), x, 0.25, z, 8))), at(grp(box(0.52, 0.18, 0.34, wood(0.5, 0.2), 0, 0.17, 0), wheel(0, 0.16, 0.2, 0.15), box(0.4, 0.03, 0.03, mat(C.woodDark), -0.42, 0.22, 0)), 0.55, 0.02, -0.55, 0.3), tuft(-0.8, 0.72, '#c9a645', 1.2), tuft(-0.65, 0.82, '#c9a645', 1.1), fence(0.7, -0.5, 0.86));
  },
  farm(f = 0) {
    reseed(51);
    const g = grp(box(2.9, 0.04, 2.9, mat('#8a6440', { map: ['soil', 1.6, 1.6] }), 0, 0, 0, 0.02));
    for (let r = 0; r < 9; r++) {
      const z = -1.26 + r * 0.315; g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.74, 10), mat('#7a5534', { map: ['soil', 0.4, 2] }), 0, 0.025, z).rotateZ(Q));
      const n = [13, 17, 22][f];
      for (let i = 0; i < n; i++) {
        const x = -1.3 + (i * 2.6) / (n - 1) + rr(-0.03, 0.03), h = [0.11, 0.2, 0.3][f] * rr(0.85, 1.15), col = [['#6f9a45', '#5f8a3a'], ['#64913a', '#7aa648'], ['#c9a03c', '#b98d2e']][f][i % 2];
        const p = f === 2 ? grp(cyl(0.016, 0.012, h, mat(col), 0, 0.1, 0, 5), ball(0.036, mat(i % 3 ? '#dcb751' : '#ecd07a'), 0.012, 0.12 + h, 0, 1, 1.9, 1)) : f === 1 ? grp([0, 1, 2].map((k) => ball(0.055, mat(k % 2 ? '#7aa648' : col), Math.cos(k * 2.1) * 0.045, 0.14 + (k === 2 ? 0.05 : 0), Math.sin(k * 2.1) * 0.045, 1, 0.8, 1))) : cone(0.045, h, mat(col), 0, 0.09, 0, 5);
        p.rotation.set(rr(-0.15, 0.15), 0, rr(-0.15, 0.15)); g.add(at(p, x, 0, z + rr(-0.02, 0.02)));
      }
    }
    for (const [x, z] of [[-1.42, -1.42], [1.42, -1.42], [-1.42, 1.42], [1.42, 1.42]]) g.add(beam(0.07, 0.34, 0.07, x, 0, z), ball(0.05, team(), x, 0.37, z));
    return g;
  },
  barracks() {
    reseed(61);
    const rack = grp(beam(0.8, 0.045, 0.045, 0, 0.36, 0), beam(0.045, 0.42, 0.045, -0.36, 0, 0), beam(0.045, 0.42, 0.045, 0.36, 0, 0), [0, 1, 2, 3].map((i) => { const s = grp(beam(0.025, 0.66, 0.025, 0, 0, 0, mat(C.wood)), cone(0.04, 0.13, mat(C.steel), 0, 0.66, 0, 6)); s.rotation.x = -0.22; s.position.set(-0.27 + i * 0.18, 0, 0.12); return s; }));
    return grp(yard(2.86), box(2.72, 0.42, 1.12, stone(2.4, 0.45), 0, 0.03, -0.82), frameWall(2.7, 0.55, 1.1, 0, 0.45, -0.82, { posts: 5 }), gable(2.94, 1.42, 0.66, roof(), 0, 1.0, -0.82), box(1.06, 0.42, 1.5, stone(1, 0.45), -0.84, 0.03, 0.4), frameWall(1.04, 0.55, 1.48, -0.84, 0.45, 0.4, { posts: 3 }), gable(1.86, 1.34, 0.62, roof(), -0.84, 1.0, 0.36, Q),
      door(0.34, 0.6, -0.84, 0.05, 1.17), windowP(-0.84, 1.12, 1.17, 0, 0.13), door(0.34, 0.6, 0.5, 0.05, -0.25), windowP(0.05, 0.6, -0.24, 0, 0.13), windowP(0.98, 0.6, -0.24, 0, 0.13), winR(1.37, 0.62, -0.82, 0.15), winR(-0.3, 0.6, 0.45, 0.13), winR(-0.3, 0.6, 0.85, 0.13), drape(0.26, 0.56, -1.2, 0.4, 1.17), drape(0.26, 0.56, -0.48, 0.4, 1.17), drape(0.28, 0.56, 1.37, 0.35, -1.18, Q), drape(0.28, 0.56, 1.37, 0.35, -0.46, Q),
      dummy(0.35, 0.65), dummy(0.9, 0.95), at(rack, 1.18, 0.03, 0.15, Q), flag(1.32, 0.03, 1.32, 1.55, 1.15), stack(-0.2, -1.05, 0.26, 1.95), barrel(0.05, 0.05, 0.9, 0.03), crate(0.05, 1.22, 0.26, 0.03), crate(0.32, 1.28, 0.2, 0.03, 0.7), tuft(-1.38, 1.38), tuft(1.38, 0.75, '#7f9a45'));
  },
  range() {
    reseed(71);
    return grp(slab(2.86, 2.86, mat('#a9a562', { map: ['soil', 1.4, 1.4] }), 0.035), box(2.5, 0.24, 1.0, stone(2.2, 0.25), 0.1, 0.03, -0.9), frameWall(2.46, 0.62, 0.96, 0.1, 0.27, -0.9, { posts: 5 }), gable(2.7, 1.3, 0.62, roof(C.roofDark), 0.1, 0.89, -0.9), door(0.34, 0.58, 0.55, 0.05, -0.4), windowP(0.05, 0.5, -0.41, 0, 0.14), windowP(1.02, 0.5, -0.41, 0, 0.14), winR(1.35, 0.5, -0.9, 0.15), drape(0.24, 0.52, -0.42, 0.34, -0.41), stack(0.75, -1.1, 0.24, 1.75),
      box(0.5, 0.045, 1.7, cloth(4), -1.1, 0.86, 0.5), [-0.28, 0.5, 1.28].map((z) => grp(post(0.86, -1.3, z), post(0.86, -0.9, z))), butt(-1.1, -0.05, Q), butt(-1.1, 0.5, Q), butt(-1.1, 1.05, Q), box(0.05, 0.02, 1.7, mat(C.white), 0.85, 0.035, 0.5), fence(1.7, 1.38, 0.5, Q), fence(2.0, 0.1, 1.38), [0, 1, 2].map((i) => { const b = mesh(new THREE.TorusGeometry(0.17, 0.016, 6, 14, Math.PI * 1.1), mat(C.wood), 1.3, 0.32, 0.05 + i * 0.24); b.rotation.set(0, Q, -Q - 0.15); return b; }),
      flag(1.32, 0.03, 1.32, 1.45, 1.05), barrel(1.0, 1.15, 0.9, 0.03), barrel(0.82, 1.2, 0.8, 0.03), tuft(0.1, 0.4), tuft(0.4, 0.9, '#7f9a45'), tuft(-0.4, 1.1));
  },
  stable() {
    reseed(81);
    const head = (z) => { const m = mat('#7d5232'); return at(grp(rot(cap(0.085, 0.26, m), 0.85), ball(0.08, m, 0, 0, 0.17, 0.9, 0.9, 1.6), cone(0.028, 0.08, m, -0.04, 0.13, -0.02, 6), cone(0.028, 0.08, m, 0.04, 0.13, -0.02, 6), box(0.03, 0.2, 0.1, mat('#33221a'), 0, 0.02, -0.11)), -0.2, 0.55, z, Q); };
    return grp(yard(2.86), box(1.1, 0.95, 2.66, wood(1.4, 1), -0.82, 0.03, 0), gable(2.86, 1.42, 0.7, roof(C.roof), -0.82, 0.96, 0, Q), [-0.85, 0, 0.85].map((z) => grp(arch(0.56, 0.78, mat(C.woodDark), -0.26, 0.03, z, Q), arch(0.44, 0.68, mat('#221812'), -0.23, 0.03, z, Q), box(0.05, 0.3, 0.46, wood(0.5, 0.3), -0.19, 0.03, z))), head(-0.85), head(0.85), [-1.3, -0.42, 0.42, 1.3].map((z) => beam(0.07, 0.95, 0.07, -0.25, 0.03, z)), door(0.4, 0.62, -0.82, 0.03, 1.34), drape(0.22, 0.44, -1.16, 0.42, 1.34), drape(0.22, 0.44, -0.48, 0.42, 1.34),
      fence(1.5, 0.6, 1.38), fence(2.5, 1.38, 0.1, Q), fence(1.5, 0.6, -1.36), ball(0.34, mat(C.hay, { map: ['thatch', 2, 2] }), 0.95, 0.1, -0.85, 1, 0.85, 1), ball(0.22, mat(C.hay, { map: ['thatch', 2, 2] }), 0.62, 0.08, -1.0, 1, 0.8, 1), box(0.26, 0.16, 0.7, wood(0.3, 0.6), 0.95, 0.03, 0.4), box(0.18, 0.02, 0.62, mat('#4b88ab', { rough: 0.15 }), 0.95, 0.18, 0.4), barrel(0.2, 1.15, 0.9, 0.03), crate(0.5, 1.12, 0.24, 0.03), flag(1.35, 0.03, 1.35, 1.4, 1.05), tuft(1.2, 0.95));
  },
  smithy() {
    reseed(91);
    return grp(slab(2.86, 2.86, stone(1.6, 1.6, '#aa9f8c'), 0.05), box(1.72, 0.92, 1.72, stone(1.7, 0.9), -0.45, 0.05, -0.45), hip(2.08, 2.08, 0.9, roof(C.roofDark), -0.45, 0.98, -0.45), box(0.6, 2.05, 0.6, stone(0.7, 2), 0.72, 0.05, -1.0), box(0.74, 0.12, 0.74, mat(C.stoneDark), 0.72, 2.08, -1.0), box(0.4, 0.05, 0.4, mat('#1d1513', { glow: '#ff6a24', gi: 0.6 }), 0.72, 2.18, -1.0), door(0.34, 0.6, -0.72, 0.05, 0.42), windowP(-0.2, 0.42, 0.42, 0, 0.14), windowP(-1.12, 0.42, 0.42, 0, 0.14), drape(0.22, 0.46, -0.45, 0.36, 0.42),
      arcade(1.5, 0.9, 0.78, 0.92, 0.0, Q, 0.34, roof(C.roofRed)), box(0.5, 0.42, 0.5, stone(0.6, 0.5), 0.72, 0.05, -0.42), box(0.34, 0.03, 0.34, mat('#ffb347', { glow: '#ff7a1c', gi: 1.5 }), 0.72, 0.47, -0.42), cyl(0.13, 0.15, 0.24, mat(C.wood), 0.95, 0.05, 0.28, 12), box(0.18, 0.1, 0.38, iron(), 0.95, 0.29, 0.28, 0.02), box(0.05, 0.022, 0.24, mat('#ff8a3c', { glow: '#ff5a1c', gi: 1.3 }), 0.95, 0.39, 0.28), box(0.3, 0.2, 0.42, wood(0.4, 0.3), 0.4, 0.05, 1.1), [...Array(7)].map(() => rock(0.06, mat('#2c2a2c', { flat: true }), 0.4 + rr(-0.09, 0.09), 0.28, 1.1 + rr(-0.13, 0.13))), [0, 1, 2].map((i) => { const s = box(0.03, 0.56, 0.05, mat(C.steel, { metal: 0.4, rough: 0.35 }), -1.0 + i * 0.13, 0.05, 0.55); s.rotation.x = -0.3; return s; }), barrel(1.22, 1.15, 1, 0.05), barrel(0.98, 1.25, 0.85, 0.05), flag(-1.3, 0.05, 1.3, 1.4, 1), crate(-0.6, 1.15, 0.26, 0.05));
  },
  market() {
    reseed(97);
    // round goods heaped in a tray
    const heap = (x, z, y, c, n = 9, r = 0.055) => [...Array(n)].map((_, i) => ball(r, mat(c[i % c.length]), x + ((i % 3) - 1) * r * 1.75 + rr(-0.01, 0.01), y + (i > 5 ? r * 1.5 : r * 0.7), z + (((i / 3) | 0) % 3 - 1) * r * 1.6 + (i > 5 ? r * 1.3 : 0)));
    const stall = (x, z, ry, a, b) => at(grp(box(1.0, 0.36, 0.42, wood(1, 0.4, '#a9794a'), 0, 0.03, 0), box(1.08, 0.04, 0.5, wood(1, 0.4), 0, 0.39, 0), [-0.52, 0.52].map((q) => [post(1.08, q, -0.24, 0.03, 0.055), post(0.92, q, 0.34, 0.03, 0.055)]), awning(1.2, 0.78, 0, 0.98, 0.05, { posts: false, tilt: 0.24 }), a.map((c, i) => heap(-0.32 + i * 0.32, 0.02, 0.43, c)), b), x, 0, z, ry);
    return grp(slab(2.86, 2.86),
      // the weigh house behind
      box(1.5, 0.2, 1.0, stone(1.2, 0.2), -0.55, 0.03, -0.8), frameWall(1.42, 0.62, 0.92, -0.55, 0.23, -0.8, { posts: 3 }), gable(1.72, 1.26, 0.62, roof(C.roofRed), -0.55, 0.85, -0.8), door(0.3, 0.52, -0.55, 0.05, -0.3), windowP(-1.0, 0.5, -0.33, 0, 0.13), windowP(-0.1, 0.5, -0.33, 0, 0.13), winR(0.17, 0.5, -0.8, 0.13),
      stall(-0.72, 0.72, 0, [['#c8442e', '#d8573a'], ['#e3a02c', '#efb84a'], ['#7f9f3e', '#93b34e']], [drape(0.24, 0.3, 0, 0.08, 0.23)]),
      stall(0.82, -0.28, Q, [['#b86a3c', '#c97c4c'], ['#efe2c0', '#e2d2a8'], ['#8a3f5c', '#9d5070']], [drape(0.24, 0.3, 0, 0.08, 0.23)]),
      // the scales, sign of an honest trade
      post(1.1, 0.72, 0.86, 0.03, 0.06), box(0.62, 0.035, 0.035, gold(), 0.72, 1.08, 0.86), ball(0.05, gold(), 0.72, 1.16, 0.86), [-0.28, 0.28].map((q, i) => grp(cyl(0.006, 0.006, 0.36, mat('#d8c79e'), 0.72 + q, 0.72 - i * 0.05, 0.86, 5), cyl(0.05, 0.13, 0.05, gold(), 0.72 + q, 0.68 - i * 0.05, 0.86, 16), ball(0.06, i ? gold() : mat('#d9c398'), 0.72 + q, 0.75 - i * 0.05, 0.86, 1.1, 0.7, 1.1))),
      // carpets, jars and sacks
      box(0.7, 0.025, 0.46, cloth(3), 0.05, 0.03, 1.22), [[-0.12, 1.2], [0.08, 1.28], [0.24, 1.16]].map(([x, z], i) => pot(x, z, 0.85, ['#b8683c', '#4f7f8c', '#b98a4b'][i])), [[-1.28, 0.05], [-1.1, 0.12], [-1.24, 0.26]].map(([x, z]) => grp(ball(0.13, mat('#d9c398'), x, 0.14, z, 1, 1.05, 1), cyl(0.045, 0.03, 0.06, mat('#b89a62'), x, 0.25, z, 8))), crate(1.22, 0.62, 0.26, 0.03), crate(1.2, 0.95, 0.22, 0.03, 0.5), barrel(0.42, -1.12, 0.95, 0.03), barrel(0.62, -1.22, 0.85, 0.03), rot(cyl(0.06, 0.06, 0.5, cloth(1), 0, 0, 0, 10), 0, 0, Q).translateX(0.1).translateY(-0.45), flag(-1.34, 0.05, 1.32, 1.35, 0.95), tuft(1.3, -1.3), tuft(-1.32, -0.1, '#7f9a45'));
  },
  tower() {
    reseed(101);
    return grp(cyl(0.86, 0.8, 0.16, stone(3, 0.2), 0, 0, 0, 24), cyl(0.7, 0.56, 1.75, stone(3, 1.7), 0, 0.14, 0, 24), cyl(0.58, 0.72, 0.18, mat(C.stoneDark), 0, 1.88, 0, 24), cyl(0.72, 0.72, 0.2, stone(3, 0.25), 0, 2.05, 0, 24), ring(0.64, 2.24, mat(C.stoneLight), 11, 0.17), [0, 1, 2, 3].map((i) => beam(0.07, 0.62, 0.07, Math.cos(i * 1.57 + 0.78) * 0.44, 2.2, Math.sin(i * 1.57 + 0.78) * 0.44)), cone(0.86, 0.78, roof(), 0, 2.74, 0, 22), ball(0.05, gold(), 0, 3.54, 0), flag(0, 3.46, 0, 0.62, 0.9), door(0.3, 0.52, 0.34, 0.14, 0.52, 0.58), windowP(-0.18, 1.1, 0.62, -0.28, 0.11), windowP(0.62, 1.32, 0.16, 1.32, 0.11), drape(0.26, 0.62, 0.42, 1.1, 0.44, 0.78), tuft(-0.72, 0.55), tuft(0.85, -0.3, '#7f9a45'), rock(0.1, mat(C.stoneLight, { flat: true }), 0.2, 0.08, 0.9));
  },
  workshop() {
    reseed(111);
    return grp(slab(2.86, 2.86, wood(2, 2, '#a07a50'), 0.05), box(2.6, 0.9, 0.1, wood(2.4, 1), 0, 0.05, -1.3), box(0.1, 0.9, 1.5, wood(1.4, 1), -1.28, 0.05, -0.6), [-1.26, -0.42, 0.42, 1.26].map((x) => post(1.0, x, 0.14, 0.05, 0.12)), [-0.6].map((z) => post(1.0, 1.26, z, 0.05, 0.12)), gable(2.9, 1.92, 0.88, roof(C.roof), 0, 1.03, -0.6), drape(0.3, 0.6, 1.42, 0.95, -0.6, Q),
      at(grp(box(0.1, 0.12, 1.0, mat(C.woodLight), -0.24, 0.2, 0), box(0.1, 0.12, 1.0, mat(C.woodLight), 0.24, 0.2, 0), wheel(-0.33, 0.21, 0.32, 0.18, Q), wheel(0.33, 0.21, 0.32, 0.18, Q), wheel(0.33, 0.21, -0.32, 0.18, Q), rot(beam(0.07, 0.95, 0.07, 0, 0, 0, mat(C.woodLight)), -0.7).translateY(0.2), beam(0.62, 0.08, 0.08, 0, 0.62, 0.1), beam(0.07, 0.5, 0.07, -0.24, 0.25, 0.1), beam(0.07, 0.5, 0.07, 0.24, 0.25, 0.1)), 0.75, 0.05, 0.85, 0.5),
      wheel(-0.5, 0.36, 0.32, 0.3, 0.25), wheel(-0.2, 0.36, 0.42, 0.3, 0.1), log(0.95, 0.09, -0.72, 0.05, 1.25), log(0.95, 0.09, -0.7, 0.05, 1.05), log(0.95, 0.09, -0.71, 0.21, 1.15), box(0.9, 0.34, 0.4, wood(1, 0.4), 0.1, 0.05, -0.3), box(0.5, 0.02, 0.26, mat(C.white), 0.1, 0.39, -0.3), [...Array(4)].map((_, i) => ball(0.1, mat(C.stoneDark, { flat: true }), 0.05 + (i % 2) * 0.19, 0.14 + (i > 2 ? 0.14 : 0), 1.08 + (i > 1 ? 0.18 : 0))), flag(-1.32, 0.05, 1.32, 1.45, 1), barrel(-1.12, 0.5, 0.95, 0.05), crate(0.95, -0.2, 0.28, 0.05));
  },
  castle() {
    reseed(121);
    const tw = (x, z, h = 2.15) => grp(box(1.06, 0.3, 1.06, stone(1, 0.3, C.stoneDark), x, 0, z), box(0.94, h, 0.94, stone(1, h), x, 0.05, z), box(1.06, 0.14, 1.06, mat(C.stoneDark), x, h, z), box(1.06, 0.12, 1.06, stone(1, 0.15), x, h + 0.13, z), at(merlons(1.08, 1.08, h + 0.25, mat(C.stoneLight), 0.17, 0.3), x, 0, z), windowP(x, h * 0.6, z + 0.48, 0, 0.11), winR(x + 0.48, h * 0.6, z, 0.11), box(0.97, 0.05, 0.97, team(), x, h * 0.83, z));
    const wl = (x, z, w, d) => grp(box(w, 1.42, d, stone(Math.max(w, d) * 0.9, 1.4), x, 0.05, z), box(w + 0.05, 0.09, d + 0.05, mat(C.stoneDark), x, 1.44, z), at(merlons(w + 0.04, d + 0.04, 1.52, mat(C.stoneLight), 0.16, 0.3), x, 0, z));
    return grp(slab(3.9, 3.9, stone(2, 2, '#b5a688'), 0.05), wl(0, -1.4, 2.2, 0.5), wl(-1.4, 0, 0.5, 2.2), wl(0, 1.4, 2.2, 0.5), wl(1.4, 0, 0.5, 2.2), tw(-1.42, -1.42, 2.35), tw(1.42, -1.42), tw(-1.42, 1.42), tw(1.42, 1.42, 1.95),
      box(1.35, 2.2, 1.35, stone(1.3, 2.2), -0.25, 0.05, -0.25), box(1.46, 0.12, 1.46, mat(C.stoneDark), -0.25, 2.2, -0.25), at(merlons(1.48, 1.48, 2.32, mat(C.stoneLight), 0.17, 0.3), -0.25, 0, -0.25), box(0.5, 0.42, 0.5, stone(0.5, 0.4), -0.45, 2.3, -0.45), hip(0.72, 0.72, 0.5, roof(), -0.45, 2.75, -0.45), flag(-0.45, 3.2, -0.45, 0.8, 1.2), windowP(-0.45, 1.75, 0.43, 0, 0.12), windowP(0.0, 1.75, 0.43, 0, 0.12), winR(0.43, 1.75, -0.45, 0.12), winR(0.43, 1.75, 0.0, 0.12),
      box(1.0, 1.6, 0.72, stone(1, 1.6), 0, 0.05, 1.46), at(merlons(1.02, 0.74, 1.65, mat(C.stoneLight), 0.15, 0.27), 0, 0, 1.46), arch(0.72, 1.0, mat(C.stoneDark), 0, 0.05, 1.8), arch(0.56, 0.86, mat('#3a2618', { map: ['plank', 2.5, 2.5] }), 0, 0.05, 1.83), [0, 1, 2].map((i) => box(0.5, 0.03, 0.02, iron(), 0, 0.2 + i * 0.2, 1.885)), drape(0.32, 0.72, 1.655, 0.55, -0.45, Q), drape(0.32, 0.72, 1.655, 0.55, 0.45, Q), drape(0.24, 0.5, -0.72, 0.65, 1.655), drape(0.24, 0.5, 0.72, 0.65, 1.655), flag(-1.42, 2.45, 1.42, 0.62, 0.8), flag(1.42, 2.4, -1.42, 0.62, 0.8), tuft(-0.75, 1.9), tuft(1.9, 0.75), tuft(1.92, 1.2, '#7f9a45'));
  },
  beacon() {
    reseed(131);
    const st = stone(1.5, 0.6, '#b9b09c');
    return grp(cyl(0.96, 0.92, 0.14, st, 0, 0, 0, 26), cyl(0.74, 0.7, 0.16, st, 0, 0.14, 0, 26), cyl(0.4, 0.28, 0.95, st, 0, 0.3, 0, 8), cyl(0.34, 0.34, 0.09, mat(C.stoneDark), 0, 1.22, 0, 16), cyl(0.2, 0.42, 0.26, iron(), 0, 1.3, 0, 18), cyl(0.44, 0.44, 0.05, gold(), 0, 1.54, 0, 18), cyl(0.37, 0.37, 0.03, mat('#2c211b'), 0, 1.55, 0, 18), [0, 1, 2, 3, 4].map((i) => log(0.56, 0.055, Math.cos(i * 1.3) * 0.08, 1.58 + i * 0.045, Math.sin(i * 1.3) * 0.08, i * 1.25)), [0, 1, 2, 3].map((i) => { const a = i * Q + Q / 2, x = Math.cos(a) * 0.76, z = Math.sin(a) * 0.76; return grp(box(0.17, 0.5, 0.17, st, x, 0.14, z), box(0.22, 0.05, 0.22, mat(C.stoneDark), x, 0.62, z), ball(0.085, team(), x, 0.74, z)); }), drape(0.24, 0.56, 0.21, 0.55, 0.21, 0.785));
  },
  // f: 0 runs along x, 1 along z, 2 a post
  wall(f = 0) {
    reseed(141 + f);
    if (f === 2) return grp(box(0.98, 0.2, 0.98, stone(1, 0.2, C.stoneDark)), box(0.9, 1.35, 0.9, stone(0.9, 1.3), 0, 0, 0), box(1.0, 0.12, 1.0, mat(C.stoneDark), 0, 1.33, 0), at(merlons(1.0, 1.0, 1.45, mat(C.stoneLight), 0.17, 0.4), 0, 0, 0), windowP(0, 0.75, 0.45, 0, 0.1), winR(0.45, 0.75, 0, 0.1), box(0.93, 0.05, 0.93, team(), 0, 1.14, 0));
    const g = grp(box(1.0, 0.95, 0.56, stone(1, 0.9), 0, 0, 0), box(1.0, 0.09, 0.66, mat(C.stoneDark), 0, 0.93, 0), [-0.33, 0, 0.33].map((x) => [-0.26, 0.26].map((z) => box(0.18, 0.2, 0.12, mat(C.stoneLight), x, 1.02, z)))); g.rotation.y = f ? Q : 0; return g;
  },
  fence(f = 0) {
    reseed(151 + f);
    const pale = (x, z, h, r = 0.085) => grp(cyl(r, r, h, mat(rnd() > 0.5 ? C.wood : '#7c5636'), x, 0, z, 8), cone(r, 0.17, mat(C.woodLight), x, h, z, 8));
    if (f === 2) return grp([[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]].map(([x, z]) => pale(x, z, 1.05 + rr(-0.05, 0.05), 0.13)), box(0.6, 0.09, 0.6, mat(C.woodDark), 0, 0.72, 0), ball(0.07, team(), 0, 1.24, 0));
    const g = grp([...Array(6)].map((_, i) => pale(-0.42 + i * 0.168, 0, 0.82 + rr(-0.06, 0.06))), beam(1.0, 0.07, 0.05, 0, 0.55, 0.1), beam(1.0, 0.07, 0.05, 0, 0.22, 0.1), beam(1.0, 0.07, 0.05, 0, 0.55, -0.1)); g.rotation.y = f ? Q : 0; return g;
  },
  gate(f = 0) { // wide enough for the two tiles soldiers walk through; the opening stays transparent
    reseed(161);
    const t = (x) => grp(box(0.52, 1.75, 0.98, stone(0.6, 1.7), x, 0, 0), box(0.6, 0.12, 1.08, mat(C.stoneDark), x, 1.73, 0), at(merlons(0.6, 1.08, 1.85, mat(C.stoneLight), 0.16, 0.28), x, 0, 0), windowP(x, 1.15, 0.49, 0, 0.09), windowP(x, 1.15, -0.49, Math.PI, 0.09), box(0.55, 0.05, 1.01, team(), x, 1.5, 0));
    const g = grp(t(-0.86), t(0.86), box(1.24, 0.46, 0.6, stone(1.2, 0.45), 0, 1.22, 0), box(1.24, 0.09, 0.7, mat(C.stoneDark), 0, 1.66, 0), at(merlons(1.24, 0.7, 1.74, mat(C.stoneLight), 0.15, 0.27), 0, 0, 0), [-1, 1].map((s) => [-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].map((x) => box(0.035, 0.26, 0.035, iron(), x, 0.98, s * 0.24))), [-1, 1].map((s) => box(1.2, 0.035, 0.035, iron(), 0, 1.08, s * 0.24)), drape(0.34, 0.42, 0, 1.2, 0.31), flag(-0.86, 1.75, 0, 0.75, 0.75), flag(0.86, 1.75, 0, 0.75, 0.75)); g.rotation.y = f ? Q : 0; return g;
  },
};
/** Bridge parts, one tile each. The deck lies a little above the water. */
export const BRIDGE = {
  deck: () => { reseed(171); return box(1.06, 0.225, 1.06, stone(0.85, 0.85, '#b8ac96'), 0, 0, 0); },
  // the side towards the viewer: a parapet over an arch whose feet stand in the river; over land the arch is left out
  ...Object.fromEntries([['z', 0, 1, 1], ['zs', 0, 1, 0], ['n', 0, -1, 0], ['x', Q, 1, 1], ['xs', Q, 1, 0], ['w', Q, -1, 0]].map(([k, ry, s, deep]) => [k, () => {
    reseed(173);
    const g = grp(box(1.0, 0.34, 0.16, stone(1, 0.35), 0, 0.14, s * 0.45), box(1.02, 0.08, 0.24, mat(C.stoneLight), 0, 0.48, s * 0.45), s > 0 ? box(1.0, 0.24, 0.1, stone(1, 0.24), 0, -0.02, 0.49) : null, s > 0 ? box(1.02, 0.05, 0.14, mat(C.stoneDark), 0, 0.17, 0.51) : null);
    if (deep) {
      const sh = new THREE.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(-0.5, -0.62); sh.lineTo(-0.37, -0.62); sh.lineTo(-0.37, -0.36); sh.quadraticCurveTo(-0.36, -0.04, 0, -0.04); sh.quadraticCurveTo(0.36, -0.04, 0.37, -0.36); sh.lineTo(0.37, -0.62); sh.lineTo(0.5, -0.62); sh.lineTo(0.5, 0);
      const o = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false, curveSegments: 12 }), stone(1.6, 1.6), 0, 0, 0.44), v = mesh(new THREE.PlaneGeometry(0.9, 0.6), mat('#22333f'), 0, -0.3, 0.3);
      g.add(o, v, box(0.2, 0.5, 0.2, stone(0.4, 0.5), -0.5, -0.62, 0.52), box(0.24, 0.06, 0.24, mat(C.stoneLight), -0.5, -0.13, 0.52));
    }
    g.rotation.y = ry; return g;
  }])),
};

/** Building site shown under construction, and the rubble left behind. */
export const site = (w) => () => { reseed(w * 17); const a = w / 2 - 0.12, g = grp(); for (const [x, z] of [[-a, -a], [a, -a], [-a, a], [a, a]]) g.add(beam(0.07, 0.75, 0.07, x, 0, z, mat(C.woodLight))); g.add(beam(2 * a, 0.05, 0.05, 0, 0.6, -a, mat(C.woodLight)), beam(0.05, 0.05, 2 * a, -a, 0.6, 0, mat(C.woodLight)), beam(0.05, 0.05, 2 * a, a, 0.42, 0, mat(C.woodLight))); for (let i = 0; i < w * 3; i++) g.add(rock(rr(0.06, 0.12), mat(C.stone, { flat: true }), rr(-a, a) * 0.8, 0.08, rr(-a, a) * 0.8)); for (let i = 0; i < w - 1; i++) g.add(log(0.7, 0.07, rr(-a, a) * 0.6, 0.04, rr(-a, a) * 0.7, rr(-0.4, 0.4))); g.add(crate(a * 0.55, a * 0.6, 0.26, 0.04)); return g; };
/** Poles, planks and a ladder around walls that have reached height h. */
export function scaffold(w, h) {
  const a = w / 2 - 0.02, g = grp(), P = mat('#a9793f', { map: ['plank', 0.4, 1] }), pole = (x, z) => g.add(cyl(0.032, 0.026, h + rr(0.28, 0.5), P, x, 0, z, 7)), n = Math.max(1, Math.round(w / 1.3));
  for (let i = 0; i <= n; i++) { const t = -a + (2 * a * i) / n; pole(t, a); pole(a, t); if (i < n) { pole(t, a - 0.26); pole(a - 0.26, t); } }
  for (const y of h > 0.9 ? [h * 0.45, h * 0.92] : [h * 0.85]) {
    g.add(box(2 * a, 0.035, 0.24, P, 0, y, a - 0.13), box(0.24, 0.035, 2 * a, P, a - 0.13, y, 0), box(2 * a + 0.16, 0.035, 0.035, P, 0, y + 0.2, a), box(0.035, 0.035, 2 * a + 0.16, P, a, y + 0.2, 0));
  }
  const l = h * 1.12 + 0.2, L = grp(box(0.03, l, 0.03, P, -0.085, 0, 0), box(0.03, l, 0.03, P, 0.085, 0, 0)); for (let y = 0.12; y < l - 0.05; y += 0.13) L.add(box(0.18, 0.025, 0.025, P, 0, y, 0)); L.position.set(-a * 0.45, 0, a + 0.24); L.rotation.x = -0.24; g.add(L);
  g.traverse((q) => { q.userData.whole = true; }); return g;
}
export const rubble = (w) => () => { reseed(w * 29); const g = grp(); for (let i = 0; i < w * w * 5; i++) { const r = Math.sqrt(rnd()) * w * 0.44, t = rnd() * 6.3; g.add(rock(rr(0.07, 0.2), mat(rnd() > 0.45 ? C.mudDark : C.stoneDark, { flat: true }), Math.cos(t) * r, rr(0.02, 0.12), Math.sin(t) * r)); } for (let i = 0; i < w * 2; i++) { const b = beam(rr(0.4, 0.9), 0.07, 0.08, rr(-1, 1) * w * 0.3, 0.12, rr(-1, 1) * w * 0.3, mat('#3d2a20')); b.rotation.set(rr(-0.3, 0.3), rnd() * 6, rr(-0.3, 0.3)); g.add(b); } return g; };

// ------------------------------------------------------------------ nature
const leafM = (c) => mat(c, { map: ['leaf', 1.6, 1.1] });
/** Round crowns built of clumps: light on the sunny side, dark below. */
function broadleaf(seed, cols, k = 1) {
  reseed(seed); const g = grp(), h = rr(0.34, 0.44) * k, R = rr(0.4, 0.47) * k; g.add(cyl(0.1 * k, 0.065 * k, h + 0.1, mat('#6a4a31'), 0, 0, 0, 8), rot(cyl(0.04, 0.025, 0.3 * k, mat('#6a4a31'), 0, 0, 0, 6), 0, 0, -0.7).translateY(h * 0.5));
  g.add(ball(R, leafM(cols[0]), 0, h + R * 0.72, 0, 1, 0.84, 1));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.28 + rr(-0.25, 0.25), r = R * rr(0.6, 0.78); g.add(ball(R * rr(0.44, 0.58), leafM(cols[i % 2]), Math.cos(a) * r, h + R * rr(0.38, 0.72), Math.sin(a) * r, 1, 0.86, 1)); }
  for (let i = 0; i < 5; i++) { const a = 1.9 + rr(-1.6, 1.6); g.add(ball(R * rr(0.36, 0.48), leafM(cols[2]), Math.cos(a) * R * 0.45, h + R * rr(1.1, 1.35), Math.sin(a) * R * 0.45, 1, 0.82, 1)); }
  return g;
}
function pine(seed) { reseed(seed); const g = grp(cyl(0.085, 0.06, 0.4, mat('#5f432c'), 0, 0, 0, 8)), k = rr(0.95, 1.15), cs = ['#33593a', '#3d6843', '#4a7a4e', '#5b8c5b']; for (let i = 0; i < 4; i++) { const n = 9, r = (0.46 - i * 0.1) * k, y = 0.24 + i * 0.27 * k; const geo = new THREE.ConeGeometry(r, 0.46 * k, n * 2, 1), p = geo.attributes.position; for (let q = 0; q < p.count; q++) if (p.getY(q) < 0) { const a = Math.atan2(p.getZ(q), p.getX(q)), f = Math.round((a / 6.2832) * n * 2) % 2 ? 0.74 : 1.06; p.setX(q, p.getX(q) * f); p.setZ(q, p.getZ(q) * f); p.setY(q, p.getY(q) - (f > 1 ? 0.05 : -0.03)); } geo.computeVertexNormals(); const c = mesh(geo, leafM(cs[i]), 0, y + 0.23 * k, 0); c.rotation.y = rnd() * 3; g.add(c); } return g; }
function dead(seed) { reseed(seed); const m = mat('#77604a'), g = grp(cyl(0.09, 0.05, 0.8, m, 0, 0, 0, 7)); for (let i = 0; i < 7; i++) { const b = grp(cyl(0.03, 0.012, rr(0.35, 0.55), m, 0, 0, 0, 5)); b.position.y = rr(0.35, 0.78); b.rotation.set(0, rnd() * 6.28, rr(0.6, 1.1)); g.add(b); } return g; }
const ore = (c, sd, glow) => () => { reseed(sd); const g = grp(); for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, r = i ? rr(0.14, 0.3) : 0; g.add(rock(i ? rr(0.13, 0.21) : 0.29, mat(glow ? '#94836b' : i % 2 ? c : C.stoneLight, { flat: true }), Math.cos(a) * r, i ? 0.09 : 0.17, Math.sin(a) * r)); } if (glow) for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, r = rr(0.05, 0.36); g.add(rock(rr(0.06, 0.12), mat(c, { flat: true, metal: 0.2, rough: 0.4, glow: '#6a4200', gi: 0.3 }), Math.cos(a) * r, rr(0.12, 0.4) * (1 - r) + 0.1, Math.sin(a) * r)); } for (let i = 0; i < 5; i++) { const a = rnd() * 6.28; g.add(rock(rr(0.03, 0.06), mat(glow ? c : C.stoneLight, { flat: true }), Math.cos(a) * 0.43, 0.03, Math.sin(a) * 0.43)); } return g; };
const berries = (sd) => () => { reseed(sd); const g = grp(); for (let i = 0; i < 7; i++) { const a = rnd() * 6.28, r = i ? rr(0.12, 0.26) : 0; g.add(ball(rr(0.16, 0.23), leafM(i % 2 ? '#4f7a38' : '#63913f'), Math.cos(a) * r, 0.17 + (i ? 0 : 0.09), Math.sin(a) * r, 1, 0.88, 1)); } for (let i = 0; i < 24; i++) { const a = rr(-0.9, 2.5), r = rr(0.05, 0.4); g.add(ball(0.042, mat(i % 3 ? '#c2303f' : '#e0586a', { rough: 0.35 }), Math.cos(a) * r, 0.46 - r * 0.66 + rr(0, 0.04), Math.sin(a) * r)); } return g; };
/** Rocky bank: slabs leaning against the slope. */
const cliff = (sd) => () => { reseed(sd); const g = grp(); for (let i = 0; i < 7; i++) { const x = -0.55 + i * 0.18 + rr(-0.04, 0.04), h = rr(0.46, 0.8), b = rock(0.2, mat(['#9a8266', '#8a7359', '#aa9274'][i % 3], { flat: true }), x, h * 0.42, rr(-0.09, 0.09), 0.26); b.scale.set(0.85, h * 2.6, 0.8); b.rotation.y = rnd() * 6; g.add(b); } for (let i = 0; i < 4; i++) g.add(rock(rr(0.06, 0.12), mat('#a08a6c', { flat: true }), rr(-0.5, 0.5), 0.05, rr(0.15, 0.3))); return at(g, 0, 0, 0, Math.PI / 4 + rr(-0.35, 0.35)); };

export const NATURE = {
  tree0: () => broadleaf(3, ['#4c6b2e', '#5d8037', '#7d9e48']), tree1: () => broadleaf(19, ['#456530', '#557a37', '#739645']), tree2: () => broadleaf(37, ['#5b7230', '#708a3a', '#90a94f'], 1.08), tree3: () => broadleaf(53, ['#3d5d33', '#4d713c', '#688f4c'], 0.94), tree5: () => broadleaf(88, ['#4e6a2c', '#638236', '#84a24a'], 1.15),
  tree4: () => broadleaf(71, ['#8a6a2b', '#a68136', '#c49f4c'], 0.95), pine0: () => pine(5), pine1: () => pine(23), pine2: () => pine(61), dead: () => dead(5), cliff0: cliff(3), cliff1: cliff(14), cliff2: cliff(25),
  gold0: ore('#e3b02f', 3, true), gold1: ore('#e3b02f', 14, true), gold2: ore('#e3b02f', 27, true), stone0: ore('#9c9a97', 5), stone1: ore('#93918e', 16), stone2: ore('#a6a39e', 31), berry0: berries(4), berry1: berries(15),
  stump: () => grp(cyl(0.13, 0.11, 0.13, mat('#7a5232'), 0, 0, 0, 10), cyl(0.095, 0.095, 0.01, mat('#dcb27a'), 0, 0.13, 0, 10)),
  chest: () => grp(box(0.5, 0.24, 0.32, wood(0.6, 0.3), 0, 0, 0, 0.02), (() => { const l = rot(cyl(0.16, 0.16, 0.5, mat(C.woodLight, { map: ['plank', 1, 0.4] }), 0, -0.25, 0, 18), 0, 0, Math.PI / 2); const q = grp(l); q.position.set(0, 0.24, 0); return q; })(), [-0.19, 0, 0.19].map((x) => { const r = mesh(new THREE.TorusGeometry(0.165, 0.018, 6, 20), gold(), x, 0.24, 0); r.rotation.y = Math.PI / 2; return r; }), box(0.52, 0.04, 0.34, gold(), 0, 0.2, 0), box(0.1, 0.12, 0.04, gold(), 0, 0.17, 0.17)),
  bush0: () => { reseed(9); const g = grp(); for (let i = 0; i < 5; i++) g.add(ball(rr(0.1, 0.17), leafM(i % 2 ? '#4f7a38' : '#658f40'), rr(-0.18, 0.18), 0.1, rr(-0.14, 0.14), 1, 0.85, 1)); return g; },
  pebble: () => { reseed(6); return grp([...Array(4)].map(() => rock(rr(0.04, 0.09), mat('#b8b2a4', { flat: true }), rr(-0.17, 0.17), 0.03, rr(-0.12, 0.12)))); },
  boulder: () => { reseed(16); return grp(rock(0.24, mat('#a9a498', { flat: true }), 0, 0.12, 0), rock(0.13, mat('#b8b2a4', { flat: true }), 0.22, 0.06, 0.1)); },
};
