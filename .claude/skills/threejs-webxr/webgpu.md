# three.js in headsets and in AR (WebXR): under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

`renderer.xr` is the same, and node materials render in a session. On its WebGPU backend a session works
only in a browser with `XRGPUBinding`; otherwise `setSession()` throws. The WebGL 2 backend has no such
condition, so force it for headsets:

```js
const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: true });
await renderer.init();
renderer.xr.enabled = true;
```

To use WebGPU where it exists: `{ optionalFeatures: ['webgpu'] }` for `XRButton`, and
`setupWebGLXRFallback()` from `three/addons/webxr/WebGLXRFallback.js`, which swaps in a WebGL renderer
everywhere else.
