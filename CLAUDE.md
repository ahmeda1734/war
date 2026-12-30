For any game-development task, load the `router` skill first and follow the skill it points to.

For a Windows desktop program (exe, PowerShell, WinForms), load the `windows-programs` skill first: it has one folder per subject, and its table says which one to open.

# This repository: one folder per game

The owner writes in Iraqi Arabic: reply in Arabic.

```
.claude/skills/   all game skills, and windows-programs for Windows (keep at the root)
render.yaml       one Render Blueprint, one service per game
rayat/            the game Rayat, finished and live: https://rayat-3u6y.onrender.com
<new-game>/       each new game gets its own folder
```

## Starting a new game

1. Ask for the idea, number of players, 2D or 3D, phone or computer, and reference pictures.
   Show a plan in stages before building.
2. Keep everything inside a new folder named after the game, with its own `CLAUDE.md`,
   `README.md`, `package.json` and tests. Do not change `rayat/` or other games.
3. Useful skills besides what `router` picks: `composing-game-music`,
   `balancing-strategy-games`, `baking-3d-sprites`, `deploying-web-games-render`,
   `composing-heartbeat-tension-music`, `building-believable-3d-in-code`, `shipping-3d-games-by-link`.
   For funny games with friends: `building-party-games-for-phones`, `drawing-playful-cartoon-games`,
   `writing-iraqi-comedy`, `making-funny-sounds-in-code`.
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
