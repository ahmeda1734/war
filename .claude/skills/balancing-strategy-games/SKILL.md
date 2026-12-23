---
name: balancing-strategy-games
description: Find and fix overpowered units, factions, cards or strategies by running hundreds of headless computer-vs-computer matches and reading win rates. Use for RTS, tower defense, deckbuilder or any competitive game where "something is too strong", or before shipping one.
---

# Balancing with a bench

Guessing balance fails. Play the game against itself and measure.

## Needs

- The rules run without graphics, seeded and deterministic (pure functions, fixed ticks).
  Design this from day one; it also enables lockstep multiplayer and replays.
- A computer player that can use every system being measured.

## Modes worth writing

| Mode | Question |
|---|---|
| factions | each pair, both seat orders, many seeds |
| styles | does one army style or opening win? |
| upgrades / cards | one side gets X free: how much is it worth? |
| units | equal cost army against army |
| seats | same setup both sides: is the map or turn order unfair? |

Also record match length (median, 10-90%), how often each win condition ends games, and draws.

## Method

1. Always play each matchup twice with sides swapped.
2. Run shards in parallel (one process per core), one JSON line per match.
3. Report win % with its error: about `100*sqrt(0.25/n)` points. 160 games is ±4, so do not
   chase a 3 point difference. Aim for every faction in 44-56%.
4. Let an environment variable override numbers (`TUNE='{"sword":{"atk":8}}'`) so you can try
   values without editing files.
5. Change one thing, small steps, run again. Re-run everything after the last change.
6. A measure of the computer player is not a measure of people. A scripted "beginner" player
   helps check that the easy level is beatable.

Report to the user: before and after numbers, how many matches, and what is still weak.

Worked example: `rayat/test/balance.ts`.
