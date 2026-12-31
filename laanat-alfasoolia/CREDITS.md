<div dir="rtl">

# مصادر ورخص كل ملف

كل شي هنا مسموح ينلعب وينشر وينباع. ماكو شي مدفوع وماكو شي بلا رخصة. كل ملف جديد من برّا ينكتب هنا أول.

</div>

## Made for this game

| Files | How |
|---|---|
| `public/models/*.glb` (buffalo, donkey, sheep, dog, cat, jackal, horse, duck) | sculpted from soft shapes by `tools/animals.mjs` with `tools/sculpt.mjs`; no ready model inside |
| ring, pot, reeds, palms, houses, guest house, bridges, logs, rocks, people | built in code when the page opens: `public/js/view/raft.js`, `land.js`, `people.js`, `shapes.js` |
| `public/img/*` (faces, chapter pictures, logo, icons, invitation) | photographed from the game itself by `tools/pictures.mjs` |
| voices, whistles, ululation and the smaller noises | made in code: `public/js/sound.js` |
| all sentences | written for the game, those in quotation marks in `docs/spec.md` by its owner |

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
