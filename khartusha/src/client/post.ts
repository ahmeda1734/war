// The last touches on the picture: glow, colour, dirt on the lens.
import * as THREE from 'three';
import { BlendFunction, BloomEffect, Effect, EffectAttribute, EffectComposer, EffectPass, RenderPass, SMAAEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export interface Mood { name: string; lamp: number; lampColor: number; moon: number; hearth: number; env: number; exposure: number; shadow: [number, number, number]; light: [number, number, number]; sat: number; contrast: number; grain: number; retro: boolean }
export const MOODS: Record<string, Mood> = {
  ink: { name: 'مطفي ومرسوم', lamp: 9.5, lampColor: 0xffdab4, moon: 1.4, hearth: 0.45, env: 0.8, exposure: 1.45, shadow: [1.03, 0.97, 0.95], light: [1.03, 0.985, 0.915], sat: 0.84, contrast: 1.12, grain: 0, retro: true },
  night: { name: 'انطفت الكهرباء', lamp: 5, lampColor: 0xc9c7a8, moon: 4.2, hearth: 0.35, env: 0.8, exposure: 1.9, shadow: [0.78, 1.0, 1.18], light: [0.94, 1.0, 1.02], sat: 0.8, contrast: 1.12, grain: 0, retro: true },
  smooth: { name: 'مطفي وناعم', lamp: 9, lampColor: 0xffe2bc, moon: 1.8, hearth: 0.45, env: 0.8, exposure: 1.5, shadow: [0.90, 1.02, 1.0], light: [1.02, 1.0, 0.92], sat: 0.76, contrast: 1.08, grain: 0.018, retro: false },
};
/** The only colours the drawn moods may use: soot, date palm, brick, tobacco, bone, tile green, night blue, blood, ember. */
const INK = ['#050304', '#100a0a', '#1d1213', '#2b1b18', '#3c2621', '#50342b', '#694839', '#662721', '#8b372b', '#b04f3f', '#d98a4a', '#a87d3c', '#d3aa60', '#4b3c33', '#685446', '#85705a', '#a28d70', '#c0ac87', '#ddcba3', '#f0e4c6', '#141a18', '#222d29', '#35463e', '#4f6357', '#74866f', '#0e161d', '#1a2a36', '#2c4553', '#4a6c78', '#7a9b9d', '#2a0909', '#4a1210', '#75170f', '#9c2418', '#c43a2a', '#123b40', '#1f5c5e', '#3a8a86',
  // the few that hurt: sick green, hot pink, burning tea
  '#17260a', '#35600f', '#6fb01a', '#b6f22e', '#e6ff8a', '#6e0f33', '#d81e5b', '#ff6f9c', '#f0501a', '#ff9a3c'];
const LINES = 540;
export const pixelRatio = (m: Mood) => (m.retro ? LINES / innerHeight : Math.min(devicePixelRatio, 2));
class Grade extends Effect {
  constructor(m: Mood) {
    const ink = INK.map((h) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)));
    super('Grade', /* glsl */`
      uniform vec3 uShadow, uLight; uniform vec3 uK; uniform float uRetro, uTime; uniform vec3 uInk[${INK.length}];
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float b2(vec2 a){ a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
      float bayer(vec2 a){ return b2(0.5 * a) * 0.25 + b2(a) - 0.47; }
      float bend(float d, vec2 uv, vec2 o){ return abs(readDepth(uv + o) + readDepth(uv - o) - 2.0 * d); }
      void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
        vec3 c = inputColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uK.x); c *= mix(uShadow, uLight, smoothstep(0.02, 0.5, l));
        vec2 q = uv - 0.5; q.x *= 0.92; c *= mix(1.0, 0.22, smoothstep(0.34, 0.88, length(q)));
        // a line wherever one thing ends and another begins
        float e = max(bend(depth, uv, vec2(texelSize.x, 0.0)), bend(depth, uv, vec2(0.0, texelSize.y))) / max(1.0 - depth, 1e-5);
        c *= 1.0 - smoothstep(0.012, 0.045, e) * mix(0.35, 0.72, uRetro);
        vec3 s = pow(max(c, 0.0), vec3(1.0 / 2.2)); s = (s - 0.42) * uK.y + 0.42; s += (h(floor(uv * resolution) + 17.0 * floor(uTime * 24.0)) - 0.5) * uK.z;
        if (uRetro > 0.5) { s += bayer(uv * resolution) * 0.05; vec3 best = uInk[0]; float bd = 9.0; for (int i = 0; i < ${INK.length}; i++) { vec3 d = s - uInk[i]; float y = dot(d, vec3(0.3, 0.59, 0.11)); float m = dot(d, d) + 0.7 * y * y; if (m < bd) { bd = m; best = uInk[i]; } } s = best; }
        outputColor = vec4(pow(max(s, 0.0), vec3(2.2)), inputColor.a);
      }`, { blendFunction: BlendFunction.NORMAL, attributes: EffectAttribute.DEPTH, uniforms: new Map<string, THREE.Uniform>([['uShadow', new THREE.Uniform(new THREE.Vector3(...m.shadow))], ['uLight', new THREE.Uniform(new THREE.Vector3(...m.light))], ['uK', new THREE.Uniform(new THREE.Vector3(m.sat, m.contrast, m.grain))], ['uRetro', new THREE.Uniform(m.retro ? 1 : 0)], ['uTime', new THREE.Uniform(0)], ['uInk', new THREE.Uniform(ink)]]) });
  }
  override update(_r: THREE.WebGLRenderer, _i: THREE.WebGLRenderTarget, dt?: number) { this.uniforms.get('uTime')!.value += dt ?? 0; }
}
export function makeComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, mood: Mood, high: boolean): EffectComposer {
  const c = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType }); c.addPass(new RenderPass(scene, camera)); const s = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (high) { const ao = new N8AOPostPass(scene, camera, s.x, s.y); ao.configuration.aoRadius = 0.35; ao.configuration.distanceFalloff = 0.6; ao.configuration.intensity = 3.2; ao.configuration.halfRes = false; ao.configuration.color = new THREE.Color(0x000000); c.addPass(ao); }
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1.0, luminanceSmoothing: 0.3, intensity: 0.35, radius: 0.6 }); const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const fx: Effect[] = [bloom, tone, new Grade(mood)]; if (!mood.retro) c.addPass(new EffectPass(camera, bloom, tone, new SMAAEffect()), ), c.addPass(new EffectPass(camera, fx[2]!)); else c.addPass(new EffectPass(camera, ...fx)); return c;
}
