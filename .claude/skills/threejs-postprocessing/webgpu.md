# three.js effects over the finished picture: under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

Effects are a graph of TSL nodes on a `RenderPipeline`, not a chain of passes: draw the scene with
`pass()`, build effects from `three/addons/tsl/display/*.js`, and give the last node to
`renderPipeline.outputNode`. `pass()` uses the renderer's smooth edges, so `antialias: true` works here
(except with `traa`), and it follows `renderer.setSize()`, so nothing needs a resize call of its own.

```js
import * as THREE from 'three/webgpu';
import { pass } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

const renderPipeline = new THREE.RenderPipeline(renderer);
const scenePassColor = pass(scene, camera).getTextureNode('output');

// bloom() returns only the glow, so add it to the picture
renderPipeline.outputNode = scenePassColor.add(bloom(scenePassColor, 1.5, 0.4, 0.85));

renderer.setAnimationLoop(() => renderPipeline.render()); // instead of renderer.render()
```

Three kinds of effect nodes:

- **They return the finished picture** and replace the output node: `dof`, `film`, `rgbShift`,
  `chromaticAberration`, `afterImage`, `dotScreen`, `lut3D`, `smaa` (linear input). `pixelationPass(scene,
  camera, 6)` draws the scene itself. `traa` needs a velocity target and a renderer without `antialias`.
- **They return only a part that you add**: `bloom` (the glow) and
  `outline(scene, camera, { selectedObjects })` (edge masks `.visibleEdge` and `.hiddenEdge`, which you
  colour).
- **They return a shade factor** that the scene uses while it is lit: `ao()` and `ssao()`, below.

## Depth of field and FXAA

```js
import * as THREE from 'three/webgpu';
import { pass, renderOutput } from 'three/tsl';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';

const renderPipeline = new THREE.RenderPipeline(renderer);
const scenePass = pass(scene, camera);
// picture, distance of each pixel, focus distance, focal length, size of the blur
const blurred = dof(scenePass.getTextureNode('output'), scenePass.getViewZNode(), 4.5, 1.2, 2.5);

// FXAA wants sRGB: switch the automatic conversion off and convert before it
renderPipeline.outputColorTransform = false;
renderPipeline.outputNode = fxaa(renderOutput(blurred));

// Changing outputNode or outputColorTransform after the first frame needs:
renderPipeline.needsUpdate = true;
```

## Ambient occlusion

`ao()` takes depth and normals from a pass of its own, and `builtinAOContext` hands the result to the
materials, which darken only indirect light with it.

```js
import * as THREE from 'three/webgpu';
import { pass, mrt, normalView, screenUV, builtinAOContext } from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';

const renderPipeline = new THREE.RenderPipeline(renderer);
const prePass = pass(scene, camera, { samples: 0 }); // with samples, faint lines along outlines
prePass.transparent = false;                         // only solid things give shade
prePass.setMRT(mrt({ output: normalView }));

const aoPass = ao(prePass.getTextureNode('depth'), prePass.getTextureNode(), camera);
aoPass.radius.value = 0.5; aoPass.scale.value = 1.5; // the defaults 0.25 and 1 are faint on things of a metre

const scenePass = pass(scene, camera);
scenePass.contextNode = builtinAOContext(aoPass.getTextureNode().sample(screenUV).r);
renderPipeline.outputNode = scenePass;
```

- Too weak on bright or metallic things: raise `aoPass.scale.value`.
- Grainy: `const smooth = denoise(aoPass.getTextureNode(), { depth, normal, camera })` from
  `DenoiseNode.js`, with the two textures of the first pass, and `smooth.getTextureNode()` in place of
  `aoPass.getTextureNode()`. Costly on phones.
- Cheaper: `ssao()` from `SSAONode.js`, same arguments; start with `intensity.value = 3` and
  `resolutionScale = 1`.

## An effect of your own

```js
import * as THREE from 'three/webgpu';
import { pass, screenUV, sin, time, vec2 } from 'three/tsl';

const renderPipeline = new THREE.RenderPipeline(renderer);
const picture = pass(scene, camera).getTextureNode('output');
const shift = vec2(sin(screenUV.y.mul(10).add(time)).mul(0.01), 0);
renderPipeline.outputNode = picture.sample(screenUV.add(shift)); // the picture swims
```

## Glow on chosen things only

No layer trick is needed: `scenePass.setMRT(mrt({ output, emissive }))` with both names from `three/tsl`,
then `picture.add(bloom(scenePass.getTextureNode('emissive')))`. Only emissive surfaces glow.
