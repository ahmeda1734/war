# three.js labels: under WebGPURenderer and with TSL

Start and import map: `threejs-scene-setup`, page `references/webgpu.md`. The code goes on from the
`renderer`, `scene`, `camera` and loop made there.

The CSS renderers never touch the GPU, so they work the same over a `WebGPURenderer` canvas, cut-outs
included. Its canvas is transparent by default: leave `scene.background` unset when a CSS3D layer lies
underneath.
