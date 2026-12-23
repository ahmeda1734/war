---
name: composing-game-music
description: Compose original orchestral game music as code (notes to MIDI to real sampled instruments to mastered MP3). Use when a game needs a soundtrack, when synthesised music sounds cheap or ugly, or for epic, majestic, calm or battle themes. Not for mixing buses or adaptive playback (audio-design).
---

# Composing game music

Oscillator music made in the browser sounds cheap. What worked: write notes in Python, render
each section with FluidSynth on a recorded soundfont, mix on a virtual stage, ship MP3.

## Setup

`apt-get install -y fluidsynth ffmpeg` and `pip install numpy scipy soundfile mido pyloudnorm`.
Soundfont: MuseScore General (MIT; record it in the game's licence file). Point `RAYAT_FONT`
at the `.sf2` if it is not at the default path inside `scripts/orchestra.py`.

## The engine: `scripts/orchestra.py`

```python
from orchestra import Score, master
s = Score(bpm=72, bars=8, seed=1)
s.line('horn', 0, "D4:3 E4:.5 F4:.5 | A4:3 G4:1", v=80)   # note:beats, ! accent, ~ soft, r rest
s.swell('horn', [(0, 50), (4, 100), (8, 60)])              # breathing, 0..127
audio = master(s.mix(), lufs=-17.0)                        # 44.1 kHz stereo array
```

Section names are the keys of `SEAT` (strings, winds, brass, choir, harp, drums).

## What made it sound good

1. **One tune for the whole game.** Write one 8-bar theme, then vary it: slow and solo for the
   title, major and in three for building, minor with drums for war, short cadence for win/lose.
2. **A piece has a shape**: quiet low note and solo, then the tune, then a build (timpani roll),
   then everyone, then down again. A flat loop is what sounds ugly.
3. **Smooth chords**: pick voicings that move as little as possible between chords.
4. **Phrases breathe**: swell expressive parts every 4 bars; jitter timing and velocity slightly.
5. **Few drums in peace, many in war.** Keep a calm set and a battle set and crossfade on bar lines.
6. Target about -17 LUFS, peaks -1.5 dB, so phone speakers carry it.

## Check before shipping

- Scan for semitone rubs (two parts 1 or 13 semitones apart for half a beat or more). That is
  what a wrong note sounds like.
- Print loudness per section per 4 bars to find a part that drowns or never sounds.
- You cannot hear it. Send the user a sample file and let them judge. Say so plainly.
- Always give the player a music button that turns it off completely and remembers the choice.

Worked example with seven full pieces: `rayat/tools/music/compose.py`.
