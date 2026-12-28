// A game without a referee: it goes on by itself, waits for nobody for ever, and tells every phone only its own.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLES, mob } from '../public/js/shared/roles.js';
import { NAP, TIMES } from '../server/auto.js';
import { Oops } from '../server/game.js';
import { YES } from '../server/night.js';
import { table } from './table.js';

const C = 'citizen';
/** «r» is a player like the others here, and holds the first card. */
const round = (...roles) => table(roles.length - 1, { set: { auto: true } }).deal(...roles);
const auto = (t, id = 'r') => t.game.view(id).auto;
const real = t => t.game.list.filter(s => s.card && !s.bot);
const alive = t => real(t).filter(s => !s.dead);
const look = t => { for (const s of real(t)) t.act(s.id, 'seen'); t.pass(1000); };
/** { who: { step: [ids] } }; everybody else has nobody in mind. */
const night = (t, what = {}) => {
  assert.equal(t.game.phase, 'night');
  for (const [id, steps] of Object.entries(what)) for (const [step, ids] of Object.entries(steps)) t.act(id, 'choose', { step, ids: [ids].flat() });
  for (const s of alive(t)) t.act(s.id, 'ready');
  t.pass(1000);
};
const talk = t => { assert.equal(auto(t).stage, 'talk'); for (const s of alive(t)) t.act(s.id, 'ready'); t.pass(1000); };
/** { who: whom }; the others say nobody. */
const vote = (t, what = {}) => {
  assert.equal(auto(t).stage, 'vote');
  for (const s of alive(t)) if (!s.gone) { try { t.act(s.id, 'vote', { id: what[s.id] ?? null }); } catch (e) { if (s.card.role !== 'fool') throw e; } }
  t.pass(1000);
  if (auto(t).stage === 'vote') t.pass(TIMES.vote);
};
const go = t => { for (const s of alive(t)) t.act(s.id, 'ready'); t.pass(1000); };
const dead = (t, id) => !!t.game.who(id).dead;

test('بلا حكم: الكل يلعب حتى المضيف، ومحد يشوف ورق غيره', () => {
  const t = table(4, { set: { auto: true } });
  assert.equal(t.game.view('r').plan.need, 5);
  t.act('r', 'start');
  assert.equal(t.game.list.filter(s => s.card).length, 5);
  for (const id of t.ids) {
    const v = t.game.view(id);
    assert.deepEqual([v.ref, v.desk, v.card.role], [null, undefined, t.game.who(id).card.role]);
    assert.ok(v.seats.every(s => s.card === null));
  }
  for (const a of ['night', 'day', 'pick', 'fall', 'dead', 'card', 'over', 'timer']) assert.throws(() => t.act('r', a, { id: 'p1' }), Oops, a);
  assert.throws(() => t.act('p1', 'skip'), /المضيف/);
});

test('اللعبة تمشي وحدها: ورق، ليل، حچي، تصويت، عد، ليل، والنهاية تجي وحدها', () => {
  const t = round('mafia', 'detective', 'doctor', C, C, C);
  assert.equal(auto(t).stage, 'cards');
  look(t);
  assert.deepEqual([t.game.phase, t.game.n, auto(t).stage], ['night', 1, 'night']);
  night(t, { r: { mafia: 'p3' }, p1: { detective: 'r' }, p2: { doctor: 'p2' } });
  assert.deepEqual([t.game.phase, auto(t).stage, t.game.news], ['day', 'talk', [{ id: 'p3', how: 'night' }]]);
  assert.deepEqual(t.game.view('p1').card.notes, [{ n: 1, kind: 'detective', id: 'r', yes: true }]);
  for (const id of ['r', 'p2', 'p4']) assert.equal(t.game.view(id).card.notes, undefined);
  talk(t);
  vote(t, { p1: 'r', p2: 'r', p4: 'p5', r: 'p1' });
  assert.deepEqual([auto(t).stage, auto(t).tally.out, auto(t).tally.why], ['count', 'r', 'vote']);
  assert.deepEqual(auto(t).tally.votes, { r: 'p1', p1: 'r', p2: 'r', p4: 'p5', p5: null });
  go(t);
  assert.deepEqual([t.game.phase, t.game.win], ['over', 'town']);
  assert.deepEqual(t.game.won, ['p1', 'p2', 'p3', 'p4', 'p5'], 'the dead cheer as well');
  t.act('r', 'again');
  assert.deepEqual([t.game.phase, t.game.set.auto], ['lobby', true]);
});

test('محد يضغط: الوقت يمشّيها لحد النهاية', () => {
  const t = table(6, { set: { auto: true, talk: 2 } });
  t.act('r', 'start');
  const seen = [];
  for (let i = 0; i < 400 && t.game.phase !== 'over'; i++) {
    const { stage } = auto(t);
    if (seen.at(-1) !== stage) seen.push(stage);
    if (stage === 'talk') assert.equal(t.game.view('p1').timer.total, 120_000);
    if (seen.length > 11) break;
    t.pass(5000);
  }
  assert.deepEqual(seen.slice(0, 11), ['cards', 'night', 'talk', 'vote', 'count', 'night', 'talk', 'vote', 'count', 'night', 'talk'], 'nobody dies when nobody presses, and nothing hangs');
});

test('الموبايل المطفي ما يوگف اللعبة', () => {
  const t = round('mafia', 'detective', 'doctor', C, C, C);
  t.game.disconnect('p5');
  for (const id of ['r', 'p1', 'p2', 'p3', 'p4']) t.act(id, 'seen');
  t.pass(1000);
  assert.equal(auto(t).stage, 'cards', 'he may only be reading a message');
  t.pass(NAP);
  t.pass(1000);
  assert.equal(auto(t).stage, 'night');
  assert.equal(auto(t).of, 5);
  t.game.connect('p5');
  assert.equal(auto(t).of, 6, 'he is back and counts again');
  t.game.leave('p5');
  night(t);
  assert.equal(auto(t).stage, 'talk', 'somebody who goes home does not end it');
});

test('بالليل كل موبايل يسأل صاحبه بس، والعادي ينسأل سؤال تمويه', () => {
  const t = round('mafia', 'boss', 'detective', 'witch', C, C, C, C);
  look(t);
  const tasks = id => t.game.view(id).tasks.map(x => x.id);
  assert.deepEqual([tasks('r'), tasks('p1'), tasks('p2'), tasks('p3'), tasks('p4')], [['mafia'], ['mafia'], ['detective'], ['cure', 'poison'], ['guess']]);
  t.act('r', 'choose', { step: 'mafia', ids: ['p5'] });
  assert.deepEqual(t.game.view('p1').tasks[0].kin, { r: ['p5'] }, 'the family sees whom the others mean');
  assert.throws(() => t.act('r', 'choose', { step: 'mafia', ids: ['p1'] }), /ربعك/);
  t.act('p4', 'choose', { step: 'mafia', ids: ['p6'] }); // not his business
  assert.ok(!t.game.night.said.some(x => x.id === 'p4'));
  for (const id of ['p2', 'p3', 'p4', 'p5']) {
    const s = JSON.stringify({ ...t.game.view(id), card: null, deck: null, set: null });
    assert.ok(!s.includes('mafia') && !s.includes('"kin"'), id);
  }
  // two rumours about the same person make one in the paper
  night(t, { p1: { mafia: 'p5' }, p3: { cure: 'p5', poison: [] }, p4: { guess: 'p6' }, p5: { guess: 'p6' } });
  assert.deepEqual([t.game.news, t.game.view('p1').paper.gossip], [[], 'p6']);
  talk(t); vote(t); go(t);
  assert.deepEqual(t.game.view('p3').tasks.map(x => x.id), ['poison'], 'the bottle is empty');
});

test('المافيا يختلفون: ياخذون الأكثر، وإذا تعادلوا الأخير', () => {
  const said = what => { const t = round('mafia', 'mafia', 'mafia', C, C, C, C, C); look(t); night(t, what); return t.game.news.map(x => x.id); };
  assert.deepEqual(said({ r: { mafia: 'p4' }, p1: { mafia: 'p5' }, p2: { mafia: 'p5' } }), ['p5']);
  assert.deepEqual(said({ p1: { mafia: 'p5' }, p2: { mafia: 'p5' }, r: { mafia: 'p4' } }), ['p5']);
  assert.deepEqual(said({ p1: { mafia: 'p5' }, r: { mafia: 'p4' } }), ['p4'], 'he has seen what the other one wants, and still pressed');
});

test('التصويت: الأغلبية تطرد، والتعادل ما يطرد أحد، و«محد» صوت مثل غيره', () => {
  const start = (...roles) => { const t = round(...roles); look(t); night(t); talk(t); return t; };
  const t = start('mafia', C, C, C, C, C);
  vote(t, { p1: 'r', p2: 'r', p3: 'p4', p4: 'p3', p5: 'p4', r: 'p3' });
  assert.deepEqual([auto(t).tally.out, auto(t).tally.why], [null, 'tie']);
  const u = start('mafia', C, C, C, C, C);
  vote(u, { p1: 'r', p2: 'r' });
  assert.deepEqual([auto(u).tally.out, auto(u).tally.why, auto(u).tally.none], [null, 'none', 4]);
  // he may not vote for himself, for the dead, or twice
  const w = start('mafia', C, C, C, C, C);
  assert.throws(() => w.act('p1', 'vote', { id: 'p1' }), Oops);
  w.act('p1', 'vote', { id: 'p2' }); w.act('p1', 'vote', { id: 'r' });
  assert.equal(auto(w, 'p1').vote.mine, 'r');
  assert.equal(auto(w, 'p2').vote.mine, undefined);
  assert.ok(!JSON.stringify(w.game.view('p2').auto).includes('p1'), 'nobody sees a vote before all are counted');
  vote(w, { p1: 'r', p2: 'r', p3: 'r', p4: 'r' });
  assert.ok(dead(w, 'r'));
});

test('المختار بصوتين، وكبش الفدا على التعادل، والغشيم لازم يصوّت، والمسالم ما يصوّت', () => {
  const t = round('mafia', 'mayor', 'goat', 'fool', 'dove', C, C, C);
  look(t); night(t); talk(t);
  assert.deepEqual([auto(t, 'p3').vote.only, auto(t, 'p4').vote.only, auto(t, 'p5').vote.only], ['some', 'none', null]);
  assert.throws(() => t.act('p4', 'vote', { id: 'r' }), Oops);
  assert.throws(() => t.act('p3', 'vote', { id: null }), Oops);
  t.act('p3', 'vote', { id: 'p7' });
  for (const [id, x] of Object.entries({ p1: 'r', p4: null, p5: 'p7', r: 'p7', p2: 'r', p6: 'r', p7: 'p6' })) t.act(id, 'vote', { id: x });
  t.pass(1000);
  assert.deepEqual([auto(t).tally.n, auto(t).tally.out, auto(t).tally.why], [{ r: 4, p7: 3, p6: 1 }, 'r', 'vote']);
  const u = round('mafia', 'mayor', 'goat', 'fool', 'dove', C, C, C);
  look(u); night(u); talk(u);
  for (const [id, x] of Object.entries({ p1: 'r', p3: 'p5', p4: null, p5: 'r', r: 'p5', p2: 'p5', p6: null, p7: null })) u.act(id, 'vote', { id: x });
  u.pass(1000);
  assert.deepEqual([auto(u).tally.n, auto(u).tally.none, auto(u).tally.why], [{ r: 3, p5: 3 }, 3, 'none'], 'nobody has as many as they have');
  go(u); night(u); talk(u);
  for (const [id, x] of Object.entries({ p1: 'r', p3: 'p5', p4: null, p5: 'r', r: 'p5', p2: 'p5', p6: 'r', p7: 'p5' })) u.act(id, 'vote', { id: x });
  u.pass(1000);
  assert.deepEqual([auto(u).tally.why, dead(u, 'p2')], ['goat', true]);
});

test('النخوة والأكابر والثار بالتصويت، وكلمن يعرف شنو صار', () => {
  const t = round('mafia', 'hero', 'prince', C, C, C, C, C);
  look(t); night(t, { p1: { hero: 'p3' } }); talk(t);
  vote(t, Object.fromEntries(t.ids.map(id => [id, id === 'p3' ? 'p4' : 'p3'])));
  assert.deepEqual((({ out, why, for: f }) => [out, why, f])(auto(t).tally), ['p1', 'hero', 'p3']);
  go(t); night(t); talk(t);
  vote(t, Object.fromEntries(alive(t).map(s => [s.id, s.id === 'p2' ? 'p4' : 'p2'])));
  assert.deepEqual((({ out, why, for: f }) => [out, why, f])(auto(t).tally), [null, 'prince', 'p2']);
  assert.deepEqual(t.game.view('p5').seats.find(s => s.id === 'p2').card, { role: 'prince', gang: 0 });
});

test('أبو الطگاگيات بلا حكم: يخلص النهار رأساً بلا تصويت', () => {
  const t = round('bomber', 'mafia', C, C, C, C, C, C);
  look(t); night(t);
  t.act('r', 'boom', { id: 'p3' });
  assert.deepEqual([auto(t).stage, auto(t).tally.why, auto(t).tally.by, auto(t).tally.out], ['count', 'boom', 'r', 'p3']);
  assert.ok(dead(t, 'r') && dead(t, 'p3'));
  go(t);
  assert.equal(auto(t, 'p2').stage, 'night');
});

test('المشاكل: طردتين بنفس اليوم، والعجوز تطرد واحد من الگعدة', () => {
  const t = round('mafia', 'trouble', 'granny', C, C, C, C, C, C);
  look(t); night(t, { p1: { trouble: YES }, p2: { granny: 'p5' } }); talk(t);
  assert.deepEqual([auto(t).round, auto(t, 'p5').vote], [[1, 2], undefined]);
  assert.throws(() => t.act('p1', 'vote', { id: 'p5' }), Oops, 'he is not at the table');
  t.act('p5', 'vote', { id: 'r' });
  assert.equal(t.game.auto.votes.p5, undefined);
  vote(t, { p1: 'p3', p2: 'p3', p4: 'p3', p6: 'p3', p7: 'p3', r: 'p3', p8: 'p3' });
  go(t);
  assert.deepEqual([auto(t).stage, auto(t).round], ['vote', [2, 2]]);
  vote(t); go(t);
  assert.equal(auto(t).stage, 'night');
});

test('الأجوبة توصل بس لصاحبها، والكهربا المگطوعة ما تجاوب أحد', () => {
  const t = round('mafia', 'detective', 'inspector', 'power', C, C, C, C);
  look(t); night(t, { p1: { detective: 'r' }, p2: { inspector: 'p7' }, p3: { power: YES }, r: { mafia: 'p5' } });
  assert.deepEqual([t.game.news, t.game.view('p1').card.notes[0].yes, t.game.view('p2').card.notes[0].yes], [[], null, null]);
  talk(t); vote(t); go(t);
  night(t, { p1: { detective: 'r' }, p2: { inspector: 'p7' } });
  assert.deepEqual(t.game.view('p2').card.notes[1], { n: 2, kind: 'inspector', id: 'p7', yes: true, near: ['r', 'p6'] });
  assert.equal(t.game.view('p1').card.notes.length, 2);
  for (const id of ['r', 'p3', 'p4']) assert.ok(!JSON.stringify(t.game.view(id)).includes('notes'));
});

test('آخر صبح ينقري قبل ما ينكشف الورق', () => {
  const t = round('mafia', C, C, 'sniper', C);
  look(t); night(t, { p3: { sniper: 'r' } });
  assert.deepEqual([t.game.phase, auto(t).stage, t.game.news.map(x => x.id)], ['day', 'end', ['r']]);
  assert.equal(t.game.view('p1').win, null);
  t.pass(TIMES.end + 1);
  assert.deepEqual([t.game.phase, t.game.win], ['over', 'town']);
});

test('واحد وحده يجرب: الوهميين يلعبون عنه لحد النهاية', () => {
  const wins = {};
  for (let g = 0; g < 60; g++) {
    const t = table(0, { seed: g + 1, set: { auto: true, preset: ['classic', 'surprise', 'chaos'][g % 3], talk: 2 } });
    t.act('r', 'bots', { to: 5 + (g % 8) }); t.act('r', 'start');
    t.act('r', 'seen');
    let k = 0;
    for (; k < 2000 && t.game.phase !== 'over'; k++) {
      t.pass(1500);
      if (t.game.phase !== 'over' && g % 2) for (const a of ['ready', 'skip'].slice(0, 1)) t.act('r', a);
    }
    assert.equal(t.game.phase, 'over', `game ${g} never ended`);
    wins[t.game.win] = (wins[t.game.win] ?? 0) + 1;
  }
  assert.ok(wins.town && wins.mafia, JSON.stringify(wins));
});

/* Many whole games with people who press whatever they can, and with phones that go dark. */
test('ألعاب كاملة عشوائية بلا حكم: ما توگف، وما ينكشف سر', () => {
  let seed = 5;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; }, one = a => a[rnd(a.length)];
  const ends = new Set(), secret = Object.keys(ROLES);
  for (let g = 0; g < 160; g++) {
    const n = 4 + (g % 9), preset = ['classic', 'surprise', 'chaos', 'gangs'][g % 4];
    const t = table(n - 1, { seed: g + 1, set: { auto: true, preset: preset === 'gangs' && n < 10 ? 'chaos' : preset, talk: 2, rules: { reveal: g % 2 === 0, calm: g % 5 === 0 } } });
    t.act('r', 'start');
    for (let k = 0; k < 900 && t.game.phase !== 'over'; k++) {
      const { game } = t, before = game.auto?.stage, me = one(t.ids), v = game.view(me), other = one(t.ids), press = (...x) => { try { t.act(me, ...x); } catch (e) { assert.ok(e instanceof Oops, e.stack); } };
      // what a phone hears about others: no card of anybody alive unless it has been opened, and nobody's answers
      for (const s of v.seats ?? []) if (!s.dead && !s.open) assert.equal(s.card, null);
      for (const s of v.seats ?? []) if (s.dead && !game.set.rules.reveal && !game.who(s.id).open) assert.equal(s.card, null); // a prince they have seen stays seen
      const rest = JSON.stringify({ ...v, card: null, deck: null, set: null, seats: v.seats?.filter(s => !s.card), tasks: null });
      assert.ok(!secret.some(r => rest.includes(`"${r}"`) && !['mafia', 'prince', 'goat', 'hero'].includes(r)), rest);
      if (!mob(game.who(me).card.role)) assert.ok(!JSON.stringify(v.tasks ?? []).includes('"kin"'), me);
      if (before === 'cards') press('seen');
      if (before === 'night') { for (const task of v.tasks ?? []) press('choose', { step: task.id, ids: task.yes ? [YES] : [other, one(t.ids)] }); press('ready'); }
      if (before === 'talk') { press('ready'); press('throw', { id: other, what: 'shoe' }); if (rnd(6) === 0) press('boom', { id: other }); press('letter', { c: 'س' }); }
      if (before === 'vote') press('vote', { id: rnd(4) ? other : null });
      if (before === 'count') press('ready');
      if (rnd(40) === 0) { if (game.who(me).on) game.disconnect(me); else game.connect(me); }
      t.pass(1200);
    }
    if (t.game.phase !== 'over') for (let k = 0; k < 400 && t.game.phase !== 'over'; k++) { try { t.act(one(t.ids), 'vote', { id: one(t.ids) }); } catch { /* not now */ } t.pass(4000); }
    if (t.game.phase === 'over') { ends.add(t.game.win); assert.ok(t.game.view('p1').seats.every(s => s.card)); }
  }
  assert.ok(ends.has('town') && ends.has('mafia') && ends.size > 3, [...ends].join());
});
