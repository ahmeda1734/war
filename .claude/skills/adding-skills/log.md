# The log: what came, from where, and what stayed outside

`library.py look` reads the tables and prints the rows that name a skill or the repository it comes from. New rows go to the
top of their table. A skill that leaves the library keeps a row in the second table.

## In the library

| Source | Licence | Version here | Changed by us | Skills |
|---|---|---|---|---|
| Own work, out of our games and programs | ours | grows with each project | – | `adding-skills`, `baking-3d-sprites`, `balancing-strategy-games`, `building-believable-3d-in-code`, `building-party-games-for-phones`, `composing-game-music`, `composing-heartbeat-tension-music`, `deploying-web-games-render`, `drawing-playful-cartoon-games`, `making-funny-sounds-in-code`, `shipping-3d-games-by-link`, `windows-programs`, `writing-iraqi-comedy` |
| [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) | Apache 2.0, `GAMEDEV-SKILLS-LICENSE` | cee2f34, 2026-12-30 | only `router`: its page is now our library page, the parts about engines went to `router/references/engines.md` | `ai-behavior-trees-utility-ai`, `audio-design`, `bevy-ecs`, `camera-systems`, `card-game`, `create-game-assets`, `defold-core`, `dialogue-systems`, `ebitengine-game`, `fps-shooter`, `game-ai`, `game-docs`, `game-feel`, `game-jam`, `game-loop`, `game-ui-ux`, `game-visuals`, `godot-2d-movement`, `godot-3d-essentials`, `godot-animation`, `godot-audio`, `godot-csharp`, `godot-export`, `godot-gdscript`, `godot-gdscript-headless-testing`, `godot-multiplayer`, `godot-nodes-scenes`, `godot-physics`, `godot-resources`, `godot-shaders`, `godot-signals-groups`, `godot-tilemap`, `godot-ui-control`, `input-systems`, `itch-publish`, `level-design`, `love2d-core`, `performance-optimization`, `phaser-arcade-physics`, `phaser-core`, `physics-tuning`, `pixijs-rendering`, `platformer`, `procedural-gen`, `prototype-fast`, `puzzle`, `pygame-core`, `roblox-characters`, `roblox-datastores`, `roblox-luau`, `roblox-networking`, `roblox-physics`, `roblox-simulator-economy`, `roblox-studio-workflow`, `roblox-ui`, `roguelike`, `router`, `rpg`, `save-systems`, `shader-programming`, `steam-publish`, `survival-crafting`, `threejs-gltf-loading`, `threejs-materials-lighting`, `threejs-scene-setup`, `tower-defense`, `unity-animation`, `unity-build-pipeline`, `unity-build-size`, `unity-csharp-scripting`, `unity-input-system`, `unity-navmesh`, `unity-physics`, `unity-scriptableobjects`, `unity-tilemap-2d`, `unreal-behavior-trees`, `unreal-blueprints`, `unreal-cpp-gameplay`, `unreal-enhanced-input`, `unreal-niagara`, `unreal-packaging`, `visual-novel`, `web-game-playtest` |
| [obra/superpowers](https://github.com/obra/superpowers) | MIT | 7.1.0, 522986d, 2026-12-11 | names of the other skills; `brainstorming` asks less and has no browser part | `brainstorming`, `dispatching-parallel-agents`, `systematic-debugging`, `test-driven-development` |
| [joe-bell/skills](https://github.com/joe-bell/skills) | MIT | 2026-12-28.1, 24c71f5 | without its tests | `apple-web-app` |
| [anthropics/skills](https://github.com/anthropics/skills) | Apache 2.0 | 719bc4d, 2026-12-22 | – | `frontend-design` |
| [pantheon-org/tekhne](https://github.com/pantheon-org/tekhne) | MIT | c8416e9, still the newest for it on 2026-12-30 | no `allowed-tools`, two examples corrected | `colyseus-multiplayer` |
| [patch-gg/pixelfx](https://github.com/patch-gg/pixelfx) | MIT | 5294518, 2026-11-12 | –. Its section 5 offers to publish the game on its maker's site and installs a program for that: nothing for us without the person's yes | `pixelfx` |
| [lemomo-ai/lemo-opuscar](https://github.com/lemomo-ai/lemo-opuscar) | code MIT, texts CC BY-NC 4.0 (free, not for sale); films made with it are ours | 439b98a, 2026-11-26 | –. At each use it fetches the newest library of its maker and follows it. The one of 439b98a was looked through: nothing harmful. To stay with that one, clone it at this commit and name the folder in `LEMO_OPUSCAR_HOME`. Its styles marked ✦ want an image generator of the person's own, which can cost money | `lemo-opuscar` |

## Outside

| What | When | Why |
|---|---|---|
| `verification-before-completion` (obra/superpowers) | 2026-12-30 | 800 tokens that say «run it before you say it works», which a current Claude is told already |
| [obra/superpowers](https://github.com/obra/superpowers), the other ten | 2026-12-30 | a way of working for teams of programmers: plans in files, separate worktrees, a helper for each step. Heavy for the projects here |
| [obra/superpowers-skills](https://github.com/obra/superpowers-skills) | 2026-12-30 | the forerunner of obra/superpowers, untouched since 2025-10-14. We hold the newer texts |
| `webapp-testing` (anthropics, ComposioHQ) | 2026-12-30 | `web-game-playtest` has the job and asks for more: a before and an after, a small laptop, a phone held both ways |
| `file-organizer` (ComposioHQ) | 2026-12-30 | general advice without one exact thing, and no licence. Files on a PC: `windows-programs` |
| [ComposioHQ/awesome-claude-skills](https://github.com/ComposioHQ/awesome-claude-skills), 864 skills | 2026-12-30 | 758 are one template under many names. They and 74 others need an outside server with an account. The last 32 were only looked over: fetch one on the day it is wanted |
| [anthropics/skills](https://github.com/anthropics/skills), the others | 2026-12-30 | only looked over. Those for Word, Excel, PowerPoint and PDF come with Claude where they are needed |

## Looks over the whole library

| When | What came of it |
|---|---|
| 2026-12-30 | Nothing outdated. `look` says `stop` at two of ours: `adding-skills`, which quotes the signs it searches for, and `pixelfx`, for the advertisement in its section 5, left as it is. All 92 from outside compared with their sources: 33 of the game skills had small corrections from the last three days, read line by line and taken over. No two have the same job: the nearest pairs are a technique and the interface of one engine, and each sends the reader to the other |
