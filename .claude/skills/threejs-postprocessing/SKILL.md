---
name: threejs-postprocessing
description: Use when a three.js scene needs glow (bloom), blur, outline, grain, a pixel look, ambient occlusion or a shader over the screen, when edges turn jagged after adding effects, or SSAOPass and TAARenderPass no longer import. Not for light and materials (`threejs-materials-lighting`) or choosing the look (`game-visuals`). Arabic - توهج، ضبابية، مؤثرات فوق الصورة.
---

# three.js effects over the finished picture

From `threejs-postprocessing` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
Two systems exist: `EffectComposer` passes for `WebGLRenderer` (this page) and TSL nodes for
`WebGPURenderer` ([`webgpu.md`](webgpu.md)). They do not mix. Every full-screen effect costs the whole picture once more, so
on phones keep one or two and lower the pixel ratio first.

## Quick Start

```js
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const size = new THREE.Vector2(window.innerWidth, window.innerHeight);
composer.addPass(new UnrealBloomPass(size, 1.5, 0.4, 0.85)); // strength, radius, brightness from which things glow
composer.addPass(new OutputPass());       // last: tone mapping and colour space, once

renderer.setAnimationLoop(() => composer.render()); // not renderer.render()
```

Bloom needs something bright: a material with `emissive` and `emissiveIntensity` around 2.

## Pass Order

The composer's buffers hold linear colors; tone mapping and the sRGB conversion happen once, in `OutputPass`, using the renderer's settings. Build chains in this order: `RenderPass` → linear-space effects (bloom, depth of field, outline, ...) → `SMAAPass`, after the effects whose edges it should smooth → `OutputPass` → `FXAAPass` (`three/addons/postprocessing/FXAAPass.js`) only when FXAA is used, because FXAA needs sRGB input. Without FXAA, `OutputPass` is the last pass.

`RenderPixelatedPass` renders the scene itself and replaces `RenderPass`. `pass.enabled = false` skips a pass without rebuilding the chain.

## Composer Setup

- The composer copies the renderer's pixel ratio at construction. Call `renderer.setPixelRatio()` before constructing it, or `composer.setPixelRatio()` afterwards.
- The composer's buffers are not multisampled; `antialias: true` on the renderer does not reach them. For MSAA on the scene render and the composer's buffers, pass your own buffer with `samples` (CSS-pixel size) and size the composer once:

```javascript
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";

const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, {
    type: THREE.HalfFloatType,
    samples: 4, // MSAA on the composer's two buffers
  }),
);
composer.setSize(window.innerWidth, window.innerHeight); // scales the buffer by the pixel ratio
```

- On resize, call `camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h); composer.setSize(w, h);` — the composer resizes its buffers and every pass, pixel-ratio included. Never resize a pass by hand.
- `composer.render()` drives time-based passes (FilmPass) from its own internal timer; pass a delta in seconds only if you manage time yourself.
- The composer assigns `renderToScreen` to the last enabled pass every frame. Set `composer.renderToScreen = false` only to keep the result off screen, as selective bloom does below.

## Selective Bloom

Bloom only meshes marked with a layer: paint everything else black for a bloom-only composer that renders off screen, then mix its texture into a final composer that renders the clean scene. `scene.background` is not a mesh: set it to `null` around `bloomComposer.render()`, or it is added to the final image a second time; on resize, call `setSize` on both composers.

## Ambient Occlusion

three.js has no ambient-occlusion pass for EffectComposer. Under WebGPURenderer use `ao()` or `ssao()` ([`webgpu.md`](webgpu.md)). Under WebGLRenderer, bake the occlusion into an `aoMap` (`threejs-materials-lighting`), or install the third-party `n8ao` package and its `postprocessing` peer: its `N8AOPass(scene, camera, width, height)` renders the scene itself, so it replaces `RenderPass` as the first pass of the chain.

## Custom Passes

Wrap any `ShaderMaterial`-style shader object in a `ShaderPass`; its `tDiffuse` uniform receives the previous pass output. Keep custom effects before `OutputPass` while they work in linear space; place one after it only if it needs sRGB input, like FXAA.

## Renderer Built-In Effects (No Composer)

`renderer.setEffects()` runs ordinary passes on internal HDR buffers after a plain `renderer.render()` — no composer, and tone mapping and output color space are applied automatically after the effects. It requires `outputBufferType: THREE.HalfFloatType` (or `FloatType`), takes no `OutputPass` or `FXAAPass`, anti-aliases through `antialias: true`, and resizes with `renderer.setSize()`. Every effect receives the frame delta, so time-driven passes such as FilmPass animate here too.

```javascript
import * as THREE from "three";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

const renderer = new THREE.WebGLRenderer({ antialias: true, outputBufferType: THREE.HalfFloatType });
// size, pixel ratio and canvas as always

const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
renderer.setEffects([bloomPass]);

function animate() {
  renderer.render(scene, camera); // bloom runs on the internal HDR buffers after the scene render
}

renderer.setAnimationLoop(animate);
```

## Common Mistakes

- `composer.addPass(new ShaderPass(GammaCorrectionShader))` → `composer.addPass(new OutputPass())`: GammaCorrectionShader was removed in r188; OutputPass applies renderer tone mapping, exposure and output color space and ends every chain; only passes that need sRGB input, such as FXAAPass, follow it.
- `composer.addPass(new SSAOPass(scene, camera, width, height))` → `scenePass.contextNode = builtinAOContext(ao(depthNode, normalNode, camera).getTextureNode().sample(screenUV).r)`: SSAOPass, SAOPass and GTAOPass were removed in r188, and SSRPass with them; the TSL replacements run under WebGPURenderer, and WebGLRenderer needs a baked aoMap or the n8ao package.
- `composer.addPass(new TAARenderPass(scene, camera))` → `composer.addPass(new SSAARenderPass(scene, camera))`: TAARenderPass was removed in r188; under WebGPURenderer the TSL traa() is the temporal option.
- `new ShaderPass(FXAAShader)` → `new FXAAPass()`: FXAAPass sets its own resolution uniform from the composer size (pixel ratio included); a hand-set value is wrong on HiDPI screens.
- `new FilmPass(0.35, 0.5, 648, false)` → `new FilmPass(0.35, false)`: the signature is (intensity, grayscale); the scanline arguments do not exist.
- `new HalftonePass(width, height, params)` → `new HalftonePass(params)`: the width and height arguments were removed in r175; options go in the single params object.
- `new SMAAPass(width, height)` → `new SMAAPass()`: the size arguments were removed in r175; the composer sizes the pass.
- `import { bloom } from "three/tsl"` → `import { bloom } from "three/addons/tsl/display/BloomNode.js"`: three/tsl exports pass, mrt and renderOutput; the effect nodes live in the addons.
- `new THREE.PostProcessing(renderer)` → `new THREE.RenderPipeline(renderer)`: renamed from PostProcessing in r183; the old name survives only as a deprecated alias that warns.
- `aoPass.distanceFallOff.value = 2` → `aoPass.radius.value = 0.2`: distanceExponent and distanceFallOff are deprecated in r186 and no longer change the AO, so tune radius and scale instead.
