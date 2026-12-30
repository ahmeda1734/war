# Textures (three.js r188)

Contents:

- Which slot reads what, and in which colour space
- Repeating, second UV set, sharpness
- Changing a texture after the first frame
- Kinds of textures
- Render targets
- Compressed pictures
- Memory

## Which slot reads what, and in which colour space

Every texture starts as `NoColorSpace`. Colour pictures need `SRGBColorSpace`, or they come out bright
and washed out. Numbers (normal, roughness and the like) stay as they are.

| Slot | Reads | Colour space |
|---|---|---|
| `map`, `emissiveMap`, `specularColorMap`, `sheenColorMap`, matcap, a canvas or video used as colour | red, green, blue | `SRGBColorSpace` |
| `aoMap` | red | leave |
| `roughnessMap` | green | leave |
| `metalnessMap` | blue | leave |
| `alphaMap` | green | leave |
| `normalMap`, `bumpMap`, `displacementMap`, toon `gradientMap` | as is | leave |

Because occlusion, roughness and metalness read different channels, one picture can serve all three.
`GLTFLoader` and the HDR loaders set the colour space themselves.

Slots that seem dead:

- `emissiveMap` stays black while `emissive` is black: set `emissive: 0xffffff`.
- `alphaMap` needs `transparent: true` (blended) or `alphaTest` (cut out).
- `displacementMap` moves real points: the mesh needs many of them, and `displacementScale`.
- `normalMapType` expects tangent-space maps; object-space ones need `ObjectSpaceNormalMap`.

## Repeating, second UV set, sharpness

```js
tex.wrapS = tex.wrapT = THREE.RepeatWrapping;   // repeat above 1 does nothing without it
tex.repeat.set(4, 4);
tex.anisotropy = renderer.capabilities.getMaxAnisotropy(); // floors seen at a flat angle stay sharp
tex.channel = 1;                                 // read uv1 instead of uv (0 to 3)
```

`aoMap` and `lightMap` work on the normal `uv` set. A set unwrapped for light goes into `uv1` with
`channel = 1`; `GLTFLoader` does this by itself.

Pixel art: `tex.magFilter = THREE.NearestFilter`. No smaller copies: `tex.generateMipmaps = false`
together with `minFilter = THREE.LinearFilter`; the filter alone still builds them.

## Changing a texture after the first frame

- New pixels, or another wrap, filter, anisotropy, colour space or `flipY`: `tex.needsUpdate = true`.
- A `map` given to a material that was already drawn without one: `material.needsUpdate = true`, or it
  stays invisible.

## Kinds of textures

- `CanvasTexture`: text or drawings from a 2D canvas; `needsUpdate = true` after each drawing.
- `DataTexture`: pixels from an array. It starts with `NearestFilter`, no flipping and no smaller copies,
  and shows nothing until `needsUpdate = true`.
- `VideoTexture`: a playing `<video>`; colour space as for a picture.
- `VideoFrameTexture`: frames decoded with WebCodecs, given in by hand. Close the frame that is replaced,
  or decoding stops:

```js
const tex = new THREE.VideoFrameTexture();
tex.colorSpace = THREE.SRGBColorSpace;
const decoder = new VideoDecoder({
  output(frame) {
    if (tex.image instanceof VideoFrame) tex.image.close();
    tex.setFrame(frame);
  },
  error: console.error,
});
```

- `HTMLTexture`: a live HTML element as a texture, only in browsers with the HTML-in-Canvas API; elsewhere
  it stays empty.

## Render targets

Draw into a picture instead of the screen: mirrors, a security camera, a minimap.

```js
const smooth = new THREE.WebGLRenderTarget(512, 512, { samples: 4 }); // smooth edges
const several = new THREE.WebGLRenderTarget(512, 512, { count: 2 });  // two pictures in one pass
const [first, second] = several.textures;
```

`WebGLMultipleRenderTargets` was removed in r162.

## Compressed pictures

KTX2 files stay compressed on the GPU. They cannot be turned over or given smaller copies while loading:
save them in the direction the UVs expect and with the smaller copies inside. How to make them is in
`threejs-gltf-loading`, page `shrinking-models.md`.

## Memory

A picture costs width × height × 4 bytes and a third more for its smaller copies: 2048 × 2048 is about
22 MB, whatever the file weighs. `texture.dispose()` frees it once no other texture shares the same
picture; copies made with `clone()` share it while their settings are equal. Dispose only what nothing
draws any more: a texture still in use is uploaded again.
