The skills library (المكتبة) lives in its own repository, https://github.com/ahmeda1734/skills (public). Before any task here,
game or not, clone it beside this repository (`git clone --depth 1 https://github.com/ahmeda1734/skills ../skills`, or pull if
it is there already), read its `CLAUDE.md` and `.claude/skills/router/SKILL.md`, and open only what the present step needs.
Its rules hold here too. New skills go into that repository, never into this one.

# This repository: one folder per game

The owner writes in Iraqi Arabic: reply in Arabic.

```
render.yaml       one Render Blueprint, one service per game
rayat/            the game Rayat, finished and live: https://rayat-3u6y.onrender.com
<new-game>/       each new game gets its own folder
```

## Starting a new game

1. Ask for the idea, number of players, 2D or 3D, phone or computer, and reference pictures.
   Show a plan in stages before building.
2. Keep everything inside a new folder named after the game, with its own `CLAUDE.md`,
   `README.md`, `package.json` and tests. Do not change `rayat/` or other games.
3. `router` names the skill for each step. Begin with its section «Read at the start».
4. Work on a branch. Ask before pushing to `main`.

## Putting it online (Render, free plan)

- Add a new service to the root `render.yaml` without touching the existing `rayat` service:
  `rootDir: <new-game>`, `plan: free`, and `buildFilter.paths: [<new-game>/**]`
  (filter paths are written from the repository root).
- With the Render connector: after the push, `plan_blueprint` on the existing Blueprint, check
  that the plan only adds the new service, show it, then `approve_blueprint`.
- To test the live link, the new `onrender.com` host may need allowing in the environment.
- The free hours and bandwidth are shared by all games on the account.

A push to `main` that changes a game restarts its server and ends matches being played.
