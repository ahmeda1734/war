---
name: editing-videos
description: Use when filmed video is to be cut, shortened, joined, turned upright, given captions, titles, music or better sound, or made ready for TikTok, Reels or Shorts. Not for films made wholly in code (`making-motion-graphics`, `lemo-opuscar`). Arabic - مونتاج، قص فيديو، كتابة وترجمة على الفيديو، ريلز، تحسين الصوت.
---

# Editing filmed video

Own program, own words. What they know comes from ghost-editor (kurbaitaev, MIT), HyperFrames (HeyGen, Apache 2.0),
motion-graphics-skills (Charlie Hills, MIT) and ffmpeg-skill (kajisho5, MIT), held against each other. Versions:
`../adding-skills/log.md`; licences: `../VIDEO-SKILLS-LICENSES`.

Somebody talks in most videos, and such a video is cut by its words. They become a text file, one line for each breath.
Choosing and ordering lines is the edit, and a program makes the film out of the file. A remark from the person then
changes one line, and only what changed is made again.

## The order of the work

1. **Look.** `look VIDEO` makes one picture of the whole video and prints its size, light, loudness and silences.
2. **Ask once**, in one message, only what the video and the request leave open: where it will be shown and to whom, how
   long, what has to stay, who or what must not be seen.
3. **Words.** `words VIDEO… -o edit.txt --model DIR` writes the list. The free models, correcting what was heard, and the
   way without a model: [words](references/words.md).
4. **Choose** the takes, their order and the cutting points: [takes](references/takes.md). Show the person the chosen lines
   as text, with the length they come to, before anything is made. A change of mind costs one line now.
5. **Rough cut.** `make edit.txt cut.mp4 --preview`, still without music and pictures. Then `words cut.mp4 -o back.txt`: it
   has to give back the chosen text, no half word, nothing twice.
6. **Pictures and writing over it:** [on screen](references/on-screen.md).
7. **Sound:** [sound](references/sound.md).
8. **Look again** at the finished file, whole and moment by moment (`look OUT.mp4 --from 3 --to 5`), as somebody who sees
   it for the first time on a phone. `make` has measured it already and names what it found.
9. **The preview to the person, their yes, then `make` without `--preview`.** When a third round of remarks comes, ask what
   the video should do to whoever sees it: the single remarks no longer say it.

A video without speech (a product, a trip, food) skips 3 and 5: its lines come from the picture of step 1, and the music
gives the cuts.

## The program

`python3 .claude/skills/editing-videos/scripts/montage.py`, with Python 3.10 and ffmpeg, both free. Its first lines hold
all it understands. An edit file:

```
size = 1080x1920
font = Almarai-ExtraBold.ttf
music = bed.mp3

talk.mp4 | 12.40 | 17.82 | zoom=1.3 focus=50,35 | the words of the caption
+ shop.mp4 | 2.0 | 4.5 | at=1.2 |
+ text | 0 | 2.5 | at=0 | three mistakes
talk.mp4 | 31.06 | 33.90 | | the next sentence
```

| Wish | In the file |
|---|---|
| closer, or another part of the picture | `zoom=1.3 focus=50,35`: from the left and from the top, in percent |
| a wide video upright | it fills the frame around `focus`; `fit=blur` keeps all of it over a blurred copy |
| faster, slower | `speed=1.1` |
| a picture over the voice | a `+` line, `at` seconds into its piece. `card`: rounded, above the speaker. `box=6,16,20`: small, left, top, width |
| a sound | a `+` line with a sound file and `db=-12` |
| writing that nobody says | a `+` line with the word `text` in place of the file: a coloured strip near the top |
| captions | `captions = words` (the word being said is lit), `lines` or `none` |
| hum and hiss | `clean = yes` |

The program takes care of what goes wrong by hand: uneven frames from phones, HDR, videos filmed turned, picture and voice
in step after any number of cuts, no click and no gap at a cut, −14 LUFS, music that steps back under the voice, joined
Arabic, a file every app accepts. Another command written by hand brings these mistakes back; what is missing is added to
the program, with a test in `test_montage.py`.

## What holds for nearly every video

- **The first two seconds are the strongest there is:** the result, the question, the surprise. No greeting, no logo, no
  black: the first frame is also the picture people see before they press.
- **Plain cuts.** In the reels ghost-editor measured, 113 of 119 changes were hard cuts and the middle shot lasted 3 s.
  Two showy changes and three jumps closer are plenty for a minute.
- **One thing to read at a time**, and it stands still while it is read.
- **What the person said keeps its meaning.** Nobody is cut into saying what they did not say, and what is missing is
  filmed again, not made up.
- **It ends when it is said:** one request to the viewer, held long enough to read, then out. No black at the end.

## Beyond this program

| Wanted | Where |
|---|---|
| moving titles, logo, numbers, cards | `making-motion-graphics`: its `.webm` has a clear background and goes over the film as a `+` line |
| one of the exact looks this session has a skill for | that skill |
| following a face, green screen, a shaky picture, hiding a face or a number, two speakers, a bought voice | [programs](references/programs.md), with what each costs |
