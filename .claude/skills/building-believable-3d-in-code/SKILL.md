---
name: building-believable-3d-in-code
description: Make believable 3D for browser games (three.js) in code, without an artist or paid tools - people, faces and props carved from distance functions, hands and arms that really hold things, motion that never jumps, real blood and cloth, and a dark drawn look with few colours and no plastic shine. Use when hands glitch, objects float or pass through each other, sleeves tear, movement looks robotic, or a 3D scene looks cheap, shiny or like every other AI game. Not for 2D sprites (baking-3d-sprites) or for speed and phones (shipping-3d-games-by-link). Arabic - مجسمات ووجوه وإيدين وحركة وستايل ثلاثي الأبعاد.
---

# Believable 3D in code

Show the owner numbered style pictures before building. Then look at every change yourself, from
the player's seat, from across, and with every number of players.

## Hands and things

- Nothing moves without a hand on it, and nobody has more than two hands. Count them in the picture
  (one saws, the other holds the gun).
- The place of the grip is a child of the thing; the hand goes there, closes, then the thing is a
  child of the hand. Hands go round the edge of a table, never through it.
- Never a plain lerp: a thing told something new goes on from the speed it has. `scripts/glide.ts`:
  `Glide`/`Lead` (from place to place), `Follow` (heavy, on a spring), `Run` (numbers, cameras).
- Recoil and trembling are added inside the hold, not to the path.
- Arms: two bones, the elbow never jumps and stays out of the chest. A hand nearer than .27 m to its
  own shoulder makes a wing: move the hand out or lean the body. Too short: lean, do not stretch.
- Sleeve folds belong to the arm, never to the trunk, or they tear into spikes.
- Mechanics as in reality: open the gate, thumb the shell in, shut it, pump. Set things down with a
  small settle and a sound. Fingers open 60 ms before a thrown thing leaves.
- Measure it: speed jumps of hands and elbows per frame, and things inside each other in 5 mm cubes.

## Carving people and props: `scripts/sculpt.mjs`

Copy it into the game's `tools/`; `npm i -D @gltf-transform/core @gltf-transform/extensions
@gltf-transform/functions meshoptimizer`. `sculpt(name, {min, max, step, sdf, uv, tint})` turns a
distance function into a small GLB with dirt and shadow in its colours. Build from `cap` (limbs),
`ell`, `smin` (melt), `smax` (cut), `fold` (cloth), `noise`. Faces made of found things (a beaten
tray, holes for eyes) frighten more than a half-good human face. Flaws are part of the style.

## The dark drawn look

540 lines enlarged with hard pixels, a list of about 35 colours, a little ordered dither, dark lines
where the depth jumps, roughness up and shine off, one lamp, dark corners. One strong colour means
one thing in every light. No fluorescent colours. Blood dark, wet, in threads, never beads.
Free models and textures: Poly Haven, ambientCG, Kenney (CC0); write each into `CREDITS.md`.

## Traps

`updateMatrixWorld(true)` before measuring skinned meshes; clamp `getPointAt` to 0..1; a rope of no
length gives NaN and a black picture; keep `three` at the version `postprocessing` supports.

Worked example: `khartusha/src/client/{hands,rig,fingers,post,blood}.ts`, `khartusha/tools/{sculpt,motion.mjs,touch.mjs}`.
(If `khartusha/` is not in this copy, it is on the branch `claude/khartusha` of this repository.)
