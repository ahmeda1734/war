---
name: baking-3d-sprites
description: Make detailed, consistent 2D or isometric game art with no artist by building three.js models in code and rendering them to sprite atlases in headless Chromium. Use for units, buildings, nature and icons in a top-down or isometric game, especially when matching a style from reference pictures. Not for general art direction (create-game-assets).
---

# Baking 3D models into sprites

Hand-drawn canvas shapes look flat. Model in three.js, photograph once at build time, ship WebP
atlases plus JSON. The game stays a light 2D game.

## Pipeline

- One Node script bundles a page with esbuild, opens it in Playwright Chromium
  (`--use-angle=swiftshader`), collects data URLs, writes files into `public/art`.
- Orthographic camera at a fixed angle. One warm sun with shadows, a hemisphere light, a weak
  cool fill. The same lights for everything gives the set one look.
- A thin dark outline and painted-on detail textures (wood, stone, cloth) add most of the charm.
- Team colour: render a second mask and tint it in the game, so one sheet serves every player.
- Animations: a function `make(anim, frame)` per unit. Draw 5 directions and mirror the other 3.
- One browser per sheet bakes in parallel (pages of one browser share a drawing thread).
- One sheet per optional unit, loaded only when it is in the match, keeps first load small.

## Learning a style from a reference picture

Name its properties (head-to-body ratio, clothing layers, palette, outline, what tool marks each
job) and build those. Never copy the reference's characters, names or art; keep the game original.

## Work loop

Keep a `preview` mode that renders a chosen list into one contact sheet. Look at it, fix, look
again; then check at real phone size in the game. Show the user a screenshot early.

Worked example: `rayat/tools/bake/`.
