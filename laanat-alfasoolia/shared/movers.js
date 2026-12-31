// Everything on the river that moves by itself. Where it is depends on the time alone, so the rules, the picture and the made-up friends all
// see the same thing and nothing of it has to go over the line. A part stands `d` metres right of the river's middle and `f` metres
// ahead of its place; `a` turns it (0 = lying across the river), `l` and `r` are half its length and its thickness, `h` is how high it hangs.
import { clamp, wrap } from './river.js';

const TAU = Math.PI * 2, round = (x, n) => ((x % n) + n) % n, ease = (t) => { const k = clamp(t); return k * k * (3 - 2 * k); };
export const MOVES = new Set(['wheel', 'herd', 'net', 'rotor', 'boat', 'swing', 'doors', 'jaws', 'drop', 'saw']);
/** a touch of these bursts the ring; the others only push */
export const DEADLY = new Set(['wheel', 'swing', 'jaws', 'saw']);
/** lower than this it meets the raft */
export const LOW = 0.95;
export const FALL_TIME = 1.25, SINK_TIME = 0.55;

/** the giant wheel's turn: paddle i hangs at this angle + i · TAU / n, 0 = straight down */
export const wheelTurn = (q, t) => q.v * t + (q.at0 ?? 0);
/** 1 = the net is in the water, 0 = high above it; `warn` trembles before it comes down */
export function netLow(q, t) { const p = round(t + (q.at0 ?? 0), q.every); return { low: ease(p / 0.35) * (1 - ease((p - q.down) / 0.5)), warn: clamp((p - q.every + 0.8) / 0.8) }; }
/** the pontoon's arms: 0 = shut, 1 = open */
export function doorOpen(q, t) { const p = round(t + (q.at0 ?? 0), q.every); return ease(p / 0.6) * (1 - ease((p - q.open) / 0.6)); }
/** the crusher: 1 = shut; `warn` shakes before the blow */
export function jawShut(q, t) { const p = round(t + (q.at0 ?? 0), q.every); return { shut: p < 0.9 ? ease(p / 0.28) : 1 - ease((p - 0.9) / 0.55), warn: clamp((p - q.every + 0.7) / 0.7) }; }
/** something falls from the bridge: 0..1 on its way down (the shadow grows), then it sinks */
export function dropAt(q, t) { const p = round(t + (q.at0 ?? 0), q.every); return { fall: p / FALL_TIME, p, h: p < FALL_TIME ? 17 * (1 - (p / FALL_TIME) ** 2) : -2.4 * clamp((p - FALL_TIME) / SINK_TIME), n: Math.floor((t + (q.at0 ?? 0)) / q.every) }; }
/** wind over the hanging channel: how hard it blows now, 0..1 */
export function gust(q, t) { const p = round(t + (q.at0 ?? 0), q.every); return ease(p / 0.5) * (1 - ease((p - q.on) / 0.6)); }

export function parts(q, t) {
  const T = t + (q.at0 ?? 0), half = q.half, out = [];
  if (q.k === 'wheel') for (let i = 0; i < q.n; i++) { const p = wrap(wheelTurn(q, t) + (i * TAU) / q.n); out.push({ d: q.R * Math.sin(p), f: 0, a: Math.PI / 2, l: 0.5, r: 0.42, h: q.up - q.R * Math.cos(p) }); }
  else if (q.k === 'herd') {
    const way = 2 * half + 6, one = (way + q.row.at(-1)) / q.v + q.rest, p = round(T, one * 2), back = p >= one, dir = back ? -q.dir : q.dir, gone = (back ? p - one : p) * q.v;
    q.row.forEach((o) => { const x = clamp(gone - o, 0, way), d = dir * (x - way / 2); out.push({ d, f: 0, a: 0, l: 0.72, r: 0.6, h: Math.abs(d) > half + 1.2 ? 9 : 0, dir, walks: x > 0 && x < way }); });
  } else if (q.k === 'net') { const { low } = netLow(q, t); out.push({ d: 0, f: 0, a: 0, l: half + 0.2, r: 0.22, h: low > 0.55 ? 0 : 9, wall: true }); }
  else if (q.k === 'rotor') out.push({ d: q.d, f: 0, a: q.v * T, l: q.len / 2 - q.w * 0.6, r: q.w, h: 0 });
  else if (q.k === 'saw') { out.push({ d: (q.d ?? 0) + q.A * Math.sin(q.v * T), f: 0, a: 0, l: 0.95, r: 0.18, h: 0, dir: Math.sign(q.v) * Math.cos(q.v * T) }); }
  else if (q.k === 'boat') { const way = 2 * half + 7, last = way / q.v, p = round(T, q.every), n = Math.floor(T / q.every); for (let k = 0; p + k * q.every < last; k++) { const d = q.dir * ((p + k * q.every) * q.v - way / 2); out.push({ d, f: 0, a: 0, l: q.len / 2 - 0.5, r: 0.5, h: Math.abs(d) > half + 1.5 ? 9 : 0, dir: q.dir, id: n - k }); } }
  else if (q.k === 'swing') { const x = Math.sin(q.v * T); out.push({ d: q.A * x, f: 0, a: 0, l: 0, r: q.r, h: 0.12 + 1.1 * x * x * x * x }); }
  else if (q.k === 'doors') { const k = doorOpen(q, t) * 1.24, len = half - 0.1; for (const e of [-1, 1]) out.push({ d: e * (half + 0.1) - (e * Math.cos(k) * len) / 2, f: (Math.sin(k) * len) / 2, a: Math.atan2(Math.sin(k), -e * Math.cos(k)), l: len / 2 - 0.42, r: 0.42, h: 0 }); }
  else if (q.k === 'jaws') { const { shut } = jawShut(q, t); for (const e of [-1, 1]) out.push({ d: e * (half + 2.6 - q.reach * shut), f: 0, a: 0, l: 1.3, r: 1.3, h: 0, jaw: true }); }
  else if (q.k === 'drop') { const { h } = dropAt(q, t); out.push({ d: q.d, f: 0, a: 0, l: 0, r: 0.95, h, falls: true }); }
  return out;
}
/** a part's place on the map and its turn there */
export function onMap(q, p, out = { x: 0, y: 0, a: 0 }) { const s = Math.sin(q.a), c = Math.cos(q.a); out.x = q.mx + s * p.d + c * p.f; out.y = q.my - c * p.d + s * p.f; out.a = q.a - Math.PI / 2 + p.a; return out; }
/** how far a point (d, f in the thing's own measures) is from the part's skin */
export function gapTo(p, d, f) { const c = Math.cos(p.a), s = Math.sin(p.a), x = d - p.d, y = f - p.f, u = clamp(x * c + y * s, -p.l, p.l); return Math.hypot(x - u * c, y - u * s) - p.r; }
