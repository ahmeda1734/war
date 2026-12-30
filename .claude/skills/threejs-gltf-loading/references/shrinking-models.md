# Shrinking models before they are loaded

`@gltf-transform/cli` 4.5.1 (free, runs with `npx`, no account). The commands marked "tried" ran here
on 2026-12-30 with a small model of seven named panels.

Contents:

- Look first
- One command: `optimize`, and what it breaks
- Shape data: Draco, Meshopt or quantize
- Pictures: KTX2 is for memory, WebP and AVIF are for the download
- Order of a chain
- What the loader needs for each result
- Many files: a script
- React: `gltfjsx`

## Look first

```bash
npx @gltf-transform/cli inspect in.glb      # meshes, pictures, clips, extensions, sizes
npx @gltf-transform/cli validate in.glb     # the official validator; exits with an error code, good for CI
```

`inspect` shows which table is big. Pictures are usually the weight, not triangles. Run it again on the
result to see where the saving came from. `extensionsRequired` is the contract with the loader (table
below).

## One command: `optimize`, and what it breaks

```bash
npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt \
  --texture-compress webp --texture-size 1024
```

It removes duplicates, instances, merges, thins out, resamples clips and compresses, all with one call.
Defaults: `--compress meshopt`, `--texture-compress auto` (same format again), `--texture-size 2048`,
`--simplify true` with an error of 0.0001, and `--flatten`, `--join`, `--join-named`, `--instance`
(from 5 copies), `--palette` (from 5 plain colours), `--weld`, `--prune` all `true`.

For a model whose parts the game reaches into, switch off what merges them:

| The code needs | Add | Without it (tried) |
|---|---|---|
| nodes by name (`Wheel_FL`, a door) | `--flatten false --join-named false --instance false` | seven named panels became one node |
| materials by name, or recolours them | `--palette false` | seven named paints became one `PaletteMaterial001` |
| empty markers (sockets, spawn points) | `--join false --prune false` | the empty nodes were gone |

Meshopt and quantize put the mesh of a named node that has children onto a new unnamed child: look for
the mesh among the children. Animations: `--resample` drops only keys that change nothing.
`--compress` takes `draco`, `meshopt` or `quantize`; picture formats belong to `--texture-compress`.

## Shape data: Draco, Meshopt or quantize

- **Meshopt** compresses triangles, points, lines, morph targets **and animation**, and unpacks very
  fast. Serve the file with gzip or brotli on top. A good first choice for games.
- **Draco** makes triangle meshes the smallest, but leaves animation, morphs, points and lines as they
  are, and takes longer to unpack.
- **Quantize** stores numbers in 8 or 16 bits. Smaller on disk and in GPU memory, and the loader needs
  nothing. Good when no decoder file may be served.

Undo quantization (`dequantize`) only when your own code reads vertex positions in model units.

## Pictures: KTX2 is for memory, WebP and AVIF are for the download

A PNG, JPEG, WebP or AVIF is unpacked to 4 bytes per pixel on the GPU: a 2048 picture costs about 22 MB
there, however small the file is. KTX2 stays compressed on the GPU, 4 to 8 times smaller, and uploads
faster.

```bash
npx @gltf-transform/cli resize in.glb out.glb --width 1024 --height 1024   # never enlarges
npx @gltf-transform/cli webp   in.glb out.glb --quality 80                  # smaller download
npx @gltf-transform/cli optimize in.glb out.glb --texture-compress ktx2     # less GPU memory
```

- KTX2 needs the free `ktx` program from KTX-Software 4.4.0 or newer on the computer that encodes.
- With `optimize --texture-compress ktx2`, normal, occlusion and metal-roughness maps get UASTC
  (cleaner) and the others ETC1S (smaller). The single commands `uastc` and `etc1s` treat every picture
  the same; `--slots` picks some.
- Many large pictures on a phone: KTX2. One small model: WebP is enough.

## Order of a chain

The compressing command comes last. Any other command that rewrites the file unpacks it and saves it
unpacked: `weld` after `draco` took a test model from 78 KB back to 1.14 MB, with only a warning
("Further compression will be lossy").

## What the loader needs for each result

| In `extensionsRequired` | On the `GLTFLoader` |
|---|---|
| `KHR_draco_mesh_compression` | `setDRACOLoader` |
| `EXT_meshopt_compression`, `KHR_meshopt_compression` | `setMeshoptDecoder` |
| `KHR_texture_basisu` | `setKTX2Loader`, after `detectSupport(renderer)` |
| `KHR_mesh_quantization`, `EXT_mesh_gpu_instancing`, `EXT_texture_webp`, `EXT_texture_avif` | nothing |

The code is Pattern 4 of the skill page. A missing decoder throws when the file is loaded.

## Many files: a script

```js
// npm i -D @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions draco3dgltf
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, draco } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)   // one left out is dropped when read, or throws if required
  .registerDependencies({
    'draco3d.decoder': await draco3d.createDecoderModule(),
    'draco3d.encoder': await draco3d.createEncoderModule(),
  });

const doc = await io.read('in.glb');
await doc.transform(dedup(), weld(), prune(), draco());
await io.write('out.glb', doc);
```

## React: `gltfjsx`

`npx gltfjsx model.glb --transform` writes a component for React Three Fiber (`--types` for TypeScript)
and a second file, `model-transformed.glb`: joined, welded, Draco, WebP at most 1024 px. The same caution
about named parts applies. The component side is `threejs-react-three-fiber`.
