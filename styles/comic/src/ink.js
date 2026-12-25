// The pen. Shapes are written as points on the curve: "x,y x,y! x,y z" (! = corner, z = closed).
// Hobby's splines (as in MetaPost) draw through the points; ink() and ring() turn them into strokes of living width.
export const INK = '#0B2224';
const r1 = n => { const v = Math.round(n * 10) / 10; return Object.is(v, -0) ? 0 : v; };
let count = 0;
export const uid = p => `k${p}${(count++).toString(36)}`;

function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; if (f) { for (let k = i; k < n; k++) A[j][k] -= f * A[i][k]; b[j] -= f * b[i]; } }
  }
  const x = Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < n; k++) s -= A[i][k] * x[k]; x[i] = s / A[i][i]; }
  return x;
}
const turn = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return a; };
const vel = (t, f) => (2 + Math.SQRT2 * (Math.sin(t) - Math.sin(f) / 16) * (Math.sin(f) - Math.sin(t) / 16) * (Math.cos(t) - Math.cos(f))) / (3 * (1 + 0.618034 * Math.cos(t) + 0.381966 * Math.cos(f)));

function spline(z, cyc) {
  const n = z.length, m = cyc ? n : n - 1, out = [];
  if (n === 2 && !cyc) { const [a, b] = z; return [[a, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3], [b[0] - (b[0] - a[0]) / 3, b[1] - (b[1] - a[1]) / 3], b]]; }
  const d = [], g = [];
  for (let k = 0; k < m; k++) { const a = z[k], b = z[(k + 1) % n]; d.push(Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01); g.push(Math.atan2(b[1] - a[1], b[0] - a[0])); }
  const psi = z.map((_, k) => cyc ? turn(g[k] - g[(k + m - 1) % m]) : k && k < n - 1 ? turn(g[k] - g[k - 1]) : 0);
  const A = z.map(() => Array(n).fill(0)), b = Array(n).fill(0);
  for (let k = 0; k < n; k++) {
    if (!cyc && k === 0) { A[0][0] = 1; A[0][1] = 1; b[0] = -psi[1]; continue; }
    if (!cyc && k === n - 1) { A[k][k - 1] = 1; A[k][k] = 1; continue; }
    const p = (k + n - 1) % n, q = (k + 1) % n, dp = d[(k + m - 1) % m], dk = d[k % m];
    A[k][p] += 1 / dp; A[k][k] += 2 / dp + 2 / dk; A[k][q] += 1 / dk; b[k] = -2 * psi[k] / dp - psi[q] / dk;
  }
  const th = solve(A, b);
  for (let k = 0; k < m; k++) {
    const a = z[k], e = z[(k + 1) % n], t = th[k], q = (k + 1) % n, f = !cyc && q === n - 1 ? -th[q] : -psi[q] - th[q];
    const u = vel(t, f), v = vel(f, t), dx = e[0] - a[0], dy = e[1] - a[1];
    out.push([a, [a[0] + u * (dx * Math.cos(t) - dy * Math.sin(t)), a[1] + u * (dx * Math.sin(t) + dy * Math.cos(t))], [e[0] - v * (dx * Math.cos(f) + dy * Math.sin(f)), e[1] - v * (-dx * Math.sin(f) + dy * Math.cos(f))], e]);
  }
  return out;
}

const memo = new Map();
/** "x,y x,y! z" → { segs: cubic pieces, closed } */
export function geo(s) {
  let g = memo.get(s); if (g) return g;
  const closed = /z\s*$/.test(s), pts = s.replace(/z\s*$/, '').trim().split(/\s+/).map(t => { const c = t.endsWith('!'); const [x, y] = t.replace('!', '').split(',').map(Number); return [x, y, c]; });
  const corners = pts.map((p, i) => (p[2] ? i : -1)).filter(i => i >= 0); let segs = [];
  if (closed && !corners.length) segs = spline(pts, true);
  else {
    let list = pts;
    if (closed) { const k = corners[0]; list = [...pts.slice(k), ...pts.slice(0, k), pts[k]]; }
    let run = [list[0]];
    for (let i = 1; i < list.length; i++) { run.push(list[i]); if (list[i][2] || i === list.length - 1) { segs.push(...spline(run, false)); run = [list[i]]; } }
  }
  g = { segs, closed }; memo.set(s, g); return g;
}
export const path = s => { const { segs, closed } = geo(s); return `M${r1(segs[0][0][0])} ${r1(segs[0][0][1])}` + segs.map(q => `C${r1(q[1][0])} ${r1(q[1][1])} ${r1(q[2][0])} ${r1(q[2][1])} ${r1(q[3][0])} ${r1(q[3][1])}`).join('') + (closed ? 'Z' : ''); };

function walk(segs, closed, step) {
  const P = [];
  segs.forEach(([a, b, c, d], i) => {
    const len = (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(d[0] - c[0], d[1] - c[1]) + Math.hypot(d[0] - a[0], d[1] - a[1])) / 2, n = Math.max(2, Math.round(len / step));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const t = k / n, s = 1 - t;
      const x = s * s * s * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t * t * t * d[0], y = s * s * s * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t * t * t * d[1];
      P.push([x, y]);
    }
  });
  if (closed) P.pop();
  const n = P.length, at = i => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]; let len = 0;
  return P.map((p, i) => {
    const a = at(i - 1), b = at(i + 1); let ux = p[0] - a[0], uy = p[1] - a[1], vx = b[0] - p[0], vy = b[1] - p[1];
    const lu = Math.hypot(ux, uy), lv = Math.hypot(vx, vy); if (lu) { ux /= lu; uy /= lu; } if (lv) { vx /= lv; vy /= lv; }
    if (i) len += lu;
    let tx = ux + vx, ty = uy + vy; const lt = Math.hypot(tx, ty) || 1; tx /= lt; ty /= lt;
    const dot = lu && lv ? Math.max(-1, Math.min(1, ux * vx + uy * vy)) : 1, sharp = dot < 0.75, miter = Math.min(1.9, 1 / Math.sqrt(Math.max(0.08, (1 + dot) / 2)));
    return { x: p[0], y: p[1], nx: ty, ny: -tx, len, sharp, miter };
  });
}
const smooth = (pts, closed) => { // Catmull-Rom through [x, y, corner]
  const n = pts.length, at = i => closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]; let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2), k = 1 / 6;
    const a = p1[2] ? [p1[0] + (p2[0] - p1[0]) / 3, p1[1] + (p2[1] - p1[1]) / 3] : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k];
    const b = p2[2] ? [p2[0] - (p2[0] - p1[0]) / 3, p2[1] - (p2[1] - p1[1]) / 3] : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${r1(a[0])} ${r1(a[1])} ${r1(b[0])} ${r1(b[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
};
const area = P => { let a = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; a += p.x * q.y - q.x * p.y; }); return a; };

/** The outer contour: the shape blown up by w, heavier towards the shadow (down right), lighter towards the light. */
export function ring(s, w = 5, k = 0.3, step = 9) {
  const { segs } = geo(s), P = walk(segs, true, step), sg = area(P) > 0 ? 1 : -1;
  return smooth(P.map(p => { const nx = p.nx * sg, ny = p.ny * sg, v = w * (1 - k + k * (nx * 0.55 + ny * 0.83)) * (p.sharp ? p.miter : 1); return [p.x + nx * v, p.y + ny * v, p.sharp]; }), true);
}
/** One pull of the pen. a and b: how much of the length the line needs to swell and to run out. */
export function ink(s, w = 3, a = 0.3, b = 0.5, c = INK, tip = 0.14) {
  const { segs } = geo(s), P = walk(segs, false, 7), L = P.at(-1).len || 1, ease = x => x * (2 - x);
  const half = P.map(p => { const t = p.len / L, u = a ? Math.min(1, t / a) : 1, v = b ? Math.min(1, (1 - t) / b) : 1; return w / 2 * (tip + (1 - tip) * ease(u) * ease(v)); });
  const l = P.map((p, i) => [p.x + p.nx * half[i], p.y + p.ny * half[i], !i || i === P.length - 1 || p.sharp]), r = P.map((p, i) => [p.x - p.nx * half[i], p.y - p.ny * half[i], !i || i === P.length - 1 || p.sharp]).reverse();
  return `<path d="${smooth([...l, ...r], true)}" fill="${c}"/>`;
}
export const fill = (s, c, more = '') => `<path d="${path(s)}" fill="${c}" ${more}/>`;
export const dot = (x, y, r, c = INK) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
export const oval = (x, y, a, b, c = INK, rot = 0) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''}/>`;
export const at = (inner, x = 0, y = 0, s = 1, rot = 0, cx = 0, cy = 0) => `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot} ${cx} ${cy})` : ''}${s !== 1 ? ` scale(${Array.isArray(s) ? s.join(' ') : s})` : ''}">${inner}</g>`;

/** A form: contour, flat colour, and inside its edge whatever is drawn on it (shadow plane, highlight). rim = a sliver of light on the right edge. */
export function form(s, c, inside = '', { w = 5, k = 0.3, rim = '', dx = -4, dy = -1.5, line = INK } = {}) {
  const d = path(s), outer = w ? `<path d="${ring(s, w, k)}" fill="${line}"/>` : '';
  if (!inside && !rim) return `${outer}<path d="${d}" fill="${c}"/>`;
  const i = uid('c'), clip = `<clipPath id="${i}"><path d="${d}"/></clipPath>`;
  if (!rim) return `${outer}${clip}<path d="${d}" fill="${c}"/><g clip-path="url(#${i})">${inside}</g>`;
  return `${outer}${clip}<path d="${d}" fill="${rim}"/><g clip-path="url(#${i})"><g transform="translate(${dx} ${dy})"><g clip-path="url(#${i})"><path d="${d}" fill="${c}"/>${inside}</g></g></g>`;
}
