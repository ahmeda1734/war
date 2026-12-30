# three.js sound: under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

In TSL, send the spectrum to the GPU once a frame as a small texture and read it in a node material:

```js
import * as THREE from 'three/webgpu';
import { color, mix, step, texture, uv, vec2 } from 'three/tsl';

const analyser = new THREE.AudioAnalyser(music, 128);  // music is a THREE.Audio; 64 bands
const spectrum = new THREE.DataTexture(analyser.data, 64, 1, THREE.RedFormat); // shares the analyser's array

const level = texture(spectrum, vec2(uv().x, 0.5)).r;  // 0 to 1 for this column
const material = new THREE.MeshBasicNodeMaterial();
material.colorNode = mix(color(0x222233), color(0x66ddff), step(uv().y, level));
scene.add(new THREE.Mesh(new THREE.PlaneGeometry(4, 1.5), material));

renderer.setAnimationLoop(() => {
  analyser.getFrequencyData();                         // refills analyser.data
  spectrum.needsUpdate = true;
  renderer.render(scene, camera);
});
```
