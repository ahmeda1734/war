# Contacts, characters and crowds

The blocks go on from `RAPIER`, `world` and the fixed-step loop on the skill page.

## Collision Events and Ray Casts

```javascript
const events = new RAPIER.EventQueue(true); // true: cleared before every step

world.createCollider(RAPIER.ColliderDesc.cuboid(5, 0.25, 5));
const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, 1, 0));
const ball = world.createCollider(
  RAPIER.ColliderDesc.ball(0.5).setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS), // opt in on one of the two
  body,
);

const meshOf = new Map([[ball.handle, mesh]]); // Rapier reports handles, so keep your own lookup

for (let i = 0; i < 60; i++) {
  world.step(events);
  events.drainCollisionEvents((handleA, handleB, started) => {
    const hit = meshOf.get(handleA) ?? meshOf.get(handleB);
    if (started && hit) console.log("contact", hit.name);
  });
}

// Ground check: from the body down, skipping the body itself
const ray = new RAPIER.Ray(body.translation(), { x: 0, y: -1, z: 0 });
const ground = world.castRay(ray, 1, true, undefined, undefined, undefined, body);
if (ground) console.log("standing, ground at", ground.timeOfImpact);
```

`setSensor(true)` on a collider description makes a trigger zone: it reports events and does not block anything.

## Character Controller

A dynamic capsule slides and tips over. Rapier's character controller moves a kinematic capsule along walls, over steps and down slopes:

```javascript
world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.25, 10).setTranslation(0, -0.25, 0));

const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1, 0));
const capsule = world.createCollider(RAPIER.ColliderDesc.capsule(0.5, 0.4), body); // half height without the caps, radius
const controller = world.createCharacterController(0.02); // a small gap kept to every surface
controller.enableAutostep(0.4, 0.2, true); // step height, free width needed on top, also onto dynamic bodies
controller.enableSnapToGround(0.4); // stay on the ground going down stairs and slopes
controller.setApplyImpulsesToDynamicBodies(true); // push loose objects

const keys = new Set();
document.addEventListener("keydown", (event) => keys.add(event.code));
document.addEventListener("keyup", (event) => keys.delete(event.code));

let fallSpeed = 0;

function stepCharacter(delta) {
  fallSpeed = controller.computedGrounded() ? -0.5 : fallSpeed - 9.81 * delta; // gravity is your job here
  if (keys.has("Space") && controller.computedGrounded()) fallSpeed = 5;
  const wanted = {
    x: (Number(keys.has("KeyD")) - Number(keys.has("KeyA"))) * 4 * delta,
    y: fallSpeed * delta,
    z: (Number(keys.has("KeyS")) - Number(keys.has("KeyW"))) * 4 * delta,
  };
  controller.computeColliderMovement(capsule, wanted); // what the walls and floor allow of it
  const allowed = controller.computedMovement();
  const { x, y, z } = body.translation();
  body.setNextKinematicTranslation({ x: x + allowed.x, y: y + allowed.y, z: z + allowed.z });
  world.step();
}

renderer.setAnimationLoop(() => {
  stepCharacter(1 / 60); // use the fixed-step loop from Rapier Directly in a real app
  mesh.position.copy(body.translation());
  renderer.render(scene, camera);
});
```

## Many Bodies

Draw hundreds of equal shapes with one InstancedMesh and write the body transforms into its matrices:

```javascript
world.createCollider(RAPIER.ColliderDesc.cuboid(5, 0.25, 5).setTranslation(0, -1.5, 0));

const count = 300;
const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 16, 8), new THREE.MeshNormalMaterial(), count);
balls.instanceMatrix.setUsage(THREE.DynamicDrawUsage); // rewritten every frame
scene.add(balls);

const bodies = Array.from({ length: count }, () => {
  const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(Math.random() * 2 - 1, Math.random() * 6, Math.random() * 2 - 1);
  const body = world.createRigidBody(desc);
  world.createCollider(RAPIER.ColliderDesc.ball(0.15), body);
  return body;
});

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const scale = new THREE.Vector3(1, 1, 1);

renderer.setAnimationLoop(() => {
  world.step();
  bodies.forEach((body, i) => {
    position.copy(body.translation());
    quaternion.copy(body.rotation());
    balls.setMatrixAt(i, matrix.compose(position, quaternion, scale));
  });
  balls.instanceMatrix.needsUpdate = true;
  balls.computeBoundingSphere(); // or the moved instances are culled with their old bounds
  renderer.render(scene, camera);
});
```

`JoltPhysics` (`three/addons/physics/JoltPhysics.js`) offers the same `addScene`, `addMesh`, `setMeshPosition` and `setMeshVelocity` on the Jolt engine. `AmmoPhysics` needs the Ammo script loaded globally first.
