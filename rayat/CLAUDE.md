# Rayat

Original real-time strategy game. Browser client (Phaser 4 + DOM), one Node server (Colyseus) that also serves the client. Interface text is Iraqi Arabic, right to left.

## Rules that keep online play working

- `src/sim` must give the same result on every device: only `+ - * /`, `Math.sqrt`, `Math.floor`, `Math.abs`, `Math.min/max`. No `Math.random`, `Date`, `sin/cos/atan2/hypot/pow`, no iteration over unordered data, nothing from the client. Random numbers come from the simulation's own generator.
- The client only reads the simulation. Every change goes through a `Command`; new kinds must also be added to `KINDS` in `src/server/room.ts`.
- Raise `SIM_VERSION` in `src/shared/protocol.ts` whenever the simulation's behaviour changes.
- The state of a battle is plain data: `src/sim/snap.ts` writes it down and builds it again. New fields on units, buildings and players are kept by themselves; a new field on `Sim` itself has to be added to `pack` and `unpack`.

## Leaving and coming back

Phones freeze the page and drop the line whenever another app is opened, so this has to keep working:

- The server keeps every turn of the battle. A page that comes back says which turn it needs next (`Hello.have`) and gets only the rest; `Match` plays them out of sight and then shows the battle.
- `net.ts` takes silence for a dead line (the server sends `hb` every second) and joins again by itself. The seat belongs to the key of the page, or to the key this device had before.
- Away for a minute while others play: a computer looks after the kingdom (`sb` with `g: 1`: builds and defends, attacks nobody, leaves the decrees). Everybody away: the battle stands still and is dropped after ten minutes.
- `test/online.test.ts` plays all this against a real server through lines that are cut or go dead.

## Computer players

`LV` in `src/sim/ai.ts` holds the three levels. Tribes take turns: `gang` is how many may be at one player's gate together, `breath` the seconds of peace he gets before the next one sets out.

## Checks

- `npm run typecheck`, `npm test`, `npm run build`
- Balance: `npx esbuild test/arena.ts --bundle --platform=node --format=esm --outfile=.shots/arena.mjs && node .shots/arena.mjs`
- Add `?debug` to the address to get `window.rayat` in a built client.

## Going live

A push to `main` alone has not started a deploy on Render so far. After the push, look for a new deploy, start one by hand if there is none, and compare the names of the files the page serves with the ones in `dist/client/assets`. A deploy ends running battles.

## Art

`tools/bake` holds models written in code; `node tools/bake/bake.mjs world` (or `icons|worker|foot|horse|siege`) renders them into `public/art`. All groups together take over three minutes, so bake only what changed. Preview: `node tools/bake/bake.mjs preview out.png '[["b","hall"],["n","tree0"]]' 4`.
The picture's angle lives in `src/client/iso.ts` and must match `HW`/`HH` in `tools/bake/kit.js`.
