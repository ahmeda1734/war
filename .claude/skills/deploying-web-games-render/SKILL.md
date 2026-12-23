---
name: deploying-web-games-render
description: Put a Node web or multiplayer game online on Render's free plan and verify the live link with real browsers. Use when the user wants a shareable link, asks about Render limits or disconnects, or wants several games behind one page.
---

# Deploying a game to Render

## Before

- One Node server serves the client and the WebSocket on `process.env.PORT`, with `/health`.
- `render.yaml` at the repository root: `plan: free`, `healthCheckPath: /health`,
  `buildCommand: npm ci --include=dev && npm run build`, and a `buildFilter` ignoring docs and
  tests so they do not restart the server mid-match.
- Run that build from a clean clone first.

## Deploy

Deploying and merging into the deploy branch need the user's yes. With the Render connector:
list workspaces and services, `create_blueprint` from the repo and branch, show the plan,
`approve_blueprint`, then `list_deploys` until live. Without it, give the dashboard steps
(New, Blueprint, Connect, Deploy).

## Verify the live link

If the host is blocked, ask to allow it for the environment. Then: `/health` and a few asset
URLs return 200; several headless browsers create and join a room, start, compare state
checksums, drop one player; check logs, memory and CPU with the Render tools.

## Free plan facts (checked 2026-12; recheck, they change)

- Sleeps after 15 minutes without traffic; waking takes about a minute.
- 750 instance hours and 5 GB outbound bandwidth a month, shared across the account.
- 512 MB RAM. Without a payment card, going over suspends services instead of billing.
- Every push to the deploy branch restarts the server and ends matches in progress.

## Disconnects

First check deploys and logs for restarts. Otherwise the usual causes are a phone browser
sent to the background or a weak network: rejoin with the same key and let a bot cover.

## Several games

Each game is its own service and link. For one link, add a Static Site page (never sleeps) with
a card per game, so updating one game does not restart the others.
