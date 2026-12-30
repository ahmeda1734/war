# Materials in depth (three.js r188)

Contents:

- `MeshPhysicalMaterial`: which setting for which thing
- Baked shade and light on a standard material
- Points
- Thick lines
- Blending that looks wrong
- Masks with the stencil
- Changing a material after the first frame

## `MeshPhysicalMaterial`: which setting for which thing

It costs more than `MeshStandardMaterial` for every pixel. Give it only to the few objects that need it.

| Thing | Settings to start from |
|---|---|
| Car paint, lacquer, wet stone | `clearcoat: 1, clearcoatRoughness: 0.1` over a normal colour |
| Clear glass | `transmission: 1, roughness: 0, thickness: 0.5, ior: 1.5` |
| Coloured glass, juice, honey | the same plus `attenuationColor` and `attenuationDistance` (the depth after which white light has that colour; endless by default, so no colour) |
| Prism | glass plus `dispersion` above 0 |
| Velvet, cloth | `sheen: 1, sheenRoughness: 0.5, sheenColor` |
| Soap bubble, oil film | `iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessMaximum: 400` (nanometres; the minimum counts only with a thickness map) |
| Brushed metal | `metalness: 1, anisotropy: 1`, direction with `anisotropyRotation` |
| Road sign, safety vest | `retroreflectivity` above 0 |
| Clay, concrete, dry earth | `diffuseRoughness` above 0: flatter shading towards the edge |

Most of them take a map of their own (`clearcoatMap`, `transmissionMap`, …).

Transmission draws every solid object of the scene a second time while such an object is in view, and it
refracts only solid things, not other glass. On phones, fake a window with `transparent`, low `opacity`
and a strong environment reflection.

`iridescenceThicknessRange` is deprecated since r187: use `iridescenceThicknessMinimum` and `Maximum`.

## Baked shade and light on a standard material

`aoMap` holds baked shade, `lightMap` baked light (`lightMapIntensity` scales it; an HDR one is linear and
its loader says so). Since r188, light that bounces inside shaded corners is counted, so bright and
metallic surfaces darken less than the map suggests. If it looks weak, darken the map: `aoMapIntensity`
above 1 makes ugly edges.

## Points

`PointsMaterial.size` is in pixels when `sizeAttenuation` is `false`. With attenuation, the default, it
shrinks with distance and grows with the canvas height.

## Thick lines

`linewidth` does nothing on `LineBasicMaterial`: WebGL and WebGPU draw lines one pixel wide.

```js
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const line = new Line2(
  new LineGeometry().setPositions([0, 0, 0, 1, 1, 0, 2, 0, 0]),
  new LineMaterial({ color: 0xffcc00, linewidth: 4 }), // pixels
);
scene.add(line);
```

A `LineDashedMaterial` needs `line.computeLineDistances()`, or it draws a solid line.

## Blending that looks wrong

`MultiplyBlending` and `SubtractiveBlending` need `premultipliedAlpha: true`; without it three.js logs an
error and does not blend.

## Masks with the stencil

Show one thing only through the shape of another: a portal, a card window, a scope. The renderer must be
made with `stencil: true`.

```js
const mask = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
mask.stencilWrite = true;                    // turns the stencil on for this material
mask.stencilRef = 1;
mask.stencilZPass = THREE.ReplaceStencilOp;  // writes 1 where the shape is drawn

const inside = new THREE.MeshBasicMaterial({ color: 0xff0000 });
inside.stencilWrite = true;
inside.stencilRef = 1;
inside.stencilFunc = THREE.EqualStencilFunc; // drawn only where the mask wrote 1

maskMesh.renderOrder = 1;                    // the mask first
insideMesh.renderOrder = 2;
```

`stencilMask` does not exist: the two names are `stencilFuncMask` and `stencilWriteMask`.

## Changing a material after the first frame

Colour, roughness, opacity and other numbers change at once. These are compiled into the shader and need
`material.needsUpdate = true`: `transparent`, `side`, `blending`, `flatShading`, `vertexColors`,
`dithering`, `premultipliedAlpha`, `alphaHash`, and adding or removing a map. That costs a compile, so
prepare both materials at the start instead of switching in the middle of a fight.
