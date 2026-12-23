import { Atlas, PPT, Studio, grp, reseed } from './kit.js';
import { BRIDGE, BUILD, NATURE, rubble, scaffold, site } from './world.js';
import { PORTRAIT, UNIT } from './units.js';
import { ICON } from './icons.js';

const BW = { hall: 4, house: 2, store: 2, mill: 2, farm: 3, barracks: 3, range: 3, stable: 3, smithy: 3, market: 3, tower: 2, workshop: 3, castle: 4, beacon: 2, wall: 1, fence: 1, gate: 2 };
const TALL = { hall: 3.9, castle: 4.1, tower: 4.2, mill: 2.6, farm: 0.6, smithy: 2.4, market: 1.9, workshop: 2.1, beacon: 1.9, wall: 1.7, fence: 1.4, gate: 2.6, house: 1.9, store: 1.6 };
const VARS = { mill: 6, farm: 3, house: 3, wall: 3, fence: 3, gate: 2 };
const SZ = { worker0: 2.4, worker1: 2.4, archer: 2.4, sword: 2.6, spear: 3.4, rider: 3.6, bearer: 4, ram: 3.2, catapult: 3.2, knight: 3.4, reaper: 2.7, hawker: 3.2, axeman: 2.8, horsebow: 3.4, javelin: 3.0, firepot: 2.6 };
// people are drawn finer than the ground and shown smaller (UNIT_RES in src/client/world.ts)
const UNIT_RES = 1.6;
// left-facing pictures are mirrored for the other side, so a face always catches the light
const DIRS = [1, 2, 3, 4, 5];
const studio = new Studio();
// room for a footprint w tiles wide and `t` high, with its shadow to the right
const frame = (w, t) => { const hw = w * 0.708 + 0.2, hh = w * 0.4615 + 0.2; return [hw * 2 + t * 0.6, hh * 2 + t * 0.76, hw, hh + t * 0.76]; };
const bframe = [1.9, 2.5, 0.95, 1.2];
const shootB = (k, f, o = {}) => studio.shoot(BUILD[k](f), ...frame(BW[k], TALL[k] ?? 2), { line: k === 'farm' ? 0.75 : 1, ...o });
// two pictures on the way up; walls and fields simply fade in
const RISE = Object.keys(BUILD).filter((k) => !['wall', 'fence', 'gate', 'farm', 'beacon'].includes(k));
const shootH = (k, s) => { const t = TALL[k] ?? 2, y = t * (s ? (TALL[k] ? 0.5 : 0.44) : 0.21); reseed(BW[k] * 31 + s); return studio.shoot(grp(BUILD[k](0), scaffold(BW[k], y)), ...frame(BW[k], t), { cut: y }); };
// trees stand taller than a rider; everything else keeps its size
const shootN = (k, o = {}) => { const big = /^(tree|pine|palm|dead)/.test(k), m = NATURE[k](); if (big) m.scale.multiplyScalar(1.42); return big ? studio.shoot(m, 3.1, 2.9, 1.15, 2.15, { line: 0.95, ...o }) : studio.shoot(m, 2.0, 1.8, 0.85, 1.2, { line: 0.95, ...o }); };
const shootU = (U, name, d, zoom = 1) => { const s = SZ[name]; U.rotation.y = Math.PI / 2 - (d * Math.PI) / 4; return studio.shoot(U, s, s, s * 0.5, s * 0.66, { line: 0.98, seams: 0.62, front: true, shadow: false, ppt: PPT * UNIT_RES * zoom }); };
const shadeU = (U, name, d) => { const s = SZ[name] * 1.3; U.rotation.y = Math.PI / 2 - (d * Math.PI) / 4; return studio.shoot(U, s, s, s * 0.4, s * 0.55, { shadow: 'only' }); };
const scaleU = (name) => (name === 'ram' || name === 'catapult' ? 0.92 : /rider|knight|bearer|horsebow/.test(name) ? 0.8 : 0.84);

window.jobs = {
  buildings(a) {
    for (const k in BUILD) { const n = VARS[k] ?? 1; for (let f = 0; f < n; f++) a.add(`${k}/${f}`, shootB(k, f)); }
    for (const k of RISE) for (const s of [0, 1]) a.add(`${k}/rise/${s}`, shootH(k, s));
    for (const w of [1, 2, 3, 4]) { a.add(`site${w}/0`, studio.shoot(site(w)(), ...frame(w, 1.2))); a.add(`rubble${w}/0`, studio.shoot(rubble(w)(), ...frame(w, 0.8))); }
    for (const k in BRIDGE) a.add(`bridge/${k}`, studio.shoot(BRIDGE[k](), ...bframe, { shadow: false, line: k === 'deck' ? 0.001 : 0.8 }));
  },
  nature(a) { for (const k in NATURE) a.add(k, shootN(k)); },
  icons(a) {
    const o = { shadow: false, line: 1.1 };
    for (const k in ICON) a.add(`i/${k}`, studio.shoot(ICON[k](), 1.64, 1.64, 0.82, 1.14, { ...o, ppt: 78 }));
    for (const k in UNIT) { if (k === 'worker0') continue; const h = grp(k === 'worker1' ? PORTRAIT.woman() : UNIT[k].make('idle', 0)); h.rotation.y = Math.PI / 4 - 0.35; const big = /rider|knight|ram|catapult|horsebow/.test(k), s = k === 'bearer' ? 2.5 : k === 'spear' ? 1.75 : big ? 2.1 : 1.35; a.add(k === 'worker1' ? 'u/worker' : `u/${k}`, studio.shoot(h, s, s, s / 2, s * (k === 'bearer' ? 0.88 : 0.86), { ...o, line: 1, seams: 0.6, front: true, ppt: 126 / s })); }
    for (const k in BUILD) { const w = BW[k], t = TALL[k] ?? 2, f = k === 'farm' ? 2 : k === 'wall' || k === 'fence' ? 0 : 0, S = Math.max(w * 1.416 + 0.15, w * 0.923 + t * 0.7); a.add(`b/${k}`, studio.shoot(BUILD[k](f), S, S, S / 2, S - w * 0.4615 - 0.08, { ...o, ppt: 126 / S })); }
  },
  unit(a, name) {
    const U = UNIT[name];
    for (const an in U.anims) for (let f = 0; f < U.anims[an]; f++) { const m = U.make(an, f), h = grp(m); m.scale.setScalar(scaleU(name)); for (const d of DIRS) a.add(`${name}/${an}/${d}/${f}`, shootU(h, name, d)); if (an === 'idle') for (let d = 0; d < 8; d++) a.add(`${name}/shade/${d}/0`, shadeU(h, name, d)); h.remove(m); }
  },
};
window.preview = (list, cols = 6) => { // contact sheet for the eye
  const shots = list.map(([kind, ...r]) => kind === 'b' ? shootB(r[0], r[1] ?? 0) : kind === 'h' ? shootH(r[0], r[1]) : kind === 'n' ? shootN(r[0]) : kind === 'i' ? studio.shoot(ICON[r[0]](), 1.64, 1.64, 0.82, 1.14, { shadow: false, ppt: 78 }) : kind === 'g' ? studio.shoot(BRIDGE[r[0]](), ...bframe, { shadow: false, line: r[0] === 'deck' ? 0.001 : 0.8 }) : kind === 's' ? studio.shoot((r[0] === 'site' ? site : rubble)(r[1])(), ...frame(r[1], 1.2)) : (() => { const m = UNIT[r[0]].make(r[1], r[2]); m.scale.setScalar(scaleU(r[0])); return shootU(grp(m), r[0], r[3], r[4]); })());
  const cw = Math.max(...shots.map((s) => s.body.width)), ch = Math.max(...shots.map((s) => s.body.height)), c = document.createElement('canvas'); c.width = cw * cols; c.height = ch * Math.ceil(shots.length / cols); const g = c.getContext('2d'); g.fillStyle = '#93a653'; g.fillRect(0, 0, c.width, c.height); const TC = ['#2f63c0', '#b8322c', '#d9a21c', '#7a4aa8', '#2f8f5b', '#d06a22'];
  shots.forEach((s, i) => { const x = (i % cols) * cw + (cw - s.body.width) / 2, y = ((i / cols) | 0) * ch + (ch - s.body.height) / 2; g.drawImage(s.body, x, y); if (s.mask) { const k = document.createElement('canvas'); k.width = s.mask.width; k.height = s.mask.height; const q = k.getContext('2d'); q.drawImage(s.mask, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = TC[((i / cols) | 0) % 6]; q.fillRect(0, 0, k.width, k.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(s.mask, 0, 0); g.drawImage(k, x, y); } });
  return c.toDataURL('image/png');
};
window.run = (name, jobs) => { const a = new Atlas(name); for (const [j, arg] of jobs) window.jobs[j](a, arg); return a.pack(); };
window.ready = true;
