# سوالف الچذابين (`sawalif/`)

An online bluffing game for 3 to 12 phones (2 for a trial). Everybody is a neighbour with two hidden
character cards, may claim to be anybody, and grows a longer nose with every lie that is caught. Everything on
screen is Iraqi Arabic, right to left, made for phones held upright. It exists to make a group of friends laugh;
when a choice is open, take the funnier one. Live: https://sawalif-3u6y.onrender.com

The owner's request is in `docs/spec.md`, word for word: do not edit it, add later wishes at its end. What it left
open is decided in `docs/decisions.md`; change a rule there, in the code and in the tests together. The rules come
from a well-known card game whose name and pictures must never appear on screen.

## Commands

```
npm start                         # page and rooms on $PORT, 3000 by default; no build step
npm test                          # rules, rooms, sockets, sentences, drawings and a chaos run, about 5 s
SEED=7 ROUNDS=1500 node --test test/chaos.test.js   # the chaos run with other rounds
node tools/make_images.mjs        # icons and invite picture, needs Playwright; only after changing the art
node tools/measure_sounds.mjs [--voices] [--wav FOLDER]   # loudness of every sound on a phone's speaker
```

## Where things are

| Path | What |
|---|---|
| `server/table.js` | the rules of one round, written as a generator; `view(person)` is all a phone may know |
| `server/room.js` | people, host, settings, the clock, noses, grudges, word bag, throws |
| `server/rooms.js`, `server/index.js` | seats with secret keys, sockets, limits on how fast a phone may talk |
| `server/site.js` | serves `public/` from memory under `/a/<version>/` |
| `public/characters/*.js` | one file per character: moves, what it stops, the rule in words, the drawing |
| `public/shared/` | what both sides use: `moves.js` (moves without a claim, two sides), `beats.js` (every time and limit), `hurt.js` (what a throw does), `say.js` (digits, counting, him and her, cleaning input) |
| `public/js/panel.js`, `street.js`, `flip.js`, `over.js` | the round: what to press, the houses, the slow card, the end |
| `public/js/home.js`, `lobby.js`, `sheets.js`, `throw.js` | the way in, the room, everything that slides up, the slipper tray |
| `public/js/net.js`, `store.js` | the line to the server and coming back; the one state everything draws from |
| `public/js/lines.js` | the sentences of the log, claims, grudges and rumours |
| `public/js/sfx.js`, `fx.js` | sounds made in code; things that fly |
| `public/art/` | faces, noses, cards, logo; all SVG made in code |

## Adding a character

Write `public/characters/<id>.js` like its neighbours, import it in `index.js` and put it in `ALL`. `kind` is `money`
or `cards` and decides when «الشخصيات تتبدل» may draw it. A move has the shape explained at the top of
`shared/moves.js`; `run` uses the tools of `Table` (`earn`, `steal`, `burn`, `show`, `trade`…) and is a generator when
somebody has to answer. A new kind of question also needs its screen in `panel.js`, its time in `timesFor` and its
press in `PRESSES` (`server/index.js`). `test/words.test.js` and `test/art.test.js` then check names, lines and drawing.

## Do not break

- **No phone gets a card that is not its own**, not even in the deck count or in a sentence of the log. Anything new for
  a phone goes through `view()` or `roomFor()`; secrets of a moment go in `secret: { [seat]: … }`.
  `test/server.test.js` reads every raw message.
- **Nothing on screen or in a sound tells a lie from the truth.** Somebody with two equal cards is still asked which one
  burns, and the truth and lie stickers on the move buttons are only on the owner's phone.
- The server decides everything, also which slipper hits and which press was first. Every answer carries the
  number `n` of its moment, so a late press cannot answer the next question.
- Cards are never created or lost: `test/chaos.test.js` counts them after each step.
- `shared/beats.js` is the only place for times. The server waits by it and the phones draw by it.
- A dark phone keeps its seat and never holds up a round. When all are dark, the round freezes.
- The close-up of your own face stays away from the card turning, from your own turn and from questions to you.
- Headscarf, shmagh and hair never fall off from a throw.

## Writing

- Iraqi dialect with گ چ پ, short lines. Digits through `num()`, counted words through `count()`.
- The chosen face has a gender (`g`), and lines bend to it: `[p:يگول|تگول]` through `line()` for people in the sentence,
  `دير[|ي] بال[ك|چ]` through `you()` for whoever holds the phone, also in errors the server sends. The rules sheet speaks
  to everybody and stays as it is. Never guess from a name.
- Player names go inside `<bdi>` in HTML and through `fill()` in sentences, or a Latin name scrambles the line.
- Every move button says in one line what it does (`line`): up to 18 letters, 14 for the three of «طرفين», two more for
  her endings; `test/art.test.js` counts.

## Looks

The palette comes from `alfasil/`: cream `#FFF8EC`, ink `#2D2A32`, coral, yellow, teal, violet, pink, sky, orange, green.
The owner chose it over an earlier one: keep it. Marhey for titles, buttons and names, Baloo for the rest.
What is ours: the liar with the long nose, windows with shutters, houses instead of a list.

The bottom of the play screen (`.now`) always has the same height, so buttons never jump under a thumb, and it
ignores presses for 380 ms after it changes. Check 320×568, 375×553, 390×844 and a phone on its side, with twelve
players and names of 14 letters. `Fit` in `ui.js` shrinks sentences that hold names.

With "reduce motion" on, transitions are off, not merely short; clocks keep running.

## Sound

A phone's speaker plays almost nothing under 350 Hz. After changing a sound run `tools/measure_sounds.mjs`: it fails on
silent, too quiet and clipped ones. iPhones on silent mute the page; the sound button says so.
