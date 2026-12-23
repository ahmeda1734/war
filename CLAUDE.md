For any game-development task, load the `router` skill first and follow the skill it points to.

## Layout

One folder per game (`rayat/` is the game Rayat). Read the `CLAUDE.md` inside a game's folder before
changing it, and run its commands from that folder. Skills live in `.claude/skills` at the root.

Each game has its own service in `render.yaml` with `rootDir` set to its folder. A push to `main`
that changes a game restarts its server and ends matches in progress, so ask before pushing.
