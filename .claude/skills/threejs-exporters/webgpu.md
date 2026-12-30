# three.js: saving files and pictures: under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

Node slots are not exported: a material whose look comes from `colorNode` loses it. Set the classic
properties (`color`, `map`) as well, or bake the look into a texture. For compressed textures give
`setTextureUtils()` the module `three/addons/utils/WebGPUTextureUtils.js`.

An HDR picture of the scene:

```js
import * as THREE from 'three/webgpu';
import { EXRExporter } from 'three/addons/exporters/EXRExporter.js';

const target = new THREE.RenderTarget(512, 512, { type: THREE.HalfFloatType }); // not WebGLRenderTarget
renderer.setRenderTarget(target);
renderer.render(scene, camera);
renderer.setRenderTarget(null);
const exr = await new EXRExporter().parse(renderer, target, { type: THREE.HalfFloatType });
```
