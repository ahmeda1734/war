---
name: threejs-exporters
description: Use when a three.js page should save something: a model as GLB, a printable STL, USDZ for AR on an iPhone, a sharp picture of the scene, or when a saved file lost its clips, lies on its side or comes out white. Not for shrinking models (`threejs-gltf-loading`). Arabic - حفظ المجسم ملف، طباعة ثلاثية الأبعاد، صورة للمشهد.
---

# three.js: saving files and pictures

From `threejs-exporters` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
The exporters read shapes and materials on the CPU and work under both renderers; what is lost with node
materials is in [`webgpu.md`](webgpu.md).

## Quick Start

```js
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

function download(data, filename, type = 'application/octet-stream') {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000); // after the browser has read it
}

mesh.name = 'Knot';                                        // names survive
button.addEventListener('click', async () => {
  const glb = await new GLTFExporter().parseAsync(mesh, { binary: true }); // an ArrayBuffer
  download(glb, 'knot.glb', 'model/gltf-binary');
});
```

Export the object you mean, not the whole `scene`: lights, helpers and gizmos would go along with it.

## Which Format

| Exporter | Result | Keeps | Use it for |
|---|---|---|---|
| GLTFExporter | `parseAsync()` → ArrayBuffer (`binary: true`) or a JSON object | hierarchy, PBR materials, textures, skins, morphs, animation, instancing | Everything that should load again |
| STLExporter | `parse()` → DataView (`binary: true`) or string | triangles only | 3D printing |
| USDZExporter | `parseAsync()` → Uint8Array | standard PBR materials and textures | AR Quick Look on iPhone and iPad |
| OBJExporter | `parse()` → string | positions, normals, UVs and material names, no material file | Old tools |
| PLYExporter | `parse()` → ArrayBuffer (`binary: true`) or string | vertices with colors, merged into one mesh | Scans and point clouds |

All of them live in `three/addons/exporters/`. Only GLTFExporter writes the instances of an InstancedMesh; the others write its geometry once.

## glTF Options

- glTF materials are PBR: MeshStandardMaterial, MeshPhysicalMaterial and MeshBasicMaterial export as they are. Other built-in materials are approximated with a warning, and a ShaderMaterial is not exported at all: the mesh comes back with a plain white default material.
- A custom shader, `onBeforeCompile` or a node graph has no place in glTF. Bake the look into textures first.

Compressed (KTX2) textures cannot be read back directly, so give the exporter the matching texture utilities; without them it throws:

```javascript
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import * as WebGLTextureUtils from "three/addons/utils/WebGLTextureUtils.js";

const exporter = new GLTFExporter().setTextureUtils(WebGLTextureUtils);
const glb = await exporter.parseAsync(mesh, { binary: true });
```

## STL for 3D Printing

STL stores triangles without units. Slicers read the numbers as millimetres and expect Z up, while three.js scenes are usually in metres with Y up:

```javascript
import { STLExporter } from "three/addons/exporters/STLExporter.js";

function toPrintableSTL(object) {
  const root = new THREE.Group();
  root.add(object.clone()); // leave the original alone
  root.scale.setScalar(1000); // metres to millimetres
  root.rotation.x = Math.PI / 2; // Y up to Z up
  root.updateMatrixWorld(true); // the exporter writes matrixWorld as it finds it
  return new STLExporter().parse(root, { binary: true });
}

const stl = toPrintableSTL(mesh);
console.log(stl.byteLength); // pass the DataView straight to a Blob
```

The exporter includes invisible meshes, so remove what should not be printed. It writes the surface as it is: a printable part also has to be closed, without holes or overlapping shells.

## USDZ for AR Quick Look

```javascript
import { USDZExporter } from "three/addons/exporters/USDZExporter.js";

const usdz = await new USDZExporter().parseAsync(mesh, {
  quickLookCompatible: true,
  maxTextureSize: 1024, // the default
});
```

One unit is one metre in AR, so scale the model to its real size. Use MeshStandardMaterial; other materials give a warning and poor results.

## Images

The drawing buffer is cleared after the browser presents a frame, so read the canvas in the same task as the render, with no `await` between `renderer.render()` and `renderer.domElement.toBlob()`.

For a larger or exact size, resize for one frame and restore it:

```js
function picture(width, height) {
  const size = renderer.getSize(new THREE.Vector2()), ratio = renderer.getPixelRatio(), aspect = camera.aspect;
  renderer.setPixelRatio(1);
  renderer.setSize(width, height, false);      // false: the page layout does not move
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const blob = new Promise((done) => renderer.domElement.toBlob(done, 'image/png')); // same task as render()
  renderer.setPixelRatio(ratio);
  renderer.setSize(size.x, size.y, false);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  return blob;
}
```

## Common Mistakes

- `exporter.parse(scene, (glb) => save(glb))` → `const glb = await exporter.parseAsync(mesh, { binary: true })`: without `binary: true` the result is a JSON object, and the callback form hides errors unless you pass onError.
- `new GLTFExporter().parseAsync(mesh, { binary: true })` → `new GLTFExporter().parseAsync(mesh, { binary: true, animations: gltf.animations })`: clips live outside the object, so they are lost unless passed in.
- `new STLExporter().parse(mesh, { binary: true })` → `mesh.updateMatrixWorld(true); new STLExporter().parse(mesh, { binary: true })`: STL, OBJ and PLY write matrixWorld as it stands, which is stale for an object moved or created since the last render.
