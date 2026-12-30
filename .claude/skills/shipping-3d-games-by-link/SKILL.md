---
name: shipping-3d-games-by-link
description: Make a 3D browser game run smoothly on phones and be played with friends through a link - no stutter at the first shot, no freeze when the phone is turned, buttons that always react, secrets that stay on the server, rejoining after a lost line, balance for 2 to 6 players, and a film of the game that opens on an iPhone. Use when a web game stutters, freezes or stays on loading on a phone, or when building a turn-based or table game for friends. Not for native engines (performance-optimization) or the hosting itself (deploying-web-games-render). Arabic - خفة اللعبة على التلفون واللعب ويه الأصدقاء برابط.
---

# 3D games by link, on phones

Measure before blaming the phone: slow the processor six times (CDP
`Emulation.setCPUThrottlingRate`) and count draws, triangles and late shaders.

## No stutter

- Behind the loading screen: show everything hidden once, in every light, and wait for the textures;
  fetch and decode all sounds at once. A shader made at the first shot is a freeze.
- Keep the number of lights constant and one unseen wearer of each material: a shader dies with its
  last wearer.
- Melt things that stand still into few meshes: `scripts/fuse.ts` (1100 draws became 219).
- The picture must stay the same (compare before and after). Do not lower lines or colours for old
  phones unless the owner agrees.

## Turning the phone, losing the picture

- Turning passes three or four sizes. Keep the old picture stretched (`object-fit: cover`), wait
  250 ms, then make the new size once. Measure the element, not `innerWidth`. Draw nothing upright.
- On `webglcontextlost` reload once and sit the player down in the same chair.
- Buttons stand still, are never covered, and wrap no moving transform. Remove old captions.
- On an iPhone a page has no full-screen button; added to the Home Screen it fills the screen (`apple-web-app`). Send a
  link or an mp4: a big HTML file does not open there.

## Friends by link

- Rules in one pure module with a seed. The same host runs online and against the computer.
- `viewFor(player)` and `eventsFor(player)`: a secret never leaves the server, and nothing on the
  screen or in the music may hint at it.
- Every event has its time (`pace`); the server waits for it, a late client plays faster.
- A key in the browser owns the chair: it comes back after a lost line; bots play for whoever is
  away. A version number tells old open pages to reload.
- Explain every item in plain words on a card; the friends have never seen the original game.
- Balance: thousands of bot matches for 2, 3, 4 and 6 players; look at wins of whoever starts and at
  items per number of players (balancing-strategy-games).

## Before each release

Bots that tap like a finger play solo and online, one leaves and rejoins, then the same on the live
link. Look whether somebody is playing first: a new version ends open matches. Say what was not
tried (a real phone, your ears). Every complaint of the owner becomes a check that runs from then on.

A film: step the game picture by picture, screenshots into ffmpeg, sound rendered offline, 25 a
second, H.264 with `+faststart`.

Worked example: `khartusha/src/shared/{host,pace,protocol}.ts`, `khartusha/tools/{warm,turn,playtest,rejoin,live,film}.mjs`.
(If `khartusha/` is not in this copy, it is on the branch `claude/khartusha` of this repository.)
