import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, GRACE } from '../server/game.js';
import { HAS_OUTSIDER, LIMITS, SPECIAL } from '../public/js/shared.js';
import { bank, dice, forceMode, room, secretWords, toVote, voteAll, watch } from './helpers.js';

const ALL = ['normal', ...SPECIAL];

test('a whole normal round, start to finish', () => {
  const R = room(5, { force: 'normal' });
  const { g, clock, ids } = R;
  g.start('p1');
  assert.equal(g.phase, 'card');
  const { outsider, word } = g.round;
  for (const id of ids) {
    const c = g.view(id).card;
    assert.deepEqual(c, id === outsider ? { out: true } : { word });
  }
  for (const id of ids.slice(0, 4)) g.ready(id);
  assert.equal(g.phase, 'card', 'waits for the last one');
  g.ready('p5');
  assert.equal(g.phase, 'ask');
  assert.equal(g.round.turns.length, 5);
  toVote(R);
  assert.equal(g.phase, 'vote', 'no free time was asked for');
  voteAll(R, outsider);
  assert.equal(g.phase, 'count');
  while (g.phase !== 'guess') { clock.run(500); assert.ok(clock.t < 2e6); }
  assert.equal(g.round.options.length, 6);
  assert.equal(new Set(g.round.options).size, 6);
  assert.ok(g.round.options.includes(word));
  g.guess(outsider, g.round.options.indexOf(word));
  assert.equal(g.phase, 'verdict');
  watch(R);
  assert.equal(g.phase, 'score');
  assert.equal(g.who(outsider).score, 2);
  for (const id of ids) if (id !== outsider) assert.equal(g.who(id).score, 1);
  g.nextRound('p1');
  assert.equal(g.phase, 'card');
  assert.notEqual(g.round.word, word);
});

test('the secret never reaches a phone that should not have it', () => {
  for (const mode of ALL) for (let seed = 1; seed <= 12; seed++) {
    const R = room(6, { seed, force: mode, set: { free: 60, laps: 2 } });
    const { g, clock, ids } = R;
    g.start('p1');
    g.join({ id: 'late', name: 'متأخر', face: '0000' }); // a second tab opened to peek
    const r = g.round, words = secretWords(r);
    const check = () => {
      for (const id of [...ids, 'late']) {
        const text = JSON.stringify(g.view(id));
        const mine = g.view(id).card?.word;
        const before = ['card', 'ask', 'free', 'vote', 'count', 'reveal', 'guess'].includes(g.phase);
        if (!before) continue;
        for (const w of words) {
          if (w === mine || (g.phase === 'guess' && g.round.options.includes(w))) continue;
          const allowed = !['card', 'ask', 'free', 'vote'].includes(g.phase) ? false : r.mode !== 'each' && mine === w;
          assert.ok(allowed || !text.includes(JSON.stringify(w)), `${mode}: ${id} can read «${w}» in ${g.phase}`);
        }
        if (['card', 'ask', 'free', 'vote', 'count'].includes(g.phase)) {
          assert.ok(!('result' in g.view(id)), 'nothing about the mode before the reveal');
          assert.ok(!text.includes(`"${r.mode}"`) || (g.phase === 'vote' && r.modes.includes(r.mode)) || id === r[r.mode], `${mode}: ${id} can read the mode in ${g.phase}`);
        }
      }
      if (['card', 'ask', 'free', 'vote'].includes(g.phase)) assert.equal(g.view('late').card, undefined, 'a late comer sees no card');
    };
    check();
    for (const id of ids) { g.ready(id); check(); }
    while (g.phase === 'ask') { g.next(r.turns[r.turn].a, r.turn); check(); }
    assert.equal(g.phase, 'free');
    clock.run(60_000); check();
    voteAll(R, r.outsider ?? 'p2'); check();
    for (let i = 0; i < 60 && !['guess', 'score'].includes(g.phase); i++) { clock.run(500); check(); }
  }
});

test('only the lunatic and the lawyer learn anything extra, and only the lawyer learns who is out', () => {
  for (const mode of ['crazy', 'lawyer']) {
    const { g, ids } = room(6, { force: mode, seed: 7 });
    g.start('p1');
    const r = g.round;
    for (const id of ids) {
      const c = g.view(id).card;
      if (id === r.outsider) assert.deepEqual(c, { out: true });
      else if (id === r[mode]) assert.deepEqual(c, mode === 'crazy' ? { word: r.word, role: 'crazy' } : { word: r.word, role: 'lawyer', client: r.outsider });
      else assert.deepEqual(c, { word: r.word });
    }
  }
});

test('everybody out, everybody in, everybody with a different word', () => {
  let R = room(5, { force: 'allout' });
  R.g.start('p1');
  assert.ok(R.ids.every(id => R.g.view(id).card.out));
  R = room(5, { force: 'allin' });
  R.g.start('p1');
  assert.ok(R.ids.every(id => R.g.view(id).card.word === R.g.round.word));
  R = room(12, { force: 'each' });
  R.g.start('p1');
  const w = R.ids.map(id => R.g.view(id).card.word);
  assert.equal(new Set(w).size, 12);
  assert.ok(w.every(x => bank.words[R.g.round.cat.id].includes(x)));
});

test('rounds without an outsider end without a guess, whoever is accused', () => {
  for (const mode of ['allout', 'allin', 'each']) {
    const R = room(5, { force: mode });
    R.g.start('p1');
    toVote(R);
    voteAll(R, 'p3', { modes: { p1: mode, p2: 'crazy' } });
    const phases = [];
    for (let i = 0; i < 80 && R.g.phase !== 'score'; i++) { R.clock.run(500); phases.push(R.g.phase); }
    assert.ok(!phases.includes('guess'));
    assert.deepEqual(R.ids.map(id => R.g.who(id).score), [2, -1, 0, 0, 0]);
  }
});

test('a tie brings a second vote between the tied, and a second tie lets the outsider go', () => {
  const R = room(4, { force: 'normal', seed: 3 });
  const { g, clock } = R;
  g.start('p1');
  toVote(R);
  const o = g.round.outsider, a = g.round.in.find(x => x !== o), [b, c] = g.round.in.filter(x => x !== o && x !== a);
  const tie = () => { g.vote(o, { to: a }); g.vote(a, { to: o }); g.vote(b, { to: o }); g.vote(c, { to: a }); clock.run(700); };
  tie();
  assert.equal(g.phase, 'count');
  while (g.phase === 'count') clock.run(200);
  assert.equal(g.phase, 'vote');
  assert.deepEqual([...g.round.cand].sort(), [a, o].sort());
  assert.throws(() => g.vote(o, { to: b }), /اختار/);
  tie();
  watch(R);
  assert.equal(g.phase, 'score');
  assert.equal(g.round.accused, null);
  assert.equal(g.who(o).score, 3);
});

test('two people can play, for trying it out: a coin breaks the tie and both endings come up', () => {
  const seen = new Set();
  for (let seed = 1; seed < 12; seed++) {
    const R = room(2, { force: 'normal', seed });
    R.g.start('p1');
    toVote(R);
    R.g.vote('p1', { to: 'p2' }); R.g.vote('p2', { to: 'p1' });
    R.clock.run(700);
    assert.equal(R.g.phase, 'count');
    assert.ok(R.g.view('p1').count.lots);
    assert.ok(['p1', 'p2'].includes(R.g.round.accused), 'no second vote that could only end the same way');
    while (['count', 'reveal'].includes(R.g.phase)) R.clock.run(200);
    seen.add(R.g.phase);
    if (R.g.phase === 'guess') R.g.guess(R.g.round.outsider, 0);
    watch(R);
    assert.equal(R.g.phase, 'score');
    R.g.nextRound('p1');
    assert.equal(R.g.phase, 'card');
  }
  assert.deepEqual([...seen].sort(), ['guess', 'score']);
});

test('votes: no voting for yourself, no second vote, no votes from outside', () => {
  const R = room(4, { force: 'normal' });
  const { g } = R;
  g.start('p1');
  g.join({ id: 'late', name: 'متأخر' });
  toVote(R);
  assert.throws(() => g.vote('p1', { to: 'p1' }), /نفسك/);
  assert.throws(() => g.vote('late', { to: 'p1' }));
  assert.throws(() => g.vote('p1', { to: 'late' }));
  g.vote('p1', { to: 'p2' });
  assert.throws(() => g.vote('p1', { to: 'p3' }));
  assert.equal(g.view('p2').vote.mine, null);
  assert.deepEqual(g.view('p2').vote.done, ['p1'], 'others see that somebody voted, not for whom');
  assert.ok(!JSON.stringify(g.view('p2')).includes('"to"'));
});

test('the lunatic and the lawyer cannot score from the mode question', () => {
  for (const mode of ['crazy', 'lawyer']) {
    const R = room(5, { force: mode, seed: 5 });
    R.g.start('p1');
    toVote(R);
    const x = R.g.round[mode];
    assert.equal(R.g.view(x).vote.mute, true);
    assert.deepEqual(R.g.view(x).vote.modes, R.g.view(R.ids.find(i => i !== x)).vote.modes, 'their screen shows the same boxes');
    voteAll(R, R.g.round.outsider, { modes: { [x]: mode } });
    assert.ok(!R.g.round.modeGuess.has(x));
  }
});

test('words: nothing repeats until the category is used up, then it starts over', () => {
  const R = room(3, { force: 'normal', set: { cats: ['food'], target: 30, modes: [] } });
  const { g } = R;
  g.start('p1');
  const seen = [], n = bank.words.food.length;
  for (let i = 0; i < n + 15; i++) {
    seen.push(g.round.word);
    for (const p of g.list) p.score = 0; // keep the match from ending
    toVote(R);
    voteAll(R, g.round.in.find(x => x !== g.round.outsider));
    watch(R);
    g.nextRound('p1');
  }
  assert.equal(new Set(seen.slice(0, n)).size, n);
  assert.equal(new Set(seen.slice(n - 3, n + 3)).size, 6, 'no word right after itself around the restart');
});

test('words played on another day are kept away, and the host is told which ones only after the round', () => {
  const R = room(3, { force: 'normal', set: { cats: ['adult'], modes: [] } });
  const { g, log } = R;
  const old = bank.words.adult.slice(0, 60);
  g.remember({ adult: old, nonsense: ['x'], food: 'nope' });
  g.start('p1');
  assert.ok(!old.includes(g.round.word));
  toVote(R);
  assert.equal(log.seen.length, 0);
  voteAll(R, g.round.in.find(x => x !== g.round.outsider));
  watch(R);
  assert.equal(log.seen.length, 1);
  assert.ok(log.seen[0].words.includes(g.round.word) && log.seen[0].to === 'p1');
});

test('decoys are fresh words of the same category', () => {
  const R = room(4, { force: 'normal', set: { cats: ['animals'] } });
  R.g.remember({ animals: bank.words.animals.slice(0, 80) });
  R.g.start('p1');
  toVote(R);
  voteAll(R, R.g.round.outsider);
  while (R.g.phase !== 'guess') R.clock.run(300);
  assert.ok(R.g.round.options.every(w => bank.words.animals.slice(80).includes(w)));
});

test('one category, several categories, and never the same one twice in a row', () => {
  let R = room(3, { set: { cats: ['animals'] } });
  R.g.start('p1');
  assert.equal(R.g.round.cat.id, 'animals');
  R = room(3, { force: 'normal', set: { cats: ['animals', 'food', 'jobs'], target: 30 } });
  R.g.start('p1');
  let last = null;
  for (let i = 0; i < 40; i++) {
    assert.notEqual(R.g.round.cat.id, last);
    last = R.g.round.cat.id;
    for (const p of R.g.list) p.score = 0;
    toVote(R); voteAll(R, 'p2'); watch(R);
    if (R.g.phase === 'guess') { R.g.guess(R.g.round.outsider, 0); watch(R); }
    R.g.nextRound('p1');
  }
  assert.throws(() => R.g.settings('p1', { cats: [] }), /فئة وحدة/);
});

test('settings: host only, known values only', () => {
  const { g } = room(3);
  assert.throws(() => g.settings('p2', { target: 5 }), /للمضيف/);
  g.settings('p1', { target: 7, laps: 9, free: 33, freq: 'always', modes: ['crazy', 'hack'], hints: 'yes', cats: ['food', '__proto__'] });
  assert.equal(g.set.target, 15);
  assert.equal(g.set.laps, 1);
  assert.equal(g.set.freq, 'low');
  assert.deepEqual(g.set.modes, ['crazy']);
  assert.deepEqual(g.set.cats, ['food']);
  assert.equal(g.set.hints, true);
  g.settings('p1', { target: 5, laps: 2, free: 120, freq: 'high', hints: false });
  assert.deepEqual([g.set.target, g.set.laps, g.set.free, g.set.freq, g.set.hints], [5, 2, 120, 'high', false]);
});

test('adult category is off until the host turns it on', () => {
  const { g } = room(3);
  assert.ok(!g.set.cats.includes('adult'));
});

test('home-made words and categories', () => {
  const R = room(3, { set: { cats: ['food'] } });
  const { g } = R;
  assert.throws(() => g.addCat('p2', { name: 'x', words: [] }), /للمضيف/);
  assert.throws(() => g.addCat('p1', { name: 'ربعنا', words: 'واحد، اثنين' }), /٦ كلمات/);
  const id = g.addCat('p1', { name: ' ربعنا ', words: 'علوكي، سيارة حسين\nأكلة أم نور, نكتة كرار؛ شخير حيدر\nبيت سارة، بيت ساره' });
  const c = g.cats().find(x => x.id === id);
  assert.equal(c.name, 'ربعنا');
  assert.equal(c.n, 6, 'the two spellings of one word count once');
  assert.throws(() => g.addCat('p1', { name: 'ربعنا', words: 'a,b,c,d,e,f' }), /بنفس الاسم/);
  assert.equal(g.addWords('p1', { cat: 'food', words: 'كباب، لحم بعجين' }), 1, 'kebab is already there');
  assert.ok(g.words('food').includes('لحم بعجين'));
  assert.throws(() => g.addWords('p1', { cat: 'food', words: 'لحم بعجين' }), /جديدة/);
  g.settings('p1', { cats: [id] });
  forceMode(g, 'normal');
  g.start('p1');
  assert.equal(g.round.cat.name, 'ربعنا');
  assert.equal(g.metaFor('p1').mine.custom.length, 1);
  assert.equal(g.metaFor('p2').mine, undefined, 'only the host downloads the home-made lists');
  assert.throws(() => g.dropCat('p1', { cat: id }), /شغّل فئة/);
  g.dropWord('p1', { cat: 'food', word: 'لحم بعجين' });
  assert.ok(!g.words('food').includes('لحم بعجين'));
});

test('screen off: the seat waits, then the table goes on, then the seat is still there', () => {
  const R = room(4, { force: 'normal' });
  const { g, clock } = R;
  g.start('p1');
  const word = g.view('p2').card;
  g.disconnect('p2');
  for (const id of ['p1', 'p3', 'p4']) g.ready(id);
  assert.equal(g.phase, 'card', 'a short nap is waited for');
  clock.run(GRACE + 100);
  assert.equal(g.phase, 'ask', 'a long one is not');
  assert.ok(g.connect('p2'));
  assert.deepEqual(g.view('p2').card, word, 'same card after coming back');
});

test('an asker who fell asleep can be skipped by anyone; a double tap skips one person only', () => {
  const R = room(4, { force: 'normal' });
  const { g } = R;
  g.start('p1');
  for (const id of R.ids) g.ready(id);
  const { a, b } = g.round.turns[0];
  const other = R.ids.find(x => x !== a && x !== 'p1') ?? b;
  assert.throws(() => g.next(other, 0), /يسأل/);
  if (a !== 'p1') {
    g.disconnect(a);
    g.next(other, 0);
  } else g.next(a, 0);
  assert.equal(g.round.turn, 1);
  g.next(g.round.turns[1].a, 0);
  assert.equal(g.round.turn, 1, 'the late second tap was about turn 0');
});

test('host goes dark: somebody else gets the crown', () => {
  const { g, clock } = room(3);
  g.disconnect('p1');
  clock.run(10_000);
  assert.equal(g.host, 'p1');
  clock.run(20_000);
  assert.equal(g.host, 'p2');
  g.connect('p1');
  assert.equal(g.host, 'p2', 'the crown does not jump around');
  g.makeHost('p2', 'p1');
  assert.equal(g.host, 'p1');
});

test('everybody asleep: nothing moves, and the first one back gets a working room', () => {
  const R = room(3, { force: 'normal' });
  const { g, clock } = R;
  g.start('p1');
  for (const id of R.ids) g.disconnect(id);
  clock.run(300_000);
  assert.equal(g.phase, 'card');
  g.connect('p3');
  assert.equal(g.host, 'p3');
  g.ready('p3');
  assert.equal(g.phase, 'ask');
});

test('the outsider runs away: new round, no points', () => {
  const R = room(5, { force: 'normal' });
  const { g, log } = R;
  g.start('p1');
  const o = g.round.outsider, word = g.round.word;
  g.leave(o);
  assert.equal(g.phase, 'card');
  assert.equal(g.no, 1);
  assert.notEqual(g.round.word, word);
  assert.ok(log.fx.some(f => /شرد/.test(f.text ?? '')));
  assert.ok(g.list.every(p => p.score === 0));
});

test('somebody else leaves at any moment and the round still ends', () => {
  for (const mode of ALL) for (let stop = 0; stop < 9; stop++) {
    const R = room(6, { force: mode, seed: stop + 11 });
    const { g, clock } = R;
    g.start('p1');
    let moves = 0, left = false;
    const drop = () => {
      if (left || moves++ < stop) return;
      left = true;
      const x = g.round?.in.find(id => id !== g.round.outsider && id !== g.host);
      if (x) g.leave(x);
    };
    for (let guard = 0; guard < 400 && g.phase !== 'score'; guard++) {
      drop();
      const r = g.round;
      if (g.phase === 'card') { const id = g.missing(r.ready)[0]; if (id) g.ready(id); }
      else if (g.phase === 'ask') g.next(r.turns[r.turn].a, r.turn);
      else if (g.phase === 'vote') { const id = g.missing(g.votesNow)[0]; if (id) g.vote(id, { to: r.cand.find(c => c !== id) }); else clock.run(700); }
      else if (g.phase === 'guess') g.guess(r.outsider, 0);
      else clock.run(500);
      for (const p of g.list) g.view(p.id);
    }
    assert.equal(g.phase, 'score', `${mode}, left after ${stop}`);
  }
});

test('the caught outsider leaves instead of guessing', () => {
  const R = room(4, { force: 'normal' });
  const { g, clock } = R;
  g.start('p1');
  toVote(R);
  const o = g.round.outsider;
  voteAll(R, o);
  while (g.phase !== 'guess') clock.run(300);
  g.leave(o);
  watch(R);
  assert.equal(g.phase, 'score');
  const v = g.view(g.list[0].id);
  assert.equal(v.gone[0].id, o, 'the phones can still draw the one who left');
});

test('down to one player: back to the lobby', () => {
  const { g } = room(2, { force: 'normal' });
  g.start('p1');
  g.leave('p2');
  assert.equal(g.phase, 'lobby');
});

test('a late comer waits for the next round and then plays', () => {
  const R = room(3, { force: 'normal' });
  const { g } = R;
  g.start('p1');
  g.join({ id: 'late', name: 'متأخر' });
  assert.equal(g.view('p1').players.find(p => p.id === 'late').wait, true);
  toVote(R);
  voteAll(R, g.round.in.find(x => x !== g.round.outsider));
  watch(R);
  g.nextRound('p1');
  assert.ok(g.round.in.includes('late'));
});

test('match ends at the target, winners and titles are right, and "one more" starts clean', () => {
  const R = room(4, { force: 'normal', set: { target: 5 } });
  const { g } = R;
  g.start('p1');
  let rounds = 0;
  while (true) {
    const r = g.round;
    toVote(R);
    voteAll(R, r.in.find(x => x !== r.outsider)); // always the wrong one
    watch(R);
    assert.equal(g.phase, 'score');
    rounds++;
    if (r.final) break;
    g.nextRound('p1');
    assert.ok(rounds < 30);
  }
  const max = Math.max(...g.list.map(p => p.score));
  assert.ok(max >= 5);
  g.nextRound('p1');
  assert.equal(g.phase, 'over');
  assert.deepEqual(g.ending.winners, g.list.filter(p => p.score === max).map(p => p.id));
  assert.equal(g.ending.titles.fox.n, Math.max(...g.list.map(p => p.stats.escaped)));
  assert.ok(g.ending.titles.victim.ids.length);
  g.again('p1');
  assert.equal(g.phase, 'card');
  assert.equal(g.no, 1);
  assert.ok(g.list.every(p => p.score === 0 && p.stats.escaped === 0));
});

test('friends go home early: the match ends on the scores so far', () => {
  const R = room(3, { force: 'normal' });
  const { g } = R;
  g.start('p1');
  g.end('p1');
  assert.equal(g.phase, 'lobby', 'nothing was played yet');
  g.start('p1');
  toVote(R); voteAll(R, g.round.in.find(x => x !== g.round.outsider)); watch(R);
  g.end('p1');
  assert.equal(g.phase, 'over');
});

test('slippers: the marks stay on the face for everybody, and are gone with the round or with a new face', () => {
  const R = room(4, { seed: 5 }), { g, ids, log, clock } = R, [a, b, c, d] = ids;
  g.profile(b, { face: '1532' });
  const states = log.states, hurt = id => g.view(a).players.find(p => p.id === id).hurt;
  for (const x of [{ to: a, what: 'slipper' }, { to: 'nobody', what: 'slipper' }, { to: b, what: 'bomb' }, undefined]) g.toss(a, x);
  g.toss('nobody', { to: b, what: 'slipper' });
  assert.equal(log.fx.length, 0, 'not at yourself, not from outside, not a bomb');
  g.rng = () => 0.5; // nobody ducks
  for (const what of ['slipper', 'slipper', 'tomato']) g.toss(a, { to: b, what });
  assert.deepEqual(log.fx.map(({ t, from, to, did, now }) => [t, from, to, did, now]), [['throw', a, b, 'h', 'h'], ['throw', a, b, 's', 'hs'], ['throw', a, b, 't', 'hst']]);
  assert.equal(log.states, states, 'a throw is one small message, not a whole state');
  for (const id of ids) assert.equal(g.view(id).players.find(p => p.id === b).hurt, 'hst');
  assert.ok(!('hurt' in g.view(a).players.find(p => p.id === c)), 'a clean face travels light');

  // somebody ducks: the one behind gets it, from the direction of the one who ducked
  log.fx.length = 0;
  g.rng = () => 0;
  g.toss(a, { to: b, what: 'tomato' });
  assert.deepEqual(log.fx.map(({ from, to, by, did }) => [from, to, by, did]), [[a, b, undefined, 'o'], [b, log.fx[1].to, a, 't']]);
  assert.equal(hurt(b), 'hst');
  assert.ok([c, d].includes(log.fx[1].to));

  g.rng = () => 0.5;
  g.toss(a, { to: b, what: 'tomato' });
  g.profile(b, { name: 'اسم جديد', face: '1532' });
  assert.equal(hurt(b), 'hstt', 'a new name does not heal');
  g.start(a);
  assert.equal(hurt(b), 'p', 'a new round starts with a plaster');
  assert.equal(hurt(c) ?? hurt(d), undefined);
  g.toss(a, { to: b, what: 'slipper' });
  g.profile(b, { face: '1533' });
  assert.equal(hurt(b), undefined, 'a new face is a new face');
  // who ate the most is remembered for the end
  for (let i = 0; i < 3; i++) g.toss(a, { to: c, what: 'slipper' });
  toVote(R); voteAll(R, b); clock.run(60_000);
  if (g.phase === 'guess') { g.skip(a); clock.run(10_000); }
  assert.equal(g.phase, 'score');
  g.end(a);
  assert.deepEqual(g.view(a).over.titles.target, { ids: [c], n: 3 });
});

test('the end of a round is counted by how it went, and nobody can read it early', () => {
  const R = room(4, { seed: 3, set: { target: 30 }, force: 'normal' }), { g, ids, clock } = R;
  const nth = { caught: 0, fooled: 0 };
  g.start(ids[0]);
  for (let i = 0; i < 8; i++) {
    toVote(R);
    assert.ok(!JSON.stringify(g.view(ids[0])).includes('"nth"'));
    const out = g.round.outsider, get = i % 3 !== 0;
    voteAll(R, get ? out : ids.find(x => x !== out));
    clock.run(6000);
    while (g.phase === 'count') clock.run(500);
    assert.equal(g.phase, 'reveal');
    assert.equal(g.view(ids[1]).result.nth, nth[get ? 'caught' : 'fooled']++, `round ${i + 1}`);
    clock.run(30_000);
    if (g.phase === 'guess') { g.skip(ids[0]); clock.run(10_000); }
    assert.equal(g.phase, 'score');
    assert.equal(g.view(ids[0]).deal, i + 1);
    g.nextRound(ids[0]);
  }
});

test('dares: on by default, land on the loser, can be swapped, can be off', () => {
  const R = room(4, { force: 'normal' });
  const { g, clock } = R;
  g.start('p1');
  toVote(R);
  const o = g.round.outsider;
  voteAll(R, o);
  while (g.phase !== 'guess') clock.run(300);
  g.guess(o, g.round.options.findIndex(w => w !== g.round.word));
  watch(R);
  assert.equal(g.round.dare.to, o);
  const first = g.round.dare.text;
  g.otherDare('p1');
  assert.notEqual(g.round.dare.text, first);
  g.settings('p1', { dares: false });
  g.nextRound('p1');
  toVote(R); voteAll(R, g.round.in.find(x => x !== g.round.outsider)); watch(R);
  assert.equal(g.round.dare, null);
});

test('helper questions: the asker only, one useful and one silly, and off when switched off', () => {
  const R = room(4, { force: 'normal' });
  const { g } = R;
  g.start('p1');
  for (const id of R.ids) g.ready(id);
  const { a } = g.round.turns[0];
  assert.equal(g.view(a).hints.length, 2);
  for (const id of R.ids) if (id !== a) assert.equal(g.view(id).hints, undefined);
  const before = g.view(a).hints.join();
  g.reroll(a, 0);
  assert.notEqual(g.view(a).hints.join(), before);
  const S = room(4, { force: 'normal', set: { hints: false } });
  S.g.start('p1');
  for (const id of S.ids) S.g.ready(id);
  assert.equal(S.g.view(S.g.round.turns[0].a).hints, undefined);
});

test('names: cleaned, cut, unique', () => {
  const { g } = room(1);
  g.join({ id: 'x', name: 'علي' });
  g.join({ id: 'y', name: '  عـلي  ' });
  g.join({ id: 'z', name: '\u202e<b>هكر\u0000</b> اسمه طويل جداً جداً' });
  g.join({ id: 'w', name: '   ' });
  g.join({ id: 'e', name: '😂😂' });
  const names = g.list.map(p => p.name);
  assert.equal(new Set(names).size, names.length);
  assert.equal(names[1], 'علي ٢');
  assert.ok([...names[3]].length <= LIMITS.name && !/[\u202e\u0000]/.test(names[3]));
  assert.equal(names[4], 'مجهول');
  assert.equal(names[5], '😂😂');
});

test('twelve seats, and a long-gone player gives up the seat', () => {
  const { g, clock } = room(12);
  assert.throws(() => g.join({ id: 'q', name: 'ثالث عشر' }), /متروسة/);
  g.disconnect('p5');
  clock.run(61_000);
  g.join({ id: 'q', name: 'ثالث عشر' });
  assert.equal(g.players.size, 12);
  assert.ok(!g.players.has('p5'));
});

test('fairness: over many rounds everybody is the outsider about as often', () => {
  const R = room(5, { force: 'normal', set: { target: 30 } });
  const { g } = R, n = {};
  g.start('p1');
  let repeat = 0, last = null;
  for (let i = 0; i < 1500; i++) {
    const o = g.round.outsider;
    n[o] = (n[o] ?? 0) + 1;
    if (o === last) repeat++;
    last = o;
    g.beginRound();
  }
  for (const id of R.ids) assert.ok(Math.abs(n[id] / 1500 - 0.2) < 0.04, `${id}: ${n[id]}`);
  assert.ok(repeat / 1500 > 0.05 && repeat / 1500 < 0.2, `twice in a row stays possible: ${repeat / 1500}`);
});

test('every mode, many tables, random behaviour: the game always reaches the score', () => {
  for (let seed = 1; seed <= 120; seed++) {
    const rng = dice(seed * 7), n = 2 + (seed % 11);
    const R = room(n, { seed, set: { freq: 'high', laps: 1 + (seed % 2), free: [0, 60, 120][seed % 3] } });
    const { g, clock } = R;
    g.start('p1');
    for (let round = 0; round < 6; round++) {
      for (let guard = 0; g.phase !== 'score'; guard++) {
        assert.ok(guard < 3000, `stuck in ${g.phase} with ${n} players, seed ${seed}`);
        const r = g.round, id = r.in[Math.floor(rng() * r.in.length)];
        const nap = rng();
        if (nap < 0.03) g.disconnect(id); else if (nap < 0.08) g.connect(id);
        try {
          if (g.phase === 'card') g.ready(id);
          else if (g.phase === 'ask') g.next(id, r.turn);
          else if (g.phase === 'vote') g.vote(id, { to: r.cand[Math.floor(rng() * r.cand.length)], mode: SPECIAL[Math.floor(rng() * 5)] });
          else if (g.phase === 'guess') g.guess(id, Math.floor(rng() * 6));
        } catch (e) { if (e.constructor.name !== 'Oops') throw e; }
        clock.run(400);
        for (const p of g.list) JSON.stringify(g.view(p.id));
      }
      assert.ok(HAS_OUTSIDER.has(g.round.mode) === !!g.round.outsider);
      for (const p of g.list) g.connect(p.id);
      g.nextRound(g.host);
      if (g.phase === 'over') g.again(g.host);
    }
  }
});

test('Game with nobody left stops its clocks', () => {
  const { g, clock } = room(2, { force: 'normal' });
  g.start('p1');
  g.leave('p1'); g.leave('p2');
  assert.equal(clock.jobs.length, 0);
  assert.ok(g instanceof Game);
});
