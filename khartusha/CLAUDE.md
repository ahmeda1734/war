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
Pictures: `npx vite`, then `node tools/shots.mjs out 960x540 "?still&shot=table&mood=lamp"`
(shots and moods are listed at the top of `src/client/look.ts` and in `post.ts`). Software rendering takes a while.

## Art

- `NODE_USE_ENV_PROXY=1 node tools/assets.mjs [id]` downloads and shrinks Poly Haven files.
- `node tools/sculpt/keeper.mjs [coat|shirt|scarf|hand]` carves the body from distance functions into small GLBs.
- Faces are serving trays beaten over a face (`keeper.ts`): copper, enamel, tin, brass.
- `three` stays at 0.187 until `postprocessing` accepts 0.188.
