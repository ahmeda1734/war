---
name: drawing-playful-cartoon-games
description: The playful look for 2D web and party games, drawn in code without an artist - silly cartoon faces every player builds, moods, slippers, tomatoes and roses that players throw at each other and that leave marks (black eye, dirty glasses, hat flying off), sweet-like buttons, bright flat colours on cream. Use when a game should look funny, cheerful or teasing, when players need faces or avatars, when a throw or a hit is boring, or when a screen looks like an app instead of a game. Not for 3D (building-believable-3d-in-code), detailed sprites (baking-3d-sprites) or the words (writing-iraqi-comedy). Arabic - تصميم مضحك ويتشاقى، وجوه كارتونية، شمر نعال وطماطة، وتأثيرات الضربة.
---

# Playful cartoon games

The joke is what stays on the face afterwards. A slipper that hits and vanishes is boring; a slipper
that sits on your head for the rest of the round makes the table laugh each time they look at you.

## Start here

`demo.html` shows everything working (how to open it is in its first lines; `?sheet` shows all parts).
Copy what you need from `scripts/` into the game:

| File | What |
|---|---|
| `faces.js` | a face is four digits (colour, eyes, mouth, top); `draw(code, mood, hat, marks)` gives SVG |
| `hurt.js` | `strike(face, marks, what)` says what a throw does; `wash(marks)` between rounds |
| `throw.js` | the flight, the hit, parts falling off, juice, the caption; its first lines explain the wiring |
| `hits.js` | one Iraqi line per kind of hit |
| `playful.css` | colours, buttons, chips, and the classes `throw.js` needs |

Fonts with گ چ پ are in `writing-iraqi-comedy/fonts`, matching sounds in `making-funny-sounds-in-code`.

## The look

- Cream page, dark ink, five sweets of colours. Flat shapes with a darker belly underneath; no outline,
  gradient or soft grey shadow. Buttons are big and round and squash under the thumb.
- One heavy round font for what is read across the sofa, one plain font for the rest.
- A mascot made from the subject of the game: signal bars for a game about being cut off, with one bar
  whose plug is out. It is the logo, the loading screen, the counter and the confetti.
- Two of our games must not look like twins: new mascot, new colours, new parts in `faces.js`.
- Faces: huge eyes looking somewhere, one odd thing each (one tooth, one eyebrow, a towel on the head).
  A mood changes eyes and mouth and keeps what makes the person that person. Judge the whole sheet at
  the smallest size in the game (about 40 px).

New eyes, mouth, top or colour: add it at the **end** of its list in `faces.js` (saved faces keep their digits; the
17th is `g`). A top is `[behind the head, in front]`. A hat that can fly off also needs what is under it
(`UNDER`), its number in `HATS` (`hurt.js`) and its name in `HAT` (`hits.js`); glasses, moustaches and teeth
have such sets in `hurt.js` too.

## A hit worth laughing at

1. It leaves the hand of the one who threw it, turns twice in the air, and lands in .56 s, on the spot it will change.
2. The face squashes away from the blow; sound, cry and caption come together. The caption says what
   happened to this very face («طار الطربوش!»), not "hit".
3. Something changes and stays. The order goes up: hat off, slipper on the head, black eye, swollen nose,
   moustache crooked and then gone, glasses crooked and then gone. The pile of slippers falls at the end.
4. Now and then (8 %) somebody ducks and it hits a neighbour. Surprise beats strength.
5. A rose heals the last mark, so there is a kind move too. A new round starts clean.
6. Whoever is hit sees their own face big for 2 s, with the name of the one who did it. Never during a
   count or a reveal, and with a rest between two of them.

Clothes, faith and origin are not the joke: headscarf, shmagh and hair never come off, and no moustache
lands under a headscarf. New parts keep that rule (`HATS` in `hurt.js`, `odd` in `faces.js`).

## With several phones

The server runs `strike`, keeps the marks and sends one small message to everybody, so all phones and a
reloaded one show the same black eye. Let a phone throw about 6 at once, then 1.4 a second.

## Traps

- A new state from the server can arrive while the slipper is still flying: draw the old marks while
  `flying(id)` is true, or the eye turns black too early.
- The same SVG twice on a page needs different ids for its clip paths; `draw` takes care of that.
- "Reduce motion" means transitions off, not very short: a short one lets scripts measure the old size and
  long names run off the screen. Without motion the marks and captions still tell the joke.
- Look at 320×568, 390×844, a phone on its side and the largest crowd, in the middle of a storm of
  throws. Afterwards nothing may be left in the layer.

Worked example: `alfasil/`, live at https://alfasil-3u6y.onrender.com.
