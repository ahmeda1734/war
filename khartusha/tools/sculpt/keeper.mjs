// The seated figure: coat, shirt, neck, head cloth and hands. Metres; faces +z; origin on the floor under the seat.
// node tools/sculpt/keeper.mjs [coat|collar|shirt|neck|skull|hat|sidara|hand|half|fist|cloth]   (cloth takes half a minute)
import { cap, clamp, ell, fold, len, mix, noise, sculpt, smax, smin, smooth } from './mesh.mjs';
import { drape, table } from './cloth.mjs';
const { atan2, sin, cos, abs, max, min, PI } = Math;
const cyl = (cx, cz, r, wrap) => { const f = (x, y, z) => [((atan2(x - cx, -(z - cz)) + PI) / (2 * PI)) * wrap, y / (2 * PI * r / wrap)]; f.wrap = wrap; return f; };

const S = [0.235, 1.205, -0.02], E = [0.39, 0.93, 0.13], W = [0.215, 0.835, 0.50];
function coat(x0, y, z) {
  const side = x0 < 0 ? -1 : 1; const x = abs(x0); const n1 = noise(x0 * 7 + 3, y * 7, z * 7), n2 = noise(x0 * 18, y * 18 + 9, z * 18);
  // torso, hunched, with hanging folds
  const lean = smooth(0.75, 1.3, y) * 0.05; const zz = z - lean + 0.02; const th = atan2(x0, zz);
  let d = cap(x, y, zz * 1.12, [0, 0.5, -0.03], [0, 1.12, 0], 0.235, 0.2)[0];
  d += 0.012 * smooth(1.25, 0.95, y) * fold(th * 11 + n1 * 2.2 + y * 3) + 0.004 * n2;
  let sh = cap(x, y, z, [0, 1.235, 0], S, 0.115, 0.098)[0]; sh += 0.005 * fold(x * 36 + y * 25 + n1 * 4) * smooth(0.05, 0.2, x);
  d = smin(d, sh, 0.09);
  // sleeves: rings that bunch up at the elbow and the cuff
  const [u, tu] = cap(x, y, z, S, E, 0.088, 0.078); const [f, tf] = cap(x, y, z, E, W, 0.078, 0.070);
  // creases run slantwise and fade in and out, deep only where the arm bends
  const n3 = noise(x0 * 13 + 7, y * 13, z * 13); const ang = atan2(x - mix(S[0], E[0], tu), z - mix(S[2], E[2], tu)), ang2 = atan2(x - mix(E[0], W[0], tf), y - mix(E[1], W[1], tf));
  const uu = u + (0.005 + 0.011 * smooth(0.45, 1, tu)) * (0.6 + 0.5 * n3) * fold(tu * 25 + n1 * 5 + ang * 1.1 * side + side) + 0.0022 * n2;
  const ff = f + (0.005 + 0.011 * smooth(0.45, 0, tf) + 0.005 * smooth(0.8, 1, tf)) * (0.6 + 0.5 * n3) * fold(tf * 29 + n1 * 5.5 + ang2 * 1.3 + side * 2) + 0.0022 * n2;
  let arm = smin(uu, ff, 0.05);
  // open cuff
  const cx = x - W[0], cy = y - W[1], cz = z - W[2]; const ax = (W[0] - E[0]) / 0.42, ay = (W[1] - E[1]) / 0.42, az = (W[2] - E[2]) / 0.42; const along = cx * ax + cy * ay + cz * az;
  arm = smax(arm, along - 0.005, 0.012); const rad = len(cx - ax * along, cy - ay * along, cz - az * along); arm = smax(arm, -max(rad - 0.054, -(along + 0.09)), 0.008);
  d = smin(d, arm, 0.055);
  // lap and knees
  const lap = cap(x, y, z, [0.12, 0.56, 0], [0.17, 0.55, 0.42], 0.13, 0.1)[0] + 0.006 * n3 * fold(z * 22 + n1 * 4); d = smin(d, lap, 0.09);
  d = smin(d, cap(x, y, z, [0.17, 0.52, 0.42], [0.17, 0.05, 0.40], 0.1, 0.12)[0] + 0.01 * fold(atan2(x - 0.17, z - 0.42) * 7 + n1 * 2), 0.06);
  // the coat hangs open: a long V with rolled lapels
  const half = mix(0.012, 0.085, smooth(0.7, 1.28, y)); const slot = max(x - half - 0.006 * n1, -(z - 0.055)); const edge = abs(x - half - 0.034);
  if (y > 0.62) { d -= 0.009 * smooth(0.036, 0.012, edge) * smooth(0.02, 0.09, z); d = smax(d, -slot, 0.014); }
  return d * 0.75;
}
function shirt(x, y, z) {
  const lean = smooth(0.75, 1.3, y) * 0.05; const n = noise(x * 9, y * 9, z * 9); let d = ell(x, y, z - lean, [0, 0.88, 0], [0.13, 0.52, 0.176]);
  d += 0.0045 * fold(x * 95 + y * 9 + n * 4) * smooth(0.012, 0.03, abs(x)) - 0.003 * smooth(0.018, 0.014, abs(x)); d = smax(d, y - 1.262 - 0.10 * abs(x), 0.01);
  // a stiff collar, open at the throat
  const c = max(abs(len(x, z - 0.052) - 0.066 - 0.10 * (y - 1.26)) - 0.0042, abs(y - 1.272 + 0.12 * (z - 0.05)) - 0.024 + 0.002 * n, -(abs(x) - 0.010 - 0.35 * max(0, y - 1.262)) * (z > 0.05 ? 1 : -9)); return max(min(d, c), -z) * 0.75;
}
/** Too thin and a little too long, with the cords standing out. */
function neck(x, y, z) {
  const n = noise(x * 30, y * 30, z * 30); let d = cap(x, y, z, [0, 1.16, 0.035], [0, 1.47, 0.050], 0.046, 0.037)[0]; const s = abs(x);
  d = smin(d, cap(s, y, z, [0.010, 1.235, 0.096], [0.040, 1.47, 0.048], 0.0065, 0.0105)[0], 0.012); d = smin(d, cap(s, y, z, [0.046, 1.215, 0.070], [0.040, 1.45, 0.040], 0.005, 0.007)[0], 0.012);
  d = smin(d, ell(x, y, z, [0, 1.345, 0.082], [0.012, 0.019, 0.014]), 0.012); for (let i = 0; i < 6; i++) d = smin(d, len(max(0, s - 0.008), y - 1.262 - i * 0.0115, z - 0.0805) - 0.0042, 0.005);
  return (d + 0.0010 * n + 0.0012 * fold(y * 420 + n * 2 + z * 60)) * 0.75;
}
const neckTint = (x, y, z) => { const k = noise(x * 60, y * 60, z * 60) * 0.10, t = smooth(1.30, 1.44, y); return [0.50 + k, 0.37 + k, 0.29 + k].map((v, i) => mix(v, [0.10, 0.07, 0.06][i], t)); };
/** What the tray is strapped to: dried leather over bone, with what is left of the ears. */
function skull(x, y, z) {
  const n = noise(x * 34, y * 34, z * 34), s = abs(x); let d = ell(x, y, z, [0, 1.512, 0.026], [0.106, 0.146, 0.124]); d = smin(d, ell(x, y, z, [0, 1.435, 0.055], [0.072, 0.060, 0.075]), 0.03);
  const ear = max(ell(s, y, z, [0.108, 1.497, 0.018], [0.013, 0.034, 0.020]), -ell(s, y, z, [0.121, 1.500, 0.026], [0.009, 0.022, 0.012])); d = smin(d, ear, 0.008);
  d += 0.0016 * fold(y * 190 + n * 3.5 + z * 20) * smooth(0.10, 0.02, abs(y - 1.60)) + 0.0012 * n; const b = strap(x, y, z); return min(d, max(d - 0.0045, b)) * 0.8;
}
const strap = (x, y, z) => min(abs(y - 1.535 - (z - 0.03) * 0.25) - 0.011, max(abs(x) - 0.012, 1.55 - y));
const skullTint = (x, y, z) => { if (strap(x, y, z) < 0.0008) return [0.13, 0.08, 0.06]; const k = noise(x * 50, y * 50, z * 50) * 0.09 + noise(x * 14, y * 14, z * 14) * 0.08; return [0.36 + k, 0.25 + k, 0.19 + k]; };
/** An old felt hat, sat on more than once. */
function hat(x, y, z) {
  const n = noise(x * 11 + 2, y * 11, z * 11), n2 = noise(x * 40, y * 40, z * 40); const t = clamp(y / 0.10), f = smooth(-0.02, 0.12, z);
  const wx = mix(0.121, 0.096, t) - 0.020 * f * smooth(0.45, 1, t) * smooth(0.02, 0.09, abs(x)), wz = mix(0.142, 0.118, t); let d = (len(x / wx, z / wz) - 1) * 0.12 + 0.004 * n * t;
  d = smax(d, y - (0.098 + 0.012 * f - 0.030 * Math.exp(-((x / 0.026) ** 2)) * smooth(-0.13, -0.02, z) + 0.006 * n), 0.022); d = max(d, -y - 0.004);
  if (y < 0.034 && y > 0.004) d -= 0.0026; // the ribbon
  const a = atan2(x, z), r = len(x / 0.192, z / 0.218); const by = -0.012 * (x / 0.19) ** 2 - 0.044 * smooth(0.09, 0.22, z) * (1 - (x / 0.26) ** 2) + 0.022 * smooth(-0.12, -0.21, z) + 0.007 * sin(a * 3 + 1) * r + 0.005 * n * r;
  let brim = max(abs(y - by) - 0.0036, (r - 1 - 0.012 * sin(a * 7) - 0.010 * n2) * 0.21); for (const [q, w, l] of [[-0.95, 0.055, 0.80], [2.2, 0.035, 0.86]]) brim = max(brim, -max(abs(a - q) * 0.2 - w * 0.2 * smooth(l, 1.05, r), (l - r) * 0.2));
  return (smin(d, brim, 0.012) + 0.0008 * n2) * 0.7;
}
const hatTint = (x, y, z) => { const k = noise(x * 16, y * 16, z * 16) * 0.10 + noise(x * 60, y * 60, z * 60) * 0.06, r = len(x / 0.128, z / 0.150); if (y > 0.003 && y < 0.035 && r < 1.12 && r > 0.8) return [0.30 + k, 0.06, 0.045]; return [0.23 + k, 0.165 + k, 0.135 + k].map((v) => v * mix(1, 0.75, smooth(0.9, 1.5, r))); };
/** The cap of an effendi: soft black felt folded along the middle, higher in front. */
function sidara(x, y, z) {
  const n = noise(x * 12, y * 12 + 5, z * 12), n2 = noise(x * 44, y * 44, z * 44); const top = 0.088 + 0.022 * smooth(-0.10, 0.12, z) - 0.014 * Math.exp(-((x / 0.016) ** 2)); const t = clamp(y / 0.105);
  const w = mix(0.112, 0.024, t ** 1.35), l = mix(0.143, 0.132, t); let d = (len(x / w, z / l) - 1) * w; d = smax(d, y - top, 0.014); d = max(d, -y - 0.006); const flap = 0.044 + 0.016 * smooth(0.05, -0.12, z) - 0.010 * Math.exp(-((x / 0.05) ** 2)) * smooth(0, 0.1, z);
  if (y < flap) d -= 0.0045; return (d + 0.0025 * fold(y * 60 + z * 24 + n * 4) * smooth(0.5, 0.9, t) + 0.0015 * n + 0.0006 * n2) * 0.6;
}
const sidaraTint = (x, y, z) => { const k = noise(x * 18, y * 18, z * 18) * 0.05 + noise(x * 70, y * 70, z * 70) * 0.03, dust = smooth(0.06, 0.11, y) * 0.06; return [0.115 + k + dust, 0.082 + k + dust, 0.072 + k + dust]; };
/** The coat collar turned up against a cold nobody else feels. */
function collar(x, y, z) {
  const n = noise(x * 16, y * 16, z * 16), zc = z - 0.012, th = atan2(x, zc), f = smooth(0.35, 0.95, cos(th)); const h = 1.418 - 0.085 * f + 0.010 * sin(th * 2 + 1), r = 0.108 + 0.30 * (y - 1.31) + 0.075 * smooth(1.35, 1.27, y);
  const wall = max(abs(len(x, zc * 1.02) - r) * 0.93 - 0.0075, y - h, 1.225 - y) + 0.0024 * n + 0.0015 * fold(th * 9 + n * 2); return smax(wall, z > 0.012 ? 0.074 + 0.55 * max(0, 1.33 - y) - abs(x) : -1, 0.012) * 0.75;
}
/** What the cloth lands on. The last one is only air in front of the face: nothing may hang there. */
function hits() {
  const body = table((x, y, z) => min(coat(x, y, z), shirt(x, y, z)), [-0.62, 0.55, -0.5], [0.62, 1.46, 0.6], 0.012, 1 / 0.75);
  return [[(x, y, z) => ell(x, y, z, [0, 1.512, 0.030], [0.116, 0.156, 0.128]), 0.75], [body, 0.35], [(x, y, z) => cap(x, y, z, [0, 1.2, 0.03], [0, 1.45, 0.045], 0.055, 0.05)[0], 0.3],
    [(x, y, z) => max((len(x / 0.119, (y - 1.502) / 0.133) - 1) * 0.119, abs(z - 0.128) - 0.028), 0.5], [(x, y, z) => max((len(x / 0.103, (y - 1.484) / 0.118) - 1) * 0.103, 0.13 - z), 0.1]];
}

// one long hand standing on its fingertips; palm down, fingers towards +z, thumb towards +x
const B = (a, b, c) => [a, b, c];
const FING = [
  { j: [B(0.030, 0.052, 0.088), B(0.040, 0.066, 0.132), B(0.047, 0.044, 0.170), B(0.049, 0.009, 0.186)], r: [0.0108, 0.0094, 0.0084, 0.0066] },
  { j: [B(0.009, 0.056, 0.095), B(0.012, 0.074, 0.145), B(0.015, 0.050, 0.188), B(0.016, 0.009, 0.206)], r: [0.0112, 0.0096, 0.0086, 0.0066] },
  { j: [B(-0.012, 0.053, 0.091), B(-0.018, 0.069, 0.138), B(-0.022, 0.046, 0.178), B(-0.024, 0.009, 0.195)], r: [0.0106, 0.0092, 0.0082, 0.0064] },
  { j: [B(-0.031, 0.046, 0.082), B(-0.045, 0.056, 0.117), B(-0.054, 0.036, 0.146), B(-0.058, 0.008, 0.158)], r: [0.0094, 0.0080, 0.0072, 0.0058] },
  { j: [B(0.026, 0.040, 0.026), B(0.052, 0.038, 0.060), B(0.070, 0.026, 0.090), B(0.078, 0.009, 0.112)], r: [0.0150, 0.0115, 0.0096, 0.0072] },
];
/** The same hand shut around a bar that runs along x: for the gun, and for anything it picks up. `BAR` is the middle of that bar. */
const BAR = [0, -0.010, 0.075]; const round = (x, a, r) => B(x, BAR[1] + r * cos(a * PI / 180), BAR[2] + r * sin(a * PI / 180));
const FIST = [[0.029, 0.030], [0.009, 0.010], [-0.012, -0.011], [-0.031, -0.029]].map(([x0, x1], i) => ({ j: [round(x0, 21 - i, 0.057 - i * 0.001), round(mix(x0, x1, 0.4), 78 - i * 2, 0.0505), round(mix(x0, x1, 0.8), 134 - i * 3, 0.0490), round(x1, 184 - i * 5, 0.0480)], r: FING[i].r, out: BAR })); FIST.push({ j: [B(0.026, 0.036, 0.024), round(0.047, -52, 0.054), round(0.050, -102, 0.050), round(0.045, -142, 0.049)], r: FING[4].r, out: BAR });
/** Reaching: the fingers already know the shape of what they are about to close on. */
const HALF = [[0.031, 0.036], [0.009, 0.011], [-0.013, -0.015], [-0.033, -0.040]].map(([x0, x1], i) => ({ j: [round(x0, 16 - i, 0.064 - i * 0.001), round(mix(x0, x1, 0.4), 52 - i * 2, 0.074), round(mix(x0, x1, 0.8), 88 - i * 3, 0.074), round(x1, 116 - i * 4, 0.068)], r: FING[i].r, out: BAR })); HALF.push({ j: [B(0.026, 0.037, 0.025), B(0.054, 0.024, 0.046), B(0.070, -0.004, 0.058), B(0.074, -0.030, 0.062)], r: FING[4].r, out: BAR });
function nail(x, y, z, f) { const a = f.j[2], b = f.j[3]; const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = len(dx, dy, dz); const c = [mix(a[0], b[0], 0.86), mix(a[1], b[1], 0.86), mix(a[2], b[2], 0.86)]; const n = [0, dz / l, -dy / l]; const s = f.out ? Math.sign(n[1] * (c[1] - f.out[1]) + n[2] * (c[2] - f.out[2])) : n[2] < 0 ? -1 : 1; const px = x - c[0], py = y - c[1], pz = z - c[2]; const h = (px * n[0] + py * n[1] + pz * n[2]) * s, t = (px * dx + py * dy + pz * dz) / l; const w = len(px, py, pz) ** 2 - h * h - t * t; return { h, t, w: Math.sqrt(max(0, w)) }; }
function hand(x, y, z, F = FING) {
  const n1 = noise(x * 60, y * 60, z * 60), n2 = noise(x * 170, y * 170, z * 170);
  let d = ell(x, y, z, [-0.001, 0.046, 0.052], [0.043, 0.0205, 0.056]); d = smin(d, cap(x, y, z, [0.012, 0.042, -0.01], [-0.012, 0.042, -0.01], 0.021, 0.02)[0], 0.02);
  d = smin(d, cap(x, y, z, [0, 0.046, -0.12], [0, 0.043, 0.0], 0.027, 0.0235)[0], 0.02);
  for (const f of F) {
    let q = 1; for (let i = 0; i < 3; i++) { const [c, t] = cap(x, y, z, f.j[i], f.j[i + 1], f.r[i], f.r[i + 1]); q = smin(q, c + 0.0013 * smooth(0.25, 0.5, t) * smooth(0.75, 0.5, t), 0.004); }
    for (let i = 0; i < 3; i++) q = smin(q, len(x - f.j[i][0], y - f.j[i][1] - 0.0015, z - f.j[i][2]) - f.r[i] * (i ? 1.14 : 1.12), 0.005);
    for (let i = 1; i < 3; i++) { const g = len(x - f.j[i][0], y - f.j[i][1], z - f.j[i][2]); q += 0.0007 * smooth(0.013, 0.006, g) * sin((z * 0.8 - y) * 2600); }
    const nl = nail(x, y, z, f); const ov = max(abs(nl.t) - 0.0095 + nl.w * nl.w * 90, nl.w - f.r[3] * 0.66, abs(nl.h - f.r[3] * 1.0) - 0.0009); q = smin(q, ov, 0.0015);
    d = smin(d, q, 0.0085);
    if (f !== F[4]) d = smin(d, cap(x, y, z, [f.j[0][0] * 0.35, 0.061, 0.01], [f.j[0][0], f.j[0][1] + 0.0065, f.j[0][2]], 0.0022, 0.0034)[0], 0.007); // tendons
  }
  d = smin(d, cap(x, y, z, [0.012, 0.0640, 0.02], [-0.014, 0.0675, 0.068], 0.0016, 0.0014)[0], 0.004); // a vein
  d += 0.0006 * n1 + 0.00035 * n2;
  // dirty bandage around wrist and palm
  const wrap = (c, r0, w) => { const zz = z - c - x * 0.35; return max(d - r0 - 0.0008 * fold(zz * 700 + n1 * 1.2), abs(zz) - w); };
  return min(d, wrap(-0.052, 0.0036, 0.044), wrap(0.052, 0.0026, 0.011)) * 0.8;
}
const bandage = (x, y, z) => { const a = z + 0.052 - x * 0.35, b = z - 0.052 - x * 0.35; return abs(a) < 0.0445 || (abs(b) < 0.0112 && y > 0.02); };
function handTint(x, y, z, _n, F = FING) {
  if (bandage(x, y, z)) { const s = smooth(0.1, 0.7, noise(x * 45, y * 45, z * 45)); return [mix(0.72, 0.30, s), mix(0.62, 0.17, s), mix(0.47, 0.11, s)]; }
  for (const f of F) { const nl = nail(x, y, z, f); if (abs(nl.t) < 0.0095 && nl.w < f.r[3] * 0.62 && nl.h > f.r[3] * 0.85) return [0.42, 0.31, 0.15]; }
  let tip = 0; for (const f of F) tip = max(tip, smooth(0.05, 0.008, len(x - f.j[3][0], y - f.j[3][1], z - f.j[3][2]))); const k = noise(x * 80, y * 80, z * 80) * 0.12;
  const c = [0.50 + k, 0.37 + k, 0.29 + k]; return c.map((v, i) => mix(v, [0.07, 0.055, 0.05][i], tip * 0.85));
}
const coatTint = (x, y, z) => { const a = noise(x * 7, y * 7, z * 7), b = noise(x * 26 + 4, y * 26, z * 26), c = noise(x * 70, y * 70, z * 70); const k = 0.80 + 0.20 * a + 0.14 * b + 0.08 * c, s = smooth(0.18, 0.5, noise(x * 11 + 9, y * 9, z * 11)); return [k, k * mix(0.96, 0.70, s), k * mix(0.92, 0.60, s)].map((v) => clamp(v * mix(1, 0.62, s))); };
const only = process.argv.slice(2); const want = (n) => !only.length || only.includes(n);
if (want('coat')) await sculpt('keeper_coat', { min: [-0.6, 0.02, -0.32], max: [0.6, 1.42, 0.62], step: 0.0062, sdf: coat, uv: cyl(0, 0.05, 0.3, 4), ratio: 0.034, error: 0.0040, ao: 0.07, tint: coatTint });
if (want('shirt')) await sculpt('keeper_shirt', { min: [-0.22, 0.6, -0.02], max: [0.22, 1.42, 0.28], step: 0.005, sdf: shirt, uv: cyl(0, 0, 0.2, 3), ratio: 0.055, error: 0.005, ao: 0.03 });
if (want('neck')) await sculpt('keeper_neck', { min: [-0.08, 1.15, -0.03], max: [0.08, 1.50, 0.13], step: 0.0026, sdf: neck, uv: (x, y, z) => [(x + z) * 6, y * 6], ratio: 0.065, error: 0.004, ao: 0.012, tint: neckTint });
if (want('cloth')) await drape('keeper_cloth', { x0: -0.56, x1: 0.94, z0: -0.74, z1: 0.232, y: 1.674, hits: hits(), seconds: 6, seed: 5, band: { t: 1.0, y: 1.612, z: 0.030, rx: 0.106, rz: 0.120, tilt: 0.16 }, pull: [{ at: [0.92, 0.20], r: 0.07, t0: 1.5, t1: 4.3, path: [[0.36, 1.10, 0.40], [0.06, 1.20, 0.36], [-0.20, 1.36, 0.24], [-0.31, 1.42, 0.02], [-0.24, 1.30, -0.24]] }] });
if (want('collar')) await sculpt('keeper_collar', { min: [-0.25, 1.20, -0.24], max: [0.25, 1.45, 0.26], step: 0.0036, sdf: collar, uv: cyl(0, 0.035, 0.12, 3), ratio: 0.055, error: 0.005, ao: 0.03, tint: coatTint });
if (want('skull')) await sculpt('keeper_skull', { min: [-0.14, 1.36, -0.12], max: [0.14, 1.68, 0.17], step: 0.0034, sdf: skull, uv: cyl(0, 0.03, 0.12, 3), ratio: 0.06, error: 0.005, ao: 0.012, tint: skullTint });
if (want('hat')) await sculpt('keeper_hat', { min: [-0.24, -0.05, -0.26], max: [0.24, 0.16, 0.26], step: 0.0031, sdf: hat, uv: cyl(0, 0, 0.12, 3), ratio: 0.05, error: 0.005, ao: 0.03, tint: hatTint });
if (want('sidara')) await sculpt('keeper_sidara', { min: [-0.14, -0.012, -0.16], max: [0.14, 0.17, 0.16], step: 0.0031, sdf: sidara, uv: cyl(0, 0, 0.12, 3), ratio: 0.06, error: 0.005, ao: 0.02, tint: sidaraTint });
if (want('hand')) await sculpt('keeper_hand', { min: [-0.08, -0.004, -0.13], max: [0.1, 0.1, 0.225], step: 0.0014, sdf: hand, uv: (x, y, z) => [x * 6, z * 6], ratio: 0.12, error: 0.002, ao: 0.012, tint: handTint });
if (want('half')) await sculpt('keeper_half', { min: [-0.095, -0.085, -0.13], max: [0.11, 0.095, 0.175], step: 0.0014, sdf: (x, y, z) => hand(x, y, z, HALF), uv: (x, y, z) => [x * 6, z * 6], ratio: 0.052, error: 0.0032, ao: 0.012, tint: (x, y, z, n) => handTint(x, y, z, n, HALF) });
if (want('fist')) await sculpt('keeper_fist', { min: [-0.085, -0.085, -0.13], max: [0.1, 0.09, 0.155], step: 0.0014, sdf: (x, y, z) => hand(x, y, z, FIST), uv: (x, y, z) => [x * 6, z * 6], ratio: 0.12, error: 0.002, ao: 0.012, tint: (x, y, z, n) => handTint(x, y, z, n, FIST) });
