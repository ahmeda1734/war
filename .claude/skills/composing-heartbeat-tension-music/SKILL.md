---
name: composing-heartbeat-tension-music
description: Compose original psychological tension and horror music as code that leads the player's heartbeat (calm at 66-70 beats a minute, panic at double), in loops that rise with the danger, plus frightening effects (gunshot, heartbeat, silence before the blow). Use when a game should feel scary or nerve-racking, when music must react to danger, or when a shot or soundtrack sounds weak or boring, above all on phones. Not for melodic or orchestral soundtracks (composing-game-music). Arabic - موسيقى نفسية تجر دگات القلب وأصوات مخيفة.
---

# Heartbeat tension music

The heart is the drum. Write at 132-140 beats a minute: felt at half time it is a calm heart
(66-70), felt on every beat it is panic. The body of the player follows by itself.

## Tools (numpy, scipy, ffmpeg)

- `python scripts/tension.py demo OUT`: an example piece as loops, `tension.json` and `preview.mp3`.
  For a new game write another function like `demo()`: its own key, rhythm, tune and things.
- `... measure OUT`: loudness of each loop, also on a phone, and of the whole as danger grows.
- `... listen song.mp3`: pulse, loudness and holes of a song the owner likes. Learn from the
  numbers; never copy notes, samples or melody.
- `scripts/music-player.example.ts`: the player of a shipped game (layers, danger, silence, off button).

## What gets under the skin

1. **Layers that begin together**, loops of whole bars, each turned up by `danger` 0..1:
   floor (two low notes half a tone apart, a shudder at 18 Hz), heart, small ticking things in
   threes over fours, a broken children's tune on things of the place; bass from .3, a drum on
   every beat from .55, louder than the bass or the pulse is still felt at half (`measure` shows it), a tone that climbs for ever, a whisper behind you.
2. Rubs of half a tone and tritones, much low end, thin high end, nothing cosy in the middle.
3. Speed goes from .94 to 1.12 with the danger. Let the edge of the picture breathe with the beat.
4. **Leave out.** Now and then drop the bass for some bars. Before the blow stop everything:
   only the heart in your own ears, then the hit. The silence frightens more than the noise.
5. Danger comes only from what everybody can see. Music that knows a secret gives it away.

## A shot that frightens

Crack + two free (CC0) recordings slowed down + falling low sweeps + burning noise whose filter
sinks + echoes at .09 to .65 s + a slowed roar buried under it + glass and stones falling after.
Crush lows and highs apart (`tanh`), so neither eats the other. Then ringing ears.

## Loud enough on a phone

- A phone plays little below 300 Hz: give the heart a knock at 240-950 Hz, the shot weight at 150-2500.
- Music -16 LUFS calm to -13 in fear; the shot far above it, peak just under 0 dB.
- Keep a little of the other end at both ends of a loop (`pad`): browsers cut mp3 differently.
- Decode everything behind the loading screen. An iPhone allows sound on `pointerup` or `click` only.

## Before shipping

You cannot hear it: measure, send a 20-50 s sample, say so. Give a visible music button that turns
it off completely and is remembered.

Worked example: `khartusha/tools/sound/`, `khartusha/src/client/music.ts`.
(If `khartusha/` is not in this copy, it is on the branch `claude/khartusha` of this repository.)
