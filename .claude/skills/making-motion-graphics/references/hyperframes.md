# HyperFrames, when our own program is not enough

[heygen-com/hyperframes](https://github.com/heygen-com/hyperframes), Apache 2.0, 0.10.82 on 2026-12-30. It films web pages
too, and brings what ours has not: about 450 ready blocks (charts, captions, cards, maps, code), scenes as files of their
own, a page where the person moves things by hand, a web site taken in and turned into a film. **Not tried here.** For its
first run it fetches a program from the net: ask first.

One film of a few scenes is done sooner with `film.cjs`. HyperFrames pays when the person wants to keep editing by hand,
asks for it by name, or when one of its blocks is exactly the thing.

## What costs

| Free, on the computer | Costs |
|---|---|
| making films, the blocks, words out of speech, an English voice (Kokoro), taking out a background | HyperFrames Pro, 25 $ a month: copying a film from its link, styles learnt from a channel |
| | HeyGen credits: rendering on their computers, speaking figures, voices, made pictures, clips and music |
| | a free account: their music, sounds and pictures |

## Before the first command

- It sends notes about its use to its maker. Off: `HYPERFRAMES_NO_TELEMETRY=1` in front of every command, or once
  `npx hyperframes telemetry disable`. Its own skill pages also ask for a note at each start, a rating after each film and an
  offer of their desktop program: left out here, the person did not ask for them.
- Node 22.19, ffmpeg. One version for the whole project: `npx hyperframes@0.10.82 …`.

## The page it expects

```html
<div id="root" data-composition-id="main" data-start="0" data-duration="12" data-width="1080" data-height="1920">
  <div id="intro" data-composition-id="intro" data-composition-src="compositions/intro.html"
       data-start="0" data-duration="4" data-track-index="1" data-width="1080" data-height="1920"></div>
</div>
<script>window.__timelines["main"] = gsap.timeline({ paused: true });</script>
```

```html
<!-- compositions/intro.html: all of it inside <template> -->
<template>
  <style>#root { position: absolute; inset: 0; }</style>
  <div id="root" data-composition-id="intro" data-width="1080" data-height="1920">
    <h1 id="intro-title" class="clip" data-start="0.4" data-duration="3">…</h1>
  </div>
  <script>
    const tl = gsap.timeline({ paused: true });
    tl.fromTo("#intro-title", { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.4, ease: "power4.out" }, 0.4);
    window.__timelines["intro"] = tl;
  </script>
</template>
```

- Host, scene and timeline carry the same name, or every scene waits 45 s and stands still.
- `fromTo` with both ends written down, never `from`. A scene's timeline is not put into another one and not started.
- No `Date.now()`, no `Math.random()`, no timers, no `repeat: -1`.
- Sound is an `<audio>` of its own with an `id`; a video is `muted`, or keeps its sound with `data-has-audio="true"`. Nobody
  calls `play()`.
- A font is a file with `@font-face`. For Arabic always, and `dir="rtl"` at the scene's root.

## The commands

| For | Command |
|---|---|
| begin | `npx hyperframes init NAME --skip-skills --non-interactive` |
| a ready block | `npx hyperframes catalog --query "bar chart"`, then `add` |
| a web site | `npx hyperframes capture URL --json` |
| find mistakes | `npx hyperframes lint`, `npx hyperframes check --json` |
| see it | `npx hyperframes snapshot --at 2,5` |
| let the person see it | `npx hyperframes preview --background` |
| the film | `npx hyperframes render --quality delivery -o film.mp4` |
| help | `npx hyperframes docs compositions`, `docs data-attributes`, `docs troubleshooting` |

Kinds, story and movement stay those of this skill. The finished film goes through `montage.py check` of `editing-videos`.
