For any game-development task, load the `router` skill first and follow the skill it points to.

# Rayat

Original real-time strategy game. Browser client (Phaser 4 + DOM), one Node server (Colyseus) that also serves the client. Interface text is Iraqi Arabic, right to left.

## Rules that keep online play working

- `src/sim` must give the same result on every device: only `+ - * /`, `Math.sqrt`, `Math.floor`, `Math.abs`, `Math.min/max`. No `Math.random`, `Date`, `sin/cos/atan2/hypot/pow`, no iteration over unordered data, nothing from the client. Random numbers come from the simulation's own generator.
- The client only reads the simulation. Every change goes through a `Command`; new kinds must also be added to `KINDS` in `src/server/room.ts`.
- Raise `SIM_VERSION` in `src/shared/protocol.ts` whenever the simulation's behaviour changes.

## Checks

- `npm run typecheck`, `npm test`, `npm run build`
- Balance: `npx esbuild test/arena.ts --bundle --platform=node --format=esm --outfile=.shots/arena.mjs && node .shots/arena.mjs`
- Add `?debug` to the address to get `window.rayat` in a built client.

## Art

`tools/bake` holds models written in code; `node tools/bake/bake.mjs world` (or `icons|worker|foot|horse|siege`) renders them into `public/art`. All groups together take over three minutes, so bake only what changed. Preview: `node tools/bake/bake.mjs preview out.png '[["b","hall"],["n","tree0"]]' 4`.
The picture's angle lives in `src/client/iso.ts` and must match `HW`/`HH` in `tools/bake/kit.js`.
