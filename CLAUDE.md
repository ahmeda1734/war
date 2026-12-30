For any task here, game or not, load the `router` skill first: the library of all skills on one page.
Open only what the present step needs.

A Windows desktop program (exe, PowerShell, WinForms) goes straight to the `windows-programs` skill: it has one folder per
subject, and its table says which one to open.

New skills, wherever they come from, enter only through the `adding-skills` skill. Once through its three stages they go to
`main` without asking (the owner's word); that covers the skills library, not the games.

# This repository: one folder per game

The owner writes in Iraqi Arabic: reply in Arabic.

```
.claude/skills/   all skills (keep at the root); README.md there is the same library for people, no need to read it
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
