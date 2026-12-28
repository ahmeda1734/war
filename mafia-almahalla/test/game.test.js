import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLES, mob } from '../public/js/shared/roles.js';
import { seeded } from '../server/dice.js';
import { AWAY, Oops } from '../server/game.js';
import { table } from './table.js';

const roles = Object.keys(ROLES);
/** Which characters a phone was told about somebody other than itself, unless he is dead (the deck list is for everybody). */
const told = view => {
  const { card, deck, set, plan, seats, tasks, ...most } = view, rest = { ...most, seats: seats?.filter(s => !s.dead) };
  return roles.filter(r => JSON.stringify(rest).includes(`"${r}"`));
};
const started = (n, o) => { const t = table(n, o); t.act('r', 'start'); return t; };

/* ---------- cards ---------- */

test('كل لاعب ياخذ ورقة وحدة، والحكم بلا ورقة ويشوف الكل', () => {
  for (let n = 4; n <= 12; n++) {
    const t = started(n, { seed: n }), v = t.game.view('r');
    assert.equal(t.game.phase, 'cards');
    assert.equal(v.card, undefined);
    assert.equal(v.seats.filter(s => s.card).length, n);
    for (const s of v.seats) if (s.id !== 'r') assert.deepEqual(s.card.role, t.game.who(s.id).card.role);
  }
});

test('محد يوصله غير ورقته، بكل مرحلة وبكل تشكيلة', () => {
  for (const [i, set] of [{}, { on: { boss: true } }, ...Array(25).fill({ preset: 'surprise' }), ...Array(25).fill({ preset: 'chaos' }), { preset: 'gangs' }, { rules: { reveal: false } }].entries()) {
    const t = started(12, { set, seed: i + 5 });
    const look = () => {
      for (const id of t.ids.slice(1)) {
        const v = t.game.view(id), s = t.game.who(id);
        assert.equal(v.desk, undefined, 'only the referee has papers');
        assert.deepEqual(told(v), [], `${id} in ${v.phase}`);
        const asleep = s.card.role === 'sleeper' && !s.dead; // the only one who is not told the truth
        assert.equal(v.card.role, asleep ? 'citizen' : s.card.role);
        assert.ok(!JSON.stringify(v).includes('later'));
        assert.ok(v.seats.every(x => x.dead || x.card === null));
        // the family knows its names, the others do not even know there is a list
        const { kin, knows } = ROLES[s.card.role];
        if (kin || knows) for (const k of v.card.kin) assert.equal(t.game.who(k).card.gang, s.card.gang);
        else assert.equal(v.card.kin, undefined);
      }
    };
    look();
    t.ref('night'); look();
    t.ref('day'); look();
    t.ref('night'); look();
  }
});

test('المافيا يشوفون أسامي ربعهم، والزعيم وياهم', () => {
  const t = started(8, { set: { on: { boss: true }, mafia: 3 } }), family = [...t.has('mafia'), ...t.has('boss')];
  assert.equal(family.length, 3);
  for (const id of family) assert.deepEqual(new Set(t.game.view(id).card.kin), new Set(family.filter(x => x !== id)));
});

test('عصابتين: كل عائلة تعرف ربعها بس', () => {
  const t = started(11, { set: { preset: 'gangs' } }), bad = t.has('mafia');
  assert.equal(bad.length, 4);
  for (const id of bad) {
    const { kin, gang } = t.game.view(id).card;
    assert.equal(kin.length, 1);
    assert.equal(t.game.who(kin[0]).card.gang, gang);
  }
});

test('مفاجأة: محد يدري شنو الأدوار غير الحكم', () => {
  const t = started(9, { set: { preset: 'surprise' } });
  assert.deepEqual(t.game.view('p1').deck, { secret: true });
  assert.ok(t.game.view('r').deck.cards.length > 1);
  assert.ok(started(9).game.view('p1').deck.cards.length > 1, 'any other deck is known to all');
});

/* ---------- night ---------- */

const C = 'citizen';
const whisper = (t, id, step, ids) => t.act(id, 'choose', { step, ids: [ids].flat() });
const asked = (t, id) => t.game.view(id).tasks?.map(x => x.id);
const papers = t => t.game.view('r').desk.night;
const at = (t, step) => t.ref('step', { i: t.game.steps().findIndex(s => s.id === step) });

test('بالليل كل موبايل يسأل صاحبه بس، والعادي ينسأل سؤال تمويه حتى محد ينعرف', () => {
  const t = table(8).deal('mafia', 'boss', 'doctor', 'detective', 'witch', C, C, C);
  t.ref('night'); t.ref('day'); t.ref('dead', { id: 'p8', how: 'vote' });
  t.game.join({ id: 'late', name: 'متأخر', face: '0000', g: 'm' });
  assert.equal(asked(t, 'p1'), undefined, 'by day nobody is asked anything');
  t.ref('night');
  assert.deepEqual(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'].map(id => asked(t, id)), [['mafia'], ['mafia'], ['doctor'], ['detective'], ['cure', 'poison'], ['guess'], ['guess']]);
  for (const id of ['p8', 'late', 'r']) assert.equal(asked(t, id), undefined, `${id} has nothing to say`);
  for (const id of ['p3', 'p6', 'p8', 'late']) assert.ok(!JSON.stringify(t.game.view(id).tasks ?? '').includes('"kin"'), 'only a family hears of a family');
});

test('اللي يصير بالليل ما يوصل لموبايل ما يخصه', () => {
  const t = table(7).deal('mafia', 'mafia', 'doctor', 'detective', C, C, C), ids = t.ids.slice(1);
  t.ref('night');
  const all = () => ids.map(id => JSON.stringify(t.game.view(id))), heard = f => { const old = all(); f(); const now = all(); return ids.filter((_, i) => now[i] !== old[i]); };
  assert.deepEqual(heard(() => whisper(t, 'p3', 'doctor', 'p5')), ['p3']);
  assert.deepEqual(heard(() => whisper(t, 'p1', 'mafia', 'p6')), ['p1', 'p2'], 'the family');
  assert.deepEqual(heard(() => whisper(t, 'p7', 'guess', 'p1')), ['p7']);
  assert.deepEqual(heard(() => t.act('p7', 'ready')), ['p7'], 'who has finished is for the referee');
  assert.deepEqual(heard(() => t.ref('pick', { step: 'detective', id: 'p1' })), ['p4'], 'what the referee presses for him he sees as well');
  assert.deepEqual(heard(() => { t.ref('fall', { ids: ['p5'] }); t.ref('step', { i: 2 }); t.ref('step', { i: 3 }); }), [], 'who falls is news for the morning');
});

test('اللاعب يختار من موبايله، لو الحكم يأشّر بداله: اختيار واحد عند الاثنين، والأخير يمشي', () => {
  const t = table(6).deal('mafia', 'doctor', 'detective', C, C, C);
  t.ref('night');
  whisper(t, 'p2', 'doctor', 'p4');
  assert.deepEqual([papers(t).picks.doctor, papers(t).said.doctor], [['p4'], { p2: ['p4'] }]);
  t.ref('pick', { step: 'doctor', id: 'p5' });
  assert.deepEqual([papers(t).picks.doctor, papers(t).said.doctor, t.game.view('p2').tasks[0].pick, t.game.view('p2').tasks[0].ref], [['p5'], undefined, ['p5'], true]);
  whisper(t, 'p2', 'doctor', 'p6');
  assert.deepEqual([papers(t).picks.doctor, papers(t).said.doctor, t.game.view('p2').tasks[0].ref], [['p6'], { p2: ['p6'] }, undefined]);
  whisper(t, 'p2', 'doctor', []);
  assert.deepEqual([papers(t).picks.doctor, papers(t).said.doctor], [undefined, { p2: [] }], 'nobody tonight is an answer too');
  t.ref('pick', { step: 'doctor', id: 'p5' }); t.ref('pick', { step: 'doctor', ids: [] });
  assert.deepEqual([papers(t).picks.doctor, papers(t).said.doctor], [undefined, undefined], 'the referee has taken it back, and nothing is said');
  // he may not press what is not his, and nothing that his card forbids
  whisper(t, 'p4', 'mafia', 'p5'); whisper(t, 'p2', 'mafia', 'p5'); whisper(t, 'r', 'mafia', 'p5');
  assert.equal(papers(t).picks.mafia, undefined);
  assert.throws(() => whisper(t, 'p3', 'detective', 'p3'), Oops);
  whisper(t, 'p1', 'mafia', 'p4');
  assert.deepEqual(papers(t).dead, ['p4']);
  t.ref('day');
  assert.deepEqual(t.game.news, [{ id: 'p4', how: 'night' }]);
  whisper(t, 'p1', 'mafia', 'p5'); // too late
  assert.ok(!t.game.who('p5').dead);
});

test('العائلة تشوف اختيارات بعض: الأكثر يمشي، وإذا تعادلوا الأخير، والحكم يحسمها', () => {
  const t = table(9).deal('mafia', 'mafia', 'boss', C, C, C, C, C, C), mind = id => t.game.view(id).tasks[0];
  t.ref('night');
  whisper(t, 'p1', 'mafia', 'p4'); whisper(t, 'p2', 'mafia', 'p5');
  assert.deepEqual(papers(t).picks.mafia, ['p5'], 'one against one: whoever pressed last');
  assert.deepEqual([mind('p3').kin, mind('p3').pick], [{ p1: ['p4'], p2: ['p5'] }, []]);
  whisper(t, 'p3', 'mafia', 'p4'); whisper(t, 'p2', 'mafia', 'p6');
  assert.deepEqual(papers(t).picks.mafia, ['p4'], 'two against one');
  assert.deepEqual(papers(t).said.mafia, { p1: ['p4'], p2: ['p6'], p3: ['p4'] });
  assert.throws(() => whisper(t, 'p1', 'mafia', 'p3'), /ربعك/);
  t.ref('pick', { step: 'mafia', id: 'p8' });
  for (const id of ['p1', 'p2', 'p3']) assert.deepEqual(mind(id).pick, ['p8'], 'he has pressed for all of them');
  whisper(t, 'p2', 'mafia', 'p7');
  assert.deepEqual([papers(t).picks.mafia, papers(t).said.mafia], [['p8'], { p2: ['p7'] }], 'one alone does not turn it around');
});

test('السؤال اللي انجاوب ما يتبدل، والباقي مفتوح لحد الصبح', () => {
  const t = table(6).deal('mafia', 'doctor', 'detective', C, C, C);
  t.ref('night'); at(t, 'dawn');
  whisper(t, 'p3', 'detective', 'p4'); // late, but nobody has to say aloud «wait for me»
  assert.equal(papers(t).says.detective.yes, false, 'the referee has the answer at once');
  assert.throws(() => whisper(t, 'p3', 'detective', 'p1'), Oops, 'one question a night, and he may have been told');
  assert.deepEqual(t.game.view('p3').tasks[0].pick, ['p4']);
  at(t, 'detective'); whisper(t, 'p3', 'detective', 'p1');
  assert.equal(papers(t).says.detective.yes, true, 'while the referee is with him he may think again');
  at(t, 'dawn'); whisper(t, 'p1', 'mafia', 'p5');
  assert.deepEqual(papers(t).dead, ['p5']);
  whisper(t, 'p2', 'doctor', 'p5');
  assert.deepEqual(papers(t).dead, []);
});

test('الحكم صلّح منو مات: اللي يوصل بعده من الموبايلات ما يخربه، وتأشيرته هو تعيد العد', () => {
  const t = table(6).deal('mafia', 'doctor', 'detective', C, C, C);
  t.ref('night'); whisper(t, 'p1', 'mafia', 'p4'); t.ref('fall', { ids: ['p5'] });
  whisper(t, 'p2', 'doctor', 'p4'); whisper(t, 'p6', 'guess', 'p1');
  assert.deepEqual(papers(t).dead, ['p5']);
  t.ref('pick', { step: 'mafia', id: 'p6' });
  assert.deepEqual(papers(t).dead, ['p6']);
  t.ref('fall', { ids: [] }); whisper(t, 'p1', 'mafia', 'p5'); t.ref('day');
  assert.deepEqual(t.game.news, []);
});

test('«تم» من الموبايل: الحكم يعرف منو خلص، ومن يبدّل رأيه يرجع', () => {
  const t = table(5).deal('mafia', 'doctor', C, C, C), ready = () => papers(t).ready;
  t.act('p2', 'ready'); // nothing to finish yet
  t.ref('night');
  assert.deepEqual(ready(), []);
  whisper(t, 'p2', 'doctor', 'p3'); t.act('p2', 'ready'); t.act('p4', 'ready');
  assert.deepEqual([ready(), t.game.view('p2').done, t.game.view('p3').done], [['p2', 'p4'], true, undefined]);
  whisper(t, 'p2', 'doctor', 'p4');
  assert.deepEqual([ready(), t.game.view('p2').done], [['p4'], undefined]);
  t.ref('card', { id: 'p4', role: 'detective' });
  assert.deepEqual(ready(), [], 'he has another question now');
  t.ref('day'); t.ref('dead', { id: 'p5' }); t.ref('night');
  for (const id of ['p5', 'r']) t.act(id, 'ready');
  assert.deepEqual(ready(), [], 'whoever is asked nothing has nothing to finish');
});

test('ويه الحكم هم: الجواب ينكتب الصبح بـ«شغلك» عند اللي سأل بس، والشك يصير إشاعة', () => {
  const t = table(8).deal('mafia', 'forger', 'detective', C, C, C, C, C);
  t.ref('night');
  whisper(t, 'p3', 'detective', 'p4'); whisper(t, 'p2', 'forger', 'p4');
  for (const id of ['p5', 'p6']) whisper(t, id, 'guess', 'p7');
  assert.ok(!JSON.stringify(t.game.view('p3')).includes('notes'), 'not before the night is over');
  t.ref('day');
  assert.deepEqual(t.game.view('p3').card.notes, [{ n: 1, kind: 'detective', id: 'p4', yes: true }], 'as the forger wanted it');
  for (const id of t.ids.filter(x => x !== 'p3')) assert.ok(!JSON.stringify(t.game.view(id).card ?? {}).includes('notes'), id);
  for (const id of t.ids) assert.equal(t.game.view(id).paper.gossip, 'p7');
  t.ref('night'); whisper(t, 'p5', 'guess', 'p1'); t.ref('day');
  assert.equal(t.game.view('p5').paper.gossip, undefined, 'one alone is no rumour');
});

test('الوهمي ما عنده موبايل: الحكم يأشّر بداله، وإذا وياه واحد حقيقي يمشي اختياره', () => {
  const t = table(2);
  t.act('r', 'bots', { to: 6 }); t.deal('mafia', 'doctor', 'mafia', 'detective', C, C);
  const [mafia, detective, a, b] = t.game.players.slice(2).map(s => s.id);
  t.ref('night');
  whisper(t, 'p1', 'mafia', a);
  assert.deepEqual([papers(t).picks.mafia, papers(t).said.mafia, t.game.view('p1').tasks[0].kin], [[a], { p1: [a] }, { [mafia]: [] }]);
  t.ref('pick', { step: 'detective', id: b });
  assert.deepEqual([papers(t).picks.detective, t.game.steps().find(s => s.id === 'detective').who], [[b], [detective]]);
});

test('ترتيب الليل: طبيب، مافيا (والزعيم وياهم)، محقق، وبس الموجودين', () => {
  const t = started(8, { set: { on: { boss: true } } });
  t.ref('night');
  const steps = t.game.view('r').desk.night.steps;
  assert.deepEqual(steps.map(s => s.id), ['doctor', 'mafia', 'detective', 'dawn']);
  assert.deepEqual(new Set(steps[1].who), new Set([...t.has('mafia'), ...t.has('boss')]));
  const u = started(8, { set: { on: { doctor: false } } });
  u.ref('night');
  assert.deepEqual(u.game.steps().map(s => s.id), ['mafia', 'detective', 'dawn']);
  const g = started(10, { set: { preset: 'gangs' } });
  g.ref('night');
  assert.deepEqual(g.game.steps().map(s => s.id), ['doctor', 'mafia1', 'mafia2', 'detective', 'dawn']);
});

test('الضربة والحماية: ينقتل اللي ضربوه، إلا إذا الطبيب حماه', () => {
  const t = started(7), [a, b] = t.has('citizen');
  t.ref('night');
  t.ref('pick', { step: 'mafia', id: a }); t.ref('pick', { step: 'doctor', id: b });
  assert.deepEqual(t.game.view('r').desk.night.dead, [a]);
  t.ref('day');
  assert.equal(t.game.who(a).dead.how, 'night');
  assert.deepEqual(t.game.view(b).news, [{ id: a, how: 'night' }]);
  t.ref('night');
  t.ref('pick', { step: 'mafia', id: b }); t.ref('pick', { step: 'doctor', id: t.has('doctor')[0] });
  t.ref('pick', { step: 'doctor', id: t.has('detective')[0] }); // the referee changes his mind
  t.ref('pick', { step: 'mafia', id: t.has('detective')[0] });
  assert.deepEqual(t.game.view('r').desk.night.dead, []);
  t.ref('day');
  assert.deepEqual(t.game.view(b).news, []);
});

test('عصابتين: يموت واحد من كل عصابة تضرب', () => {
  const t = started(10, { set: { preset: 'gangs' } }), [a, b] = t.has('citizen');
  t.ref('night');
  t.ref('pick', { step: 'mafia1', id: a }); t.ref('pick', { step: 'mafia2', id: b });
  assert.deepEqual(t.game.view('r').desk.night.dead, [a, b]);
  t.ref('pick', { step: 'mafia2', id: a });
  assert.deepEqual(t.game.view('r').desk.night.dead, [a]);
});

test('الحكم يصلّح منو مات قبل الصبح، والتصليح يبقى', () => {
  const t = started(6), [a, b] = t.has('citizen');
  t.ref('night'); t.ref('pick', { step: 'mafia', id: a });
  const dead = () => t.game.view('r').desk.night.dead;
  for (const ids of [[b], [b]]) { t.ref('fall', { ids }); assert.deepEqual(dead(), [b], 'said twice is the same'); }
  t.ref('fall', { ids: [b, 'nobody', 7, null, b, 'r', '__proto__'] });
  assert.deepEqual(dead(), [b], 'only players with a card');
  for (const m of [{}, { ids: 'x' }, { ids: { length: 1 } }]) { t.ref('fall', m); assert.deepEqual(dead(), [b]); }
  t.ref('day');
  assert.equal(t.game.who(a).dead, null);
  assert.ok(t.game.who(b).dead);
});

test('المحقق: يعرف المافيا، والزعيم يطلع بريء', () => {
  const t = started(8, { set: { on: { boss: true } } });
  const ask = id => { t.ref('pick', { step: 'detective', id }); return t.game.view('r').desk.night.says.detective.yes; };
  t.ref('night');
  assert.equal(ask(t.has('mafia')[0]), true);
  assert.equal(ask(t.has('boss')[0]), false);
  assert.equal(ask(t.has('citizen')[0]), false);
  assert.throws(() => ask(t.has('detective')[0]), Oops);
});

test('قوانين الطبيب: يحمي نفسه؟ نفس الشخص ليلتين؟', () => {
  const strict = started(6, { set: { rules: { self: false, twice: false } } }), [doc] = strict.has('doctor'), [a] = strict.has('citizen');
  strict.ref('night');
  assert.throws(() => strict.ref('pick', { step: 'doctor', id: doc }), Oops);
  strict.ref('pick', { step: 'doctor', id: a });
  strict.ref('day'); strict.ref('night');
  assert.throws(() => strict.ref('pick', { step: 'doctor', id: a }), /البارحة/);
  strict.ref('day'); strict.ref('night');
  strict.ref('pick', { step: 'doctor', id: a }); // a night has passed

  const easy = started(6, { set: { rules: { self: true, twice: true } } }), [d] = easy.has('doctor');
  for (let i = 0; i < 3; i++) { easy.ref('night'); easy.ref('pick', { step: 'doctor', id: d }); easy.ref('day'); }
});

test('أول ليلة بلا قتل: المافيا تتعارف بس، والثانية عادية', () => {
  const t = started(7, { set: { rules: { calm: true } } }), [a] = t.has('citizen');
  t.ref('night');
  const [mafia] = t.game.steps();
  assert.deepEqual(t.game.steps().map(s => s.id), ['mafia', 'detective', 'dawn']);
  assert.ok(mafia.meet && !mafia.pick);
  t.ref('pick', { step: 'mafia', id: a }); // ignored
  t.ref('day');
  assert.deepEqual(t.game.news, []);
  t.ref('night');
  assert.deepEqual(t.game.steps().map(s => s.id), ['doctor', 'mafia', 'detective', 'dawn']);
});

test('دور مات صاحبه: ما ينادوه إذا الورق ينكشف، وينادوه تمويه إذا سر', () => {
  for (const reveal of [true, false]) {
    const t = started(7, { set: { rules: { reveal } } }), [doc] = t.has('doctor');
    t.ref('night'); t.ref('pick', { step: 'mafia', id: doc }); t.ref('day'); t.ref('night');
    const step = t.game.steps().find(s => s.kind === 'doctor');
    if (reveal) assert.equal(step, undefined); else assert.ok(step.decoy && !step.pick);
  }
});

test('ليل بالغلط: رجعة، وكلشي مثل ما چان', () => {
  const t = started(6), [a, b] = t.has('citizen');
  t.ref('night'); t.ref('pick', { step: 'mafia', id: a }); t.ref('day');
  t.ref('timer', { do: 'start', ms: 180_000 }); t.pass(60_000); t.ref('dead', { id: b, how: 'vote' });
  t.ref('night');
  t.pass(5000);
  t.ref('back');
  const v = t.game.view('p1');
  assert.deepEqual([v.phase, v.n, v.news.length], ['day', 1, 2]);
  assert.deepEqual(v.timer, { total: 180_000, left: 120_000, run: false });
  const u = started(5);
  u.ref('night'); u.ref('back');
  assert.deepEqual([u.game.phase, u.game.n], ['cards', 0]);
});

/* ---------- day ---------- */

test('ورقة الميت: تنكشف للكل لو تبقى سر، حسب القانون', () => {
  for (const reveal of [true, false]) {
    const t = started(6, { set: { rules: { reveal } } }), [a] = t.has('detective');
    t.ref('night'); t.ref('day'); t.ref('dead', { id: a, how: 'vote' });
    const seat = t.game.view('p1').seats.find(s => s.id === a);
    assert.equal(seat.dead, 'vote');
    assert.deepEqual(seat.card, reveal ? { role: 'detective', gang: 0 } : null);
    t.ref('alive', { id: a });
    assert.equal(t.game.view('p1').seats.find(s => s.id === a).dead, null);
    assert.deepEqual(t.game.view('p1').news, []);
  }
});

test('الحكم يبدل ورقة بنص اللعبة، وتتحدث يم صاحبها ويم المافيا', () => {
  const t = started(7), [a] = t.has('citizen'), [m1, m2] = t.has('mafia');
  t.act(a, 'seen');
  assert.ok(t.game.view('r').desk.seen.includes(a));
  t.ref('night'); t.ref('card', { id: a, role: 'mafia' }); t.ref('day');
  const v = t.game.view(a);
  assert.deepEqual([v.card.role, v.card.fresh], ['mafia', true]);
  assert.deepEqual(new Set(v.card.kin), new Set([m1, m2]));
  assert.ok(t.game.view(m1).card.kin.includes(a));
  assert.ok(!t.game.view('r').desk.seen.includes(a), 'he has not looked at the new one yet');
  t.act(a, 'seen');
  assert.equal(t.game.view(a).card.fresh, false);
  assert.throws(() => t.ref('card', { id: a, role: 'constructor' }), Oops);
  assert.throws(() => t.act('p1', 'card', { id: a, role: 'boss' }), Oops);
});

test('المؤقت: يبدي، يوگف، يكمّل، يزيد، وكل الموبايلات بنفس الوقت', () => {
  const t = started(5);
  t.ref('night'); t.ref('day'); t.ref('timer', { do: 'start', ms: 120_000 });
  t.pass(20_000);
  assert.deepEqual(t.game.view('p1').timer, { total: 120_000, left: 100_000, run: true });
  t.ref('timer', { do: 'pause' }); t.pass(50_000);
  assert.equal(t.game.view('p2').timer.left, 100_000);
  t.ref('timer', { do: 'more' }); t.ref('timer', { do: 'go' }); t.pass(10_000);
  assert.deepEqual(t.game.view('p3').timer, { total: 130_000, left: 120_000, run: true });
  t.pass(500_000);
  assert.equal(t.game.view('p3').timer.left, 0);
  t.ref('timer', { do: 'more' });
  assert.deepEqual(t.game.view('p3').timer, { total: 130_000, left: 30_000, run: true });
  t.ref('timer', { do: 'stop' });
  assert.equal(t.game.view('p3').timer, undefined);
  t.ref('timer', { do: 'start', ms: 1e12 });
  assert.equal(t.game.view('p3').timer.total, 1_200_000);
  assert.throws(() => t.act('p1', 'timer', { do: 'stop' }), Oops);
});

test('اللعبة تنبه الحكم من تبين خلصانة', () => {
  const t = started(7), hint = () => t.game.view('r').desk.hint, [m1, m2] = t.has('mafia');
  assert.equal(hint(), null);
  t.ref('night'); t.ref('day');
  const good = t.ids.slice(1).filter(x => x !== m1 && x !== m2);
  for (const id of good.slice(0, 2)) t.ref('dead', { id });
  assert.equal(hint(), null); // 2 against 3
  t.ref('dead', { id: good[2] });
  assert.equal(hint(), 'mafia');
  t.ref('dead', { id: m1 }); t.ref('dead', { id: m2 });
  assert.equal(hint(), 'town');
  const g = started(10, { set: { preset: 'gangs' } }), of = n => g.has('mafia').filter(id => g.game.who(id).card.gang === n);
  g.ref('night'); g.ref('day');
  for (const id of g.ids.slice(1).filter(x => !g.has('mafia').includes(x))) g.ref('dead', { id });
  assert.equal(g.game.view('r').desk.hint, null, 'the families still have each other');
  for (const id of of(2)) g.ref('dead', { id });
  assert.equal(g.game.view('r').desk.hint, 1);
});

test('النهاية: كل الورق ينكشف للكل، وبعدها لعبة ثانية بحكم ثاني', () => {
  const t = started(5);
  t.ref('night'); t.ref('day');
  t.act('r', 'over', { win: 'nobody' });
  assert.equal(t.game.phase, 'day');
  t.ref('over', { win: 'town' });
  const v = t.game.view('p1');
  assert.deepEqual([v.phase, v.win, v.games], ['over', 'town', 1]);
  assert.equal(v.seats.filter(s => s.card).length, 5);
  t.act('r', 'again');
  assert.deepEqual([t.game.phase, t.game.ref], ['lobby', 'p1']);
  assert.ok(t.game.list.every(s => !s.card && !s.dead));
  t.act('r', 'set', { rotate: false }); t.act('r', 'start');
  t.act('p1', 'night'); t.act('p1', 'day'); t.act('p1', 'over', { win: 'mafia' }); t.act('p1', 'again');
  assert.equal(t.game.ref, 'p1', 'stays when it does not rotate');
});

/* ---------- people ---------- */

test('شغل الحكم للحكم، وشغل المضيف للمضيف', () => {
  const t = table(5);
  for (const a of ['set', 'ref', 'kick', 'bots', 'start']) assert.throws(() => t.act('p1', a, { id: 'p2' }), /المضيف/);
  t.act('r', 'ref', { id: 'p1' }); t.act('r', 'start');
  for (const a of ['night', 'timer', 'dead', 'alive', 'card', 'over', 'pick', 'fall', 'day', 'step', 'back']) {
    assert.throws(() => t.act('r', a, { id: 'p2' }), /الحكم/, `the host is a player now: ${a}`);
    assert.throws(() => t.act('p2', a, { id: 'p2' }), /الحكم/);
  }
  assert.equal(t.game.view('r').desk, undefined);
  assert.throws(() => t.act('p1', 'toString'), Oops);
  assert.throws(() => t.act('nobody', 'night'), Oops);
});

test('ما تبدي بأقل من ٤، ولا بورق ما يساوي اللاعبين', () => {
  assert.throws(() => table(3).act('r', 'start'), Oops);
  const t = table(6);
  t.act('r', 'set', { citizens: 1 });
  assert.equal(t.game.view('p1').plan.why, 'short');
  assert.throws(() => t.act('r', 'start'), Oops);
  t.act('r', 'set', { citizens: null }); t.act('r', 'start');
  assert.equal(t.game.phase, 'cards');
});

test('الغرفة تاخذ ١٢ لاعب والحكم، والوهمي يفسح المجال للحقيقي', () => {
  const t = table(12);
  assert.throws(() => t.game.join({ id: 'x', name: 'زايد', face: '0000' }), /متروسة/);
  const u = table(1);
  u.act('r', 'bots', { to: 12 });
  assert.equal(u.game.players.length, 12);
  u.game.join({ id: 'x', name: 'حقيقي', face: '0000' });
  assert.equal(u.game.players.length, 12);
  assert.equal(u.game.list.filter(s => s.bot).length, 10);
  assert.throws(() => u.act('r', 'ref', { id: 'b0' }), /وهمي/);
  u.act('r', 'bots', { to: 0 });
  assert.equal(u.game.list.some(s => s.bot), false);
});

test('تجربة من شخص واحد: وهميين يكمّلون العدد ويلعبون عادي', () => {
  const t = table(1);
  t.act('r', 'bots', { to: 4 }); t.act('r', 'start');
  assert.equal(t.game.list.filter(s => s.card).length, 4);
  assert.equal(t.game.view('r').desk.seen.length, 3, 'pretend players have looked already');
  t.ref('night'); t.ref('pick', { step: 'mafia', id: 'b0' }); t.ref('day');
  assert.equal(t.game.who('b0').dead.how, 'night');
});

test('أسامي متشابهة تتميز، والفارغ ينرفض، والوجه الغلط يتبدل', () => {
  const t = table(0);
  t.game.join({ id: 'a', name: '  علي  ', face: '1532', g: 'm' });
  t.game.join({ id: 'b', name: 'علي', face: 'zzzz', g: 'f' });
  t.game.join({ id: 'c', name: 'عَلي', face: null });
  assert.deepEqual(['a', 'b', 'c'].map(x => t.game.who(x).name), ['علي', 'علي ٢', 'عَلي ٣']);
  assert.match(t.game.who('b').face, /^[0-9a-z]{4}$/);
  assert.notEqual(t.game.who('b').face, 'zzzz');
  assert.throws(() => t.game.join({ id: 'd', name: ' \u202e ' }), Oops);
  t.act('a', 'me', { name: 'علي', face: '2222' }); // his own name is not taken
  assert.deepEqual([t.game.who('a').name, t.game.who('a').face], ['علي', '2222']);
});

test('اللي يجي بنص اللعبة ينتظر، والحكم يگدر ينطيه ورقة', () => {
  const t = started(5);
  t.game.join({ id: 'late', name: 'متأخر', face: '0000' });
  const v = t.game.view('late');
  assert.equal(v.card, undefined);
  assert.equal(v.seats.find(s => s.id === 'late').out, true);
  assert.throws(() => t.ref('dead', { id: 'late' }) ?? t.ref('night') ?? t.ref('pick', { step: 'mafia', id: 'late' }), Oops);
  t.ref('card', { id: 'late', role: 'citizen' }); t.ref('day');
  assert.equal(t.game.view('late').card.role, 'citizen');
});

test('المضيف يغيب: غيره يضغط الأزرار بعد دقيقة، ومن يرجع ترجعله', () => {
  const t = table(4);
  t.game.disconnect('r');
  t.pass(AWAY - 1000);
  assert.equal(t.game.host, 'r', 'he is only sending the link');
  const c = t.changes;
  t.pass(2000);
  assert.ok(t.changes > c, 'the phones hear about it');
  assert.equal(t.game.host, 'p1');
  t.act('p1', 'set', { rotate: false });
  t.game.connect('r');
  assert.equal(t.game.host, 'r');
});

test('موبايل الحكم ينطفي بالليل: بعد دقيقة الكل يعرف، والمضيف يوگف اللعبة', () => {
  const t = table(5);
  t.act('r', 'ref', { id: 'p2' });
  t.act('r', 'start'); t.ref('night');
  const { changes } = t, view = id => { const { seats, ...v } = t.game.view(id); return { ...v, seats: seats.map(({ on, ...s }) => s) }; }, usual = JSON.stringify(view('p1'));
  t.game.disconnect('p2');
  t.pass(AWAY - 1000);
  assert.equal(JSON.stringify(view('p1')), usual, 'a phone that naps for a moment is nobody\'s business');
  t.pass(1100);
  assert.ok(t.changes >= changes + 2, 'the others are told without anybody pressing');
  assert.equal(t.game.view('p1').lost, true);
  for (const id of ['r', 'p3', 'p4', 'p5']) assert.equal(t.game.view(id).lost, true, 'all of them');
  t.game.connect('p2');
  assert.equal(JSON.stringify(view('p1')), usual, 'he is back, the night goes on where it was');
  assert.ok(t.game.view('p2').desk.night);
  t.game.disconnect('p2'); t.pass(AWAY + 100);
  assert.throws(() => t.act('p1', 'stop'), Oops);
  t.act('r', 'stop');
  assert.deepEqual([t.game.phase, t.game.lost, t.game.view('p1').lost], ['lobby', false, undefined]);
  // the host and the referee are one phone: the next one in the room may stop it
  const u = table(4);
  u.act('r', 'start'); u.ref('night'); u.game.disconnect('r'); u.pass(AWAY + 100);
  assert.equal(u.game.view('p1').host, 'p1');
  u.act('p1', 'stop');
  assert.equal(u.game.phase, 'lobby');
});

test('الحكم يطلع بنص اللعبة: محد غيره يشوف الورق، نرجع للغرفة', () => {
  const t = started(5);
  t.ref('night'); t.game.leave('r');
  assert.equal(t.game.phase, 'lobby');
  assert.ok(t.game.list.every(s => !s.card));
  assert.deepEqual([t.game.host, t.game.ref], ['p1', 'p1']);
  const u = started(5);
  u.game.leave('p3');
  assert.equal(u.game.phase, 'cards', 'a player who leaves does not end the game');
});

test('الطرد من الغرفة', () => {
  const t = table(5);
  t.act('r', 'kick', { id: 'p2' });
  assert.deepEqual(t.kicked, ['p2']);
  assert.equal(t.game.who('p2'), undefined);
  assert.throws(() => t.act('r', 'kick', { id: 'r' }), Oops);
  assert.throws(() => t.act('r', 'kick', { id: 'p2' }), Oops);
});

/* ---------- chaos ---------- */

test('فوضى: ناس تضغط أي شي بأي وقت، وما يخرب شي ولا ينفضح سر', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const rng = seeded(seed), t = table(10, { seed }), any = a => a[Math.floor(rng() * a.length)];
    const junk = [undefined, null, -1, 3, 1e9, '', 'x', {}, [], true, NaN, '__proto__'];
    let born = 0;
    for (let i = 0; i < 3000; i++) {
      const ids = t.game.list.map(s => s.id), id = any(ids), g = t.game;
      const act = any(['set', 'ref', 'kick', 'bots', 'start', 'start', 'night', 'night', 'day', 'day', 'back', 'step', 'pick', 'pick', 'fall', 'dead', 'alive', 'card', 'timer', 'over', 'again', 'again', 'stop', 'me', 'seen', 'what', 'choose', 'choose', 'choose']);
      const m = {
        t: act, id: any([...ids, ...junk]), step: any(['doctor', 'mafia', 'mafia1', 'detective', 'guess', 'dawn', ...junk]), role: any([...roles, ...junk]), gang: any([1, 2, ...junk]),
        do: any(['start', 'pause', 'go', 'more', 'stop', ...junk]), ms: any([60_000, 1, ...junk]), win: any(['town', 'mafia', 1, 2, ...junk]), i: any([0, 1, 2, ...junk]), to: any([0, 4, 12, ...junk]),
        preset: any(['classic', 'surprise', 'gangs', 'custom', ...junk]), on: any([{ boss: true }, { doctor: false, boss: 'x' }, ...junk]), rules: any([{ reveal: false }, { reveal: true, calm: true }, ...junk]),
        mafia: any([1, 2, ...junk]), citizens: any([null, null, null, 2]), ids: any([[], [any(ids), any(ids)], [any(junk)], ...junk]), name: any(['علي', 'x'.repeat(500), ...junk]), face: any(['1234', ...junk]), how: any(['vote', ...junk]),
      };
      const who = rng() < 0.55 ? g.ref : rng() < 0.5 ? g.host : id;
      try { if (act !== 'stop' || rng() < 0.05) g.act(who, m); } catch (e) { if (!(e instanceof Oops)) throw e; }
      if (rng() < 0.03) g.disconnect(id);
      if (rng() < 0.05) g.connect(id);
      if (rng() < 0.01 && ids.length > 3) g.leave(id);
      if (rng() < 0.03) try { g.join({ id: `n${born++}`, name: `جديد ${born}`, face: '0000' }); } catch (e) { if (!(e instanceof Oops)) throw e; }
      t.pass(rng() * 20_000);

      assert.ok(g.list.length <= 13);
      assert.ok(g.who(g.ref) && g.who(g.host), 'there is always a referee and a host');
      for (const s of g.list) {
        const v = JSON.parse(JSON.stringify(g.view(s.id)));
        if (s.id === g.ref || g.phase === 'over') continue;
        assert.equal(v.desk, undefined);
        for (const x of v.seats ?? []) assert.ok(!x.card || (x.dead && g.set.rules.reveal), 'only open cards');
        // at night a phone asks its owner, and hears of a family only when it is his
        const card = g.who(s.id).card, kind = { doctor: 'doctor', detective: 'detective', ...(card && mob(card.role) && { [card.role]: 'mafia' }) }[card?.role];
        assert.equal(!!v.tasks, g.phase === 'night' && !!card && !s.dead);
        for (const x of v.tasks ?? []) assert.ok(x.kind === 'guess' || ROLES[card.role].wakes.includes(x.kind), `${x.kind} for ${card.role}`);
        if (kind !== 'mafia') assert.ok(!JSON.stringify(v.tasks ?? []).includes('"kin"'));
      }
    }
  }
});
