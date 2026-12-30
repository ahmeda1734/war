---
name: threejs-physics
description: Use when things in a three.js scene should fall, collide, bounce, be pushed or walk on a level: Rapier bodies, colliders from models, fixed steps with smooth drawing, contact events, ground checks, a character controller. Not for jitter and tunnelling in any engine (`physics-tuning`). Arabic - سقوط وتصادم ودفع، شخصية تمشي وتصعد درج.
---

# three.js physics with Rapier

From `threejs-physics` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
Rapier is free (Apache 2.0) and runs on the CPU, so it works under both renderers; one caution in [`webgpu.md`](webgpu.md).
On a phone count on some hundreds of moving bodies, not thousands. In a game with several players the
server decides: the physics of a phone is only for the look.

## Quick Start

The `RapierPhysics` addon is enough for simple scenes. It fetches the engine from a CDN, steps it 60 times
a second and moves the meshes:

```js
import { RapierPhysics } from 'three/addons/physics/RapierPhysics.js';

const physics = await RapierPhysics();

const floor = new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x777777 }));
floor.position.y = -1;
scene.add(floor);
physics.addMesh(floor);                 // mass 0, the default: it stands still

for (let i = 0; i < 20; i++) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: 0x3a86ff }));
  box.position.set(Math.random() * 2 - 1, 1 + i * 0.8, Math.random() * 2 - 1);
  scene.add(box);
  physics.addMesh(box, 1, 0.3);         // kilograms, bounciness
}
// the usual loop only draws: the meshes have already been moved
```

What the addon does and does not do:

- Shapes come from `mesh.geometry`: Box, RoundedBox, Sphere, Icosahedron (as a ball), Cylinder and Capsule geometries, and a plain BufferGeometry as a triangle mesh. Any other type, PlaneGeometry included, logs "Unsupported geometry type" and gets no body.
- It ignores `mesh.scale` and every parent transform: build geometry at its final size and add the meshes directly to the scene.
- `addMesh(mesh, mass, restitution, friction, linearDamping, angularDamping)`, or set `mesh.userData.physics = { mass: 1 }` and call `physics.addScene(scene)`.
- An InstancedMesh works too: one body per instance, starting from the instance positions only, not their rotation or scale.
- `physics.world` and `physics.RAPIER` expose the engine for everything else, and `mesh.userData.physics.body` is the Rapier body.
- There is no pause and no dispose, and without the CDN there is no physics. For a real game use Rapier directly.

## Rapier Directly

For anything beyond a demo, install `@dimforge/rapier3d-compat` (0.21.0 on 2026-12-30) and own the loop. The blocks after this one go on from its `RAPIER` and `world`. The world advances in fixed steps, and rendering interpolates between the last two, so motion stays smooth at any refresh rate and the simulation does not depend on the frame rate:

```javascript
import RAPIER from "@dimforge/rapier3d-compat";

await RAPIER.init(); // loads the WebAssembly module; nothing else works before it
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); // metres, kilograms, seconds

world.createCollider(RAPIER.ColliderDesc.cuboid(5, 0.25, 5).setTranslation(0, -1.25, 0)); // half extents; no body = fixed

const STEP = 1 / 60; // the world's default timestep
const tracked = [];

function addDynamic(object, colliderDesc) {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(object.position.x, object.position.y, object.position.z)
      .setRotation(object.quaternion),
  );
  world.createCollider(colliderDesc, body);
  tracked.push({
    object,
    body,
    previousPosition: object.position.clone(),
    previousQuaternion: object.quaternion.clone(),
    position: object.position.clone(),
    quaternion: object.quaternion.clone(),
  });
  return body;
}

mesh.position.y = 2;
addDynamic(mesh, RAPIER.ColliderDesc.ball(1).setRestitution(0.6));

const timer = new THREE.Timer();
timer.connect(document);
let accumulator = 0;

function animate() {
  timer.update();
  accumulator += Math.min(timer.getDelta(), 0.1); // never try to catch up more than 0.1 s

  while (accumulator >= STEP) {
    world.step();
    for (const item of tracked) {
      item.previousPosition.copy(item.position);
      item.previousQuaternion.copy(item.quaternion);
      item.position.copy(item.body.translation());
      item.quaternion.copy(item.body.rotation());
    }
    accumulator -= STEP;
  }

  const alpha = accumulator / STEP;
  for (const item of tracked) {
    item.object.position.lerpVectors(item.previousPosition, item.position, alpha);
    item.object.quaternion.slerpQuaternions(item.previousQuaternion, item.quaternion, alpha);
  }
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);
```

Remove an object with `world.removeRigidBody(body)`, which also removes its colliders, and drop its `tracked` entry. `world.free()` releases the whole simulation.

## Colliders from Models

Primitive shapes are the fastest and most stable: wrap a crate in a cuboid and a character in a capsule, whatever the visual mesh looks like. For arbitrary shapes, use a triangle mesh for fixed scenery and a convex hull for moving objects; a triangle mesh has no inside, so a moving one behaves badly.

```javascript
// Vertices with every scale, rotation and parent transform baked in
function worldVertices(object) {
  object.updateWorldMatrix(true, false);
  const attribute = object.geometry.attributes.position;
  const vertices = new Float32Array(attribute.count * 3);
  const vertex = new THREE.Vector3();
  for (let i = 0; i < attribute.count; i++) {
    vertex.fromBufferAttribute(attribute, i).applyMatrix4(object.matrixWorld).toArray(vertices, i * 3);
  }
  return vertices;
}

function addScenery(root) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    const { index, attributes } = child.geometry;
    const indices = index ? Uint32Array.from(index.array) : Uint32Array.from({ length: attributes.position.count }, (_, i) => i);
    world.createCollider(RAPIER.ColliderDesc.trimesh(worldVertices(child), indices));
  });
}

addScenery(mesh); // for example gltf.scene of a level

const hull = RAPIER.ColliderDesc.convexHull(worldVertices(mesh)); // null when the points span no volume
```

`RapierHelper` (`three/addons/helpers/RapierHelper.js`) draws every collider as lines: `const helper = new RapierHelper(world); scene.add(helper);`, then `helper.update()` each frame. Switch it on first when something falls through the floor.

## Forces and Movement

```javascript
const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 5, 0));
world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5), body);

// The last argument wakes a sleeping body; without true a resting object ignores the call
body.applyImpulse({ x: 0, y: 5, z: 0 }, true); // one kick
body.addForce({ x: 2, y: 0, z: 0 }, true); // keeps pushing on every step until body.resetForces(true)
body.setLinvel({ x: 0, y: 0, z: 3 }, true);
body.setTranslation({ x: 0, y: 5, z: 0 }, true); // teleport

// Platforms and doors: move them yourself, and they push dynamic bodies
const platform = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
world.createCollider(RAPIER.ColliderDesc.cuboid(2, 0.1, 2), platform);
platform.setNextKinematicTranslation({ x: 0, y: 1, z: 0 }); // call before each world.step()
```

Bodies that come to rest fall asleep to save time. The addon's `setMeshVelocity()` never passes the wake flag, so call `mesh.userData.physics.body.wakeUp()` before it.

## Contacts, characters, crowds

[`references/events-characters-crowds.md`](references/events-characters-crowds.md) has the code for
these: knowing who touched whom, trigger zones, "is there ground under me", a character that climbs steps
and pushes boxes, and hundreds of bodies in one draw call.

## Common Mistakes

- `physics.addMesh(new THREE.Mesh(new THREE.PlaneGeometry(10, 10), material))` → `physics.addMesh(new THREE.Mesh(new THREE.BoxGeometry(10, 0.5, 10), material))`: RapierPhysics has no collider for a plane, so everything falls through; use a thin box.
- `mesh.scale.setScalar(2); physics.addMesh(mesh, 1)` → `const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material); physics.addMesh(mesh, 1)`: the addon reads the geometry's size and ignores the scale, so a scaled mesh sinks into the floor.
- `group.add(mesh); physics.addMesh(mesh, 1)` → `scene.add(mesh); physics.addMesh(mesh, 1)`: body positions are written to mesh.position as if it were in world space, so a transformed parent shifts the object away from its collider.
- `mesh.position.x = 5` → `physics.setMeshPosition(mesh, new THREE.Vector3(5, 1, 0))`: the next step overwrites a transform set on the mesh; move the body.
- `RAPIER.ColliderDesc.cuboid(1, 1, 1) // a 1 m box` → `RAPIER.ColliderDesc.cuboid(0.5, 0.5, 0.5)`: Rapier takes half extents.
- `body.setLinvel({ x: 0, y: 5, z: 0 })` → `body.setLinvel({ x: 0, y: 5, z: 0 }, true)`: without the wake flag a sleeping body does not move.
- `world.timestep = timer.getDelta(); world.step()` → `while (accumulator >= STEP) { world.step(); accumulator -= STEP; }`: a variable step makes the result depend on the frame rate, and a long frame destabilizes stacks.
- `const world = new RAPIER.World(gravity)` → `await RAPIER.init(); const world = new RAPIER.World(gravity)`: the compat package decodes its WebAssembly in init(), and every call before that throws.
- `physics.applyImpulse(floor, impulse)` → `physics.applyImpulse(box, impulse)`: the addon tracks only meshes added with a mass above 0, and throws for the others.
