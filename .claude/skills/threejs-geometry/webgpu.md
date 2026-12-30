# three.js geometry: under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

The geometry classes, InstancedMesh and BatchedMesh keep their API under WebGPURenderer. What differs: Points draw at one pixel, the WebGPU backend has no multi-draw for BatchedMesh, LineLoop is skipped with an error, and per-instance shader data is a TSL node.

WebGPURenderer draws points at one pixel whatever the material size. Larger points render as a single Sprite drawn once per position:

```javascript
import * as THREE from "three/webgpu";
import { instancedBufferAttribute, shapeCircle } from "three/tsl";

const count = 1000;
const positions = new Float32Array(count * 3).map(() => (Math.random() - 0.5) * 10);
const material = new THREE.PointsNodeMaterial({
  positionNode: instancedBufferAttribute(new THREE.InstancedBufferAttribute(positions, 3)),
  size: 0.5, // depth-scaled like PointsMaterial; CSS pixels with sizeAttenuation: false; sizeNode for a node
  opacityNode: shapeCircle(), // round; without it the points are squares
  alphaToCoverage: true, // smooth edges; needs antialias: true, without it use alphaTest: 0.5 instead, or empty corners hide the points behind
});
const points = new THREE.Sprite(material);
points.count = count; // how many instances the sprite draws
points.frustumCulled = false; // culling tests one 0.7-unit sphere at the sprite origin, not the positions
scene.add(points);
```
