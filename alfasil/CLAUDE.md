# الفاصل (`alfasil/`)

An online party game for 3 to 12 phones (2 for a trial): one player does not know the secret word and
bluffs. «الفاصل» is somebody whose line is cut, so the signal bars are the game's mascots: four are
connected, the pink one has its plug out. Everything on screen is Iraqi Arabic, right to left, made for
phones held upright. The game exists to make a group of adult friends laugh; when a choice is open, take
the funnier one. Live at https://alfasil-3u6y.onrender.com; a push to `main` that changes anything here but
notes, tests or tools restarts it and ends the rounds being played.

## Commands

```
npm start                        # serves page and rooms on $PORT, 3000 by default; no build step
npm test                         # rules, whole games, sockets, word bank, faces and hits, a chaos run
SEED=1000 node --test test/chaos.test.js   # the chaos run with other rooms
node tools/make_images.mjs       # icons and invite picture, needs Playwright; only after changing the art
python3 tools/extend_tajawal.py <in> <out>  # Tajawal with چ گ ژ ک ی; only to make the font again
```

## Where things are

| Path | What |
|---|---|
| `server/game.js` | one room: phases, points, and `view(id)`, the only thing a phone gets to know |
| `server/rules.js` | pure functions: who asks whom, which mode, points, order of the ballots |
| `server/rooms.js`, `server/index.js` | seats, sockets, limits on how fast a phone may talk |
| `server/site.js` | serves `public/` from memory under `/a/<hash>/` |
| `server/words`, `questions`, `dares.txt`, `news.js` | everything people laugh at |
| `public/js/shared.js` | facts and timings both sides use |
| `public/js/hurt.js` | what a slipper, a tomato or a rose does to a face: one letter per mark, used by server and phone |
| `public/js/lines.js` | what the game says for fun on the phone; `ending` names who was out, `hitLine` comments a throw |
| `public/js/{home,lobby,round,show,score,sheets}.js` | the screens |
| `public/js/{faces,brand,fx,sfx}.js` | drawings, throwing things, sounds; all made in code |

## Do not break

- **The word never reaches the outsider's phone**, in any message, before the six choices. The mode
  reaches nobody before the reveal. Anything new for the phone goes through `view()`, and
  `test/server.test.js` reads every raw message to check.
- **Every role looks the same from across the room**: same card, colours, buttons and sound. The
  lunatic and the lawyer see the same vote screen as everybody.
- The server decides everything. Phones draw; `countPlan` and `revealPlan` in `shared.js` keep the
  server's clock and the drum on the same beat.
- A dark phone keeps its seat (`GRACE` in `game.js`); a round never waits for it forever.
- The adult category is words only: embarrassing, never explicit, off until the host says that
  everybody is an adult. No pictures for it.
- Dares are light, and fine for somebody who sits on the other side of a call.
- Faces are silly, nobody's clothes are the joke: `odd` in `faces.js` keeps a moustache or a beard from
  landing under a headscarf, and `strike` in `hurt.js` never takes off a headscarf, a shmagh or hair.
- A throw is one small `fx` message to everybody, not a new state. The server owns the marks (`hurt` on a
  player in `view()`), so a reloaded phone shows the same black eye. `beginRound` and a new face clean them.
- The close-up of your own face stays away from the count and the reveal, and rests between throws
  (`closeUp` in `fx.js`), so slippers never hide who was out.
- `useStore` listens in a layout effect. With `useEffect` a quick server answers before the page
  listens, and the phone stays blank (`test/store.test.js`).

## Writing

- Iraqi dialect with گ چ پ, short lines, no formal Arabic. Digits through `num()`, counted words
  through `count()`.
- Players choose هو or هي. Lines about a person bend: `جاوب[|ي]` in `lines.js` and `dares.txt`,
  `[out:فلت|فلتت]` in `news.js`, `G()` and `Y()` in the screens.
- Player names go inside `<bdi>` so a Latin name cannot scramble a line.

## Sound

`sfx.js` makes every sound. A phone's speaker plays almost nothing under 350 Hz: put the hit in the
middle range and check on a phone. iPhones on silent mute the page; the sound button says so.

## Looks

Cream `#FFF8EC`, ink `#2D2A32`, coral, yellow, teal, violet and pink are in `app.css`. Lalezar for what
is read across the sofa, Tajawal for the rest. Check 320×568, 390×844, a phone on its side, and twelve
players with long names; `Fit` in `ui.js` shrinks big words, but only inside a box that cannot grow
(`minmax(0, 1fr)` in a grid, `min-width: 0` in a row).
With "reduce motion" on, transitions are off, not merely short: a short one makes `Fit` measure the old
size, and long names run off the screen.
