# WebGPURenderer and TSL: start and differences (three.js r188)

The base for every `webgpu.md` page of the other three.js skills. TSL is the shader language
written in JavaScript; the same code runs on WebGPU and on the WebGL 2 fallback.

## Import map: four keys

```html
<script type="importmap">
{
  "imports": {
    "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.webgpu.js",
    "three/webgpu": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.webgpu.js",
    "three/tsl": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.tsl.js",
    "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/"
  }
}
</script>
```

`three.tsl.js` itself imports `three/webgpu`, so the map fails without that key. `three` must point
at the same file, or addons bring a second copy of the library.

## Start

```js
import * as THREE from 'three/webgpu';

const renderer = new THREE.WebGPURenderer({ antialias: true });
await renderer.init();                  // before anything else touches the renderer
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x101018); // the WebGPU canvas is transparent by default
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3, 2, 5);
camera.lookAt(0, 0, 0);

renderer.setAnimationLoop(() => renderer.render(scene, camera));
```

`render()` and `compute()` throw until `init()` has finished. `setAnimationLoop` would initialise by
itself, but the fallback replaces `renderer.backend` during `init()`, so code that touched the
renderer earlier holds the wrong backend. `renderAsync` is deprecated since r181.

## Which backend runs

- `renderer.backend.isWebGPUBackend` tells it after `init()`.
- `new THREE.WebGPURenderer({ forceWebGL: true })` forces WebGL 2: use it to test the fallback, and
  for headsets.
- Test both. Things that differ are named on the `webgpu.md` pages of the other skills.

## What carries over

Scenes, cameras, geometry, lights, the loop, controls, loaders and the built-in `Mesh*Material`s,
which are turned into node materials automatically. Use the `*NodeMaterial` classes when you set a
node slot (`colorNode`, `positionNode`, …).

## What does not

- `ShaderMaterial`, `RawShaderMaterial` and `onBeforeCompile` (custom GLSL): port them to TSL
  (`threejs-shaders`). `MeshDepthMaterial` and `MeshDistanceMaterial` have no node version either.
- `EffectComposer` and its passes: use `RenderPipeline` (`PostProcessing` before r183,
  `threejs-postprocessing`).
- `renderer.capabilities` does not exist: anisotropy is `renderer.getMaxAnisotropy()`.
- `WebGLCubeRenderTarget` is not exported: use `CubeRenderTarget`.
- `material.dithering` works only under `WebGLRenderer`; here `renderer.dithering = true` dithers the
  finished picture and hides bands in dark gradients.
- Reading back from the GPU is asynchronous: `await renderer.getArrayBufferAsync(attribute)`.
- Points and lines are one pixel wide whatever the material says (`threejs-geometry`).

The other direction, node materials under `WebGLRenderer`, exists only through the
`WebGLNodesHandler` addon (`three/addons/tsl/WebGLNodesHandler.js`, given to
`renderer.setNodesHandler()`). It is a help for moving over, without VSM shadows, several render
targets, transmission or the WebGPU effects.
