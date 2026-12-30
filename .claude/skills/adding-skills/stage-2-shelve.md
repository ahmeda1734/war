# Stage 2: a place on the shelf

For skills that passed stage 1. The page ([router](../router/SKILL.md)) is what every session reads, so a skill is found
through its line there or not at all.

## 1. Their order first

A library often comes sorted: folders (in brackets in what `look` prints), headings of its README, categories in
`.claude-plugin/marketplace.json`. Write down next to each other: their category, our section.

- Theirs says it better, or splits finer: take it over, also for ours that stand there already.
- Three or more skills without a home here: a new section, named in the person's words.
- One or two: the nearest section, or «Smart solutions for every project».

Without an order of their own, sort by the question «at which step of the work is it opened?».

## 2. The folder

- `.claude/skills/<name>/SKILL.md`, exactly one level deep, or it is not found. Lowercase and hyphens, the same as `name:`.
- The name is taken? Then two do one job: stage 3.
- Only what the skill uses: no gallery, no tests of its maker, no packages.
- Its licence file comes along, and the first lines say: from where, which version, which licence, what we changed.
  The repository is public, so without a licence that allows it the text stays outside.
- Take out `allowed-tools` (it would run commands without asking) and commands that run while the page opens.

## 3. The description

It decides whether the skill is opened. «Use when …» with the situations in the person's words, then «Not for …» with the
name of the neighbour. Up to about 300 letters. Steps do not belong in it: a session that knows the steps from there does
not open the page. Arabic words at the end when the person would say them.

## 4. The places where it is written down

1. **The page**, in its section, once:
   `` - **Style** · عربي: `name` 0.0. What it holds, style by style ``
   The number is its price in thousands of tokens; `tidy --fix` writes it. Skills of an engine stand in the table of
   `router/references/` instead.
2. **[README.md](../README.md)**, the page for people: a link with Arabic words, same section.
3. **`.claude/settings.json`**: `"name": "name-only"` under `skillOverrides`. Its description then costs a session nothing
   until it is wanted; the page has the words. Left out for our own work and for what every project needs.
4. **[log.md](log.md)**: a row.

## 5. «Read at the start»

The first section of the page holds the few that are worth reading before the work: they put it in order or raise its
quality, whatever the subject. Hold the new one against those that stand there. A better one takes the place of a weaker
one, which moves to the section of its subject. Eight at most: long, nobody reads it.

## 6. In order?

`library.py tidy` finds a skill without a place, a wrong price, a dead link, a missing row, a page grown too long. When the
page is too long, the section used least moves to `router/references/`, and one line stays that says when to open it.
