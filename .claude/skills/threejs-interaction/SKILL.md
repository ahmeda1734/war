---
name: threejs-interaction
description: Use when the player taps, hovers, drags, box-selects or moves objects in a three.js scene, or moves the camera by finger, mouse, keys or pointer lock. Same under WebGL and WebGPU. Not for a camera that follows a character (`camera-systems`) or rebinding keys (`input-systems`). Arabic - الضغط على المجسمات وسحبها، تدوير الكاميرا بالإصبع.
---

# three.js picking, dragging and camera controls

From `threejs-interaction` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
Pointer events (`pointerdown`, `pointermove`, `pointerup`) cover mouse, finger and pen with one set of
listeners. Picking tests the shapes on the CPU: a shader that moves points is not seen by it ([`webgpu.md`](webgpu.md)).

## Tap an object

With `OrbitControls` on the same canvas, a finger that turns the camera must not also pick something, so
decide when the finger is lifted:

```js
const canvas = renderer.domElement;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let down = null;

function pick(event, objects) {
  const rect = canvas.getBoundingClientRect(); // right also when the canvas does not fill the page
  pointer.set(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(objects)[0] ?? null; // tests children too, as a loaded model needs
}

canvas.addEventListener('pointerdown', (e) => { down = e; });
canvas.addEventListener('pointerup', (e) => {
  const moved = down ? Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) : Infinity;
  down = null;
  if (moved > 8) return;                       // a drag, not a tap
  const hit = pick(e, [mesh]);
  if (hit) console.log('tapped', hit.object.name, hit.point);
});
```

Set `canvas.style.touchAction = 'none'` when no controls do it, or the browser scrolls instead. A finger
covers about 40 pixels: give small things a larger invisible shape to hit.

## Raycasting

Faces pointing away from the ray origin are not hit; set `material.side = THREE.DoubleSide` to catch both sides. A ray that grazes an edge shared by two faces can produce two coincident hits. Invisible meshes are still raycast, because the Raycaster tests layers, not visibility: an invisible simple shape can stand in for a complex model.

## Camera Controls

Every controls class extends `Controls` and shares one base API: construct with the camera and the DOM element (DragControls takes its array of objects first), and the constructor wires its own listeners; `enabled = false` to ignore input, `disconnect()` / `connect(element)` to detach or move, `dispose()` on teardown. `update()` takes a delta in seconds for OrbitControls, FlyControls and FirstPersonControls — pass `timer.getDelta()`; call it without arguments for the others.

### FirstPersonControls

FirstPersonControls has a drag-based look model: press and drag to look (look speed grows with the drag distance and eases through `dampingFactor`, default 0.1, where 1 disables the easing), WASD or arrows to move, R and F for up and down, hold the left button to fly forward and the right button to fly backward. Touch works through pointer events: one finger moves forward, two fingers move backward.

### PointerLockControls

The controls move the camera passed to the constructor (`controls.object`); it renders without being added to the scene, so `scene.add(controls.object)` is needed only when the camera has children.

## TransformControls

A gizmo for moving, rotating and scaling objects. The controls object is not an Object3D; the gizmo it renders must be added to the scene separately.

```javascript
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";

const orbitControls = new OrbitControls(camera, renderer.domElement);

const transformControls = new TransformControls(camera, renderer.domElement);
scene.add(transformControls.getHelper()); // the gizmo; adding the controls themselves only logs an error

transformControls.attach(mesh); // show the gizmo on this object

transformControls.addEventListener("dragging-changed", (event) => {
  orbitControls.enabled = !event.value; // pause orbiting while the gizmo is dragged
});
```

## DragControls

Drags objects directly: left or middle drag moves the object in a plane parallel to the screen, right drag rotates it around the camera's up and right axes.

```javascript
import { DragControls } from "three/addons/controls/DragControls.js";

const dragControls = new DragControls([mesh], camera, renderer.domElement);
dragControls.rotateSpeed = 1; // default
dragControls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.ROTATE }; // the default map
// transformGroup = true drags the outermost Group above the hit instead (pass objects = [group]); event.object is then that Group, which has no material, so use event.object.material?.emissive in your `dragstart` and `dragend` handlers

// The built-in picker: dragControls.raycaster. The dragged objects: dragControls.objects.
```

## Selection

### Box selection

`SelectionBox` selects the objects whose bounding-sphere center falls inside a screen-space rectangle; `SelectionHelper` draws the rectangle and tracks the drag. `select()` returns the meshes; InstancedMesh and BatchedMesh hits go to `selectionBox.instances` and `.batches`. Give the helper's class `position: fixed`, a border and a background in CSS, or nothing shows.

## Common Mistakes

- `flyControls.update()` → `flyControls.update(timer.getDelta())`: FlyControls and FirstPersonControls scale movement by the delta, so without it the position becomes NaN.
- `mesh.layers.set(1)` → `mesh.layers.enable(1)`: `set` replaces the mask, removing the mesh from layer 0, so the default camera stops rendering it.
- `controls.getObject()` → `controls.object`: PointerLockControls.getObject() was removed in r168; the controls manage the camera passed to the constructor.
- `dragControls.getObjects()` → `dragControls.objects`: removed in r168; getRaycaster() became the raycaster property the same way.
- `firstPersonControls.activeLook = false` → `firstPersonControls.lookSpeed = 0`: FirstPersonControls has no activeLook property, so assigning it does nothing and drag look stays on.
