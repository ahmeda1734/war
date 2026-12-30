---
name: threejs-labels
description: Use when a three.js scene needs names over heads, tooltips, hotspots, health bars, or HTML, a video or a page on a surface, and when a label hangs on the screen after its object is gone. Not for menus and HUD (`game-ui-ux`) or solid 3D letters (`threejs-geometry`). Arabic - أسماء فوق الشخصيات، ملصقات، نص عربي بالمشهد.
---

# three.js labels

From `threejs-labels` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
All kinds below work the same under `WebGPURenderer`; one difference is in [`webgpu.md`](webgpu.md). Arabic comes out joined and in the
right order in every kind except `TextGeometry`.

## Quick Start

```js
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

// A second renderer that only positions HTML elements, laid over the canvas
const labels = new CSS2DRenderer();
labels.setSize(window.innerWidth, window.innerHeight);
labels.domElement.style.cssText += 'position: absolute; top: 0; pointer-events: none'; // taps reach the canvas
document.body.appendChild(labels.domElement);

const element = document.createElement('div');
element.textContent = 'أبو جاسم';
element.dir = 'auto';                         // Arabic from the right, Latin from the left
element.style.cssText = 'color: white; font: 16px sans-serif; padding: 4px 8px; background: #0008; border-radius: 4px';

const label = new CSS2DObject(element);
label.position.set(0, 1.2, 0);                // in the mesh's space, so it follows the mesh
mesh.add(label);

renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
  labels.render(scene, camera);               // after the canvas, with the same scene and camera
});
```

On resize, call `labels.setSize(width, height)` together with `renderer.setSize(width, height)`. The CSS
renderers support only 100% browser zoom.

## Which Kind of Label

| Kind | Size on screen | Hidden behind objects | Use it for |
|---|---|---|---|
| CSS2DObject | constant, in CSS pixels | no, always on top | Names, tooltips, buttons, any styled HTML |
| CSS3DObject | perspective, tilts with the scene | only with a cut-out mesh | Web pages, videos, iframes, forms on a surface |
| Sprite with a canvas texture | perspective, always faces the camera | yes | Many simple labels, labels in VR or in a recording |
| TextGeometry | real geometry | yes | Signs and logos (`threejs-geometry`) |

CSS labels are HTML on top of the canvas, so they never appear in screenshots of the canvas, in post-processing or in a VR session.

## CSS2D Labels

The overlay ignores the pointer, so set `element.style.pointerEvents = "auto"` on every label that must be clickable. Each frame the renderer writes `transform`, `display` and `z-index` on the element, so style and animate a child element inside it when you need your own transforms.

### Hide labels behind objects

HTML has no depth buffer, so test each label with a ray from the camera and fade the hidden ones:

```javascript
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";

const label = new CSS2DObject(document.createElement("div"));
label.element.textContent = "Far side";
label.position.set(0, 0, -1.1);
mesh.add(label);

const occluders = [mesh]; // simple shapes: this runs for every label
const raycaster = new THREE.Raycaster();
const origin = new THREE.Vector3();
const anchor = new THREE.Vector3();

function updateOcclusion() {
  camera.getWorldPosition(origin);
  label.getWorldPosition(anchor);
  raycaster.far = origin.distanceTo(anchor) - 0.01; // ignore whatever lies behind the label
  raycaster.set(origin, anchor.sub(origin).normalize());
  const hidden = raycaster.intersectObjects(occluders, false).length > 0;
  label.element.style.opacity = hidden ? "0.15" : "1";
}

updateOcclusion(); // call it from the frame loop, or only when the camera moves
```

### Removing labels

The element leaves the page only when the CSS2DObject itself is removed. Removing its parent, or a whole model, leaves the HTML frozen on screen.

## CSS3D: HTML on a Surface

A CSS3DObject takes the full 3D transform. One CSS pixel is one world unit, so scale it down. To let meshes pass in front of the HTML, put the CSS layer under a transparent canvas and punch a hole in the canvas where the panel is: a PlaneGeometry mesh with the panel's position and size and `new THREE.MeshBasicMaterial({ color: 0x000000, opacity: 0, blending: THREE.NoBlending })`, which writes transparent pixels and depth.

The canvas on top receives every pointer event. To use the HTML, set `renderer.domElement.style.pointerEvents = "none"` and attach OrbitControls to a parent element of both layers. `CSS3DSprite` is the variant that always faces the camera. CSS3DRenderer ignores materials and geometries, and it has no occlusion of its own.

## Sprite Labels

Text drawn on a canvas and shown on a Sprite is part of the scene: it is depth-tested, post-processed and visible in VR.

```js
async function textSprite(text, { px = 64, font = 'sans-serif', color = '#fff', height = 0.5 } = {}) {
  const face = `${px}px ${font}`;
  await document.fonts.load(face, text);          // or the first drawing uses a stand-in font
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  g.font = face;
  canvas.width = Math.ceil(g.measureText(text).width) + px;
  canvas.height = px * 2;
  g.font = face;                                  // resizing the canvas resets it
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(text, canvas.width / 2, canvas.height / 2);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true }));
  sprite.scale.set((height * canvas.width) / canvas.height, height, 1); // world units
  return sprite;
}

const name = await textSprite('چايچي المحلة');
name.position.set(0, 1.6, 0);
mesh.add(name);
```

`sizeAttenuation: false` on the SpriteMaterial keeps one size at any distance; `depthTest: false` with a high `renderOrder` draws the label over everything. Free a removed label with `sprite.material.map.dispose()` and `sprite.material.dispose()`.

## Common Mistakes

- `scene.remove(mesh)` → `mesh.traverse((child) => child.element?.remove()); scene.remove(mesh);`: only the removed object itself is cleaned up, so a label on a removed parent stays frozen on the page.
- `element.style.display = "none"` → `label.visible = false`: the renderer rewrites `display` on every frame.
