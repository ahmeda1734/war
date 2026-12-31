# لعنة الفاصولية (`laanat-alfasoolia/`)

A co-op browser game for 2 to 4 phones held upright (also alone): animals sit on one inflated ring, bottoms outward, and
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
node tools/people.mjs [chapter] # how often clumsy made-up people finish: the measure of difficulty
node tools/bots.mjs [chapter]   # good players: can it be done, how long does it take, where does it hurt
node tools/film.mjs …           # pictures and clips with sound of any moment, without a phone; usage at its top
node tools/preview.mjs OUT       # the page as a folder that plays alone, for a private link
node tools/animals.mjs [name…]  # sculpts public/models/*.glb
node tools/pictures.mjs [what]  # faces, chapter pictures, logo, icons, invitation; again after the look has changed
node tools/vendor.mjs           # public/vendor: again after a new version, or when a view file uses another THREE name
```

`?test` in the address puts `S, world, ui, input, play, home, noise, save, me` on `window`.

## Where things are

| Path | What |
|---|---|
| `shared/tuning.js` | every number that decides how it feels |
| `shared/sim.js` | the rules: one `Run` is one try at one chapter, on Rapier 2D. No drawing, no noise: it tells `events` and shows `view()` |
| `shared/chapters.js`, `river.js` | the story as places on the river; the best way through is found by itself and the beans are laid along it |
| `shared/bots.js` | made-up friends: hold a seat when nobody does, and test every chapter |
| `shared/wire.js` | a view as short rows of whole numbers, and the way between two views |
| `server/rooms.js`, `index.js`, `site.js` | rooms and seats, sockets and limits, files from memory under `/a/<version>/` |
| `public/js/main.js` | ties finger, raft, picture and noise together; playing alone |
| `public/js/local.js`, `net.js`, `line.js` | the same calls for a run on this phone and one on the server; `line.js` guesses ahead and smooths what arrives |
| `public/js/say.js` | every sentence, and when it may be said |
| `public/js/sound.js` | recorded and made noises, one desk with a limiter |
| `public/js/view/` | `world` (camera, chapter, loop), `cast` (animals), `raft`, `water`, `land`, `people`, `effects`, `shapes` |

The server runs the one true `Run` of a room; phones send only what the finger does. Alone, the same `Run` runs on the phone.

## Adding

- **A chapter**: an entry in `STORY` (`shared/chapters.js`), its name and lines in `say.js`, its picture with `tools/pictures.mjs`.
  Then `tools/bots.mjs`, `tools/people.mjs` and `npm test`: every chapter must be finishable, and each harder than the one before.
- **An animal**: a sculpture in `tools/animals.mjs`, `CAST` in `say.js`, `ABILITY` in `tuning.js`, its two sides in `sim.js`, its
  voice in `sound.js`, and `ANIMALS` in `server/rooms.js`. Abilities are jokes with a use, never an advantage.
- **A sentence**: `LINES` in `say.js`; check it with the library's `writing-iraqi-comedy/scripts/check.mjs`.

## Do not break

- **The push.** A tap must move the raft at once, on a bad line too. `line.js` shows the phone's own push before the server
  has answered; `test/line.test.js` measures the jerk that follows. Change numbers in `tuning.js`, then play.
- Everything random in the rules comes from the run's own dice. `Math.random` in `sim.js` would make tests lie.
- The camera never turns with the raft.
- A phone that loses its line keeps its seat; a bot sits there after 2.5 s and stands up when the phone is back.
- Without `data-v` on `<html>` (put there by our server) the page plays alone and asks for nothing from outside. That is what
  `tools/preview.mjs` relies on.
- Mid-range phones: under 60 draw calls and about 200,000 triangles with shadows. `pace()` in `main.js` lowers the sharpness
  by itself, and leaves it alone when that does not help.
- One material shape with two meanings needs its own `customProgramCacheKey`, or three.js gives both the same program.
- `npm test` needs the pattern in quotes, as it stands in `package.json`.
