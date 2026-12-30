# Lights in depth (three.js r188)

Contents:

- A sun over a large world: `SunLight`
- Soft window or screen light: `RectAreaLight`
- The sky as light: brightness and turning
- Baked ambient light in rooms: light probes
- Softer shadows
- What lights cost
- Light for one object only
- Mistakes that change nothing or light nothing

## A sun over a large world: `SunLight`

A parallel light with two shadow maps that fit themselves to the camera's view. Use it for open worlds.
In a small bounded scene (a room, a table, a model viewer) use `DirectionalLight` with a fitted box:
there, most of the scene lands in the coarser of the two maps.

```js
import { SunLight } from 'three/addons/lights/SunLight.js';

const sun = new SunLight(0xfff2e3, 3);
sun.position.set(100, 160, 60);   // shines from here towards the origin; it has no target
sun.castShadow = true;
scene.add(sun);
```

Shadows reach to `sun.shadow.camera.far` or the camera's far plane, whichever is nearer. `left`, `right`,
`top` and `bottom` are ignored, and each map is 1024 × 1024 unless `mapSize` says otherwise.

## Soft window or screen light: `RectAreaLight`

```js
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

RectAreaLightUniformsLib.init();                 // once, or the light stays dark
const windowLight = new THREE.RectAreaLight(0xffffff, 5, 4, 10); // colour, nits, width, height
windowLight.position.set(-5, 5, 0);
windowLight.lookAt(0, 0, 0);                     // it shines from its front face
scene.add(windowLight);
```

It lights only `MeshStandardMaterial` and `MeshPhysicalMaterial` and casts no shadow: pair it with a dim
light that does.

## The sky as light: brightness and turning

With an environment map loaded as in Pattern 5 of the skill page:

```js
scene.environmentIntensity = 0.6;                     // the light only
scene.environmentRotation.set(0, Math.PI / 4, 0);     // turn the light
scene.backgroundRotation.copy(scene.environmentRotation); // turn the picture with it
scene.backgroundIntensity = 1;                        // the picture only
scene.backgroundBlurriness = 0.2;                     // a soft backdrop, the light stays sharp
```

The renderer prepares an equirectangular file by itself. `PMREMGenerator` is for environments made from
a scene (`RoomEnvironment`).

The environment is prepared at a quarter of the picture's width per face, at least 256: a 1024 pixel
wide file already fills the smallest size. The backdrop costs more, because its faces are as tall as the
picture. When memory is short, ship a smaller file and blur the backdrop.

## Baked ambient light in rooms: light probes

A grid of probes measures the light around it once and gives it back as ambient light that differs from
place to place: a red wall tints what stands beside it.

```js
import { LightProbeGridWebGL } from 'three/addons/lighting/LightProbeGridWebGL.js';

const probes = new LightProbeGridWebGL(10, 4, 10);  // size of the volume, centred on its position
probes.position.set(0, 2, 0);
scene.add(probes);
probes.bake(renderer, scene);                       // again when the fixed light changes
```

It lights only surfaces inside the volume, one probe per unit unless the last three arguments say
otherwise. `bake(renderer, scene, { bounces: 1 })` adds light that bounced once. Where two grids overlap,
the one with the higher `priority` wins.

## Softer shadows

- `shadow.radius` above 1 widens the blur, except with `BasicShadowMap`.
- `VSMShadowMap` is the softest: `shadow.blurSamples` (default 8) sets its quality. Every mesh that
  receives shadows then also casts them, and point lights get no shadow at all.
- Things that touch the ground look glued to it with a blob: a flat plane with a round dark gradient.
  It costs nothing and reads better on a phone than a tiny shadow map.

## What lights cost

- Adding or removing a light, or switching `castShadow`, compiles every lit material again and the game
  stutters. Create all lights at the start and switch them with `intensity`.
- Every light with a shadow draws its casters again each frame. For things that stand still:

```js
light.shadow.autoUpdate = false;
light.shadow.needsUpdate = true;   // once now, and again after something moved
```

- The set of lights is worked out per pixel, so ten lamps in a corridor cost ten lamps everywhere.
  Bake what never changes into a `lightMap`, or use emissive surfaces for lamps that only have to look
  lit.

## Light for one object only

Layers do not do it: a light's layers are compared with the camera, so `light.layers.set(1)` switches it
off for the whole scene. Under `WebGPURenderer` a node material takes its own list of lights (see
`webgpu.md`). Under `WebGLRenderer`, fake it: a brighter `emissive`, a baked map, or a second scene drawn
over the first.

## Mistakes that change nothing or light nothing

- `LightProbe` and `LightProbeGenerator` light nothing since r188. Use `scene.environment` or a grid.
- `ContactShadows` is a helper of drei (React), not of three.js: use the blob above.
- `material.envMapIntensity` scales only that material's own `envMap`, never `scene.environment`.
