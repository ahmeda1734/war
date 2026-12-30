---
name: threejs-geometry
description: Use when building shapes, 3D letters or custom vertices in three.js, drawing hundreds of the same thing (instancing, batching), merging, points, lines, or turning an object around a hinge. Not for made models (`threejs-gltf-loading`) or finding what is slow (`threejs-performance`). Arabic - أشكال ومجسمات بالكود، حروف ثري دي، آلاف النسخ.
---

# three.js geometry

From `threejs-geometry` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
Under `WebGPURenderer` points, lines and batches differ: [`webgpu.md`](webgpu.md).

## One shape, many things

```js
// One geometry can serve any number of meshes
const box = new THREE.BoxGeometry(1, 1, 1);
const mesh = new THREE.Mesh(box, new THREE.MeshNormalMaterial());
scene.add(mesh);

// Hundreds of the same thing in one draw call
const trees = new THREE.InstancedMesh(new THREE.ConeGeometry(0.3, 1, 8), new THREE.MeshNormalMaterial(), 500);
const at = new THREE.Matrix4();
for (let i = 0; i < trees.count; i++) {
  trees.setMatrixAt(i, at.makeTranslation((i % 25) - 12, 0, Math.floor(i / 25) - 10));
}
trees.computeBoundingSphere();   // or some vanish at the edge of the view
scene.add(trees);
```

| Many of | Use |
|---|---|
| the same shape, moving or not | `InstancedMesh` |
| different shapes, one material | `BatchedMesh` |
| different shapes that never move | merge them (Geometry Utilities below) |

## Text Geometry

```javascript
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";

// A .typeface.json font, from examples/fonts in the three.js repository
const font = await new FontLoader().loadAsync("fonts/helvetiker_regular.typeface.json");
const geometry = new TextGeometry("Hello", {
  font: font,
  size: 1, // text size in world units
  depth: 0.2, // extrusion depth
  curveSegments: 12,
  bevelEnabled: true,
  bevelThickness: 0.03,
  bevelSize: 0.02,
  direction: "ltr", // 'ltr', 'rtl' (right to left) or 'tb' (top to bottom)
});

geometry.center(); // recentre the glyphs on the origin
scene.add(new THREE.Mesh(geometry, new THREE.MeshNormalMaterial()));
```

**Arabic letters are not joined**: the font class places one glyph per letter, and `direction: 'rtl'`
only turns the order round. Draw Arabic on a canvas and put it on a sprite or a plane (`threejs-labels`),
or make the word as a model.

## Points

WebGPURenderer draws points at one pixel on both of its backends, whatever the material size; [`webgpu.md`](webgpu.md) shows the instanced Sprite that restores sizes.

## InstancedMesh

```javascript
// trees is an InstancedMesh, as in the first example
const matrix = new THREE.Matrix4();
const index = 7;
trees.getMatrixAt(index, matrix);
matrix.setPosition(0, 2, 0); // move just this instance
trees.setMatrixAt(index, matrix);
trees.instanceMatrix.needsUpdate = true; // flag after any batch of setMatrixAt calls
trees.computeBoundingSphere(); // instances moved: refresh the bounds used by frustum culling and raycasting
```

## BatchedMesh

Many different geometries sharing one material, each instance with its own transform. WebGLRenderer draws them with one multi-draw call where WEBGL_multi_draw is available. The WebGPU backend merges consecutive instances of the same geometry into one instanced draw, so with several geometries add the instances grouped by geometry and set `batchedMesh.sortObjects = false`; distance sorting interleaves them and splits the draws.

```javascript
const material = new THREE.MeshNormalMaterial();
const maxInstanceCount = 1000;
const maxVertexCount = 20000;
const maxIndexCount = 20000;
const batchedMesh = new THREE.BatchedMesh(maxInstanceCount, maxVertexCount, maxIndexCount, material);
const boxGeometryId = batchedMesh.addGeometry(new THREE.BoxGeometry(1, 1, 1));
const sphereGeometryId = batchedMesh.addGeometry(new THREE.SphereGeometry(0.5, 16, 16));

// A geometry renders only through its instances; added geometries need matching attributes and index state
const boxInstanceId = batchedMesh.addInstance(boxGeometryId);
batchedMesh.setMatrixAt(boxInstanceId, new THREE.Matrix4().setPosition(-2, 0, 0));
const sphereInstanceId = batchedMesh.addInstance(sphereGeometryId);
batchedMesh.setMatrixAt(sphereInstanceId, new THREE.Matrix4().setPosition(2, 0, 0));

scene.add(batchedMesh);
```

## Geometry Utilities

```javascript
import * as BufferGeometryUtils from "three/addons/utils/BufferGeometryUtils.js";
import * as MikkTSpace from "three/addons/libs/mikktspace.module.js";

const geo1 = new THREE.BoxGeometry(1, 1, 1);
const geo2 = new THREE.SphereGeometry(0.5, 16, 16);
// Merge static geometries; inputs need the same attributes and must all be indexed or all non-indexed (else null).
// useGroups = true adds one group per input, for a material array such as [boxMaterial, sphereMaterial].
const merged = BufferGeometryUtils.mergeGeometries([geo1, geo2], true);

// Weld duplicate vertices; also generates an index for a non-indexed geometry
const welded = BufferGeometryUtils.mergeVertices(geo2);

// Tangents for normal mapping - the core method needs an index plus position, normal and uv
welded.computeTangents();

// MikkTSpace tangents (the convention glTF normal maps use) come from the addon; this makes merged non-indexed in place
BufferGeometryUtils.computeMikkTSpaceTangents(merged, MikkTSpace);
```

## Rotating Around a Pivot

To rotate or scale an object around a point without touching vertex data, set a pivot instead of re-centering the geometry:

```javascript
// Rotation and scale normally use the object origin; pivot is a point in the object's own coordinates
mesh.pivot = new THREE.Vector3(1, 0, 0); // default null
mesh.rotation.y += 0.05; // now swings around the local point (1, 0, 0)
```

## Common Mistakes

- `BufferGeometryUtils.computeTangents(geometry)` → `geometry.computeTangents()`: BufferGeometryUtils exports no computeTangents; the core method needs an index plus position, normal and uv attributes.
- `new THREE.BufferAttribute(new Uint8Array(rgbBytes), 3)` → `new THREE.BufferAttribute(new Uint8Array(rgbBytes), 3, true)`: unnormalized bytes reach the shader as 0.0 to 255.0 and the colors blow out.
- `geometry.copy(new THREE.BoxGeometry(1, 1, 1));` → `geometry.copy(new THREE.BoxGeometry(1, 1, 1)); geometry.instanceCount = count;`: InstancedBufferGeometry.copy() overwrites instanceCount with the source's undefined, and WebGLRenderer then draws no instances.
- `new THREE.LineLoop(geometry, material)` → `new THREE.Line(new THREE.BufferGeometry().setFromPoints([...linePoints, linePoints[0]]), material)`: WebGPURenderer does not support LineLoop; it logs an error and skips the object, so repeat the first point to close a Line.
- `capsule.parameters.length` → `capsule.parameters.height`: the CapsuleGeometry parameter was renamed from `length` to `height` in r176, and a fifth parameter `heightSegments` was added; TorusGeometry later gained `thetaStart` and `thetaLength`.
- `{ font: font, size: 1, height: 0.2 }` → `{ font: font, size: 1, depth: 0.2 }`: the TextGeometry extrusion option was renamed from `height` to `depth` in r163; an old height is ignored and the text extrudes the default 50 units.
- `new THREE.ShaderMaterial({ vertexShader: offsetVertexShader })` → `material.positionNode = positionLocal.add(instancedBufferAttribute(offsetAttribute))`: WebGPURenderer has no node version of ShaderMaterial; it logs that the material is not compatible and falls back to a plain NodeMaterial, so per-instance data there is a TSL node.
- `mesh.morphTargetInfluences[0] = 0.5` → `mesh.updateMorphTargets(); mesh.morphTargetInfluences[0] = 0.5;`: influences exist only for morph attributes the mesh saw at construction, so refresh them after adding targets to an existing mesh.
- `BufferGeometryUtils.mergeBufferGeometries([geo1, geo2])` → `BufferGeometryUtils.mergeGeometries([geo1, geo2])`: the old name is not exported, so the call throws a TypeError.
- `new THREE.LineBasicMaterial({ linewidth: 4 })` → `new Line2(new LineGeometry().setPositions(xyzArray), new LineMaterial({ linewidth: 4 }))`: WebGL and WebGPU draw line primitives one pixel wide whatever linewidth says; Line2, LineGeometry and LineMaterial from three/addons/lines/ draw thick lines on WebGLRenderer, and under WebGPURenderer the Line2 from three/addons/lines/webgpu/Line2.js takes a Line2NodeMaterial from three/webgpu.
