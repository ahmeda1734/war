// The table and what lies where on it. Seat 0 is always the one looking: +z runs from the middle towards that chair.
import * as THREE from 'three';
import { done, hump } from './glide.ts';
import { dice, grime, lathe, mesh, paint, pbr } from './kit.ts';
import { brass, oldBrass } from './props.ts';

export const TY = 0.76, TR = 0.82;
export const DIST = 1.10;
/** Two people share a wide oval, so that a wide screen is full of table; more sit round a circle. */
export const oval = (n: number): [number, number] => (n < 3 ? [1.44, 0.93] : [1.12, 1]);
/** The edge of the table for those who sit round it now: half as wide, half as deep. */
export const rim = { a: TR, b: TR };
/** How a way from one place to another (both in the world) has to bow so that a hand goes round the edge and not through the wood; nothing when the wood is not in its way. It runs like a `Glide`: the edge is passed when the straight way would pass it too. */
export function around(a: THREE.Vector3, b: THREE.Vector3, room = 0.08): THREE.Vector3 | null {
  const under = (p: THREE.Vector3) => p.y < TY - 0.08, out = (x: number, z: number) => Math.hypot(x / rim.a, z / rim.b); if (under(a) === under(b)) return null;
  const k = (TY - 0.025 - a.y) / (b.y - a.y); if (out(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k) > 1 + room / rim.b) return null;
  const low = under(a) ? a : b, far = Math.max(0.2, out(low.x, low.z)), x = low.x / far, z = low.z / far, l = Math.hypot(x / rim.a ** 2, z / rim.b ** 2) || 1; const e = new THREE.Vector3(x + (x / rim.a ** 2 / l) * room, TY + 0.07, z + (z / rim.b ** 2 / l) * room);
  const dx = b.x - a.x, dz = b.z - a.z, share = ((e.x - a.x) * dx + (e.z - a.z) * dz) / Math.max(1e-6, dx * dx + dz * dz); let t = 0.5; for (let i = 2; i < 9; i++) t += Math.sign(share - done(t)) * 0.5 ** i; t = Math.min(0.68, Math.max(0.32, t)); return e.sub(a.clone().lerp(b, done(t))).divideScalar(hump(t));
}
export interface Spot { x: number; z: number; s: number; turn: number }
const at = (r: number, deg: number, s: number, turn: number): Spot => { const a = (deg * Math.PI) / 180; return { x: Math.sin(a) * r, z: Math.cos(a) * r, s, turn }; };
/** On a line that runs along the edge of the oval, `inset` metres inside it. */
const edge = (x: number, inset: number, s: number, turn: number): Spot => { const a = TR * oval(2)[0] - inset, b = TR * oval(2)[1] - inset; return { x, z: b * Math.sqrt(Math.max(0.05, 1 - (x / a) ** 2)), s, turn }; };
/** Places in front of a seat, in the seat's own frame. Fewer people, more room and larger things. The candles are on the right hand, along the edge. */
export const candleSpot = (n: number): Spot => (n < 3 ? edge(0.560, 0.165, 1.80, 0.36) : at(0.690, 29, 1.28, 0.51));
export const itemSpot = (i: number, n: number): Spot => { const c = i % 4, back = i > 3, turn = 0.35 + ((i * 1.1) % 0.9); return n < 3 ? edge(back ? -0.30 - c * 0.185 : -0.23 - c * 0.215, back ? 0.350 : 0.165, 1.75, turn) : at(back ? 0.540 : 0.690, back ? -13 - c * 10.5 : -11.5 - c * 8.8, 1.16, turn); };
export const seatAngle = (seat: number, you: number, n: number) => (((seat - you + n) % n) / n) * Math.PI * 2;

export function buildTable(): THREE.Group {
  const table = new THREE.Group();
  const top = pbr('wood_table_worn', 1 / 0.9, 1 / 0.9, { color: 0xa8957f, metal: 0, rough: 1, bump: 1.4, env: 0.3 }); const g = new THREE.CircleGeometry(TR, 96).rotateX(-Math.PI / 2); { const p = g.attributes.position!, uv = g.attributes.uv!; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); } table.add(mesh(g, top, 0, TY, 0));
  table.add(mesh(lathe([[TR - 0.006, TY], [TR + 0.004, TY - 0.004], [TR + 0.008, TY - 0.012], [TR + 0.008, TY - 0.040], [TR, TY - 0.048], [0.3, TY - 0.05]], 96), oldBrass())); const studs: THREE.Matrix4[] = []; for (let i = 0; i < 64; i++) { const a = (i / 64) * Math.PI * 2; studs.push(new THREE.Matrix4().makeTranslation(Math.cos(a) * (TR + 0.009), TY - 0.026, Math.sin(a) * (TR + 0.009))); } const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0062, 12, 8), brass(), 64); studs.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; table.add(im);
  table.add(mesh(lathe([[0.30, TY - 0.05], [0.12, TY - 0.09], [0.075, TY - 0.2], [0.10, 0.42], [0.075, 0.25], [0.13, 0.12], [0.36, 0.05], [0.38, 0]], 48), pbr('dark_wood', 1, 1, { color: 0x5a4438, metal: 0 })));
  // what years left on it: rings of glasses that were drunk here, burns, knife marks, a count somebody kept, and a stain nobody could wash
  const marks = paint(2048, 2048, (c, w) => {
    c.clearRect(0, 0, w, w); const r = dice(31);
    // a round flower let into the wood in bone, half of it gone
    c.save(); c.translate(w / 2, w / 2); c.strokeStyle = 'rgba(196,178,134,.50)'; c.lineWidth = 8; for (const q of [0.262, 0.250, 0.085]) { c.beginPath(); c.arc(0, 0, w * q, 0, 7); c.stroke(); } for (let i = 0; i < 16; i++) { c.save(); c.rotate((i / 16) * Math.PI * 2); c.beginPath(); c.moveTo(0, -w * 0.088); c.bezierCurveTo(w * 0.052, -w * 0.150, w * 0.044, -w * 0.215, 0, -w * 0.246); c.bezierCurveTo(-w * 0.044, -w * 0.215, -w * 0.052, -w * 0.150, 0, -w * 0.088); c.stroke(); c.fillStyle = i % 2 ? 'rgba(70,22,16,.55)' : 'rgba(30,20,16,.6)'; c.fill(); c.restore(); } c.lineWidth = 6; for (const q of [0.445, 0.462]) { c.beginPath(); c.arc(0, 0, w * q, 0, 7); c.stroke(); } for (let i = 0; i < 48; i++) { c.save(); c.rotate((i / 48) * Math.PI * 2); c.fillStyle = i % 2 ? 'rgba(196,178,134,.55)' : 'rgba(70,22,16,.7)'; c.beginPath(); c.moveTo(-w * 0.014, w * 0.4635); c.lineTo(0, w * 0.4935); c.lineTo(w * 0.014, w * 0.4635); c.fill(); c.restore(); } c.restore();
    c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${0.25 + r() * 0.7})`; const x = r() * w, y = r() * w, a = r() * 3; c.beginPath(); c.ellipse(x, y, 3 + r() * 34, 2 + r() * 9, a, 0, 7); c.fill(); } c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 34; i++) { const a = r() * 6.28, d = (0.25 + r() * 0.62) * w / 2; const x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d; c.strokeStyle = `rgba(14,6,2,${0.12 + r() * 0.3})`; c.lineWidth = 3 + r() * 6; c.beginPath(); c.arc(x, y, 30 + r() * 10, r() * 3, 8 + r() * 3); c.stroke(); }
    for (let i = 0; i < 60; i++) { c.strokeStyle = r() < 0.5 ? 'rgba(10,5,2,.6)' : 'rgba(190,150,105,.28)'; c.lineWidth = 1 + r() * 3; const x = r() * w, y = r() * w, a = r() * 6.28, l = 30 + r() * 190; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 8, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 9; i++) { const x = w * (0.2 + r() * 0.6), y = w * (0.2 + r() * 0.6), s = 10 + r() * 14; const g = c.createRadialGradient(x, y, 0, x, y, s * 2); g.addColorStop(0, 'rgba(4,2,1,.95)'); g.addColorStop(0.5, 'rgba(14,6,2,.7)'); g.addColorStop(1, 'rgba(14,6,2,0)'); c.fillStyle = g; c.fillRect(x - 60, y - 60, 120, 120); }
    const tally = (x: number, y: number, n: number, rot: number) => { c.save(); c.translate(x, y); c.rotate(rot); for (let i = 0; i < n; i++) { const k = Math.floor(i / 5), j = i % 5; c.lineWidth = 5; for (const [o, col] of [[2.5, 'rgba(205,165,120,.35)'], [0, 'rgba(8,4,2,.85)']] as const) { c.strokeStyle = col; c.beginPath(); if (j < 4) { c.moveTo(k * 92 + j * 16 + o, o); c.lineTo(k * 92 + j * 16 + o - 3, 58 + o); } else { c.moveTo(k * 92 - 12 + o, 48 + o); c.lineTo(k * 92 + 60 + o, 8 + o); } c.stroke(); } } c.restore(); }; tally(w * 0.63, w * 0.80, 13, -0.12); tally(w * 0.30, w * 0.17, 8, 3.0);
    for (const [x, y, s] of [[0.50, 0.40, 0.20], [0.60, 0.47, 0.10], [0.42, 0.50, 0.09]] as const) for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = r() * s * w * 0.55, k = (0.2 + r() * 0.6) * s * w * 0.42; const px = x * w + Math.cos(a) * d, py = y * w + Math.sin(a) * d * 0.7; const g = c.createRadialGradient(px, py, 0, px, py, k); g.addColorStop(0, 'rgba(20,2,2,.85)'); g.addColorStop(0.75, 'rgba(22,3,2,.75)'); g.addColorStop(1, 'rgba(34,5,3,0)'); c.fillStyle = g; c.fillRect(px - k, py - k, k * 2, k * 2); } for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = (0.12 + r() * 0.26) * w; c.fillStyle = 'rgba(20,2,2,.9)'; c.beginPath(); c.ellipse(w * 0.5 + Math.cos(a) * d, w * 0.42 + Math.sin(a) * d * 0.7, 2 + r() * 8, 2 + r() * 5, a, 0, 7); c.fill(); }
    grime(c, w, w, 110, 3, '10,5,2', 0.55, 0.1);
  }); const dg = new THREE.CircleGeometry(TR - 0.004, 96).rotateX(-Math.PI / 2); table.add(mesh(dg, new THREE.MeshStandardMaterial({ map: marks, transparent: true, roughness: 1, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }), 0, TY + 0.0008, 0, false));

  return table;
}
