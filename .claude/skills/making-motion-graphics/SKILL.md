---
name: making-motion-graphics
description: Use when a video is to be made from code, not filmed - titles, a moving logo, a chart or number, an explainer, a launch film, a looping cover, words in motion. Not for cutting filmed video (`editing-videos`) or a film in an art style (`lemo-opuscar`). Arabic - موشن جرافيك، مقدمة، شعار يتحرك، فيديو شرح.
---

# Motion graphics

Own program, own words. The recipes and numbers come from motion-graphics-skills (Charlie Hills, MIT), HyperFrames (HeyGen,
Apache 2.0) and ghost-editor (kurbaitaev, MIT), held against each other. Versions: `../adding-skills/log.md`; licences:
`../VIDEO-SKILLS-LICENSES`.

A web page that can draw any moment of itself is filmed picture by picture. The same page plays in a browser and becomes
an MP4, a GIF, or a clear layer over filmed video.

## The order of the work

1. **Ask once, then work.** What is it for and where is it shown; the one thing it should leave behind; the exact words,
   names and numbers; colours, font, logo, or a film whose look they like. A number nobody gave is an example, and the
   picture says so all the time («أرقام للمثال»).
2. **Which kind is it?** [Kinds](references/kinds.md): length, parts and trap of each.
3. **Longer than 15 s it needs a story.** [Story](references/story.md): three ideas of two lines, one recommended, the
   person picks. Then a list of shots.
4. **The look as numbers**: ground, ink, one accent, one font, sizes. They stand at the top of the page. A name that will
   make more than one film gets [its own look file](references/brand-and-prompts.md).
5. **Build** from a copy of [assets/start.html](assets/start.html): first the look, then the things in their final place,
   then how they come and go. Ready changes: [effects](references/effects.md). Speeds: [motion](references/motion.md).
6. **Look.** `film.cjs stills page.html`, then single moments in full size. Describe each as a stranger would: what do I
   see first, what do I understand? Where that is not the thing meant, the picture changes, not the description.
7. **`film.cjs check`**, then `render`, a preview to the person, their yes, the final file.

## The program

`node .claude/skills/making-motion-graphics/scripts/film.cjs` needs Playwright with Chromium, and ffmpeg: all free.

```
film.cjs stills page.html                 ten moments on one sheet
film.cjs stills page.html 2.4             one moment, full size
film.cjs check  page.html                 empty first picture, too small, too short to read, cut off, stands still, loop jumps …
film.cjs render page.html film.mp4        --sound bed.wav  --from 2 --to 5  --width 540
film.cjs render page.html name.webm       clear background: goes over filmed video with `editing-videos`
```

The page says what it is and draws a moment on demand:

```js
window.film = { width: 1080, height: 1920, seconds: 8, fps: 30, loop: true };
window.seek = t => { /* every place, size and colour out of t alone */ };
window.ready = promise;                   // only when something has to load first
```

Moments are drawn in any order and by four pages at once. So nothing may depend on the moment before: no timers, no CSS
animation, `chance(i)` from the starter instead of `Math.random()`. Fonts, pictures and libraries lie beside the page. A
canvas or three.js scene works the same way (tried): move it in `seek`, then draw it. GSAP: a paused timeline and
`timeline.seek(t)`.

## What makes it good

- **One hero, one change.** It fills 60 % of the picture or more, and becomes something else. Everything else moves half as
  far and a moment later. A thing that changes its shape says more than one that fades out for another.
- **It lands slowly and leaves quickly.** `arrive` for coming, `leave` for going (half as long), `both` for camera and
  colour, `spring` for place and size. The same curve on everything looks made by a machine.
- **What is read stands still**, for half a second and 0.3 s a word; the last line 2 s or more.
- **While it stands, something small lives**: a line fills, light passes over. Breathing, pulsing and slow creeping do not
  count; they look nervous.
- **Large.** The main word from 120 px, labels from 34 px on 1080, six words at most.
- **The first picture is the one people see before they press.** Never empty, never black, never only a logo.
- **What looks like every other one**, and stays out unless the person chose it: small things floating in the dark, glow
  and particles without a reason, purple into blue, glass cards, three cards in a row, all of it centred and fading
  upwards, grey bars instead of words, emoji, the same entrance in every scene.

## Arabic

`dir="rtl"`, and whole words move, never single letters: cut into blocks they no longer join, and `check` says so. A letter
may have its own colour in a plain `<span>`. Spacing between letters does nothing to joined letters in this browser and
breaks them in other programs: leave it out. Time runs from right to left too: the first bar, step or card stands on the
right.

- **An outline** (`-webkit-text-stroke`) shows the seams between joined letters. Fill the letters with the colour of the
  ground, `paint-order: stroke fill`, and draw the line twice as thick.
- **A box that cuts** (`overflow`, `clip-path`) needs `line-height: 1.6`, or the dots under چ and ي are gone.
- **Fonts with گ چ پ:** `../writing-iraqi-comedy/fonts/` holds Lalezar, and Tajawal with these letters added. More in
  `../editing-videos/references/on-screen.md`.

## Sound

Over 15 s a film gets music and a few exact effects, unless silence was asked for: `composing-game-music`,
`making-funny-sounds-in-code`. An effect lands one picture after its cause. A voice is best the person's own, recorded first:
`montage.py words` of `editing-videos` gives the time of every word, and the pictures land on them.

Asked for ready blocks, a site turned into a film, or by name: [HyperFrames](references/hyperframes.md).
