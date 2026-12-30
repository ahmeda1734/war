# Kinds

From motion-graphics-skills (MIT) and HyperFrames (Apache 2.0), in our own words. Times are seconds. «Look at» are the
moments to check with `film.cjs stills page.html …`.

## Short ones, without a story

| Kind | Length | Parts | Look at | Trap |
|---|---|---|---|---|
| **One effect** out of [effects](effects.md) | 8, a loop | change to 2.2, stands to 6.6, back by 8 | 0, 1, 2.2, 4.4, 6.6, 7.9 | the return is forgotten and the loop jumps |
| **Looping cover** for a mail, a page, a list | 9, 896x640, GIF | one thing moves, the rest is a still | 0, the middle, the last | the first picture is the one shown when nothing plays: begin the loop at the finished state |
| **A number to be proud of** | 12 | dots drift 0–2, gather 2–6.5, a line 6.5–7.5, the label 7.5–8.5, stands to 10.5, back | 0, 4, 7.5, 9.5, 12 | a rounded or wished number. Only the true one, with its source |
| **Chart** | 8 | grows 0–2, stands 4, back | 0, 1, 2, 4, 7 | title, labels and axis move with it: they stand from the start. Values are never rounded or guessed |
| **Name and logo** | 2–4 | builds itself out of one thing that belongs to it, then stands | 0, the middle, the end | glow, turning, a flash. Weight once, then still |
| **Name of a speaker**, over film | 2–4, `.webm` | opens 0.4, stands, closes 0.3 | over a real picture of the film | lies on the face or the captions; lower third, see the room for the app in `editing-videos` |
| **Words in motion** | 6–15 | 3–7 words a scene, each held at least one beat | each scene | moves while it is read |
| **A small promotion** | 15 | hook 0–3, three proofs with 3–5 words 3–11, name and request 11–15 standing | 0, 2, 5, 8, 11, 14 | five messages instead of one |

A GIF of a flat picture: 20 pictures a second, up to 2.5 MB, `--dither` only for photos. Some places turn a GIF into a still
when it is uploaded: ask for a look at the place itself.

**The dots of the number.** Draw the number once on a hidden canvas, take the filled pixels, spread 2,700 dots over them in
even steps and 500 around, each with `chance(i)` for its start and its delay. Tried with ٢٥٠٬٠٠٠: sharp and looping. The
Arabic zero is a dot itself; from five zeros on, words read better («ربع مليون»).

## Films with a story: 20 seconds and more

First [story](story.md), then the frame for the kind.

**Launch of a product or an app** (30–60 s). Hook 0–4; the trouble or the proof 4–9; the product doing one real task 9–22;
how 22–32; one number with its source 32–38; name and request 38–45, standing 3 s. Real screens, never drawn from memory:
show the whole screen, lift the part out 1.6–2 times, put it back. No two parts built alike. Make the first 10 s in two or
three looks and let the person choose before the rest is made. No price, date, «last places» or praise that nobody gave.

**Explainer** (30–90 s). Begins with a person or a place and one question, not with a definition. One drawing that grows
through the whole film, labels on the part itself, one worked example. Up to 19 spoken words a scene; what is said appears
when it is said. The last sentence has five words or fewer.

**Explainer in paper and photos, like a magazine** (30–60 s). One «why» question; a file of facts with sources first; 8–14
shots of one sentence; 24 pictures a second where things move only every second picture, in steps; the first surprise within
5 s. It says «looks like», not «is», and «one reason», not «the reason».

**Music video, words on a beat.** The parts of the song are chapters; the refrain comes back to the same picture, larger.
Cut on the beat, change the layout on the bar. A beat lasts 60 ÷ BPM seconds; a move that must land on it starts 0.04–0.19 s
earlier.

**Title in 3D** (8–15 s, three.js: `threejs-scene-setup`). One slow drive, signs as textures, warm light from one side and
cool from behind, a shadow where things touch the ground, roughness from 0.45. The title in the last third, on a dark
place. It lives on its sound.

**A figure that acts.** Before each move a small one the other way, then the squash, the face, the settling. The head leads
and the arms follow; never both arms, both eyes or a whole crowd at once. Lines that tremble change 12 times a second, with
`chance(i)`.
