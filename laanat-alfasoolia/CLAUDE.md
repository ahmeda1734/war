# لعنة الفاصولية

The owner writes in Iraqi Arabic: reply in Arabic, short and without technical words.
The library of skills («المكتبة») has its own repository, https://github.com/ahmeda1734/skills (public): clone it beside this one
(`git clone --depth 1 https://github.com/ahmeda1734/skills ../skills`), read its `CLAUDE.md` and `.claude/skills/router/SKILL.md`, open only what
the present step needs. New skills go there, never here. The game grew up in `ahmeda1734/war` (branch `claude/laanat-alfasoolia`) and
lives here since 2027-01-01; the other games in `war` are none of its business.

A co-op browser game for 1 to 4 phones held upright: as many animals as people sit on one inflated ring, bottoms outward, and
steer it down an Iraqi river by farting, to bring a pot of beans to the wedding of the sheikh's son hot and full. All
words on screen are Iraqi Arabic, right to left. It exists to make grown-up friends laugh; when a choice is open, take
the funnier one, and never explain in text what a picture or a push can show.

The owner's request is in `docs/spec.md`, word for word: do not edit it, add later wishes at its end. What it left open and
how far the work is stands in `docs/decisions.md`. Every file from outside is listed in `CREDITS.md` before it is used:
nothing paid, nothing without a licence, and when something cannot be downloaded the owner is told, not surprised.

## Commands

```
npm start                       # page and rooms on $PORT, 3000 by default
npm test                        # rules, the line, rooms, and bots playing the whole story, about ten seconds
npm run build                   # squeezes every file once into .squeezed/ (what Render runs)
node tools/people.mjs [chapter] [players] [tries] [clumsy]   # how often clumsy made-up people finish: the measure of
                                # difficulty; players 5 = one person with three friends played by the phone; a good player is 0.25, an average one 0.5
node tools/bots.mjs [chapter]   # good players: can it be done, how long does it take, where does it hurt
node tools/plan.mjs OUT [chapter…]   # the plan of every chapter as a picture, drawn from the game's own numbers
node tools/film.mjs …           # pictures and clips with sound of any moment, without a phone; usage at its top
node tools/preview.mjs OUT       # the page as a folder that plays alone, for a private link
node tools/animals.mjs [name…]  # sculpts public/models/*.glb
node tools/pictures.mjs [what]  # faces, chapter pictures, logo, icons, invitation; again after the look has changed
python3 tools/textures.py WORK  # public/img/matter.webp and the skies, out of free files of Poly Haven
node tools/vendor.mjs           # public/vendor: again after a new version, or when a view file uses another THREE name
```

`?test` in the address puts `S, world, ui, input, play, home, noise, save, me, step, retry` on `window`.

## Where things are

| Path | What |
|---|---|
| `shared/tuning.js` | every number that decides how it feels |
| `shared/sim.js` | the rules: one `Run` is one try at one chapter, on Rapier 2D. No drawing, no noise: it tells `events` and shows `view()` |
| `shared/chapters.js`, `river.js` | the story: a chapter is a list of pieces of river (`len`, `turn`, `half` its width, `run` its speed, `drop`, `fall`) with the things that stand in them; the best way through is found by itself and the beans are laid along it |
| `shared/movers.js` | what moves by the clock (wheels, saws, herds, nets, boats, falling scrap, the crusher): rules and picture ask the same place |
| `shared/bots.js` | made-up friends: hold a seat when nobody does, and test every chapter |
| `shared/wire.js` | a view as short rows of whole numbers, and the way between two views |
| `server/rooms.js`, `index.js`, `site.js` | rooms and seats, sockets and limits, files from memory under `/a/<version>/` |
| `public/js/main.js` | ties finger, raft, picture and noise together; playing alone |
| `public/js/local.js`, `net.js`, `line.js` | the same calls for a run on this phone and one on the server; `line.js` guesses ahead and smooths what arrives |
| `public/js/say.js` | every sentence, and when it may be said |
| `public/js/sound.js` | recorded and made noises, one desk with a limiter |
| `public/js/view/` | `world` (camera, chapter, loop), `look` (air, light, sky), `matter`, `shapes` (materials, building blocks), `ground` (banks and country), `water`, `plants`, `build` (houses, bridges, halls, the checkpoint gate), `danger` (all that is sharp, burns or hunts), `land` (puts it all along the river), `moving` (what `movers.js` moves), `goods`, `signs`, `people`, `cast` (animals), `raft`, `effects` |

The server runs the one true `Run` of a room; phones send only what the finger does. Alone, the same `Run` runs on the phone.

## The controls, as the owner asked for them

Hold = gas that does not stop, the raft goes at once; let go = it ends. Sliding makes the own animal walk along its own part of the
ring (a quarter with four people). Held too long the bottom swells, trembles, turns red and bangs. No arrow, no charging, no aiming:
that was the first version and the owner did not like it («Angry Birds»).

## Death, as the owner asked for it

One touch of something sharp bursts the ring; 1.45 s later everybody is back at the last of four checkpoints, without a screen in between.
The pot pays for it (`POT.wreck`, `few` by the number of people, `toll` by chapter) and is all the lives there are. Black iron spikes on red
mean death, everywhere and only there: nothing else may look like that, and nothing that kills may look different.
`DEADLY` in `movers.js` names the moving things that burst; `thorns` in a piece of river are spikes on its bank; `burr` and `stake` stand in the
water; `fire` forbids gas near it; `hunt` is what comes from behind and eats whoever waits. Calm water and no spikes at a checkpoint.
Animals = people. In a room somebody who comes late looks on and gets a place at the next return (`Room.fits`, `again(true)`: nothing given,
nothing taken); friends played by the phone come only when somebody asks for them.

## Adding

- **A chapter**: first its plan as a picture (`SAY` in `tools/plan.mjs`), shown to the owner. Then an entry in `STORY`
  (`shared/chapters.js`), its name and lines in `say.js`, what stands along it in `land.js`, its picture with `tools/pictures.mjs`.
  Then `tools/bots.mjs`, `tools/people.mjs` and `npm test`: every chapter must be finishable, and each harder than the one before.
  `rough` says how much a knock spills in that chapter, `toll` how much a burst costs: the finest screws for the difficulty.
- **A thing that moves**: its clock in `movers.js`, its touch in `sim.js` (`#gates`), its shape in `moving.js`, and the bots must see it.
- **An animal**: a sculpture in `tools/animals.mjs`, `CAST` in `say.js`, `ABILITY` in `tuning.js`, its two sides in `sim.js`, its
  voice in `sound.js`, and `ANIMALS` in `server/rooms.js`. Abilities are jokes with a use, never an advantage.
- **A sentence**: `LINES` in `say.js`; a sign: `BOARDS` in `view/signs.js`. Check them with the library's
  `writing-iraqi-comedy/scripts/check.mjs`.
- The look is grown up: real matter, low sun, clear air; the animals are the only cartoon in it. No places of worship, flags or politics.

## Do not break

- **The push.** A press must move the raft at once, on a bad line too. `line.js` shows the phone's own push before the server
  has answered; `test/line.test.js` measures the jerk that follows. Change numbers in `tuning.js`, then play.
- Everything random in the rules comes from the run's own dice. `Math.random` in `sim.js` would make tests lie.
- The camera follows the river's bends but never turns with the raft. Whoever moves it outside `World.#camera` must set `AIR.uCam` too:
  water and haze ask it where the eye is.
- A phone that loses its line keeps its seat; a bot sits there after 2.5 s and stands up when the phone is back.
- Without `data-v` on `<html>` (put there by our server) the page plays alone and asks for nothing from outside. That is what
  `tools/preview.mjs` relies on.
- Mid-range phones: 55 to 75 draw calls and 180,000 to 350,000 triangles with shadows, measured at 390 x 844; never more. What stands far
  away has its own light shape (`Scatter` with `from` and `reach` in `plants.js`). `pace()` in `main.js` lowers the sharpness
  by itself, and leaves it alone when that does not help.
- One material shape with two meanings needs its own `customProgramCacheKey`, or three.js gives both the same program.
- `npm test` needs the pattern in quotes, as it stands in `package.json`.
