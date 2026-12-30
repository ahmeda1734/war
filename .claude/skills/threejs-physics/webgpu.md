# three.js physics with Rapier: under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

Physics runs on the CPU and only writes positions, so everything on the skill page works with
`WebGPURenderer`. The engine never sees points moved by `positionNode`: give it a simple shape of the same
size.

For thousands of particles that only need simple motion, a compute shader is far cheaper than bodies: see
`threejs-performance`, page `webgpu.md`.
