---
name: threejs-scene-setup
description: >
  Sets up and debugs a plain three.js r188 game or 3D scene: import maps, Scene, PerspectiveCamera
  and WebGLRenderer, setAnimationLoop with Timer, resize, OrbitControls and WebGPURenderer. Use on
  "Failed to resolve module specifier three", a black canvas or nothing animating. Not for GLB
  loading (`threejs-gltf-loading`), materials (`threejs-materials-lighting`) or React Three Fiber
  (`threejs-react-three-fiber`).
---

# three.js scene setup

Builds the base every three.js game needs: module loading, the scene, camera and renderer,
one render loop, resize handling, and a resolution budget. Patterns target **r188**. Read
the installed `three` version first; addons, defaults and deprecations move every release.

## When to use

- Bootstrapping a three.js scene, fixing a black or blank canvas, making the canvas
  responsive, setting up the loop, adding `OrbitControls`, or choosing between
  `WebGLRenderer` and `WebGPURenderer`.
- `package.json` depends on `three`, or code does `import * as THREE from 'three'`.
- Not for models and animation (`threejs-gltf-loading`), surface look, lights and shadows
  (`threejs-materials-lighting`), or React Three Fiber (`threejs-react-three-fiber`), whose
  `<Canvas>` owns the renderer and loop. For 2D, use `pixijs-rendering` or Phaser.

## Workflow

1. **Read `three` from `package.json` or the import map.** An existing project keeps its
   release unless the user asks to upgrade. Then read the Migration Guide and check the peer
   range of every package built on three (see [Version notes](#version-notes)).
2. **Resolve `three` and `three/addons/`** with a bundler or an import map; addons live under
   `three/addons/...`.
3. **Create the scene, camera and renderer**, with the camera moved back from the origin and
   the pixel ratio capped (Pattern 2).
4. **Prove the pipeline with an unlit mesh first** (`MeshNormalMaterial`). Only then switch
   to lit materials and add lights.
5. **Drive everything from `renderer.setAnimationLoop`** with a `Timer` and a clamped delta.
   Keep game state in plain objects and copy it onto meshes each frame. Meshes then stay a
   view, and state can be saved and tested without a GPU.
6. **Handle resize** (aspect, projection matrix, renderer size) and add `OrbitControls`
   while developing.
7. **Verify** with [Verify](#verify).

## Patterns

### 1. Import map (no bundler)

```html
<canvas id="c"></canvas>
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"
  }
}
</script>
<script type="module" src="./main.js"></script>
```

WebGPU and TSL need four keys instead of two: the map is in
[`references/webgpu.md`](references/webgpu.md).

With Vite or webpack, `npm i three` and the same imports resolve without a map. To self-host,
copy the whole `build/` folder: `three.module.js` imports `three.core.js`, and since r188
`three.webgpu.js` and `three.tsl.js` import `three.nodes.js`.

### 2. Scene, camera and renderer

```js
import * as THREE from 'three';

const canvas = document.querySelector('#c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // starting budget; profile on target hardware
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101018);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3, 2, 5);
camera.lookAt(0, 0, 0);

const cube = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshNormalMaterial());
scene.add(cube);

Object.assign(window, { renderer, scene }); // for the smoke check and console debugging
```

- Stencil effects need `stencil: true` in the renderer options; it is off by default.
- A panorama as `scene.background` needs `texture.mapping = THREE.EquirectangularReflectionMapping`.
  Without it the picture is drawn as a flat quad that fills the screen.
- Hex numbers and CSS strings are sRGB, but `color.setRGB(r, g, b)` and `setHSL` are linear unless
  the last argument is `THREE.SRGBColorSpace`.

### 3. Render loop with Timer

```js
const timer = new THREE.Timer();        // replaces the deprecated THREE.Clock (r183+)
timer.connect(document);                // optional: no huge delta after a hidden tab

renderer.setAnimationLoop(() => {
  timer.update();                      // use performance.now(), like visibility reset
  const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1); // seconds; bound stalls and negative deltas
  cube.rotation.x += dt;                // frame-rate independent
  cube.rotation.y += dt * 0.7;
  renderer.render(scene, camera);
});
// renderer.setAnimationLoop(null); // stop the loop
// timer.dispose();                 // remove visibility listener when tearing down
```

Call `update()` with no argument when the timer is connected. Visibility reset samples
`performance.now()`, so passing the loop's timestamp can produce a negative delta right after
a hidden tab returns. The clamp also protects a fixed-step accumulator; the 0.1 s upper bound
drops time after a stall on purpose, so tune it to the game's catch-up policy.

### 4. Resize

```js
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();      // required after changing aspect
  renderer.setSize(window.innerWidth, window.innerHeight);
});
```

### 5. OrbitControls

```js
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
// In the loop, before render: controls.update(); (required every frame with damping)
```

### 6. WebGPURenderer, only when needed

Stay on `WebGLRenderer` by default. Switch when the project needs TSL node materials, compute
shaders, clustered lights or Gaussian splats. It falls back to WebGL 2 by itself where WebGPU is
missing. Custom GLSL (`ShaderMaterial`, `RawShaderMaterial`, `onBeforeCompile`) and `EffectComposer`
passes do not carry over. Read [`references/webgpu.md`](references/webgpu.md) before the first line:
import map, start order and what behaves differently.

## Verify

1. `npm run build` (or `npx tsc --noEmit` with `@types/three` matching the `three` version)
   passes.
2. With `WebGLRenderer` and Pattern 2, run `scripts/smoke.mjs` of this skill with node, from the
   project's folder, with the page's address (it needs Playwright). It waits for drawn frames, loses
   the WebGL context, restores it and takes a picture before and after. Without a browser driver,
   run the available build and logic checks and identify the unverified rendering steps.


Inspect both screenshots. The second should still show the scene. An advancing frame
counter and nonzero draw calls do not prove that textures and effects survived.
This test expects continuous WebGL animation. For render-on-demand scenes, explicitly
request a frame after restoration. WebGPU needs a separate device-loss check.

## Gotchas

- **`Failed to resolve module specifier "three"`** → no import map or bundler. Map both
  `"three"` and `"three/addons/"`; the addons entry must end with `/`. Paths that begin with
  `three/examples/jsm/` do not resolve under the map: write `three/addons/`.
- **Black canvas, no errors** → the camera sits inside or behind the object, or a lit
  material has no light. Move the camera back and test with `MeshNormalMaterial`.
- **Stretched view after resize** → the renderer was resized but `camera.aspect` and
  `updateProjectionMatrix()` were not updated.
- **Slow or hot on HiDPI and phones** → a pixel ratio of 2 draws four times the pixels of 1,
  so a cap of 2 does nothing on a 2× screen. Start at 1.25 to 1.5 and offer a resolution
  setting; adaptive resolution is in the reference.
- **Simulation freezes after the tab returns** → in r186 to r188 a loop timestamp passed to
  `timer.update(time)` can precede the visibility reset and give a negative delta. Call
  `update()` with no argument and clamp as in Pattern 3.
- **`THREE.Clock: This module has been deprecated`** → since r183; use `THREE.Timer`.
- **Old tutorials use `<script src="three.min.js">` or `examples/js/...`** → `examples/js` was
  removed in r148 and `build/three.min.js` in r161. Use modules and an import map.
- **An object vanishes near the edge of the view, or after its points, instances or bones moved** →
  culling tests a bounding sphere that is computed once. See "Culling and matrices" in
  [`references/scene-graph.md`](references/scene-graph.md).
- **OrbitControls feel dead** → with `enableDamping` on, `controls.update()` must run every
  frame.
- **Canvas goes black after a GPU reset or many tabs** → the WebGL context was lost.
  `WebGLRenderer` handles `webglcontextlost` and rebuilds its own state on restore; code that
  keeps raw GL objects or skips the loop while lost does not recover. Test with
  the `WEBGL_lose_context` extension as in Verify.
- **`.render() called before the backend is initialized`** (WebGPURenderer) → `await
  renderer.init()` before a direct `render()`/`compute()`, or render only from
  `setAnimationLoop`, which initialises first.
- **`Material "ShaderMaterial" is not compatible`, or `onBeforeCompile` is ignored**
  (WebGPURenderer) → it renders node materials only. Port the effect to TSL or stay on
  `WebGLRenderer`.

## References

- Read [`references/scene-graph.md`](references/scene-graph.md) for coordinate conventions,
  parenting with `Group`, `OrthographicCamera` for 2.5D, culling and matrices, split screens and
  live mirrors, disposing geometries, materials and textures between levels, stopping the loop,
  render-on-demand, and adaptive resolution.
- Read [`references/webgpu.md`](references/webgpu.md) when the project uses `WebGPURenderer` or TSL.
  The `webgpu.md` page of every other three.js skill builds on it.

## Related skills

- `web-game-playtest`: exercise controls and inspect screenshots of local builds.
- `camera-systems`: follow, orbit and first-person camera design.
- `fps-shooter`: a 3D genre that builds on these skills.
- Every other three.js subject has its own skill beside this one (`threejs-…`): models, light and
  materials, movement, shapes, picking and dragging, labels, physics, shaders, screen effects,
  measuring, sound, saving files, headsets, React.

## Version notes

Joined on 2026-12-30 from two skills: `threejs-scene-setup` 3.0 (gamedev-skills, Apache 2.0,
`../GAMEDEV-SKILLS-LICENSE`), which is the base, and `threejs-fundamentals` of
CloudAI-X/threejs-skills at 9dd1234 (MIT, `../THREEJS-SKILLS-LICENSE`).

Every example of these pages also ran in Chromium with three r188 on 2026-12-30.

Last verified: 2026-12-27 against three r188 (npm `three@0.188.0`, published 2026-12-21;
`@types/three@0.188.0`). WebGPU ran on a software adapter and on its WebGL 2 fallback, not on a
real GPU.

- `Timer.update()` is unchanged from r186 to r188, so the negative-delta note holds.
- Packages checked with r188 on 2026-12-27: `@react-three/fiber` 9.8.2 with
  `@react-three/drei` 10.7.9 installs and a small scene renders. `postprocessing` 6.39.6, which
  `@react-three/postprocessing` 3.2.2 needs, requires three below 0.188, so npm refuses the
  install; keep those projects on r187 until it allows r188.
- r188 removed several addons (the list is in `threejs-materials-lighting`) and changed how
  ambient and hemisphere lights look.
- The r188 WebGPU examples still map `three` and `three/webgpu` to `build/three.webgpu.js`.
- Sources: [r188 release notes](https://github.com/mrdoob/three.js/releases/tag/r188),
  [Migration Guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide),
  [r188 Timer.js](https://github.com/mrdoob/three.js/blob/r188/src/core/Timer.js),
  [r188 responsive rendering manual](https://github.com/mrdoob/three.js/blob/r188/manual/pages/responsive.html),
  [WebGLRenderer.js context handling](https://github.com/mrdoob/three.js/blob/r188/src/renderers/WebGLRenderer.js).
