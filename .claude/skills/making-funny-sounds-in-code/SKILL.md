---
name: making-funny-sounds-in-code
description: Funny sound effects for web games made in the browser with Web Audio, without any audio file - slaps, splats, boings, honks, cartoon voices that babble a question or cry ouch in a different voice for each player, darbuka and drum rolls, halhoola for the winner, news jingle - and a script that measures every sound as a phone plays it. Use when a game is silent or its effects are boring, when a button, hit, reveal or win needs a sound, when sounds cannot be heard on a phone, crackle, or stay mute on an iPhone. Not for soundtracks (composing-game-music, composing-heartbeat-tension-music) or mixing a large game (audio-design). Arabic - أصوات مضحكة بالكود، طبل وهلهولة وأصوات كارتونية.
---

# Funny sounds in code

Copy `scripts/sounds.js` into the game. 44 sounds, 14 KB, nothing to download:

```js
import { play, setMute, buzz } from './sounds.js';
play('slap'); play('ouch', '1532'); play('ask', { face: '1532', seed: 7 }); play('roll', 2500);
```

- **Hits:** slap, splat, bonk, honk, boing, whee, rip, tooth, clink, glass, clatter, duck, wipe, whoosh
- **Voices** (take a face code): ask, huh, hmm, ouch, yuck, giggle
- **Show:** roll (length in ms), stamp, ballot, news, tones, right, wrong, sad, win (with halhoola)
- **Screen:** tap, pop, flip, unflip, join, bye, ready, start, turn, next, tick, bell, vote, coin, sparkle

## Making a new one

Three bricks: `tone` (a note that slides from `f` to `to`), `noise` (air through a filter), `voice` (vowels).

1. **A hit is two sounds:** a click of noise under .1 s, and a note that falls fast (420 to 140 Hz).
2. **Funny is movement:** a slide up and down (whee), a wobble (boing), the same honk twice, the second
   lower. A plain beep is never funny.
3. **Then the small thing afterwards:** the tooth that hops away, the glass breaking a second later.
4. **A voice says nothing and means it.** Vowels through three filters; the last syllable goes up for a
   question. The same seed gives the same babble on every phone. Moustaches talk low, small mouths squeak.
5. **Tension:** a darbuka roll that grows and hurries, then a short silence, then the stamp.
6. Rare and loud for what matters, short and quiet for what comes often (tap, flip).

## Heard on a phone

- A phone plays next to nothing under 350 Hz. Put the weight at 400-3000 Hz; deep bass only presses the
  rest down.
- `node scripts/measure.mjs [sounds.js] [--wav FOLDER]` renders all sounds in seconds: peak, loudness, loudness on a
  phone, length. It fails on silent, too quiet and clipped ones. Hits belong around -15 to -20 dB there,
  taps around -30.
- Many sounds at once: the compressor and the limiter in `unlock()` stay in.

## Traps

- Sound starts only after a real touch: `unlock` hangs on `pointerup`, `touchend` and `keydown`.
- An iPhone on silent mutes the page. Say so next to the sound button when it is turned on.
- In a hidden page nothing plays, or everything comes at once on return.
- When players sit together, a sound can betray a secret: the same card sound for every role.
- One cry per face at a time (260 ms), however many slippers arrive.

You cannot hear it: measure, send the owner a short recording, and say that you did not listen.

Worked example: `alfasil/public/js/sfx.js`.
