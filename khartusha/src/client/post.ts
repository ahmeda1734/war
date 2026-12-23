// The last touches on the picture: glow, colour, dirt on the lens.
import * as THREE from 'three';
import { BlendFunction, BloomEffect, Effect, EffectAttribute, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { lens } from './blood.ts';
import { once } from './kit.ts';

export interface Mood { name: string; lamp: number; lampColor: number; moon: number; hearth: number; env: number; exposure: number; shadow: [number, number, number]; light: [number, number, number]; sat: number; contrast: number; moonColor: number; power: boolean }
/** One mood for each round. Rough on purpose: coarse lines, few colours, dark outlines. */
export const MOODS: Record<string, Mood> = {
  ink: { name: 'مطفي ومرسوم', lamp: 9.5, lampColor: 0xffdab4, moon: 1.4, hearth: 0.45, env: 0.8, exposure: 1.45, shadow: [1.03, 0.97, 0.95], light: [1.03, 0.985, 0.915], sat: 0.84, contrast: 1.12, moonColor: 0xc8a88c, power: true },
  night: { name: 'من تنطفي الكهرباء', lamp: 5, lampColor: 0xc9c7a8, moon: 4.2, hearth: 0.35, env: 0.8, exposure: 1.9, shadow: [0.78, 1.0, 1.18], light: [0.94, 1.0, 1.02], sat: 0.8, contrast: 1.12, moonColor: 0x86acd8, power: false },
};
/** The only colours a mood may use. Warm: soot, brick, tobacco, bone, blood, ember. Turquoise belongs to blank shells and the eye bead alone. */
const WARM = ['#050304', '#100a0a', '#1d1213', '#2b1b18', '#3c2621', '#50342b', '#694839', '#662721', '#8b372b', '#b04f3f', '#d98a4a', '#a87d3c', '#d3aa60', '#4b3c33', '#685446', '#85705a', '#a28d70', '#c0ac87', '#ddcba3', '#f0e4c6', '#2a0909', '#4a1210', '#75170f', '#9c2418', '#c43a2a', '#6e0f33', '#d81e5b', '#ff6f9c', '#f0501a', '#ff9a3c', '#1f5c5e', '#3a8a86', '#6fb5b0'];
const COLD = ['#0e161d', '#1a2a36', '#30444c', '#53696f', '#86999a', '#123b40', '#16201f', '#22302f'];
const INKS = { ink: WARM, night: [...WARM, ...COLD] }; const MOST = WARM.length + COLD.length;
const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255) as [number, number, number];
/** For every little cube of colours the four of the list that can be the nearest, so that nobody has to ask all forty for every point of the picture. */
const CUBE = 24, LO = -0.1, HI = 1.1; // contrast pushes some of them out of 0 to 1
function pick(list: string[]): THREE.Data3DTexture {
  const P = list.map(rgb), M = CUBE + 1, c = new Uint8Array(M ** 3), T = new Uint8Array(CUBE ** 3 * 4), at = (i: number) => LO + ((HI - LO) * i) / CUBE; let q = 0;
  for (let k = 0; k < M; k++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let bd = 99; const r = at(i), g = at(j), b = at(k); for (let n = 0; n < P.length; n++) { const p = P[n]!, x = r - p[0], y = g - p[1], z = b - p[2], l = 0.3 * x + 0.59 * y + 0.11 * z, m = x * x + y * y + z * z + 0.7 * l * l; if (m < bd) { bd = m; c[q] = n; } } q++; }
  for (let k = 0, o = 0; k < CUBE; k++) for (let j = 0; j < CUBE; j++) for (let i = 0; i < CUBE; i++, o += 4) { const a = i + M * (j + M * k), seen = new Map<number, number>(); for (const e of [0, 1, M, M + 1, M * M, M * M + 1, M * M + M, M * M + M + 1]) seen.set(c[a + e]!, (seen.get(c[a + e]!) ?? 0) + 1); const few = [...seen].sort((x, y) => y[1] - x[1]); for (let n = 0; n < 4; n++) T[o + n] = (few[n] ?? few[0]!)[0]; }
  const t = new THREE.Data3DTexture(T, CUBE, CUBE, CUBE); t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const picks = { ink: once(() => pick(INKS.ink)), night: once(() => pick(INKS.night)) };
export const LINES = { now: Number(new URLSearchParams(location.search).get('lines')) || 540 };
export const pixelRatio = () => LINES.now / innerHeight;
export class Grade extends Effect {
  constructor(m: Mood) {
    super('Grade', /* glsl */`
      uniform vec3 uShadow, uLight; uniform vec2 uK; uniform vec3 uInk[${MOST}]; uniform highp sampler3D uPick; uniform float uHit, uCut, uWet, uClear, uVeil, uDim, uThrob; uniform sampler2D uLens;
      // blood on the eye: how thick it is here, once it has got this far and as long as nobody blinked it away
      float film(vec2 p){ vec2 t = texture2D(uLens, p).rg; return max(0.0, t.r * smoothstep(t.g, t.g + 0.06, uWet) - 0.05 - uClear); }
      vec2 slope(vec2 p){ vec2 e = vec2(1.5 / 896.0, 1.5 / 504.0); return vec2(film(p + vec2(e.x, 0.0)) - film(p - vec2(e.x, 0.0)), film(p + vec2(0.0, e.y)) - film(p - vec2(0.0, e.y))); }
      void mainUv(inout vec2 uv) { if (uWet > 0.0 && uHit < 0.5) uv = clamp(uv - slope(uv) * vec2(0.20, 0.34), vec2(0.002), vec2(0.998)); }
      float b2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
      float bayer(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a) - 0.47; }
      float bend(float d, vec2 uv, vec2 o){ return abs(readDepth(uv + o) + readDepth(uv - o) - 2.0 * d); }
      vec3 lin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        vec3 c = inputColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        // the instant of a shot: only a shape against a colour, and whatever burns in it
        if (uHit > 0.5) { float near = step(-getViewZ(depth), uCut) * step(l, 0.30); vec3 paper = uHit < 1.5 ? vec3(0.94, 0.89, 0.78) : vec3(0.61, 0.14, 0.09); outputColor = vec4(lin(mix(paper, vec3(0.02, 0.012, 0.016), near)), inputColor.a); return; }
        c = mix(vec3(l), c, uK.x); c *= mix(uShadow, uLight, smoothstep(0.02, 0.5, l));
        vec2 q = uv - 0.5; q.x *= 0.92; c *= mix(1.0, 0.22 - 0.12 * uThrob, smoothstep(0.34 - 0.12 * uThrob, 0.88 - 0.16 * uThrob, length(q))) * uDim;
        float wet = 0.0; vec2 tilt = vec2(0.0); if (uWet > 0.0) { wet = film(vUv); tilt = slope(vUv); }
        // a line wherever one thing ends and another begins
        float e = max(bend(depth, uv, vec2(texelSize.x, 0.0)), bend(depth, uv, vec2(0.0, texelSize.y))) / max(1.0 - depth, 1e-5);
        c *= 1.0 - smoothstep(0.012, 0.045, e) * 0.72 * (1.0 - step(0.001, wet)) * smoothstep(0.35, 0.95, inputColor.a); // fire and blood in the air have made the alpha small
        // thin, it colours what is behind it; thick, there is nothing behind it any more; and the lamp stands in every drop
        if (wet > 0.0) { c = c * exp(-wet * vec3(3.2, 15.0, 17.0)) + mix(vec3(0.115, 0.0062, 0.0046), vec3(0.026, 0.0014, 0.0016), smoothstep(0.10, 0.66, wet)) * (1.0 - exp(-wet * 9.0)) * uDim; vec3 n = normalize(vec3(-tilt * 8.0, 1.0)); c += vec3(0.90, 0.50, 0.34) * pow(max(0.0, dot(n, normalize(vec3(-0.34, 0.72, 0.60)))), 60.0) * 0.9 * uDim; }
        c *= mix(vec3(1.0), vec3(1.0, 0.46, 0.40), uVeil);
        vec3 s = pow(max(c, 0.0), vec3(1.0 / 2.2)); s = (s - 0.42) * uK.y + 0.42;
        s += bayer(uv * resolution) * 0.05; vec4 few = texture(uPick, (s - ${LO.toFixed(1)}) / ${(HI - LO).toFixed(1)}) * 255.0 + 0.5; vec3 best = uInk[0]; float bd = 9.0; for (int i = 0; i < 4; i++) { vec3 ink = uInk[int(few[i])], d = s - ink; float y = dot(d, vec3(0.3, 0.59, 0.11)); float m = dot(d, d) + 0.7 * y * y; if (m < bd) { bd = m; best = ink; } }
        outputColor = vec4(lin(best), inputColor.a);
      }`, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH, uniforms: new Map<string, THREE.Uniform>([['uShadow', new THREE.Uniform(new THREE.Vector3())], ['uLight', new THREE.Uniform(new THREE.Vector3())], ['uK', new THREE.Uniform(new THREE.Vector2())], ['uInk', new THREE.Uniform(Array.from({ length: MOST }, () => new THREE.Vector3()))], ['uPick', new THREE.Uniform(null)], ['uHit', new THREE.Uniform(0)], ['uCut', new THREE.Uniform(2)], ['uWet', new THREE.Uniform(0)], ['uClear', new THREE.Uniform(0)], ['uVeil', new THREE.Uniform(0)], ['uDim', new THREE.Uniform(1)], ['uThrob', new THREE.Uniform(0)], ['uLens', new THREE.Uniform(lens())]]) }); this.mood(m);
  }
  private u(n: string) { return this.uniforms.get(n)!; }
  mood(m: Mood) { const list = m.power ? INKS.ink : INKS.night; list.forEach((h, i) => (this.u('uInk').value[i] as THREE.Vector3).set(...rgb(h))); this.u('uPick').value = picks[m.power ? 'ink' : 'night'](); this.u('uShadow').value.set(...m.shadow); this.u('uLight').value.set(...m.light); this.u('uK').value.set(m.sat, m.contrast); }
  /** 0 off, 1 bone, 2 blood; nearer than `cut` metres is the shape */
  hit(kind: 0 | 1 | 2, cut = 2) { this.u('uHit').value = kind; this.u('uCut').value = cut; }
  private goal = 0;
  /** It hits the eye: most of it at once, the rest runs. 1 is the worst there is. */
  hurt(k: number) { this.goal = Math.max(this.goal, k); this.u('uWet').value = Math.max(this.u('uWet').value as number, this.goal * 0.62); this.u('uClear').value = 0; this.u('uVeil').value = Math.min(1, 0.45 + k * 0.5); }
  /** An eyelid takes that much of it away: 1 is all. */
  wipe(k: number) { if (k >= 1) { this.goal = 0; this.u('uWet').value = this.u('uClear').value = 0; } else this.u('uClear').value = Math.max(this.u('uClear').value as number, k); }
  tick(dt: number) { const w = this.u('uWet'); w.value += (this.goal - w.value) * (1 - Math.exp(-dt * 0.9)); this.u('uVeil').value *= Math.exp(-dt * 0.55); }
  set dim(v: number) { this.u('uDim').value = v; } get dim() { return this.u('uDim').value as number; }
  /** a beat of the heart: the corners close in, 1 is the hardest */
  set throb(v: number) { this.u('uThrob').value = v; }
  set colour(v: number) { this.u('uK').value.x = v; }
}
export function makeComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, mood: Mood): { composer: EffectComposer; ao: N8AOPostPass; grade: Grade } {
  const c = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType }); c.addPass(new RenderPass(scene, camera)); const s = renderer.getDrawingBufferSize(new THREE.Vector2());
  const ao = new N8AOPostPass(scene, camera, s.x, s.y); ao.configuration.aoRadius = 0.35; ao.configuration.distanceFalloff = 0.6; ao.configuration.intensity = 3.2; ao.configuration.halfRes = false; ao.configuration.color = new THREE.Color(0x000000); /* less of it behind the light of the lamp; said here, because otherwise it looks through the whole room for something to see through before every picture */ ao.configuration.transparencyAware = true; c.addPass(ao);
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.3, intensity: 0.35, radius: 0.6 }); const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }); const grade = new Grade(mood);
  c.addPass(new EffectPass(camera, bloom, tone, grade)); return { composer: c, ao, grade };
}
