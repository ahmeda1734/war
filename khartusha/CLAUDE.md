# Khartusha (آخر خرطوشة)

Original horror table game for the browser, landscape, 1v1 up to 4 friends by link (the table is designed for 6 later).
Setting: an abandoned Baghdadi coffeehouse at night. Interface text is Iraqi Arabic, right to left.

It shares a genre with Buckshot Roulette and nothing else: never use its name, characters, table layout, score
machine, item set, interface or music.

## State

Stage 1 (rules) is done. Stage 2 (look) is a style test waiting for the owner's opinion: do not build further on the
look before they approve it. Next: online 1v1, then four players, then sound, then Render.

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
- `node tools/sculpt/keeper.mjs [coat|shirt|scarf|hand]` carves the body from distance functions into small GLBs.
- Faces are serving trays beaten over a face and torn open at the mouth (`keeper.ts`): copper, enamel, tin, brass.
- The owner asked for a broad, frightening, easily read gun and for drawing with less shine. So: `gun.ts` is faceted and
  dull, `matte()` in `kit.ts` takes the shine off the whole scene, and the `ink` mood in `post.ts` draws 540 lines with
  dark outlines and only the colours in `INK`. Live shells are red, blanks turquoise: keep both obvious in every mood.
- The owner liked the red-brown version best (redder than tobacco, less than crimson) and wants constant mental unease.
  Fluorescent colour is kept for a few things that hurt: the sick green passage with somebody standing in it, the pink
  sign with a dead letter, the burning tea. Do not spread it further, or it stops working.
- No star shapes on the table: half covered by the gun they read as something else. The inlay is a round flower.
- `three` stays at 0.187 until `postprocessing` accepts 0.188.
