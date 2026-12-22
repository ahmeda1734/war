// The land, the water and the fog: three textures and two shaders instead of thousands of tiles.
import * as Phaser from 'phaser';
import { TILE } from './assets.ts';
import type { Fog } from './fog.ts';
import type { Sim } from '../sim/sim.ts';
import { R_TREE, T_DIRT, T_LUSH, T_ROAD, T_SAND, T_WATER } from '../sim/map.ts';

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
vec2 flip(vec2 q){ return vec2(q.x, 1.0 - q.y); }
`;
const LAND = `${HEAD}
void main(){
  vec2 p = vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize;
  vec3 n1 = texture2D(uN, p * 0.043).rgb;
  vec3 n2 = texture2D(uN, p * 0.19 + 0.37).rgb;
  vec3 n3 = texture2D(uN, p * 0.61).rgb;
  vec2 w = (n1.rg - 0.5) * 1.1 + (n2.gr - 0.5) * 0.7;
  vec2 uv = flip((p + w) / uSize);
  vec3 a = texture2D(uA, uv).rgb;
  vec3 b = texture2D(uB, uv).rgb;
  float k = (n2.r - 0.5) * 0.5 + (n3.g - 0.5) * 0.35;
  float water = a.r, sand = smoothstep(0.32, 0.62, a.g + k), dirt = smoothstep(0.36, 0.66, a.b + k), road = smoothstep(0.38, 0.60, b.r + k * 0.8), lush = smoothstep(0.25, 0.8, b.g + k);
  float blades = n3.b, big = n1.b;
  // grass
  vec3 col = mix(vec3(0.545, 0.690, 0.298), vec3(0.620, 0.745, 0.345), smoothstep(0.35, 0.68, n1.r));
  col = mix(col, vec3(0.700, 0.745, 0.372), smoothstep(0.56, 0.78, big) * 0.6);
  col = mix(col, mix(vec3(0.398, 0.588, 0.258), vec3(0.468, 0.650, 0.292), n2.r), lush);
  col *= 0.90 + 0.2 * blades;
  // earth, road, sand
  vec3 soil = mix(vec3(0.690, 0.525, 0.330), vec3(0.770, 0.610, 0.405), n2.g) * (0.92 + 0.16 * n3.r);
  col = mix(col, soil, dirt);
  vec3 way = mix(vec3(0.800, 0.690, 0.490), vec3(0.870, 0.770, 0.570), n2.b) * (0.90 + 0.18 * n3.r);
  way = mix(way, vec3(0.72, 0.65, 0.54), smoothstep(0.66, 0.74, n3.g) * 0.75);
  col = mix(col, mix(col, way, 0.92), road);
  vec3 beach = mix(vec3(0.900, 0.815, 0.590), vec3(0.955, 0.880, 0.680), n2.r) * (0.95 + 0.09 * n3.b);
  col = mix(col, beach, sand);
  // soft relief from the broad noise, lit from the upper left
  float e = texture2D(uN, p * 0.19 + 0.37 + vec2(0.012, 0.012)).r;
  col *= 1.0 + (n2.r - e) * 0.42;
  // shade under woods
  col *= 1.0 - 0.34 * smoothstep(0.1, 0.9, b.b);
  // water
  float edge = water + (n2.r - 0.5) * 0.20;
  float wet = smoothstep(0.30, 0.44, edge);
  col = mix(col, beach * vec3(0.80, 0.80, 0.78), wet * 0.85);
  float inW = smoothstep(0.44, 0.50, edge);
  if (inW > 0.0) {
    float depth = smoothstep(0.48, 1.0, edge);
    vec2 f = vec2(uTime * 0.012, uTime * 0.008);
    float c1 = texture2D(uN, p * 0.11 + f).g, c2 = texture2D(uN, p * 0.145 - f * 1.3 + 0.5).g;
    float ca = smoothstep(0.13, 0.0, abs(c1 - c2));
    vec3 sea = mix(vec3(0.360, 0.790, 0.770), vec3(0.085, 0.430, 0.590), depth);
    sea += ca * mix(0.20, 0.09, depth) + (c1 - 0.5) * 0.08;
    float wave = sin(edge * 62.0 - uTime * 1.5 + n1.r * 9.0) * 0.5 + 0.5;
    sea = mix(sea, vec3(0.94, 0.99, 0.97), smoothstep(0.72, 0.95, wave) * smoothstep(0.66, 0.49, edge) * 0.8);
    col = mix(col, sea, inW);
  }
  gl_FragColor = vec4(col, 1.0);
}`;
const FOG = `${HEAD}
void main(){
  vec2 p = vec2(outTexCoord.x, 1.0 - outTexCoord.y) * uSize;
  vec2 f = vec2(uTime * 0.0045, uTime * 0.002);
  float n1 = texture2D(uN, p * 0.021 + f).r, n2 = texture2D(uN, p * 0.063 - f * 1.7).g;
  vec2 q = p + (vec2(n1, n2) - 0.5) * 1.5;
  float s = 1.0 / uSize; vec2 u = flip(q / uSize);
  float d = texture2D(uA, u).r * 0.36 + (texture2D(uA, u + vec2(s, 0.0)).r + texture2D(uA, u - vec2(s, 0.0)).r + texture2D(uA, u + vec2(0.0, s)).r + texture2D(uA, u - vec2(0.0, s)).r) * 0.16;
  float dim = smoothstep(0.05, 0.45, d) * 0.46;
  float dark = smoothstep(0.55, 0.93, d);
  float cl = n1 * 0.62 + n2 * 0.38;
  vec3 veil = mix(vec3(0.062, 0.078, 0.140), vec3(0.150, 0.185, 0.285), smoothstep(0.36, 0.66, cl));
  vec3 c = mix(vec3(0.055, 0.065, 0.135), veil, dark);
  float a = mix(dim, 1.0, dark);
  // slow cloud shadows over open land
  a = max(a, smoothstep(0.56, 0.70, texture2D(uN, p * 0.0125 + f * 1.8).r) * 0.13);
  gl_FragColor = vec4(c * a, a);
}`;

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
  private b: Phaser.Textures.CanvasTexture;
  private woods: Float32Array;
  private keys: string[];
  land: Phaser.GameObjects.Shader;
  veil: Phaser.GameObjects.Shader;

  constructor(private s: Phaser.Scene, private sim: Sim, private fog: Fog, id: number) {
    noiseTexture(s);
    const n = sim.n, S = n * TILE, M = sim.map;
    this.keys = [`ga${id}`, `gb${id}`, `gf${id}`];
    const A = s.textures.createCanvas(this.keys[0]!, n, n)!; this.b = s.textures.createCanvas(this.keys[1]!, n, n)!; this.fogTex = s.textures.createCanvas(this.keys[2]!, n, n)!;
    const blur = (f: (i: number) => number, passes = 1) => { let v = Float32Array.from({ length: n * n }, (_, i) => f(i)); for (let k = 0; k < passes; k++) { const o = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let a = 0, c = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = Math.min(n - 1, Math.max(0, x + i)), Y = Math.min(n - 1, Math.max(0, y + j)), w = i && j ? 1 : i || j ? 2 : 4; a += v[Y * n + X]! * w; c += w; } o[y * n + x] = a / c; } v = o; } return v; };
    const T = (t: number) => (i: number) => (M.terrain[i] === t ? 1 : 0);
    // blurred water doubles as depth: .5 sits on the shore line
    const w1 = blur(T(T_WATER), 1), w2 = blur(T(T_WATER), 4), sand = blur(T(T_SAND), 1), dirt = blur(T(T_DIRT), 1), road = blur(T(T_ROAD), 1), lush = blur(T(T_LUSH), 1);
    this.woods = blur((i) => (M.resType[i] === R_TREE ? 1 : 0), 1);
    const g = A.getContext(), im = g.createImageData(n, n), im2 = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { im.data[i * 4] = Math.min(1, w1[i]! * 0.55 + w2[i]! * 0.45) * 255; im.data[i * 4 + 1] = sand[i]! * 255; im.data[i * 4 + 2] = dirt[i]! * 255; im.data[i * 4 + 3] = 255; im2.data[i * 4] = road[i]! * 255; im2.data[i * 4 + 1] = lush[i]! * 255; im2.data[i * 4 + 2] = this.woods[i]! * 255; im2.data[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); A.refresh(); this.b.getContext().putImageData(im2, 0, 0); this.b.refresh();
    this.fogImg = new ImageData(fog.px, n, n);
    this.drawFog();
    for (const k of this.keys) s.textures.get(k).setFilter(Phaser.Textures.FilterMode.LINEAR);
    const mk = (name: string, src: string, tex: string[]) => s.add.shader({ name, fragmentSource: src, initialUniforms: { uA: 0, uB: 1, uN: 2, uSize: n }, setupUniforms: (set: (n: string, v: unknown) => void) => { set('uTime', (s.game.loop.time / 1000) % 3600); set('uSize', n); set('uA', 0); set('uB', 1); set('uN', 2); } }, S / 2, S / 2, S, S, tex);
    this.land = mk('RayatLand', LAND, [this.keys[0]!, this.keys[1]!, 'noise']).setDepth(-1000);
    this.veil = mk('RayatFog', FOG, [this.keys[2]!, this.keys[1]!, 'noise']).setDepth(7000);
  }
  drawFog() { this.fogTex.getContext().putImageData(this.fogImg, 0, 0); this.fogTex.refresh(); }
  /** the ground brightens where a tree fell */
  clearWood(i: number) { const n = this.sim.n, x = i % n, y = Math.floor(i / n), g = this.b.getContext(), d = g.getImageData(x, y, 1, 1); d.data[2]! *= 0.35; g.putImageData(d, x, y); this.b.refresh(); }
  destroy() { this.land.destroy(); this.veil.destroy(); for (const k of this.keys) this.s.textures.remove(k); void this.fog; }
}
