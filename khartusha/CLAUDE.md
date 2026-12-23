# Khartusha (the owner named the game «شوتكن روليت» and the gun «الشوتكن»; the folder keeps its first name)

Original horror table game for the browser, landscape, 1v1 up to 4 friends by link (the table is designed for 6 later).
Setting: an abandoned Baghdadi coffeehouse at night. Interface text is Iraqi Arabic, right to left.

It shares a genre with Buckshot Roulette and nothing else: never use its name, characters, table layout, score
machine, item set, interface or music.

## State

Rules, look (two drawn moods, one for each round: `ink` with the power on, `night` in the power cut), online play for 2 to 4,
all items, the sound effects and the music are done. Next: he plays the offline copy and says what to change.
He said not to put it on Render yet; ask again before that and before pushing to `main`.

## Rules that must hold

- `src/sim/rules.ts` is the only place that knows the rules. It has no drawing, network or clock.
- The order of the shells never leaves the server: clients get `viewFor` and `eventsFor`, never `Game`.
- Lives are burning candles (`candles.ts`); he did not like the tea glasses that were there before. The oath (`swear` / `call` / `trust`) is
  this game's own idea; keep it central. Its button only shows while the player knows the next shell (`notes[0]`).
- **Nobody is told how many shells are left.** They are seen once, while the gun is loaded. No counter, no list, no hint: remembering is the game.
- Names shown on the brass plates are typed by the players.

## Checks

`npm run typecheck`, `npm test`, `npm run arena` (balance), `npm run build`.
`node tools/dev.mjs` starts vite (5199) and the game server (2568). With it running:
- `node tools/shots.mjs out 640x360 hissaw@1.7 hit@0.4,1.6:4:1`: moments of the scenes in `src/client/demo.ts` (seconds, people, round).
- `node tools/probe.mjs hissaw@1.6 "expression"`: numbers instead of pictures.
- `npm run pace`: does every event of the board fit into the time `shared/pace.ts` gives it (from every seat)? Run it after touching either.
- `node tools/motion.mjs [scene…]`: how fast hands and elbows go, what flips, what enters the wood or the chest. A throw and the blast may be fast; nothing else.
- `node tools/film.mjs out.mp4 "mine@0-8.5#words" "load@5-12.9:4:1"`: a film with sound, for showing the owner something: an HTML file does not open on an iPhone, a film does.
- `node tools/playtest.mjs solo 1 40 out` or `online 2 40`: plays by itself in real browsers (`SPEED=14` is faster); `node tools/rejoin.mjs`:
  somebody loses the page and comes back; `node tools/ui.mjs out 4 night`: the words over the picture at phone size.
- `node tools/warm.mjs`: every shader must be made behind the loading screen (`Stage.warm`), or a phone freezes at the first shot. It also plays three short matches
  and names whatever still had to be made. A shader dies with the last thing that wears it: keep one unseen (`pilot` in `fx.ts`).

- `npm run offline` makes the whole game one HTML file for trying without a server (`offline.ts`: files come out of the page, `store` instead of `localStorage`);
  `node tools/offline-check.mjs out` opens it with the network off and plays. The owner tries this copy before anything goes on Render.

Not more than two or three of these at once: rendering is in software.

## Client

`stage.ts` (light, camera, time as tweens) → `board.ts` (turns each event into what is seen) → `play.ts` (queue, your turn) → `ui.ts`.
`hands.ts` is how a hand takes, carries and lets go; `rig.ts` bends the arms. The server's pace (`shared/pace.ts`) decides how long an event lasts.

How things move (the owner noticed every one of these when it was wrong):

- `glide.ts`: a hand or a gun is never put somewhere, it goes on from the speed it had (`Glide`, `Follow`, `Lead`, `Run`). No plain lerp for anything that is held.
- `rig.ts` `reach` bends an arm so that the elbow neither flips nor enters the chest; an arm that is too short grows a little, mostly above the
  elbow. The sleeve is bound to the bones by `pull`/`skinned`: **a fold at the elbow or the cuff belongs to the arm, never to the trunk**, or
  it stays behind as a spike when the arm rises.
- `drape.ts` is the shoulder cloth, simulated while the game runs; it must lie still when nobody moves.
- My own trunk is never in the picture, only my arms (`Board.aside`).
- Somebody on a side seat takes the gun by whichever end is near him (`end(s)`). Look at a gun movement with 2 and with 4 people.
- **Nothing on the table moves without a hand on it, and nobody ever has more than two.** The owner saw "three hands" when
  the gun was being sawn: one hand saws, the other presses the pump down. Arms do not cross; look at `Board.onTable`.
- Look at a new movement in pictures from your own seat and from across the table before calling it done.
- Every item has its explanation in words beside it (`ITEM` in `text.ts`, the list on the left): his friends never played the original.
- `await settled()` before showing something new: a cloth drawn before its picture arrives is black.

## Sound and music

- The owner sent songs of Buckshot Roulette as something to learn from. **They are never used, sampled, copied or committed**; everything here is our own.
- `tools/sfx.py` bakes the noises of the table, `tools/sound/fx.py` the shots, the heartbeat, the trigger, the candles and the hum under the
  floor, `tools/sound/score.py` the music. `KH_SOUNDS` is the folder with the unpacked recordings of `CREDITS.md`.
- `music.ts` plays eight loops of whole bars together and turns them up and down with `peril` (`play.ts`): how few candles are left, a sawn gun, whose
  turn it is. It must never know what is in the gun, or somebody hears it there. The heart is the drum, and it gets faster. Before a shot everything
  falls silent. The old radio (Iraqi maqam) plays only in the power cut: what matters to the owner is the psychological side, the maqam is a guest.
- The music button in the settings turns it off completely and is remembered.
- Nobody who edits this can hear it: measure (about -13 LUFS for a shot, peaks under -0.2 dB), say so, and let the owner judge.

## Art

- `NODE_USE_ENV_PROXY=1 node tools/assets.mjs [id]` downloads and shrinks Poly Haven files.
- `node tools/sculpt/keeper.mjs [coat|collar|shirt|neck|skull|hat|sidara|hand]` carves the body from distance functions into small GLBs.
- `node tools/sculpt/keeper.mjs cloth` drops a real sheet over that body (`cloth.mjs`, about 30 s) and prints how close it
  comes to it: keep that above 3 mm. The owner notices anything that sinks into the clothes under it. Cloth is always
  simulated, never modelled by hand; its hem is a fine fringe, because big torn triangles look like a glitch.
- Each head is somebody else at first sight (owner's request): copper has the cloth and cord, enamel an old felt hat, tin
  nails for hair, brass the sidara of a Baghdadi effendi.
- Blood (`blood.ts`) is dark, wet and runs: threads that break, a pool that grows, a shirt that soaks. Never bright beads, never glossy cloth.
- Nothing goes into a mouth or a sleeve (the owner disliked the narghile hose through the lips).
- Faces are serving trays beaten over a face and torn open at the mouth (`keeper.ts`): copper, enamel, tin, brass.
- The owner asked for a broad, frightening, easily read gun and for drawing with less shine. So: `gun.ts` is faceted and
  dull, `matte()` in `kit.ts` takes the shine off the whole scene, and the `ink` mood in `post.ts` draws 540 lines with
  dark outlines and only the colours in `WARM` (plus `COLD` in the power cut). Live shells are red, blanks turquoise: keep both obvious in every mood.
- The owner liked the red-brown version best (redder than tobacco, less than crimson) and wants constant mental unease.
  They rejected fluorescent green, and blue + green + red together: `ink` is warm only, and turquoise belongs to blank
  shells and the eye bead. The passage is a dull red with somebody standing in it; with the power cut only his eyes show.
- Flaws are part of the style ("the flaws should look like a feature"): coarse lines, few colours, stains, mends, tears.
- No star shapes on the table: half covered by the gun they read as something else. The inlay is a round flower.
- `three` stays at 0.187 until `postprocessing` accepts 0.188.
