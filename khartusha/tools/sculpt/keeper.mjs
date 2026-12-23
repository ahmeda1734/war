// The seated figure: coat, shirt, wrapped scarf and hands. Metres; faces +z; origin on the floor under the seat.
// node tools/sculpt/keeper.mjs [coat|shirt|scarf|hand]
import { cap, clamp, ell, fold, len, mix, noise, sculpt, smax, smin, smooth } from './mesh.mjs';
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
const shirt = (x, y, z) => { const lean = smooth(0.75, 1.3, y) * 0.05; const n = noise(x * 9, y * 9, z * 9); let d = ell(x, y, z - lean, [0, 0.88, 0], [0.13, 0.52, 0.176]); d += 0.0045 * fold(x * 95 + y * 9 + n * 4) * smooth(0.012, 0.03, abs(x)) - 0.003 * smooth(0.018, 0.014, abs(x)); return max(d, -z) * 0.75; };

function scarf(x, y, z) {
  const n1 = noise(x * 9 + 5, y * 9, z * 9), n2 = noise(x * 26, y * 26, z * 26 + 4); const zc = z - 0.035; const th = atan2(x, zc);
  const back = smooth(0.4, -0.6, cos(th));
  // hood
  let d = ell(x, y, zc, [0, 1.515, 0], [0.138, 0.178, 0.158]);
  d += 0.0065 * fold(th * 8 + n1 * 2.6 + y * 8) * smooth(1.68, 1.5, y) + 0.0015 * n2;
  // falls on the shoulders and down the back
  const r = mix(0.255, 0.115, smooth(1.13, 1.42, y)); const drape = max(len(x * 0.86, zc * 1.12) - r + (0.014 * smooth(1.44, 1.2, y) + 0.003) * fold(th * 11 + n1 * 3 + sin(y * 14) * 0.6), y - 1.5, 1.155 + 0.05 * abs(x) * 4 - 0.12 * back + 0.012 * sin(th * 11) - y);
  d = smin(d, drape, 0.05);
  // two thick turns around neck and jaw, thrown over one shoulder
  for (const [cy, tilt, R, t, tw] of [[1.375, 0.10, 0.118, 0.040, 5], [1.315, -0.14, 0.138, 0.044, 6]]) { const yy = y - cy - x * tilt - zc * 0.12; const q = len(len(x, zc * 1.02) - R, yy); d = smin(d, q - t + 0.0075 * fold(atan2(yy, len(x, zc) - R) * tw + th * 4 + n1 * 2.4), 0.014); }
  const tail = cap(x, y, z, [-0.10, 1.31, 0.13], [-0.135, 1.03, 0.205], 0.036, 0.055)[0]; d = smin(d, max(tail * 1, abs(z - 0.17 - (1.31 - y) * 0.16) - 0.022) + 0.006 * fold(x * 150 + n1 * 3), 0.02);
  // opening for the face
  const face = ell(x, y, z, [0, 1.505, 0.215], [0.104, 0.128, 0.115]); d = smax(d, -face, 0.02);
  return d * 0.7;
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
function nail(x, y, z, f) { const a = f.j[2], b = f.j[3]; const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = len(dx, dy, dz); const c = [mix(a[0], b[0], 0.86), mix(a[1], b[1], 0.86), mix(a[2], b[2], 0.86)]; const n = [0, dz / l, -dy / l]; const s = n[2] < 0 ? -1 : 1; const px = x - c[0], py = y - c[1], pz = z - c[2]; const h = (px * n[0] + py * n[1] + pz * n[2]) * s, t = (px * dx + py * dy + pz * dz) / l; const w = len(px, py, pz) ** 2 - h * h - t * t; return { h, t, w: Math.sqrt(max(0, w)) }; }
function hand(x, y, z) {
  const n1 = noise(x * 60, y * 60, z * 60), n2 = noise(x * 170, y * 170, z * 170);
  let d = ell(x, y, z, [-0.001, 0.046, 0.052], [0.043, 0.0205, 0.056]); d = smin(d, cap(x, y, z, [0.012, 0.042, -0.01], [-0.012, 0.042, -0.01], 0.021, 0.02)[0], 0.02);
  d = smin(d, cap(x, y, z, [0, 0.046, -0.12], [0, 0.043, 0.0], 0.027, 0.0235)[0], 0.02);
  for (const f of FING) {
    let q = 1; for (let i = 0; i < 3; i++) { const [c, t] = cap(x, y, z, f.j[i], f.j[i + 1], f.r[i], f.r[i + 1]); q = smin(q, c + 0.0013 * smooth(0.25, 0.5, t) * smooth(0.75, 0.5, t), 0.004); }
    for (let i = 0; i < 3; i++) q = smin(q, len(x - f.j[i][0], y - f.j[i][1] - 0.0015, z - f.j[i][2]) - f.r[i] * (i ? 1.14 : 1.12), 0.005);
    for (let i = 1; i < 3; i++) { const g = len(x - f.j[i][0], y - f.j[i][1], z - f.j[i][2]); q += 0.0007 * smooth(0.013, 0.006, g) * sin((z * 0.8 - y) * 2600); }
    const nl = nail(x, y, z, f); const ov = max(abs(nl.t) - 0.0095 + nl.w * nl.w * 90, nl.w - f.r[3] * 0.66, abs(nl.h - f.r[3] * 1.0) - 0.0009); q = smin(q, ov, 0.0015);
    d = smin(d, q, 0.0085);
    if (f !== FING[4]) d = smin(d, cap(x, y, z, [f.j[0][0] * 0.35, 0.061, 0.01], [f.j[0][0], f.j[0][1] + 0.0065, f.j[0][2]], 0.0022, 0.0034)[0], 0.007); // tendons
  }
  d = smin(d, cap(x, y, z, [0.012, 0.0640, 0.02], [-0.014, 0.0675, 0.068], 0.0016, 0.0014)[0], 0.004); // a vein
  d += 0.0006 * n1 + 0.00035 * n2;
  // dirty bandage around wrist and palm
  const wrap = (c, r0, w) => { const zz = z - c - x * 0.35; return max(d - r0 - 0.0008 * fold(zz * 700 + n1 * 1.2), abs(zz) - w); };
  return min(d, wrap(-0.052, 0.0036, 0.044), wrap(0.052, 0.0026, 0.011)) * 0.8;
}
const bandage = (x, y, z) => { const a = z + 0.052 - x * 0.35, b = z - 0.052 - x * 0.35; return abs(a) < 0.0445 || (abs(b) < 0.0112 && y > 0.02); };
function handTint(x, y, z) {
  if (bandage(x, y, z)) { const s = smooth(0.1, 0.7, noise(x * 45, y * 45, z * 45)); return [mix(0.72, 0.30, s), mix(0.62, 0.17, s), mix(0.47, 0.11, s)]; }
  for (const f of FING) { const nl = nail(x, y, z, f); if (abs(nl.t) < 0.0095 && nl.w < f.r[3] * 0.62 && nl.h > f.r[3] * 0.85) return [0.42, 0.31, 0.15]; }
  let tip = 0; for (const f of FING) tip = max(tip, smooth(0.05, 0.008, len(x - f.j[3][0], y - f.j[3][1], z - f.j[3][2]))); const k = noise(x * 80, y * 80, z * 80) * 0.12;
  const c = [0.50 + k, 0.37 + k, 0.29 + k]; return c.map((v, i) => mix(v, [0.07, 0.055, 0.05][i], tip * 0.85));
}
const only = process.argv.slice(2); const want = (n) => !only.length || only.includes(n);
if (want('coat')) await sculpt('keeper_coat', { min: [-0.6, 0.02, -0.32], max: [0.6, 1.42, 0.62], step: 0.0062, sdf: coat, uv: cyl(0, 0.05, 0.3, 4), ratio: 0.12, error: 0.0016, ao: 0.07 });
if (want('shirt')) await sculpt('keeper_shirt', { min: [-0.22, 0.6, -0.02], max: [0.22, 1.42, 0.28], step: 0.005, sdf: shirt, uv: cyl(0, 0, 0.2, 3), ratio: 0.12, error: 0.003, ao: 0.03 });
if (want('scarf')) await sculpt('keeper_scarf', { min: [-0.33, 0.96, -0.28], max: [0.33, 1.72, 0.32], step: 0.0038, sdf: scarf, uv: cyl(0, 0.035, 0.16, 3), ratio: 0.14, error: 0.0016, ao: 0.05 });
if (want('hand')) await sculpt('keeper_hand', { min: [-0.08, -0.004, -0.13], max: [0.1, 0.1, 0.225], step: 0.0014, sdf: hand, uv: (x, y, z) => [x * 6, z * 6], ratio: 0.12, error: 0.002, ao: 0.012, tint: handTint });
