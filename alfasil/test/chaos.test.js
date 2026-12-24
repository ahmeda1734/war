// A room full of people who press everything, leave, fall asleep and come back at the worst moment.
import assert from 'node:assert/strict';
import test from 'node:test';
import { HAS_OUTSIDER, SPECIAL } from '../public/js/shared.js';
import { NAMES, dice, room, secretWords } from './helpers.js';

const HIDDEN = new Set(['card', 'ask', 'free', 'vote', 'count', 'reveal']);

/** What must hold after every single press. */
function check(g, seed) {
  const at = `seed ${seed}, ${g.phase}`, r = g.round;
  assert.ok(!g.list.length || g.who(g.host), `a room with people has a host (${at})`);
  for (const p of g.list) {
    const { card, ...rest } = g.view(p.id), text = JSON.stringify(rest);
    assert.doesNotMatch(text + JSON.stringify(card ?? {}), /undefined|NaN/, at);
    if (!r || !HIDDEN.has(g.phase)) continue;
    for (const w of secretWords(r)) {
      assert.ok(!w || !text.includes(`"${w}"`), `«${w}» lies open (${at})`);
      if (card?.word !== w) assert.ok(!JSON.stringify(card ?? {}).includes(`"${w}"`), `${p.name} can read «${w}» (${at})`);
    }
    if (p.id === r.outsider || r.mode === 'allout') assert.ok(!card || (card.out && Object.keys(card).length === 1), `the outsider's card holds nothing else (${at})`);
    else assert.equal(card?.role, card ? { [r.crazy]: 'crazy', [r.lawyer]: 'lawyer' }[p.id] : undefined, at);
    if (g.phase !== 'reveal') assert.ok(!text.includes('"mode"'), `the mode is still a secret (${at})`);
    if (!r.in.includes(p.id)) assert.equal(card, undefined, `somebody waiting has no card (${at})`);
  }
  if (r && HIDDEN.has(g.phase)) assert.equal(HAS_OUTSIDER.has(r.mode), !!r.outsider, at);
}

function party(seed, steps = 900) {
  const rng = dice(seed * 101), n = 2 + (seed % 11), any = a => a[Math.floor(rng() * a.length)];
  const R = room(n, { seed, set: { freq: 'high', laps: 1 + (seed % 2), free: [0, 60, 120][seed % 3], target: [5, 10, 15][seed % 3] } });
  const { g, clock } = R;
  let extra = 0, rounds = 0, ends = 0, was = '';
  const errors = new Set();
  const press = f => { try { f(); } catch (e) { if (e.constructor.name !== 'Oops') throw e; errors.add(e.message); } };
  for (let i = 0; i < steps; i++) {
    const ids = g.list.map(p => p.id), id = any(ids) ?? 'p1', other = any(ids), x = rng(), r = g.round;
    if (x < 0.012) press(() => g.disconnect(id));
    else if (x < 0.05) press(() => g.connect(id));
    else if (x < 0.058) press(() => g.leave(id));
    else if (x < 0.063) press(() => g.kick(id, other));
    else if (x < 0.068) press(() => g.makeHost(id, other));
    else if (x < 0.074) press(() => g.skip(id));
    else if (x < 0.076) press(() => g.end(id));
    else if (x < 0.078) press(() => g.lobby(id));
    else if (x < 0.1) press(() => g.join({ id: `x${++extra}`, name: any(NAMES), face: any(['0000', '1532', '465c']), g: any(['m', 'f']) }));
    else if (x < 0.11) press(() => g.profile(id, { name: any(NAMES), face: '1234', g: 'f' }));
    else if (x < 0.12) press(() => g.settings(id, { modes: SPECIAL.filter(() => rng() < 0.7), laps: any([1, 2, 7]), cats: any([['food'], ['home', 'jobs'], []]) }));
    else if (x < 0.13) press(() => g.otherDare(id));
    else if (x < 0.2) press(() => g.toss(id, { to: other, what: any(['slipper', 'tomato', 'rose', 'bomb']) }));
    else if (g.phase === 'lobby' || g.phase === 'over') press(() => (rng() < 0.5 ? g.start(g.host) : g.again(g.host)));
    else if (g.phase === 'card') press(() => g.ready(id));
    else if (g.phase === 'ask') press(() => g.next(rng() < 0.6 ? r.turns[r.turn].a : id, r.turn));
    else if (g.phase === 'vote') press(() => g.vote(id, { to: any(r.cand), mode: any([...SPECIAL, null, 'x']) }));
    else if (g.phase === 'guess') press(() => g.guess(rng() < 0.4 ? r.outsider : id, Math.floor(rng() * 7)));
    else if (g.phase === 'score') press(() => g.nextRound(g.host));
    if (!g.players.size) return { rounds, ends }; // the last one out closes the room
    clock.run(rng() < 0.03 ? 25_000 : 300 + rng() * 900);
    if (g.phase !== was) { if (g.phase === 'score') rounds++; if (g.phase === 'over') ends++; was = g.phase; }
    check(g, seed);
  }
  // when the storm is over the room still works
  for (const p of g.list) press(() => g.connect(p.id));
  while (g.list.length < 3) press(() => g.join({ id: `y${++extra}`, name: 'بعد واحد', face: '0000', g: 'm' }));
  press(() => g.lobby(g.host));
  g.start(g.host);
  assert.equal(g.phase, 'card', `seed ${seed}: a new match starts`);
  return { rounds, ends };
}

test('chaos: secrets stay secret, nothing gets stuck, nothing throws', () => {
  // SEED=1000 npm test tries other rooms
  const from = Number(process.env.SEED) || 1;
  let rounds = 0, ends = 0;
  for (let seed = from; seed < from + 24; seed++) { const s = party(seed); rounds += s.rounds; ends += s.ends; }
  assert.ok(rounds > 60, `${rounds} rounds were finished`);
  assert.ok(ends > 0, `${ends} matches were finished`);
});
