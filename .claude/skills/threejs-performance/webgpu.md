# three.js speed and memory: under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

## What a frame costs

The counters have names of their own here:

| Name | Counts |
|---|---|
| `info.render.drawCalls` | draw calls of this frame |
| `info.render.calls` | render passes since the page was opened |
| `info.calls` | render and compute calls since the page was opened |
| `info.compute.frameCalls` | compute calls of this frame |
| `info.memory.total` | estimated bytes of everything on the GPU; `texturesSize`, `attributesSize` and the other `*Size` fields hold the parts |

Compressed textures count at their compressed size, so what KTX2 saves is visible there.

Milliseconds on the GPU:

```js
const gpuTimer = new THREE.GPUTimer(renderer);     // once
gpuTimer.begin();
renderer.render(scene, camera);
const timing = await gpuTimer.end();               // null where the GPU offers no timer
console.log(timing?.delta);
```

## Particles that live on the GPU

Nothing is counted in JavaScript and nothing is sent each frame; one call moves them all.

```js
import * as THREE from 'three/webgpu';
import { Fn, cos, hash, instanceIndex, instancedArray, sin, time, TWO_PI, vec3 } from 'three/tsl';

const count = 100000;
const positions = instancedArray(count, 'vec3');   // lives on the GPU
const simulate = Fn(() => {
  const rand = hash(instanceIndex);
  const angle = rand.mul(TWO_PI).add(time);        // time runs by itself
  positions.element(instanceIndex).assign(
    vec3(cos(angle).mul(8), sin(rand.mul(97).add(time.mul(2))).mul(2).add(2), sin(angle).mul(8)));
})().compute(count);

const material = new THREE.SpriteNodeMaterial();
material.positionNode = positions.toAttribute();
material.colorNode = vec3(1, 0.7, 0.3);
const particles = new THREE.Sprite(material);
particles.count = count;
particles.frustumCulled = false;                   // or they vanish: one small sphere is tested, not the particles
scene.add(particles);

renderer.setAnimationLoop(() => {
  renderer.compute(simulate);                      // needs `await renderer.init()` before
  renderer.render(scene, camera);
});
```

## Detail that fades with distance

`lod.transition = true` blends two levels instead of jumping. The third argument of
`addLevel(object, distance, hysteresis)` becomes the width of the blend (0.2 is the last 20 % before
`distance`). Both are drawn inside it, and the material of every level needs
`material.maskNode = lodDither()` from `three/tsl`.
