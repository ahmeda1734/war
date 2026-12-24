// The rules as plain functions: no sockets, no clocks. `rng` returns 0..1 like Math.random.
import { FREQ, HAS_OUTSIDER, MODES, SPECIAL } from '../public/js/shared.js';

export const pick = (a, rng) => a[Math.floor(rng() * a.length)];
export function shuffle(a, rng) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
/** Picks one item; `w(item)` is its weight. */
export function weighted(a, w, rng) {
  const ws = a.map(w);
  let r = rng() * ws.reduce((s, x) => s + x, 0);
  for (let i = 0; i < a.length; i++) if ((r -= ws[i]) < 0) return a[i];
  return a[a.length - 1];
}

/**
 * Which mode this round gets. "Everybody is out" is rare: at most once in any ten rounds, and
 * less likely than the others even when it is allowed.
 */
export function pickMode({ enabled, freq, players, catSize, round, lastAllOut = -Infinity, last = null }, rng) {
  const can = SPECIAL.filter(m => enabled.includes(m) && players >= MODES[m].min
    && !(m === 'allout' && round - lastAllOut < 10)
    && !(m === 'each' && catSize < players));
  if (!can.length || rng() >= FREQ[freq].p) return 'normal';
  return weighted(can, m => (m === 'allout' ? 0.4 : 1) * (m === last ? 0.35 : 1), rng);
}

/**
 * Who asks whom: one closed chain, so everybody asks once and is asked once, and whoever just
 * answered asks next. Pairs in `avoid` (the previous round and lap) are dodged whenever the
 * number of players allows it.
 */
export function makeChain(ids, avoid, rng) {
  if (ids.length < 2) return [];
  let best = null, bestCost = Infinity;
  for (let t = 0; t < 400 && bestCost > 0; t++) {
    const o = shuffle(ids, rng);
    const chain = o.map((a, i) => [a, o[(i + 1) % o.length]]);
    const cost = chain.filter(([a, b]) => avoid.has(`${a}>${b}`)).length;
    if (cost < bestCost) { best = chain; bestCost = cost; }
  }
  return best;
}

/** Takes a player who left out of the questions still to come: X→gone→Y becomes X→Y. */
export function bridge(turns, from, gone) {
  const done = turns.slice(0, from), rest = [];
  for (const lap of new Set(turns.slice(from).map(t => t.lap))) {
    const mine = turns.slice(from).filter(t => t.lap === lap);
    const into = mine.find(t => t.b === gone), out = mine.find(t => t.a === gone);
    for (const t of mine) {
      if (t === out) continue;
      if (t !== into) rest.push(t);
      else if (out && out.b !== t.a) rest.push({ ...t, b: out.b });
    }
  }
  return [...done, ...rest];
}

/** Counts ballots. `top` holds everybody who shares first place. */
export function tally(votes) {
  const n = new Map();
  for (const to of votes.values()) n.set(to, (n.get(to) ?? 0) + 1);
  const max = Math.max(0, ...n.values());
  return { n, max, top: max ? [...n].filter(([, v]) => v === max).map(([k]) => k) : [] };
}

/** The order ballots are read out: the race stays level and the winner's last vote comes last. */
export function suspense(votes, rng) {
  const left = new Map(tally(votes).n), out = [];
  const shown = new Map([...left.keys()].map(k => [k, 0]));
  const { top } = tally(votes);
  const hold = top.length === 1 ? top[0] : null;
  if (hold) left.set(hold, left.get(hold) - 1);
  while ([...left.values()].some(v => v > 0)) {
    const open = shuffle([...left].filter(([, v]) => v > 0).map(([k]) => k), rng);
    const next = open.reduce((a, b) => (shown.get(b) < shown.get(a) ? b : a));
    out.push(next);
    left.set(next, left.get(next) - 1);
    shown.set(next, shown.get(next) + 1);
  }
  if (hold) out.push(hold);
  return out;
}

/**
 * Points for one round.
 * r: { mode, players, outsider, crazy, lawyer, votes: [Map, Map?], candidates2, accused, guessedWord, modeGuess: Map }
 * Returns Map player -> [{ k, n }].
 */
export function score(r) {
  const pts = new Map(r.players.map(p => [p, []]));
  const give = (p, k, n) => pts.get(p)?.push({ k, n });
  const right = new Set();

  if (HAS_OUTSIDER.has(r.mode)) {
    const o = r.outsider, caught = r.accused === o;
    // the vote that counts is the last one in which the outsider could be voted for
    const second = r.votes[1] && r.candidates2?.includes(o) ? r.votes[1] : null;
    for (const p of r.players) {
      if (p === o) continue;
      const to = second?.get(p) ?? r.votes[0]?.get(p);
      if (to !== o) continue;
      right.add(p);
      if (p !== r.lawyer) give(p, 'right', 1);
    }
    if (!caught) {
      give(o, 'escape', 3);
      if (r.lawyer) give(r.lawyer, 'client', 3);
    } else if (r.guessedWord) give(o, 'word', 2);
    if (r.crazy && r.accused === r.crazy) give(r.crazy, 'crazy', 4);
  }
  for (const [p, m] of r.modeGuess) {
    if (!m || p === r.crazy || p === r.lawyer) continue;
    if (m === r.mode) give(p, 'mode', 2);
    else give(p, 'nomode', -1);
  }
  return { pts, right };
}

/** Everybody tied for the best positive value, or nobody. */
export function best(players, value) {
  const max = Math.max(0, ...players.map(value));
  return max > 0 ? { ids: players.filter(p => value(p) === max).map(p => p.id), n: max } : null;
}
