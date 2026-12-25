# مافيا المحلة

A mafia game for people who sit together (or are on a call). The app is only the cards and the referee's screen; the
people do the playing. Answer the owner in Iraqi Arabic, short and simple, without technical words.

What was asked for, with the four stages: [docs/spec.md](docs/spec.md). **Stop after every stage and let the owner try
it.** Stage 1 is done. Next is stage 2: slippers, the forged card, sounds and the mute button.

## Rules that stay

- **No strength numbers and no balance bar.** The owner cancelled them. The only help is how many mafia fit the number of players.
- **Dark, a crime film with some action; not childish.** The jokes are in the words. Black humour about what happened,
  never about looks, faith, sect, origin, clothes or somebody's family.
- Names, pictures and texts are our own. Nothing from Ultimate Werewolf. No jester, nobody who wins by being voted out.
- **A secret is never sent to a phone that may not know it.** `view(id)` in `server/game.js` is the only place that
  decides. Hiding something on the screen is not enough: everybody can read what his phone receives.
- **At night all players' phones are told the same and look the same**, whatever they hold and whether they are alive.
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
npm run test:phones               whole games on pretend phones, 15 parts side by side, one to two minutes (needs playwright)
npm run test:phones -- night      only the parts with that name; SHOTS=folder keeps pictures
node tools/pictures.mjs           draws icon.svg, icon.png and og.png again after the art has changed
```

Before every delivery: all of both, and look at the pictures of `shape` with your own eyes (`SHOTS=...`). That no phone
hears more than its own card is checked on the wire (`test/server.test.js`) and on the screens (`secrets`, `night`,
`swap`): extend them with every new character.

To try it alone: «كمّلها بوهميين» in the lobby adds pretend players, or open the link in more tabs. Every tab is its own player.

## Where things are

| | |
|---|---|
| `server/game.js` | one room: phases `lobby → cards → night ⇄ day → over`, the presses (`ACTS`), `view(id)`, `desk()` |
| `server/deal.js` | which cards are in the deck, the ready-made decks, how many mafia |
| `server/night.js` | order of the night, who may be picked, who dies, whether it looks decided |
| `server/rooms.js` | codes, seats and their secret keys, coming back to the same place |
| `server/index.js`, `files.js` | page, files (`/a/<hash>/…`, kept for ever), Socket.IO, `/health` |
| `public/js/shared/` | used by both sides: `roles.js` the characters, `say.js` words, `face.js` faces |
| `public/js/lines.js` | everything the game says |
| `public/js/art/` | all pictures, drawn in code: `mug` players, `people` cards, `town` alley, cat and paper, `kit` brushes |
| `public/js/screens/` | one file per screen; `referee.js` is his night and day, `share.js` the QR code and the link |
| `public/js/net.js`, `store.js` | the line to the server, coming back, a second tab |
| `public/sw.js` | keeps the page on the phone for «دا نصحّي المحلة…» while the free server wakes up |

No build step: plain modules; Preact with htm and the QR maker (`lean-qr`) straight from their packages (`VENDOR` in `server/files.js`).

## A new character (stage 3)

1. A row in `shared/roles.js` (the fields are explained there) and a picture in `art/people.js`.
2. If it wakes up at night: a step in `server/night.js`, its lines in `lines.js` (`CALL`, `TASK`), an icon in `art/icons.js`.
   The order of the night is in the spec.
3. What it does to others: `fallen()`, `answer()` or the `day` press. What it may see: only in `view(id)`.
4. Tests: a night in `test/game.test.js`, and that nobody else hears of it in `test/phones/play.mjs`.

The preset «فوضى» is shown locked until there are enough characters.

## Online

https://mafia-almahalla-3u6y.onrender.com

One free service in the root `render.yaml`. Every push to `main` that changes this folder (except notes, tests and
tools) restarts the server and ends the games being played, because rooms live only in memory. Ask first.
The Blueprint did not pick up the push by itself: `plan_blueprint`, look that only this service changes, `approve_blueprint`.
