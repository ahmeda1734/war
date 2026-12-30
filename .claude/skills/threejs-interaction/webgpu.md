# three.js picking, dragging and camera controls: under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

Controls and `Raycaster` do not depend on the renderer: everything on the skill page runs unchanged.

`Raycaster` tests the shape on the CPU, so it never sees points moved by `positionNode`. Pick against an
invisible, undisplaced stand-in mesh instead.
