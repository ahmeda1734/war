# Credits

Everything in the game is free to use, and nothing needed a paid service or an API key.

| What | From | Licence |
|---|---|---|
| Models: the ids under `MODELS` in `tools/assets.list.mjs` (recoloured and reduced) | [Poly Haven](https://polyhaven.com/models) | CC0 |
| Textures: the ids under `TEXTURES` in `tools/assets.list.mjs` | [Poly Haven](https://polyhaven.com/textures) | CC0 |
| People, gun, shells, candles, narghiles, samovars, tawli, windows, signs, portraits, carpets | made in code here (`tools/sculpt`, `src/client`) | ours |
| Fonts: Aref Ruqaa, Tajawal | [Fontsource](https://fontsource.org) | OFL 1.1 |
| three.js, Colyseus, Express | npm | MIT |
| postprocessing | npm | Zlib |
| n8ao | npm | CC0 |

## Sounds

Everything in `public/sfx` is cut and mixed from these recordings, all from OpenGameArt and all CC0 (checked on their pages),
plus tones made in the scripts themselves: `tools/sfx.py` (the table, the voices) and `tools/sound/fx.py` (the shots, the heartbeat,
the trigger, the candles, the fear under the floor).

| Recording | By | Used for |
|---|---|---|
| [The Free Firearm Sound Library](https://opengameart.org/content/the-free-firearm-sound-library) (Mossberg) | Ben Jaszczak and others | the bottom of both shots |
| [Shotgun Reload Sound Effects](https://opengameart.org/content/shotgun-reload-sound-effects) | zer0_sol | shells going in, the pump |
| [Gun Reload Sounds](https://opengameart.org/content/gun-reload-sounds) | SpringySpringo | the empty click |
| [2 Gun Reloads](https://opengameart.org/content/2-gun-reloads) | StarNinjas | handling the gun |
| [Glass Break](https://opengameart.org/content/glass-break) | Till Behrend (TinyWorlds) | things that break |
| [80 CC0 RPG SFX](https://opengameart.org/content/80-cc0-rpg-sfx), [75 CC0 breaking, falling and hit SFX](https://opengameart.org/content/75-cc0-breaking-falling-hit-sfx) | rubberduck | things on the table, the trigger, and in the shots: something that roars, glass, stones, iron |

## Music

Everything in `public/music` was written for this game and is made by `tools/sound/score.py`. Nothing in it is taken from another
game's music.

| What is heard | From | Licence |
|---|---|---|
| the heart, drum, bass, whispers, the floor | made in the script | ours |
| ticking, iron, tea glasses | the rubberduck recordings above | CC0 |
| the singers, the fiddle on the old radio, the music box that runs down | [MuseScore_General](https://packages.debian.org/musescore-general-soundfont) soundfont by S. Christian Collins, after Fluid (R3) by Frank Wen | MIT |
