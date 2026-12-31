<div dir="rtl">

# مصادر ورخص كل ملف

كل شي هنا مسموح ينلعب وينشر وينباع. ماكو شي مدفوع وماكو شي بلا رخصة. كل ملف جديد من برّا ينكتب هنا أول.

</div>

## Made for this game

| Files | How |
|---|---|
| `public/models/*.glb` (buffalo, donkey, sheep, dog, cat, jackal, horse, duck) | sculpted from soft shapes by `tools/animals.mjs` with `tools/sculpt.mjs`; no ready model inside |
| the inner tube, the pot, palms, reeds, houses, waterwheels, boats, bridges, cranes, the tunnel, people | built in code when the page opens: `public/js/view/` (`raft.js`, `build.js`, `plants.js`, `ground.js`, `moving.js`, `people.js`) |
| `public/img/*` (faces, chapter pictures, logo, icons, invitation) | photographed from the game itself by `tools/pictures.mjs` |
| voices, whistles, ululation and the smaller noises | made in code: `public/js/sound.js` |
| all sentences | written for the game, those in quotation marks in `docs/spec.md` by its owner |

## Matters and skies: `public/img/matter.webp`, `public/img/sky1.webp` to `sky3.webp`

All from Poly Haven, CC0 1.0 (<https://polyhaven.com/license>): no credit needed, given all the same. Downloaded on 2026-12-31 by
`tools/textures.py`, which puts the 18 textures into one tall picture (each divided by its own mean colour, 512 px) and calms the upper
halves of the three panoramas.

| In the game | From <https://polyhaven.com/a/…> |
|---|---|
| earth, cracked mud, grass | `coast_sand_01`, `mud_cracked_dry_riverbed_002`, `sparse_grass` |
| cliff, rock, blocks, bricks, rubble | `cliff_side`, `rock_face_03`, `sandstone_blocks_05`, `brown_brick_02`, `rock_wall_10` |
| clay, planks, bark, thatch, reed mats | `sandstone_cracks`, `weathered_brown_planks`, `palm_bark`, `thatch_roof_angled`, `bamboo_wall`, `bamboo_wall_02` |
| rust, corrugated iron, concrete, sacking | `rusty_metal_sheet`, `corrugated_iron_02`, `concrete_layers_02`, `hessian_230` |
| the skies of chapters 1, 2, 3 | `evening_road_01_puresky`, `kloofendal_48d_partly_cloudy_puresky`, `belfast_sunset_puresky` |

## Sounds: `public/sounds/*.mp3`

All CC0 1.0 (<https://creativecommons.org/publicdomain/zero/1.0/>): no credit needed, given all the same. Taken from the skills
library (`ready-sounds`) on 2026-12-31. Changed there: one channel, silence cut, loudness evened, MP3.

| Files | From |
|---|---|
| `fart1` to `fart13` | «Gastric Distress» by LFA, one recording cut into 13: <https://opengameart.org/content/gastric-distress> |
| `splash*`, `slime*`, `bubble*`, `water2` | «40 CC0 water / splash / slime SFX» by rubberduck: <https://opengameart.org/content/40-cc0-water-splash-slime-sfx> |
| `bang8`, `cannon3`, `firework*` | «25 CC0 bang / firework SFX» by rubberduck: <https://opengameart.org/content/25-cc0-bang-firework-sfx> |
| `hit*`, `metal-hit*`, `rock-*`, `wood-*` | «75 CC0 breaking / falling / hit sfx» by rubberduck: <https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx> |

## Letters: `public/fonts/`

| Files | From |
|---|---|
| `lalezar-*.woff2` | Lalezar, © 2015 The Lalezar Project Authors, SIL OFL 1.1, `OFL-Lalezar.txt` |
| `tajawal-*.woff2` | Tajawal, © 2017 Boutros International, SIL OFL 1.1, `OFL-Tajawal.txt`. The `iraqi` files add چ گ ژ ک ی, built from the font's own outlines, under the same licence |

## Code of others

| What | Version | Licence |
|---|---|---|
| three.js with GLTFLoader and BufferGeometryUtils, in `public/vendor/` | 0.188.0 | MIT, © 2010-2026 three.js authors |
| Rapier 2D by Dimforge, in `public/vendor/` and on the server | 0.21.0 | Apache-2.0 |
| Socket.IO, server and client | 4.8.4 | MIT, © 2014-present Guillermo Rauch and Socket.IO contributors |
| qrcode, on the server | 1.5.4 | MIT, © 2012 Ryan Day |
| esbuild, glTF-Transform, meshoptimizer: only for the tools, not on the page | see `package.json` | MIT |

The full texts of what the page carries are in `public/vendor/LICENSES.txt`.

Ideas, without a line of code taken over: the crisp foam of the water after the look «Cel-shaded» of
[dxu/wobble-fx](https://github.com/dxu/wobble-fx) (MIT, © 2026 dxu); pushing a boat together by farting after the kind of game
that «Fart Together» belongs to. Its name, characters, levels, pictures and sounds are not used.

## Looked at and not used

| Pack | Why |
|---|---|
| Quaternius «LowPoly Animated Farm Animal Pack» (sheep, cow, horse) and «Animal Pack Vol. 2» (cat, dog, wolf, piranha), CC0 | seen from above they are thin and their backs do not show; the comparison is described in `docs/decisions.md`. The piranha waits for chapter 4 |
| Kenney «Nature Kit» and «Smoke Particles», CC0 | the river needed its own palms, reeds and clay houses; clouds are drawn in code |
| Quaternius «Ultimate Animated Animals», From The Skunk, Kenney «Impact Sounds» | could not be downloaded from here |
