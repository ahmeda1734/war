# مافيا المحلة

A mafia game for 4 to 12 people. Sitting together, one of them is the referee: he reads the night, and whoever has something to do does it on
his own phone or points and lets the referee press. On a call the app itself is the referee. Answer the owner in Iraqi Arabic, short and
simple, without technical words.

What was asked for, with the four stages: [docs/spec.md](docs/spec.md). **Stop after every stage and let the owner try
it.** All four are done: the last two are the 39 characters and the game without a referee. More only when the owner asks.

## Rules that stay

- **No strength numbers and no balance bar.** The owner cancelled them. The only help is how many mafia fit the number of players.
- **Clear, open, roomy and restful to the eye, grown-up and modern: turquoise gradients and some neon.** The owner did not like the
  dark crime photos of the first version, and a childish look even less. Large faces, few things on a page, only the night is black.
  Of the twelve styles drawn for the owner number 1 is picked (`art/look.js`); the drafts are in the branch `claude/mafia-almahalla-styles`.
- **Fiery red breaks up the turquoise** (`--fire` in `base.css`): what is red moves the game on or throws somebody out, one or two things
  on a page. Neon is what is switched on or chosen, gold is «دز الرابط» and whoever is picked at night.
- **What has been drawn so far stays.** The owner likes the faces, the five first cards and the marks of the throws: add, never redraw.
- The jokes are in the words. Black humour about what happened, never about looks, faith, sect, origin, clothes or somebody's
  family. Throwing is slapstick: no blood, and no headscarf, headdress or hair ever flies off.
- Names, pictures and texts are our own. Nothing from Ultimate Werewolf. No jester, nobody who wins by being voted out.
- **A secret is never sent to a phone that may not know it.** `view(id)` in `server/game.js` is the only place that
  decides. Hiding something on the screen is not enough: everybody can read what his phone receives.
- **At night nobody can be found out by his phone.** Everybody is asked something: whoever has nothing to do is asked whom he suspects
  (`GUESS` in `server/ask.js`), nothing on the page is loud or red because of what one holds, and answers wait for the morning behind
  «شغلك», which everybody has.
- **With a referee they sit side by side**, so every phone is black, dot by dot the same, dead or alive, with one button for all: «شغل الليلة».
  The page behind it (`near` in `screens/ask.js`) has the same boxes and colours for every character, only the words differ, and it is
  dark again as soon as he has finished or puts the phone away. A choice comes from his phone or from the referee, **the last press
  counts**, and both see it.
- **All cards look the same from across the room**: one frame, one set of colours, only the words differ (`Front` in `card.js`).
- **The forged card never leaves its phone.** Not even the server knows that there is one, and no screen says so.
- What the referee reads aloud is the same for him and for her, and the morning paper never says why nobody died.
- Everything a player reads goes through `bend()` (`[هو|هي]`) and uses Arabic digits (`num()`).
- **A press counts for what is under the thumb, on slow lines too.** What is pressed shows at once (`useSoon` in `ui.js`),
  what only the server knows waits for its answer, and a message says what should be («these are dead»), never «the other
  way round». `main.js` takes two quick presses in the same place for one; `data-quick` where every press counts.
- **The QR code, the link and the four digits lead straight in** (`knock` in `net.js`): whoever has a name on his phone is in
  the room without a press, whoever has a seat there gets it back. The door is only for new people and for second tabs.

## Run and test

```
npm ci
npm run dev                       http://localhost:3000
npm test                          rules, dealing, rooms, the words, the wire
npm run test:phones               whole games on pretend phones, 22 parts side by side, about three minutes (needs playwright)
npm run test:phones -- night      only the parts with that name; SHOTS=folder keeps pictures
node tools/pictures.mjs           draws the icons for the home screen and og.jpg again after the art has changed
```

A part that fails tells what it pressed last and leaves a picture of that phone. Before every delivery: all of both, and look at the
pictures of `shape` with your own eyes (`SHOTS=...`; `shape-auto` is the game without a referee on all five shapes). That no phone
hears more than its own card is checked on the wire (`test/server.test.js`) and on the screens (`secrets`, `night`,
`swap`, `both`, `near`, `auto`): extend them with every new character. `lint` in `phones.mjs` finds words that are cut, also a ي that lost
its dots, and words in the colour of what they stand on.

To try it alone: «كمّلها بوهميين» in the lobby adds pretend players, or open the link in more tabs. Every tab is its own player.

## Where things are

| | |
|---|---|
| `server/game.js` | one room: phases `lobby → cards → night ⇄ day → over`, the presses (`ACTS`), `view(id)`, `desk()` |
| `server/deal.js` | which cards are in the deck, the ready-made decks, how many mafia |
| `server/night.js` | order of the night, who may be picked, who dies, whether it looks decided |
| `server/ask.js` | what one phone is asked at night and what all the presses come down to, with a referee and without one |
| `server/auto.js` | the game without a referee: `cards → night → talk → vote → count`, its clocks, the votes |
| `server/throws.js` | the dice of a throw: hit, ducked, the neighbour, back home; three a day |
| `server/rooms.js` | codes, seats and their secret keys, coming back to the same place |
| `server/index.js`, `files.js` | page, files (`/a/<hash>/…`, kept for ever), Socket.IO, `/health` |
| `public/js/shared/` | used by both sides: `roles.js` the characters, `say.js` words, `face.js` faces, `marks.js` what a throw leaves |
| `public/js/lines.js` | everything the game says |
| `public/js/art/look.js` | the whole look in one file: `face` players with moods and marks, `role` cards, `item` weapons, `logo` |
| `public/js/air.js` | what flies through the room, and the big «طاخ!» of whoever got it; `still()` clears it before the night |
| `public/js/sfx.js`, `fx.js` | every sound, made in code, and the mute button; shaking, vibration, who is loud (`stage`: the referee's phone) |
| `public/js/screens/` | one file per screen; `referee.js` is his night and day, `share.js` the QR code and the link, `arms.js` the tray of weapons, `fake.js` the forged card, `ask.js` the question of the night, `night.js` the dark page and what is behind it, `auto.js` night, vote and count without a referee, `job.js` «شغلك» |
| `public/js/net.js`, `store.js` | the line to the server, coming back, a second tab |
| `public/sw.js` | keeps the page on the phone for «دا نصحّي المحلة…» while the free server wakes up |
| `public/app.webmanifest` | the game as an app on the home screen, without the bar of the browser |

On the home screen the page has to fill the phone up to its rims: every kind of page names the colour of its upper edge in the CSS (`--edge`), and
what sticks to the lower edge has a colour of its own (`--to` of `.dock`). `rim()` in `play.mjs` looks at both. An iPhone reads the icon and
all of this only when the icon is put there: after a change it has to be deleted and added again.

No build step: plain modules; Preact with htm and the QR maker (`lean-qr`) straight from their packages (`VENDOR` in `server/files.js`).

## A new character

1. A row in `shared/roles.js` (the fields are explained there), a face in `ROLES` of `art/look.js` and a sign in `art/icons.js`, which it
   carries on a coin. `test/look.test.js` looks at every one of them.
2. If it wakes up at night: a step in `server/night.js` (the order is in the spec) and its lines in `lines.js`: `CALL`, `TASK`, `STEP` for the
   referee, `ASK` for his own phone. If somebody gets an answer: `ANSWER`.
3. What it does to others: `night.js` for the night, `expel()` and `kill()` in `game.js` for the day, `close()` in `auto.js` for the vote.
   What it may see: only in `view(id)`.
4. Tests: a night in `test/roles.test.js`, the same without a referee in `test/auto.test.js`, and that nobody else hears of it in `test/phones/play.mjs`
   (`near` there finds every question by itself, only their number has to be put right).

## Online

https://mafia-almahalla-3u6y.onrender.com

One free service in the root `render.yaml`. Every push to `main` that changes this folder (except notes, tests and
tools) restarts the server and ends the games being played, because rooms live only in memory. Ask first.
A push did not start it by itself so far: `trigger_deploy` for this service alone. When `render.yaml` has changed: `plan_blueprint`, look that
only this service changes, `approve_blueprint`.
