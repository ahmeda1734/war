// The last touches on the picture: glow, colour, dirt on the lens.
import * as THREE from 'three';
import { BlendFunction, BloomEffect, Effect, EffectComposer, EffectPass, RenderPass, SMAAEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export interface Mood { name: string; lamp: number; lampColor: number; moon: number; hearth: number; env: number; exposure: number; shadow: [number, number, number]; light: [number, number, number]; sat: number; contrast: number; grain: number; retro: boolean }
export const MOODS: Record<string, Mood> = {
  lamp: { name: 'ضوه اللمبة', lamp: 12.5, lampColor: 0xffd2a0, moon: 1.7, hearth: 0.8, env: 0.8, exposure: 1.42, shadow: [0.84, 1.04, 1.02], light: [1.04, 1.0, 0.90], sat: 0.74, contrast: 1.06, grain: 0.028, retro: false },
  moon: { name: 'ليل بارد', lamp: 6.5, lampColor: 0xd8c49a, moon: 3.4, hearth: 0.4, env: 0.9, exposure: 1.8, shadow: [0.80, 1.02, 1.16], light: [0.96, 1.02, 1.0], sat: 0.62, contrast: 1.06, grain: 0.035, retro: false },
  tape: { name: 'شريط قديم', lamp: 17, lampColor: 0xffbf78, moon: 1.2, hearth: 1.0, env: 0.8, exposure: 1.7, shadow: [0.98, 0.98, 0.90], light: [1.03, 1.0, 0.86], sat: 0.62, contrast: 1.10, grain: 0.03, retro: true },
};
class Grade extends Effect {
  constructor(m: Mood) {
    super('Grade', /* glsl */`
      uniform vec3 uShadow, uLight; uniform vec4 uK; uniform float uRetro, uTime;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float bayer(vec2 p){ vec2 a = floor(mod(p, 4.0)); float v = mod(a.x * 2.0 + a.y * 3.0 + a.x * a.y * 5.0, 16.0); return v / 16.0 - 0.47; }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
        vec3 c = inputColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = mix(vec3(l), c, uK.x); c *= mix(uShadow, uLight, smoothstep(0.02, 0.5, l));
        c = (c - 0.16) * uK.y + 0.16; vec2 q = uv - 0.5; q.x *= 0.92; c *= mix(1.0, 0.16, smoothstep(0.30, 0.86, length(q)));
        float n = h(floor(uv * resolution) + 17.0 * floor(uTime * 24.0)) - 0.5; c += n * uK.z * (0.35 + 0.65 * (1.0 - l));
        if (uRetro > 0.5) { c = floor(c * 26.0 + bayer(uv * resolution) + 0.5) / 26.0; }
        outputColor = vec4(max(c, 0.0), inputColor.a);
      }`, { blendFunction: BlendFunction.NORMAL, uniforms: new Map<string, THREE.Uniform>([['uShadow', new THREE.Uniform(new THREE.Vector3(...m.shadow))], ['uLight', new THREE.Uniform(new THREE.Vector3(...m.light))], ['uK', new THREE.Uniform(new THREE.Vector4(m.sat, m.contrast, m.grain, 0))], ['uRetro', new THREE.Uniform(m.retro ? 1 : 0)], ['uTime', new THREE.Uniform(0)]]) });
  }
  override update(_r: THREE.WebGLRenderer, _i: THREE.WebGLRenderTarget, dt?: number) { this.uniforms.get('uTime')!.value += dt ?? 0; }
}
export function makeComposer(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, mood: Mood, high: boolean): EffectComposer {
  const c = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType }); c.addPass(new RenderPass(scene, camera)); const s = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (high) { const ao = new N8AOPostPass(scene, camera, s.x, s.y); ao.configuration.aoRadius = 0.35; ao.configuration.distanceFalloff = 0.6; ao.configuration.intensity = 3.2; ao.configuration.halfRes = false; ao.configuration.color = new THREE.Color(0x000000); c.addPass(ao); }
  const bloom = new BloomEffect({ mipmapBlur: true, luminanceThreshold: 0.9, luminanceSmoothing: 0.3, intensity: 0.75, radius: 0.72 }); const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const fx: Effect[] = [bloom, tone, new Grade(mood)]; if (!mood.retro) c.addPass(new EffectPass(camera, bloom, tone, new SMAAEffect()), ), c.addPass(new EffectPass(camera, fx[2]!)); else c.addPass(new EffectPass(camera, ...fx)); return c;
}
