---
name: threejs-webxr
description: Use when a three.js scene should run in a VR headset or as AR on a phone: session buttons, moving the player, controllers, hands, grabbing, placing things on real surfaces, testing without a headset. Not for AR on an iPhone, which has no WebXR (`threejs-exporters`, USDZ). Arabic - نظارات الواقع الافتراضي، الواقع المعزز.
---

# three.js in headsets and in AR (WebXR)

From `threejs-webxr` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
WebXR works in the browsers of headsets and in Chrome on Android. Safari on iPhone does not have it (seen
on caniuse.com for iOS up to 26.5, 2026-12-30), and every browser on an iPhone is built on Safari. For an
iPhone make a USDZ file: `threejs-exporters`. Headsets under `WebGPURenderer`: [`webgpu.md`](webgpu.md).

## Quick Start

```js
import { XRButton } from 'three/addons/webxr/XRButton.js';

renderer.xr.enabled = true;                                 // a session may take over the loop and the camera
document.body.appendChild(XRButton.createButton(renderer)); // AR where the device offers it, otherwise VR

camera.near = 0.05;                                         // hands come close
camera.position.set(0, 1.6, 0);                             // the view on a desktop; in a session the headset decides
camera.updateProjectionMatrix();

// One unit is one metre, and y = 0 is the real floor
mesh.position.set(0, 1.4, -1);
mesh.scale.setScalar(0.3);

renderer.setAnimationLoop(() => renderer.render(scene, camera)); // the only loop that runs inside a session
```

WebXR needs `https://`, or `localhost` while building. On an insecure page the buttons show a message
instead of starting.

## Sessions

`VRButton` starts immersive VR, `ARButton` immersive AR (with a DOM overlay and a close button), and `XRButton` tries AR first and falls back to VR. VRButton and XRButton keep the `local-floor` space, with y = 0 on the floor. ARButton switches to `local`: its origin is wherever the device was when the session started, so there y = 0 is at phone or eye height. All three take a session init object as the last argument, such as `{ optionalFeatures: ["hand-tracking"] }`.

## Moving the Player: Use a Rig

In a session the headset overwrites `camera.position` and `camera.quaternion` every frame. Put the camera and the controllers in a Group and move that. To put the player's head above a floor point, move the rig in x and z by the point minus `camera.getWorldPosition(new THREE.Vector3())` and set `rig.position.y` to the point's y; after `rig.rotateY()`, subtract from `rig.position` the shift this gives the head.

```javascript
const rig = new THREE.Group();
rig.add(camera, renderer.xr.getController(0), renderer.xr.getController(1));
scene.add(rig);
rig.position.set(0, 0, 3); // start three metres back, still on the floor
```

## Controllers

`getController(i)` follows the pointing ray, `getControllerGrip(i)` the hand holding the device. The index is a connection order, not left or right: read `handedness` from the `connected` event.

### Pointing and grabbing

```javascript
const raycaster = new THREE.Raycaster();
const grabbable = [mesh];
const controller = renderer.xr.getController(0);
scene.add(controller); // rig.add(controller) when a rig moves the player

controller.addEventListener("selectstart", () => {
  raycaster.setFromXRController(controller); // ray origin and direction from the controller
  const hit = raycaster.intersectObjects(grabbable, false)[0];
  if (hit) {
    controller.userData.held = hit.object;
    controller.attach(hit.object); // attach() keeps the world transform, so the object follows the hand
  }
});
controller.addEventListener("selectend", () => {
  if (controller.userData.held) scene.attach(controller.userData.held);
  controller.userData.held = null;
});
```

### Thumbsticks and buttons

There are no thumbstick events: read the gamepad each frame. On controllers with the standard XR mapping the stick is `axes[2]` (x) and `axes[3]` (y, forward is negative); `buttons[0]` is the trigger and `buttons[1]` the grip.

## Hands

Request the `hand-tracking` feature. A pinch fires the same `select` events as a trigger, so controller code keeps working.

## AR: Place Objects on Real Surfaces

Request the `hit-test` feature. Hit testing casts a ray from the viewer into the room and returns the real surface it meets. Take positions from it rather than from y = 0, which is not the floor with ARButton. The animation loop receives the XRFrame as its second argument.

Passthrough shows wherever nothing is drawn. A plain `scene.background` color is cleared to transparent for you, but a texture or cube background still covers the room: set it to `null` on `sessionstart`. `XREstimatedLight` (`three/addons/webxr/XREstimatedLight.js`) matches the real light when the session has the `light-estimation` feature.

## Performance and Comfort

- `renderer.xr.setFramebufferScaleFactor(0.8)` lowers the eye resolution; call it before the session starts. `renderer.xr.setFoveation(1)`, the default maximum, lowers it only at the edges and can change at any time.

## Testing Without a Headset

The `iwer` package emulates a headset in a desktop browser. Install its runtime before the button is created:

```javascript
import { XRDevice, metaQuest3 } from "iwer";

const xrDevice = new XRDevice(metaQuest3);
xrDevice.installRuntime({ forceInstall: true }); // replaces the browser's own navigator.xr
xrDevice.position.set(0, 1.6, 0); // move the head
xrDevice.controllers.right.updateButtonValue("trigger", 1); // press a button from a script
```

## Common Mistakes

- `rig.position.y = 1.6` → `rig.position.y = 0`: the default local-floor space already includes the real head height, so an eye-height offset makes the player float.
- `await renderer.xr.setSession(session); renderer.xr.setFramebufferScaleFactor(0.7)` → `renderer.xr.setFramebufferScaleFactor(0.7); await renderer.xr.setSession(session)`: the scale and the reference space type are read when the session starts; changing them later only logs a warning.
- `xrLight.lightProbe.sh` → `xrLight.lightProbe.texture`: the estimated light is a 1 × 1 × 1 probe grid that packs its harmonics into a texture; the `sh` property was removed in r188.
