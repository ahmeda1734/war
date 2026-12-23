// The last touches on the picture: glow, colour, dirt on the lens.
import * as THREE from 'three';
import { BlendFunction, BloomEffect, Effect, EffectAttribute, EffectComposer, EffectPass, RenderPass, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';
import { dice, paint } from './kit.ts';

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
export const LINES = { now: 540 };
export const pixelRatio = () => LINES.now / innerHeight;
/** Splashes on the eye itself: the red of the map says how early each spot is wet. */
function splashes(): THREE.CanvasTexture {
  const t = paint(768, 768, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); const r = dice(23); c.globalCompositeOperation = 'darken';
    const blob = (x: number, y: number, q: number, v: number, ax: number, ay: number) => { c.fillStyle = `rgb(${v},${v},${v})`; const n = 26, ph = r() * 9; c.beginPath(); for (let i = 0; i <= n; i++) { const a = (i / n) * 6.2832; const along = Math.max(0, Math.cos(a) * ax + Math.sin(a) * ay); const d = q * (0.72 + 0.16 * Math.sin(a * 3 + ph) + 0.12 * Math.sin(a * 7 + ph * 2) + along ** 6 * (0.5 + r() * 1.1)); c.lineTo(x + Math.cos(a) * d * 0.62, y + Math.sin(a) * d); } c.fill(); };
    for (let i = 0; i < 34; i++) { const a = r() * 6.2832, d = 0.33 + r() ** 0.7 * 0.30, ax = Math.cos(a), ay = Math.sin(a); const x = w / 2 + ax * d * w * 0.86, y = w / 2 + ay * d * w * 0.86, q = w * (0.012 + r() ** 3 * 0.085), v = 20 + Math.floor(r() * 190);
      blob(x, y, q, v, ax, ay); for (let k = 0; k < 9; k++) { const e = q * (1.2 + r() * 4), s = (r() - 0.5) * 0.7; blob(x + Math.cos(a + s) * e * 0.62, y + Math.sin(a + s) * e, q * (0.05 + r() * 0.17), Math.min(235, v + 12), ax, ay); }
      if (r() < 0.6 && q > w * 0.018) { const l = q * (1.5 + r() * 5), t = Math.max(2, q * 0.075), px = x + (r() - 0.5) * q * 0.5; for (let k = 0; k < 14; k++) { const u = Math.min(240, v + k * 7); c.fillStyle = `rgb(${u},${u},${u})`; c.beginPath(); c.arc(px + Math.sin(k * 0.8) * t * 0.35, y + q * 0.5 + (l * k) / 14, t * (k === 13 ? 1.5 : 1), 0, 7); c.fill(); c.fillRect(px - t * 0.8, y + q * 0.5 + (l * k) / 14, t * 1.6, l / 13); } } }
  }, false); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
export class Grade extends Effect {
  constructor(m: Mood) {
    super('Grade', /* glsl */`
      uniform vec3 uShadow, uLight; uniform vec2 uK; uniform vec3 uInk[${MOST}]; uniform int uInks; uniform float uHit, uCut, uWet, uDim; uniform sampler2D uSplash;
      float b2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
      float bayer(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a) - 0.47; }
      float bend(float d, vec2 uv, vec2 o){ return abs(readDepth(uv + o) + readDepth(uv - o) - 2.0 * d); }
      vec3 lin(vec3 c){ return pow(max(c, 0.0), vec3(2.2)); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        vec3 c = inputColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        // the instant of a shot: only a shape against a colour, and whatever burns in it
        if (uHit > 0.5) { float near = step(-getViewZ(depth), uCut) * step(l, 0.30); vec3 paper = uHit < 1.5 ? vec3(0.94, 0.89, 0.78) : vec3(0.61, 0.14, 0.09); outputColor = vec4(lin(mix(paper, vec3(0.02, 0.012, 0.016), near)), inputColor.a); return; }
        c = mix(vec3(l), c, uK.x); c *= mix(uShadow, uLight, smoothstep(0.02, 0.5, l));
        vec2 q = uv - 0.5; q.x *= 0.92; c *= mix(1.0, 0.22, smoothstep(0.34, 0.88, length(q))) * uDim;
        // a line wherever one thing ends and another begins
        float e = max(bend(depth, uv, vec2(texelSize.x, 0.0)), bend(depth, uv, vec2(0.0, texelSize.y))) / max(1.0 - depth, 1e-5);
        c *= 1.0 - smoothstep(0.012, 0.045, e) * 0.72;
        vec3 s = pow(max(c, 0.0), vec3(1.0 / 2.2)); s = (s - 0.42) * uK.y + 0.42;
        s += bayer(uv * resolution) * 0.05; vec3 best = uInk[0]; float bd = 9.0; for (int i = 0; i < ${MOST}; i++) { if (i >= uInks) break; vec3 d = s - uInk[i]; float y = dot(d, vec3(0.3, 0.59, 0.11)); float m = dot(d, d) + 0.7 * y * y; if (m < bd) { bd = m; best = uInk[i]; } }
        if (uWet > 0.0) { float w = texture2D(uSplash, uv).r; if (w < uWet) best = w < uWet - 0.05 ? mix(best * 0.5, vec3(0.36, 0.055, 0.04), 0.80) : vec3(0.13, 0.02, 0.022); }
        outputColor = vec4(lin(best), inputColor.a);
      }`, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH, uniforms: new Map<string, THREE.Uniform>([['uShadow', new THREE.Uniform(new THREE.Vector3())], ['uLight', new THREE.Uniform(new THREE.Vector3())], ['uK', new THREE.Uniform(new THREE.Vector2())], ['uInk', new THREE.Uniform(Array.from({ length: MOST }, () => new THREE.Vector3()))], ['uInks', new THREE.Uniform(0)], ['uHit', new THREE.Uniform(0)], ['uCut', new THREE.Uniform(2)], ['uWet', new THREE.Uniform(0)], ['uDim', new THREE.Uniform(1)], ['uSplash', new THREE.Uniform(splashes())]]) }); this.mood(m);
  }
  private u(n: string) { return this.uniforms.get(n)!; }
  mood(m: Mood) { const list = m.power ? INKS.ink : INKS.night; list.forEach((h, i) => (this.u('uInk').value[i] as THREE.Vector3).set(...([1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16) / 255) as [number, number, number]))); this.u('uInks').value = list.length; this.u('uShadow').value.set(...m.shadow); this.u('uLight').value.set(...m.light); this.u('uK').value.set(m.sat, m.contrast); }
  /** 0 off, 1 bone, 2 blood; nearer than `cut` metres is the shape */
  hit(kind: 0 | 1 | 2, cut = 2) { this.u('uHit').value = kind; this.u('uCut').value = cut; }
  set wet(v: number) { this.u('uWet').value = v; } get wet() { return this.u('uWet').value as number; }
  set dim(v: number) { this.u('uDim').value = v; } get dim() { return this.u('uDim').value as number; }
  set colour(v: number) { this.u('uK').value.x = v; }
}
export function makeComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, mood: Mood): { composer: EffectComposer; ao: N8AOPostPass; grade: Grade } {
  const c = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType }); c.addPass(new RenderPass(scene, camera)); const s = renderer.getDrawingBufferSize(new THREE.Vector2());
  const ao = new N8AOPostPass(scene, camera, s.x, s.y); ao.configuration.aoRadius = 0.35; ao.configuration.distanceFalloff = 0.6; ao.configuration.intensity = 3.2; ao.configuration.halfRes = false; ao.configuration.color = new THREE.Color(0x000000); c.addPass(ao);
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.3, intensity: 0.35, radius: 0.6 }); const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }); const grade = new Grade(mood);
  c.addPass(new EffectPass(camera, bloom, tone, grade)); return { composer: c, ao, grade };
}
