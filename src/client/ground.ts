// The land, the water and the fog: three textures and two shaders instead of thousands of tiles.
import * as Phaser from 'phaser';
import { HH, HW } from './iso.ts';
import { BUILDINGS } from '../sim/data.ts';
import type { Fog } from './fog.ts';
import type { Building, Sim } from '../sim/sim.ts';
import { R_TREE, T_BRIDGE, T_DIRT, T_LUSH, T_ROAD, T_SAND, T_WATER } from '../sim/map.ts';

const HEAD = `
#pragma phaserTemplate(shaderName)
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform float uTime;
uniform float uSize;
uniform sampler2D uA;
uniform sampler2D uB;
uniform sampler2D uN;
uniform sampler2D uD;
vec2 flip(vec2 q){ return vec2(q.x, 1.0 - q.y); }
// picture position (0..1 over the diamond) to tiles
vec2 tile(vec2 o){ float X = (o.x - 0.5) * 2.0, Y = (1.0 - o.y) * 2.0; return vec2(X + Y, Y - X) * 0.5 * uSize; }
`;
const LAND = `${HEAD}
void main(){
  vec2 p = tile(outTexCoord);
  vec2 s = vec2(outTexCoord.x * ${(HW * 2).toFixed(1)}, (1.0 - outTexCoord.y) * ${(HH * 2).toFixed(1)}) * uSize; // world pixels
  vec3 n1 = texture2D(uN, p * 0.043).rgb;
  vec3 n2 = texture2D(uN, p * 0.19 + 0.37).rgb;
  vec3 n3 = texture2D(uN, p * 0.61).rgb;
  vec3 d1 = texture2D(uD, s / 512.0).rgb;
  vec2 w = (n1.rg - 0.5) * 0.9 + (n2.gr - 0.5) * 0.62;
  vec2 q = clamp(p + w, vec2(0.02), vec2(uSize - 0.02));
  vec2 uv = flip(q / uSize);
  vec3 a = texture2D(uA, uv).rgb;
  vec3 b = texture2D(uB, uv).rgb;
  float k = (n2.r - 0.5) * 0.5 + (n3.g - 0.5) * 0.42;
  float water = a.r, dirt = smoothstep(0.34, 0.70, a.b + k), lush = smoothstep(0.25, 0.8, b.g + k);
  float roadM = b.r + k * 0.75, sandM = a.g + k * 0.6;
  float road = smoothstep(0.30, 0.58, roadM), sand = smoothstep(0.34, 0.56, sandM);
  // meadow: olive washes with pen strokes
  vec3 col = mix(vec3(0.490, 0.570, 0.280), vec3(0.585, 0.640, 0.345), smoothstep(0.30, 0.70, n1.r));
  col = mix(col, vec3(0.660, 0.665, 0.380), smoothstep(0.54, 0.80, n1.b) * 0.62);
  col = mix(col, mix(vec3(0.385, 0.490, 0.225), vec3(0.455, 0.555, 0.265), n2.r), lush * 0.85);
  col *= 0.93 + 0.14 * n3.r;
  col *= mix(1.0, d1.r * 2.0, 0.62);
  // bare earth
  vec3 soil = mix(vec3(0.660, 0.540, 0.365), vec3(0.735, 0.615, 0.430), n2.g) * (0.93 + 0.14 * n3.r);
  soil *= mix(1.0, d1.r * 2.0, 0.35);
  col = mix(col, soil, dirt * 0.9);
  // roads: trodden earth at the edge, cobbles in the middle
  vec3 way = mix(vec3(0.715, 0.605, 0.430), vec3(0.785, 0.680, 0.500), n2.b) * (0.95 + 0.10 * n3.r);
  float cob = smoothstep(0.50, 0.74, roadM + (n1.g - 0.5) * 0.35);
  vec3 stones = mix(vec3(0.270, 0.205, 0.145), mix(vec3(0.730, 0.650, 0.520), vec3(0.860, 0.790, 0.660), d1.g), smoothstep(0.04, 0.30, d1.g));
  way = mix(way, stones, cob * 0.72);
  col = mix(col, way, road);
  // sand with a darker lip where the meadow ends
  vec3 beach = mix(vec3(0.760, 0.640, 0.440), vec3(0.840, 0.730, 0.530), n2.r) * (0.95 + 0.10 * n3.g);
  beach *= mix(1.0, d1.r * 2.0, 0.28);
  col = mix(col, beach, sand * (1.0 - road * 0.7));
  float lip = smoothstep(0.26, 0.36, sandM) * smoothstep(0.50, 0.38, sandM);
  col *= 1.0 - 0.30 * lip * (1.0 - road) * smoothstep(0.35, 0.6, n3.r + 0.18);
  // relief, lit from the upper left of the picture
  float e = texture2D(uN, p * 0.19 + 0.37 + vec2(0.016, 0.0)).r;
  col *= 1.0 + (n2.r - e) * 0.34;
  col *= 1.0 - 0.36 * smoothstep(0.1, 0.9, b.b); // shade under woods
  // water
  float edge = water + (n2.r - 0.5) * 0.17 + (n3.g - 0.5) * 0.06;
  col = mix(col, beach * vec3(0.72, 0.70, 0.68), smoothstep(0.30, 0.43, edge));
  float inW = smoothstep(0.440, 0.462, edge);
  if (inW > 0.0) {
    float deep = smoothstep(0.83, 0.89, edge + (n1.g - 0.5) * 0.16 + sin(uTime * 0.25 + n1.r * 9.0) * 0.012);
    vec3 sea = mix(vec3(0.440, 0.660, 0.700), vec3(0.330, 0.560, 0.665), smoothstep(0.46, 0.80, edge));
    sea = mix(sea, vec3(0.215, 0.400, 0.585), deep * 0.80);
    sea *= 0.95 + 0.12 * n3.r;
    // brush strokes drift with the current
    vec2 f = vec2(uTime * 7.0, uTime * 3.0);
    float st = texture2D(uD, (s + f) / 512.0).b, st2 = texture2D(uD, (s * 1.27 - f * 0.8 + 170.0) / 512.0).b;
    float tw = 0.55 + 0.45 * sin(uTime * 1.3 + n2.g * 22.0);
    sea = mix(sea, vec3(0.90, 0.955, 0.965), smoothstep(0.35, 0.9, st * tw + st2 * (1.0 - tw)) * 0.62);
    // white lines hug the shore
    float t = uTime * 0.05, l1 = abs(edge - 0.492 - 0.012 * sin(uTime * 0.9 + n1.b * 14.0)), l2 = abs(edge - 0.555 - 0.02 * sin(uTime * 0.7 + n1.r * 17.0));
    float brk = smoothstep(0.30, 0.55, texture2D(uN, p * 0.31 + vec2(t, -t)).g);
    sea = mix(sea, vec3(0.93, 0.965, 0.955), max(smoothstep(0.016, 0.006, l1) * 0.92, smoothstep(0.013, 0.004, l2) * 0.7 * brk));
    sea *= 1.0 - 0.45 * smoothstep(0.474, 0.452, edge); // ink at the bank
    col = mix(col, sea, inW);
  }
  // the board ends in dark wood
  vec2 m = min(p, uSize - p); float rim = min(m.x, m.y);
  col = mix(vec3(0.085, 0.066, 0.052), col, smoothstep(-0.05, 0.12, rim));
  gl_FragColor = vec4(col, 1.0);
}`;
const FOG = `${HEAD}
void main(){
  vec2 p = tile(outTexCoord);
  vec2 f = vec2(uTime * 0.0045, uTime * 0.002);
  float n1 = texture2D(uN, p * 0.021 + f).r, n2 = texture2D(uN, p * 0.063 - f * 1.7).g;
  vec2 q = clamp(p + (vec2(n1, n2) - 0.5) * 1.5, vec2(0.02), vec2(uSize - 0.02));
  float s = 1.0 / uSize; vec2 u = flip(q / uSize);
  float d = texture2D(uA, u).r * 0.36 + (texture2D(uA, u + vec2(s, 0.0)).r + texture2D(uA, u - vec2(s, 0.0)).r + texture2D(uA, u + vec2(0.0, s)).r + texture2D(uA, u - vec2(0.0, s)).r) * 0.16;
  float dim = smoothstep(0.05, 0.45, d) * 0.42;
  float dark = smoothstep(0.55, 0.93, d);
  float cl = n1 * 0.62 + n2 * 0.38;
  vec3 veil = mix(vec3(0.090, 0.076, 0.062), vec3(0.205, 0.176, 0.142), smoothstep(0.36, 0.66, cl));
  vec3 c = mix(vec3(0.070, 0.066, 0.070), veil, dark);
  float a = mix(dim, 1.0, dark);
  // slow cloud shadows over open land
  a = max(a, smoothstep(0.56, 0.70, texture2D(uN, p * 0.0125 + f * 1.8).r) * 0.11);
  vec2 m = min(p, uSize - p); if (min(m.x, m.y) < -0.2) a = 0.0;
  gl_FragColor = vec4(c * a, a);
}`;

/** Pen and brush work, tileable: r grass strokes around .5, g cobbles (0 is ink), b light on water. */
function drawnTexture(s: Phaser.Scene) {
  if (s.textures.exists('drawn')) return;
  const N = 512, sheet = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c.getContext('2d', { willReadFrequently: true })!; };
  let seed = 77; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, rr = (a: number, b: number) => a + rnd() * (b - a);
  const wrap = (g: CanvasRenderingContext2D, x: number, y: number, r: number, f: () => void) => { for (const ox of [0, N, -N]) for (const oy of [0, N, -N]) { if (x + ox < -r || x + ox > N + r || y + oy < -r || y + oy > N + r) continue; g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } };
  // grass
  const a = sheet(); a.fillStyle = '#808080'; a.fillRect(0, 0, N, N); a.lineCap = 'round';
  for (let i = 0; i < 340; i++) { const x = rnd() * N, y = rnd() * N, w = rr(14, 60), l = rnd() > 0.5, al = rr(0.03, 0.09); wrap(a, x, y, 70, () => { a.globalAlpha = al; a.fillStyle = l ? '#fff' : '#000'; a.beginPath(); a.ellipse(0, 0, w, w * 0.42, 0, 0, 7); a.fill(); }); }
  for (let i = 0; i < 2600; i++) { const x = rnd() * N, y = rnd() * N, len = rr(3, 8), dx = rr(-2.5, 2.5), l = rnd() > 0.52, al = rr(0.12, 0.42); wrap(a, x, y, 10, () => { a.globalAlpha = al; a.strokeStyle = l ? '#fff' : '#101008'; a.lineWidth = rr(0.8, 1.5); a.beginPath(); a.moveTo(0, 0); a.quadraticCurveTo(dx * 0.3, -len * 0.6, dx, -len); a.stroke(); }); }
  for (let i = 0; i < 90; i++) { const x = rnd() * N, y = rnd() * N; const bl = Array.from({ length: 5 }, (_, k) => [k * 2.4 - 5, rr(5, 11), rr(-3, 3)] as const); wrap(a, x, y, 16, () => { a.globalAlpha = 0.5; a.strokeStyle = '#12160a'; a.lineWidth = 1.3; for (const [bx, h, d] of bl) { a.beginPath(); a.moveTo(bx, 0); a.quadraticCurveTo(bx + d * 0.3, -h * 0.6, bx + d, -h); a.stroke(); } }); }
  // cobbles: nearest-seed cells, flattened by the view
  const P: [number, number, number][] = [], cx = 22, cy = 34;
  for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) P.push([((i + (j % 2) * 0.5 + rr(-0.3, 0.3)) / cx) * N, ((j + rr(-0.28, 0.28)) / cy) * N, rr(0.45, 1)]);
  const cob = new Float32Array(N * N), KY = 1.5;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let d0 = 1e9, d1 = 1e9, v = 0; const ci = Math.floor((x / N) * cx), cj = Math.floor((y / N) * cy);
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const p = P[((((cj + j) % cy) + cy) % cy) * cx + ((((ci + i) % cx) + cx) % cx)]!; let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); if (dx > N / 2) dx = N - dx; if (dy > N / 2) dy = N - dy; const d = Math.sqrt(dx * dx + dy * dy * KY * KY); if (d < d0) { d1 = d0; d0 = d; v = p[2]; } else if (d < d1) d1 = d; }
    const e = Math.min(1, Math.max(0, (d1 - d0 - 1.6) / 3.2)); cob[y * N + x] = e * (0.34 + 0.6 * v * (1 - Math.max(0, d0 - 6) * 0.03));
  }
  // light on water: short tapered brush marks lying flat
  const c = sheet(); c.fillStyle = '#000'; c.fillRect(0, 0, N, N); c.strokeStyle = '#fff'; c.lineCap = 'round';
  for (let i = 0; i < 120; i++) { const x = rnd() * N, y = rnd() * N, w = rr(6, 26), h = rr(1, 2.4), al = rr(0.4, 1), b = rr(-3, 3); wrap(c, x, y, 30, () => { c.globalAlpha = al; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-w, 0); c.quadraticCurveTo(0, -h + b, w, 0); c.quadraticCurveTo(0, h + b, -w, 0); c.fill(); }); }
  const da = a.getImageData(0, 0, N, N).data, dc = c.getImageData(0, 0, N, N).data, t = s.textures.createCanvas('drawn', N, N)!, g = t.getContext(), im = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { im.data[i * 4] = da[i * 4]!; im.data[i * 4 + 1] = cob[i]! * 255; im.data[i * 4 + 2] = dc[i * 4]!; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); t.refresh();
}

/** Tileable noise: r and g smooth octaves, b short grass strokes. */
function noiseTexture(s: Phaser.Scene) {
  if (s.textures.exists('noise')) return;
  const N = 256, t = s.textures.createCanvas('noise', N, N)!, g = t.getContext(), im = g.createImageData(N, N);
  let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const layer = (oct: number[]) => {
    const out = new Float32Array(N * N); let sum = 0;
    for (const [i, c] of oct.entries()) {
      const amp = 1 / 1.75 ** i; sum += amp; const v = Array.from({ length: c * c }, rnd), st = N / c;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = x / st, fy = y / st, x0 = Math.floor(fx), y0 = Math.floor(fy); let u = fx - x0, w = fy - y0; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
        const q = (a: number, b: number) => v[(b % c) * c + (a % c)]!;
        out[y * N + x]! += amp * ((q(x0, y0) * (1 - u) + q(x0 + 1, y0) * u) * (1 - w) + (q(x0, y0 + 1) * (1 - u) + q(x0 + 1, y0 + 1) * u) * w);
      }
    }
    let lo = 1e9, hi = -1e9; for (const x of out) { lo = Math.min(lo, x / sum); hi = Math.max(hi, x / sum); }
    return out.map((x) => (x / sum - lo) / (hi - lo));
  };
  const r = layer([4, 8, 16, 32, 64]), gg = layer([5, 10, 20, 40, 80]);
  const b = new Float32Array(N * N).fill(0.5);
  for (let i = 0; i < 2300; i++) { const x = rnd() * N, y = rnd() * N, h = 5 + rnd() * 9, l = rnd() > 0.45 ? 1 : 0.05, dx = rnd() * 0.7 - 0.35; for (let k = 0; k < h; k++) { const X = ((Math.floor(x + dx * k) % N) + N) % N, Y = ((Math.floor(y - k) % N) + N) % N; const q = b[Y * N + X]!; b[Y * N + X] = q + (l - q) * 0.5 * (1 - k / h); } }
  for (let i = 0; i < N * N; i++) { im.data[i * 4] = r[i]! * 255; im.data[i * 4 + 1] = gg[i]! * 255; im.data[i * 4 + 2] = b[i]! * 255; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); t.refresh();
}

export class Ground {
  private fogTex: Phaser.Textures.CanvasTexture;
  private fogImg: ImageData;
  private a: Phaser.Textures.CanvasTexture;
  private b: Phaser.Textures.CanvasTexture;
  private worn = new Set<number>();
  private woods: Float32Array;
  private keys: string[];
  land: Phaser.GameObjects.Shader;
  veil: Phaser.GameObjects.Shader;

  constructor(private s: Phaser.Scene, private sim: Sim, private fog: Fog, id: number) {
    noiseTexture(s); drawnTexture(s);
    const n = sim.n, M = sim.map;
    this.keys = [`ga${id}`, `gb${id}`, `gf${id}`];
    const A = (this.a = s.textures.createCanvas(this.keys[0]!, n, n)!); this.b = s.textures.createCanvas(this.keys[1]!, n, n)!; this.fogTex = s.textures.createCanvas(this.keys[2]!, n, n)!;
    const blur = (f: (i: number) => number, passes = 1) => { let v = Float32Array.from({ length: n * n }, (_, i) => f(i)); for (let k = 0; k < passes; k++) { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, c = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = Math.min(n - 1, Math.max(0, x + i)), Y = Math.min(n - 1, Math.max(0, y + j)), w = i && j ? 1 : i || j ? 2 : 4; a += v[Y * n + X]! * w; c += w; } o[y * n + x] = a / c; } v = o; } return v; };
    const T = (t: number) => (i: number) => (M.terrain[i] === t ? 1 : 0);
    // blurred water doubles as depth: .5 sits on the shore line
    const wet = (i: number) => (M.terrain[i] === T_WATER || M.terrain[i] === T_BRIDGE ? 1 : 0), w1 = blur(wet, 1), w2 = blur(wet, 4), sand = blur(T(T_SAND), 1), dirt = blur(T(T_DIRT), 1), road = blur(T(T_ROAD), 1), lush = blur(T(T_LUSH), 1);
    this.woods = blur((i) => (M.resType[i] === R_TREE ? 1 : 0), 1);
    const g = A.getContext(), im = g.createImageData(n, n), im2 = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { im.data[i * 4] = Math.min(1, w1[i]! * 0.62 + w2[i]! * 0.44) * 255; im.data[i * 4 + 1] = sand[i]! * 255; im.data[i * 4 + 2] = dirt[i]! * 255; im.data[i * 4 + 3] = 255; im2.data[i * 4] = road[i]! * 255; im2.data[i * 4 + 1] = lush[i]! * 255; im2.data[i * 4 + 2] = this.woods[i]! * 255; im2.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); A.refresh(); this.b.getContext().putImageData(im2, 0, 0); this.b.refresh();
    this.fogImg = new ImageData(fog.px, n, n);
    this.drawFog();
    for (const k of this.keys) s.textures.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR);
    const mk = (name: string, src: string, tex: string[]) => s.add.shader({ name, fragmentSource: src, initialUniforms: { uA: 0, uB: 1, uN: 2, uD: 3, uSize: n }, setupUniforms: (set: (n: string, v: unknown) => void) => { set('uTime', (s.game.loop.time / 1000) % 3600); set('uSize', n); set('uA', 0); set('uB', 1); set('uN', 2); set('uD', 3); } }, 0, n * HH, n * HW * 2, n * HH * 2, tex);
    this.land = mk('RayatLand', LAND, [this.keys[0]!, this.keys[1]!, 'noise', 'drawn']).setDepth(-90000);
    this.veil = mk('RayatFog', FOG, [this.keys[2]!, this.keys[1]!, 'noise', 'drawn']).setDepth(90000);
  }
  drawFog() { this.fogTex.getContext().putImageData(this.fogImg, 0, 0); this.fogTex.refresh(); }
  /** Trodden earth round a new building. */
  wear(b: Building) {
    if (this.worn.has(b.id) || b.t === 'farm' || b.t === 'beacon') return; this.worn.add(b.id);
    const n = this.sim.n, wall = BUILDINGS[b.t].wall, m = wall ? 0 : 1, x0 = Math.max(0, b.x - m), y0 = Math.max(0, b.y - m), w = Math.min(n - x0, b.w + m * 2), h = Math.min(n - y0, b.w + m * 2), paved = b.t === 'hall' || b.t === 'castle' || b.t === 'smithy';
    const c = paved ? this.b : this.a, ch = paved ? 0 : 2, g = c.getContext(), d = g.getImageData(x0, y0, w, h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const X = x0 + i, Y = y0 + j, inn = X >= b.x && X < b.x + b.w && Y >= b.y && Y < b.y + b.w, k = (j * w + i) * 4 + ch; d.data[k] = Math.max(d.data[k]!, wall ? 110 : inn ? 235 : 96); }
    g.putImageData(d, x0, y0); c.refresh();
  }
  /** the ground brightens where a tree fell */
  clearWood(i: number) { const n = this.sim.n, x = i % n, y = Math.floor(i / n), g = this.b.getContext(), d = g.getImageData(x, y, 1, 1); d.data[2]! *= 0.35; g.putImageData(d, x, y); this.b.refresh(); }
  destroy() { this.land.destroy(); this.veil.destroy(); for (const k of this.keys) this.s.textures.remove(k); void this.fog; }
}
