# Khartusha (آخر خرطوشة)

Original horror table game for the browser, landscape, 1v1 up to 4 friends by link (the table is designed for 6 later).
Setting: an abandoned Baghdadi coffeehouse at night. Interface text is Iraqi Arabic, right to left.

It shares a genre with Buckshot Roulette and nothing else: never use its name, characters, table layout, score
machine, item set, interface or music.

## State

Stage 1 (rules) is done. Stage 2 (look): the owner chose the two drawn moods, one for each round (`ink`: power on, `night`:
power cut), and rejected the smooth one. The second pass at the head cloth and colours waits for their opinion. Next: online 1v1, then four players, then sound, then Render.

## Rules that must hold

- `src/sim/rules.ts` is the only place that knows the rules. It has no drawing, network or clock.
- The order of the shells never leaves the server: clients get `viewFor` and `eventsFor`, never `Game`.
- Lives are full tea glasses. The oath (`swear` / `call` / `trust`) is this game's own idea; keep it central.
- Names shown on the brass plates are typed by the players.

## Checks

`npm run typecheck`, `npm test`, `npm run arena` (balance), `npm run build`.
Pictures: `npx vite`, then `node tools/shots.mjs out 960x540 "?still&shot=table&mood=ink"`, more places with `VIEWS=gun,room`
(shots and moods are listed at the top of `src/client/look.ts` and in `post.ts`). Software rendering takes a while.

## Art

- `NODE_USE_ENV_PROXY=1 node tools/assets.mjs [id]` downloads and shrinks Poly Haven files.
- `node tools/sculpt/keeper.mjs [coat|collar|shirt|neck|skull|hat|sidara|hand]` carves the body from distance functions into small GLBs.
- `node tools/sculpt/keeper.mjs cloth` drops a real sheet over that body (`cloth.mjs`, about 30 s) and prints how close it
  comes to it: keep that above 3 mm. The owner notices anything that sinks into the clothes under it. Cloth is always
  simulated, never modelled by hand; its hem is a fine fringe, because big torn triangles look like a glitch.
- Each head is somebody else at first sight (owner's request): copper has the cloth and cord, enamel an old felt hat, tin
  nails for hair, brass the sidara of a Baghdadi effendi.
- Nothing goes into a mouth or a sleeve (the owner disliked the narghile hose through the lips).
- Faces are serving trays beaten over a face and torn open at the mouth (`keeper.ts`): copper, enamel, tin, brass.
- The owner asked for a broad, frightening, easily read gun and for drawing with less shine. So: `gun.ts` is faceted and
  dull, `matte()` in `kit.ts` takes the shine off the whole scene, and the `ink` mood in `post.ts` draws 540 lines with
  dark outlines and only the colours in `WARM` (plus `COLD` in the power cut). Live shells are red, blanks turquoise: keep both obvious in every mood.
- The owner liked the red-brown version best (redder than tobacco, less than crimson) and wants constant mental unease.
  They rejected fluorescent green, and blue + green + red together: `ink` is warm only, and turquoise belongs to blank
  shells and the eye bead. The passage is a dull red with somebody standing in it; with the power cut only his eyes show.
- Flaws are part of the style ("the flaws should look like a feature"): coarse lines, few colours, stains, mends, tears.
- No star shapes on the table: half covered by the gun they read as something else. The inlay is a round flower.
- `three` stays at 0.187 until `postprocessing` accepts 0.188.
