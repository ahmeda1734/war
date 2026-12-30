# Light and materials under WebGPURenderer (three.js r188)

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. Light classes, shadow settings
and the environment properties of the scene work as on the other pages. This is what differs.

## Light

| Under `WebGLRenderer` | Here |
|---|---|
| `RectAreaLightUniformsLib.init()` | `THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init())` |
| `SunLight` works at once | register it once: `SunLight.registerNode(SunLightNode)` |
| `LightProbeGridWebGL` | `LightProbeGrid`, same arguments |
| `renderer.shadowMap.autoUpdate` | only per light: `light.shadow.autoUpdate` |
| `scene.environment` also lights Lambert and Phong | it does not: use Standard or Physical |

```js
import * as THREE from 'three/webgpu';
import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SunLightNode } from 'three/addons/lights/SunLightNode.js';
import { ClusteredLighting } from 'three/addons/lighting/ClusteredLighting.js';

THREE.RectAreaLightNode.setLTC(RectAreaLightTexturesLib.init());
SunLight.registerNode(SunLightNode);
renderer.lighting = new ClusteredLighting(); // many lamps: each pixel counts only the near ones
```

- **Many point and spot lights** (a city at night): `ClusteredLighting`, as above.
- **Lights that come and go** without a stutter: `DynamicLighting` instead, for ambient, hemisphere,
  directional, point and spot lights that cast no shadow and carry no `map`.
- **Light for one object only**: give its node material a list of its own.

```js
import * as THREE from 'three/webgpu';
import { lights } from 'three/tsl';

const material = new THREE.MeshStandardNodeMaterial();
material.lightsNode = lights([keyLight]);   // ignores every other light of the scene
```

- **Coloured shadows** (stained glass): `renderer.shadowMap.transmitted = true`; casters then write their
  colour and alpha into the shadow. `material.castShadowNode` sets it by hand,
  `material.receivedShadowNode` changes how a surface takes its shadows.

## Materials

The built-in classes become node materials by themselves. To change one, use the node class and fill a
slot:

```js
import * as THREE from 'three/webgpu';
import { texture, mix, color, float, time, uv, positionLocal, normalLocal, sin } from 'three/tsl';

const unlit = new THREE.MeshBasicNodeMaterial();
unlit.colorNode = mix(color(0x0066ff), color(0xff0066), sin(time.mul(0.5)).mul(0.5).add(0.5));

const lit = new THREE.MeshStandardNodeMaterial();      // needs lights or an environment
lit.colorNode = texture(map, uv().mul(0.5).add(0.25)); // the middle half, twice as large
lit.roughnessNode = float(0.2);

const shell = new THREE.MeshStandardNodeMaterial();    // moves points; the mesh needs many of them
shell.positionNode = positionLocal.add(normalLocal.mul(sin(positionLocal.y.mul(6))).mul(0.05));
```

- `texture(map)` uses the texture's own offset, repeat and turn. As soon as you give coordinates, those no
  longer count.
- The normal slots (`map`, `normalMap`, …) go on working; `colorNode` is for sampling of your own.
- Unlit effects use `MeshBasicNodeMaterial`: the standard one is black without light.
- Points are one pixel: large ones are a `Sprite` with `PointsNodeMaterial` (`threejs-geometry`).
- Thick lines: `Line2` from `three/addons/lines/webgpu/Line2.js` with `Line2NodeMaterial`.
- Node classes come from `three/webgpu` and TSL functions from `three/tsl`. `three/nodes` does not exist.

## Textures

- Sharpness: `renderer.getMaxAnisotropy()`; there is no `renderer.capabilities`.
- `KTX2Loader.detectSupport(renderer)` only after `await renderer.init()`.
- Live reflections: `CubeRenderTarget`, not `WebGLCubeRenderTarget`.
