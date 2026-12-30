# Sound

A viewer forgives a poor picture and leaves at poor sound, so the voice comes first, then silence, then everything else.

## The voice

- `clean = yes` takes out rumble and steady noise (fan, air conditioner, street). It does not take out an echoing room, wind
  or a second person. Try it on one line and compare: a voice under water is worse than the hiss.
- A single piece too quiet or too loud: `db=4` or `db=-4` in its line. The whole is brought to −14 LUFS with peaks under
  −1.5 dB by the program, the level the apps play at.
- A bad recording that carries the film is worth ten minutes of filming again: phone close to the mouth, windows shut, a
  soft room. Say so before repairing it for long.

## Music

- `music_db = -16` and the program lowers it further while somebody speaks. If words get lost on a phone's loudspeaker, −20.
- **Songs of the app** (the trend of the week) are added in the app itself: only there is the person allowed to use them, and
  the app counts them. For that make the film without `music`.
- **Ours, free of any rights:** `composing-game-music`, `composing-heartbeat-tension-music`. Calm under talk, without a
  melody that competes with the voice.
- Without speech the music leads: cuts fall on the beat, 60 ÷ beats per minute = seconds for one, and the best picture on the
  strongest one.

## Effects

They stand for something that is seen: a card that comes, a jump closer, a number that lands.

| Kind | Beside the voice |
|---|---|
| a click, a card | −14 dB |
| something rushing past | −12 dB |
| a hit | −8 dB |
| a joke | −3 dB |

(ghost-editor, against the loudest place of the voice.) In numbers: 6–12 quiet ones a minute, one to three jokes, never the
same twice in a row, never on top of a word but in the air behind it, none on a plain cut. Phones hardly play anything below
150 Hz, so a deep boom alone is not heard there: it needs a crack on top. Tails longer than a second are cut with a fade.

Funny ones of our own: `making-funny-sounds-in-code`, whose `measure.mjs --wav FOLDER` writes them as files. Known jokes and songs from other
people's videos belong to somebody.

## Hearing it

A session cannot hear the film. Three things stand in for it: `check` (loudness, peaks, silence, length), `words` over the
finished film (is every word still understood under the music?), and the person's ear on the preview. Ask for that ear by
name: «is the voice clear on your phone's loudspeaker?»
