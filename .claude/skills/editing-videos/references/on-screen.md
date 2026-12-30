# On the screen: pictures over the voice, captions, room for the app

Numbers with (G) were measured by ghost-editor on finished reels, those with (H) by HyperFrames. They are where to begin, and
the person's own taste goes before them.

## Pictures over the voice

- A picture stands there because the sentence cannot do without it: the thing itself, the place, the number, the proof. A
  viewer should understand from the picture alone what the sentence says. If none does, the face stays.
- **The face is the film.** It fills at least 65 % of the time, full pictures at most 25 %, three a minute, each for 1.2 s
  or longer (G).
- **Where they come from,** in this order: the person's own footage; a still in the look of the film; bought or free stock
  last, and then small, in a card.
- One picture for one thought. A list that is spoken becomes writing, not five pictures.
- **Mistakes in the shot,** a look at the notes, a stumble: first cut it out, then go closer, then hold a card, and only
  then a full picture. It covers only what is really disturbing: the look away for more than half a second.
- A still over the whole frame comes slowly closer by itself in our program. Cards come and go quickly (0.4 s in, 0.35 s
  out), at most one in six seconds; one that stands still is dead after eight (H).
- Colours: the face stays as it was filmed. A picture beside it that looks colder or darker is brought to the face
  (`ffmpeg -i in.mp4 -vf eq=brightness=0.03:saturation=1.05 …`), never the other way round.
- **A recording of a screen** is unreadable small. Show the part that is talked about, 1.6 to 2 times larger, and let it
  come in where the hand presses.

## Captions

- `captions = words` with `caption_words` 2–3 for fast talk, 3–5 for normal, 4–6 for calm (H). Most people watch without
  sound at first, so an upright video has them unless the person says no.
- Letters from 48 px, writing that nobody says from 60 px, on a frame 1080 wide; three times lighter or darker than what
  is behind them. Light accent: dark letters on it.
- Below the chin, never over the face or over other writing. The program puts them at the lower edge of the safe room.
- One place, one font, one accent for the whole film.

**Arabic.** The program joins and orders it. Fonts are files beside the edit, free (OFL):
`https://raw.githubusercontent.com/google/fonts/main/ofl/` with

| Font | File | Voice |
|---|---|---|
| Almarai | `almarai/Almarai-ExtraBold.ttf` | clear, for everything |
| IBM Plex Sans Arabic | `ibmplexsansarabic/IBMPlexSansArabic-Bold.ttf` | news, business |
| Lalezar | `lalezar/Lalezar-Regular.ttf` | funny, loud |

These three have گ چ پ ڤ ژ. Tajawal lacks گ چ and Readex Pro lacks گ چ پ; the program refuses a font without a needed
letter and names it. Files with `[wght]` in their name (Cairo, Noto Kufi, Rubik) come out thin. Digits: ١٢٣ or 123, one kind
in the whole film.

## Room for the app

Buttons and names of the app lie over an upright video. On 1080x1920 everything that has to be read stays between

| | from | to |
|---|---|---|
| top and bottom | 288 | 1248 |
| left and right | 120 | 888, and only 780 below 840 |

(H, the strictest of the apps, so one file serves all.) On 1920x1080: 5 % free on each side, writing 10 %.

## Who may be seen

Asked once, at the start: who and what must not appear? Then look through every picture that goes over the voice, the
person's own as well, for children, family, house numbers, car numbers, open letters and screens with private things, and show
the person the chosen pictures before the final film. Clips, pictures and jokes that belong to others can get the video
blocked, or its money goes to them: say so before using one.

## Learning from another reel

When the person says «like this one»: `look` at it, then every two seconds more closely, and write one line for each shot:
time, what is seen, what moves, how it comes and goes, how long, which sound. What repeats is the look: size and place of the
writing, colours, the pace, one or two signature moves. Those are taken; its words, faces, logo and music are not. One look
for a film: two signature moves from two reels spoil each other.
