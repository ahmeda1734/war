---
name: threejs-performance
description: Use when a three.js scene is slow, hot or stutters, draw calls or GPU memory grow, the first shot freezes the picture, or thousands of particles are wanted. Not for other engines (`performance-optimization`) or sending a game to phones by link (`shipping-3d-games-by-link`). Arabic - تقطيع أو بطء بلعبة ثري دي، حرارة الموبايل، الذاكرة.
---

# three.js speed and memory

From `threejs-performance` of CloudAI-X/threejs-skills at 9dd1234, 2026-12-23, MIT licence
(`../THREEJS-SKILLS-LICENSE`). Changed here: description, the start-up lines that repeat
`threejs-scene-setup`, and the WebGPU part, which is a page of its own.

The examples go on from the `renderer`, `scene`, `camera` and loop of `threejs-scene-setup`.
Counters have other names under `WebGPURenderer`, and particles move on the GPU there: [`webgpu.md`](webgpu.md).

## Quick Start

```js
renderer.setAnimationLoop(() => {
  renderer.render(scene, camera);
  const { render, memory } = renderer.info;    // read after render()
  hud.textContent = `${render.calls} calls, ${render.triangles} triangles, ${memory.textures} textures`;
});
```

Then find out which side is slow before changing anything. Set the pixel ratio to 0.5: if the game gets
fast, the GPU was filling too many pixels (Fill Rate below). If nothing changes, it is draw calls or the
work of your own code (Draw Calls, CPU Work).

## Measure First

Optimize what the numbers name, not what a hunch suspects. WebGLRenderer's `renderer.info` object is read after `render()`.

Details worth knowing when reading these:

- The counters reset at the start of every `render()` call while `info.autoReset` is true (the default). Reading them before `render()` reports the previous frame, and a frame with several `render()` calls (picking, reflections, post passes) shows only the last one's numbers.
- `info.memory.geometries` and `info.memory.textures` count uploads, not bytes; they drop when the matching `dispose()` runs. Geometries and textures upload once and are shared by every mesh that references them.

`Timer` gives the frame interval; average it over a second of frames, single frames jitter too much to compare. The interval never drops below one display refresh (16.7 ms at 60 Hz), so it shows dropped frames but not headroom; time the CPU side of the frame with `performance.now()` around the work.

## Draw Calls

Each visible mesh queues one draw call, or one per geometry group when the material is an array, and two settings multiply that: a `transparent` material with `side: THREE.DoubleSide` draws each mesh twice, back faces then front faces (`forceSinglePass: true` makes it one), and while any MeshPhysicalMaterial with `transmission` above 0 is in view, every opaque object is drawn a second time into the transmission buffer. Without those two, a thousand single-material meshes is a thousand draw calls; `info.render.calls` is the number to watch. The classic reducers:

**Merge static geometry.** Many meshes that never move and share one material become one mesh and one call.

Merging trades culling granularity for the call count: the merged mesh has a single bounding sphere, so frustum culling is all-or-nothing. Keep world-sized clusters merged per cluster, not one merge for a whole level.

**Instance repeats.** One geometry drawn many times with per-instance transforms stays one call (`threejs-geometry`).

**Batch different geometries.** Many geometries sharing one material pack into the shared buffers of one `BatchedMesh`.

Unlike InstancedMesh, it culls and sorts each instance on its own (`perObjectFrustumCulled` and `sortObjects`, both on by default). WebGLRenderer multi-draws these in one call where the browser supports `WEBGL_multi_draw`, one draw per instance otherwise. The WebGPU backend merges consecutive instances of the same geometry into one instanced draw: 500 instances of one geometry take one draw, but distance sorting interleaves different geometries and splits them, so add the instances grouped by geometry and set `sortObjects = false`.

**Drop detail with distance.** `LOD` keeps every level as a child and, inside every `render()` (its `autoUpdate` is on by default), shows only the level for the current camera distance, so far objects submit fewer triangles — the call count stays the same.

## GPU Memory

`info.memory.textures` counts textures; the byte math is yours. An RGBA8 texture costs 4 bytes per pixel, and the default mip chain adds a third — a 2048 by 2048 color map is about 22 MB of VRAM. Three levers:

- **Compressed KTX2.** A Basis Universal KTX2 texture (ETC1S or UASTC) is transcoded to a block-compressed format the GPU supports (ASTC, BC7, BC1 or BC3, ETC2, ETC1 or PVRTC) and stays compressed in VRAM, instead of expanding to 4 bytes per pixel like a PNG or JPEG does; when none of them fits the file (ASTC takes UASTC files only, ETC1 has no alpha, PVRTC needs power-of-two sizes), KTX2Loader falls back to uncompressed RGBA. Making and loading them: `threejs-gltf-loading`.

- **Size.** A 1024 texture is a quarter of a 2048 one. Author color maps at the size they appear on screen, and let mipmapping handle distance.
- **Disposal.** `geometry.dispose()` frees its GPU buffers at once; `texture.dispose()` frees the GPU texture once no other undisposed texture shares it (a `texture.clone()` shares the image, and its GPU copy while wrap, filter, format and color space stay the same). Nothing counts meshes, so dispose only what nothing still renders — a mesh that still uses a disposed geometry or texture uploads it again on its next render.

To free a whole subtree, traverse it — `object.dispose()` does not visit children. Under WebGPURenderer `memory.geometries` and `memory.textures` stay counts, and the `*Size` fields and `memory.total` add byte estimates ([`webgpu.md`](webgpu.md)).

## Fill Rate

Fill rate is fragment work: pixels shaded per frame. The drawing buffer is `width × ratio` by `height × ratio` pixels, so shading cost scales with the pixel ratio squared — a 3× display shades 9× the pixels of 1×. Cap it at 1.25 to 1.5 on phones, `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`: a cap of 2 saves nothing on a 2× screen. How to change it while the game runs is in `threejs-scene-setup`, page `scene-graph.md`.

**Shadow maps.** Each shadow-casting light renders its casters into a depth texture every frame while shadow updates are on. The defaults are small (512 by 512); raise them knowingly, and freeze them for static scenery with `renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;` (WebGLRenderer), or per light with `sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;` (both renderers).

Each shadow-casting light adds its own pass, and those draws appear in `info.render.calls`: it re-draws every `castShadow` object inside its shadow camera's frustum, a PointLight once per cube face the object falls in (up to six), and with `VSMShadowMap` the `receiveShadow` objects too, plus two blur draws. Tight shadow camera bounds (`sun.shadow.camera.left`, `right`, `top`, `bottom`, then `sun.shadow.camera.updateProjectionMatrix()`) cut the casters drawn; the map size sets each pass's fill cost.

## CPU Work in the Loop

**Static transforms.** Every `render()` calls `scene.updateMatrixWorld()`, which visits every object and recomposes its local matrix from position, rotation and scale when `matrixAutoUpdate` is true (the default). For scenery that never moves, compose once with `mesh.matrixAutoUpdate = false; mesh.updateMatrix();`.

## Shader Compile Stalls

Programs build lazily: the first frame a material renders under conditions it has not seen before — a different light count, fog switched on for it — stalls while its shader compiles. Build them during loading instead:

```javascript
// during loading, before the first frame: compile everything the scene will render with
await renderer.compileAsync(scene, camera); // uses KHR_parallel_shader_compile where available

renderer.setAnimationLoop(() => {
  renderer.render(scene, camera); // material programs are ready; shadow-depth programs still build on the first shadow render
});
```

`renderer.compile(scene, camera)` issues the same builds but returns at once, so the first render still waits for any program that has not finished; prefer the async form. Changing a setting that is compiled into the shader — `transparent`, `side`, `blending`, `flatShading`, `vertexColors`, `dithering`, `premultipliedAlpha`, `alphaHash`, or adding or removing a map — needs `material.needsUpdate = true` and builds a new program, so avoid flipping these at runtime. `compileAsync` prepares only what is in the scene at that moment: put one of everything that appears later (the first explosion, the first shot) into it for that call.

## Common Mistakes

- `renderer.info.autoReset = false` → `renderer.info.autoReset = false; function animate() { renderer.render(scene, camera); console.log(renderer.info.render.calls); renderer.info.reset(); }`: with autoReset off, nothing clears the counters unless reset() runs once per frame after the last render(), so they accumulate across frames.
- `webgpuRenderer.info.render.calls` → `webgpuRenderer.info.render.drawCalls`: under WebGPURenderer, render.calls counts render passes since the app started, while drawCalls counts this frame's draw calls; WebGLRenderer has no drawCalls, and its render.calls is the per-render() draw count.
- `THREE.Object3D.DEFAULT_MATRIX_AUTO_UPDATE = false` → `scene.traverse((child) => { child.matrixAutoUpdate = false; child.updateMatrix(); })`: the global defaults were deprecated in r188; set matrixAutoUpdate on the objects that never move.
- `const ms = await renderer.resolveTimestampsAsync()` → `gpuTimer.begin(); renderer.render(scene, camera); const timing = await gpuTimer.end();`: resolveTimestampsAsync() and the trackTimestamp option were deprecated in r188 and only log a warning; GPUTimer replaces them.
- `const hits = raycaster.intersectObjects(scene.children, true)` → `pickables.forEach((object) => object.layers.enable(1)); raycaster.layers.set(1); const hits = raycaster.intersectObjects(pickables, false);`: the recursive call walks and tests every descendant on every event, while the layers check runs before each object's geometry test and an explicit list never visits the rest of the scene.
