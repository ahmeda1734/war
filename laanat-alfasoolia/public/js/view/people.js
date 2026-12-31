// The people of the village: they wait at the river with their arms up. They are seen small and from above, so each is made of few triangles.
import * as THREE from 'three';
import { dice } from '../../shared/river.js';
import { C, at, join, paint } from './shapes.js';
import { dress } from './look.js';

const INK = '#1d1a18', SKIN = ['#b57b50', '#a0673e', '#c48e62'], CLOTH = [['#e9e1cf', '#bdb4a0', '#8f9c98'], ['#cfc2a4', '#a89878', '#e6decb'], ['#a8382a', '#5c4080', '#22706b'], ['#d9a42c', '#4a8fae', '#c4603f'], ['#eee6d4', '#eee6d4', '#eee6d4']];
const ball = (r, colour, x, y, z, s = 1, fine = 7) => at(paint(new THREE.SphereGeometry(r, fine, Math.max(4, fine - 2)), colour), x, y, z, 0, 0, 0, s);

/** a headcloth or a veil: a ball that is open at the face and falls over the shoulders */
function veil(r, fall, spread, open, colour) {
  const g = new THREE.SphereGeometry(r, 14, 10), q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), low = Math.max(0, -y); q.setXYZ(i, x * (1 + low * spread), y * (y < 0 ? fall : 1), z > open && y < r * 0.5 ? open - low * 0.4 : z * (1 + low * spread * 0.7)); }
  g.computeVertexNormals(); let i = 0; return paint(g, (p) => (typeof colour === 'function' ? colour(i++, p) : C(colour)));
}
/** 0 and 1 men with a yashmagh, 2 a woman, 3 a boy, 4 the sheikh. They look along +z. */
export function personGeometry(kind, seed = 1) {
  const roll = dice(seed * 31 + kind), skin = SKIN[Math.floor(roll() * 3)], cloth = CLOTH[kind][Math.floor(roll() * 3)], parts = [], man = kind < 2 || kind === 4;
  parts.push(paint(new THREE.LatheGeometry([[0, 0.02], [0.33, 0], [0.34, 0.08], [0.27, 0.62], [0.25, 0.9], [0.2, 1.02], [0.09, 1.1]].map(([x, y]) => new THREE.Vector2(x, y)), 11), cloth));
  for (const s of [-1, 1]) { parts.push(at(paint(new THREE.CapsuleGeometry(0.09, 0.36, 2, 6), cloth), s * 0.36, 1.12, 0.02, 0, 0, -s * 0.72), ball(0.1, skin, s * 0.55, 1.36, 0.03, 1, 6), ball(0.08, '#5b3a26', s * 0.13, 0.03, 0.14, [1, 0.7, 1.6], 6)); }
  parts.push(ball(0.228, skin, 0, 1.31, 0.01, 1, 10), ball(0.05, skin, 0, 1.29, 0.235, 1, 6), ball(0.065, '#7a2a22', 0, 1.195, 0.195, [1.1, 0.75, 0.5], 6)); for (const s of [-1, 1]) parts.push(ball(0.055, '#ffffff', s * 0.088, 1.355, 0.188), ball(0.031, INK, s * 0.088, 1.35, 0.234, 1, 6));
  if (man) {
    const check = C(kind === 1 ? '#d23a2c' : '#26302e'), white = C('#fffaf0'); for (const s of [-1, 1]) parts.push(at(paint(new THREE.CapsuleGeometry(0.034, 0.09, 1, 5), kind === 4 ? '#d8d4cc' : INK), s * 0.06, 1.245, 0.22, 0, 0, Math.PI / 2 + s * 0.35));
    parts.push(at(veil(0.268, 1.75, 2.2, 0.1, (i) => ((i % 15) + Math.floor(i / 15)) % 2 ? check : white), 0, 1.33, -0.015)); for (const y of [1.475, 1.52]) parts.push(at(paint(new THREE.TorusGeometry(0.205, 0.027, 5, 12), kind === 4 ? '#c99a2e' : INK), 0, y, -0.015, Math.PI / 2));
  } else if (kind === 2) { parts.push(at(veil(0.268, 2.4, 2.4, 0.08, '#2a2230'), 0, 1.32, -0.02)); for (let i = 0; i < 8; i++) parts.push(ball(0.035, '#ffd85e', Math.cos(i * 0.785) * 0.335, 0.1, Math.sin(i * 0.785) * 0.335, 1, 5)); }
  else parts.push(at(paint(new THREE.SphereGeometry(0.242, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.46), '#2b1a10'), 0, 1.34, -0.02, -0.25));
  if (kind === 4) { const gold = C('#e3b23c'), brown = C('#4a3122'), open = 0.42; parts.push(paint(new THREE.LatheGeometry([[0.4, 0.05], [0.37, 0.5], [0.33, 0.9], [0.24, 1.08], [0.1, 1.14]].map(([x, y]) => new THREE.Vector2(x, y)), 16, open, Math.PI * 2 - open * 2), (p) => (Math.abs(Math.atan2(p.x, p.z)) < open + 0.2 || p.y > 1.1 ? gold : brown))); } // the bisht: a brown cloak with a golden seam
  const g = join(parts), k = kind === 3 ? 0.74 : 1; g.scale(k, k, k); return g;
}
/** the same, but standing or sitting still as part of the landscape */
export function still(kind, seed = 1, sits = false) { const g = personGeometry(kind, seed), n = g.attributes.position.count, s = new Float32Array(n * 3); for (let i = 0; i < n; i++) s[i * 3 + 2] = -1; g.setAttribute('aSkin', new THREE.BufferAttribute(s, 3)); if (sits) { const p = g.attributes.position; for (let i = 0; i < n; i++) { const y = p.getY(i); if (y < 0.62) p.setXYZ(i, p.getX(i) * 1.25, y * 0.55, p.getZ(i) * 1.4 + (0.62 - y) * 0.45); else p.setY(i, y - 0.28); } g.computeVertexNormals(); } return g; }
/** people jump for joy and wave, each at their own time */
export function lively(clock) {
  return dress(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'lively', (s) => {
    s.uniforms.uClock = clock;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uClock;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
float own=instanceMatrix[3][0]*1.7+instanceMatrix[3][2]*2.3;transformed.y+=max(0.,sin(uClock*6.2+own))*.34;transformed.x+=sin(uClock*3.1+own)*.05*position.y+step(1.04,position.y)*step(.27,abs(position.x))*sin(uClock*11.+own)*.09;
#endif`);
  }, { near: true });
}
