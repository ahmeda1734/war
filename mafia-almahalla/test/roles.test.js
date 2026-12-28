// Every character does what its card says, with a referee. p1, p2, … hold the cards in the order they are dealt.
import assert from 'node:assert/strict';
import test from 'node:test';
import { ROLES, SPECIALS } from '../public/js/shared/roles.js';
import { Oops } from '../server/game.js';
import { YES } from '../server/night.js';
import { table } from './table.js';

const round = (...roles) => table(roles.length).deal(...roles);
const C = 'citizen';
const role = (t, id) => t.game.who(id).card.role;
const says = (t, step, id) => { t.ref('pick', { step, id }); return t.game.view('r').desk.night.says[step]; };
const vote = (t, id) => t.ref('dead', { id, how: 'vote' });
const dead = (t, id) => !!t.game.who(id).dead;
const hint = t => t.game.view('r').desk.hint;
const win = (t, w) => { t.ref('over', { win: w }); return t.game.won; };

test('المافيا كلها تنگعد سوا بخطوة وحدة، وأهل الشغلات يشتغلون بعدها', () => {
  const t = round('mafia', 'boss', 'son', 'bomber', 'forger', 'hush', 'spy', 'traitor', 'detective', C, C, C);
  t.ref('night');
  const { steps } = t.game.view('r').desk.night;
  assert.deepEqual(steps.map(s => s.id), ['mafia', 'forger', 'detective', 'spy', 'hush', 'dawn']);
  assert.deepEqual(steps[0].who, ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8']);
  for (const id of steps[0].who) assert.ok(t.game.view(id).tasks.some(x => x.id === 'mafia'), `${id} is asked with them`);
  t.ref('day');
  assert.equal(t.game.view('p8').card.kin.length, 7);
});

test('ابن الزعيم: من يروح، ياخذون ثاره باثنين ليلة وحدة', () => {
  const t = round('mafia', 'son', 'detective', C, C, C, C, C);
  t.night();
  vote(t, 'p2');
  assert.deepEqual(t.night({ mafia: ['p4', 'p5'] }), ['p4', 'p5']);
  t.ref('night');
  t.ref('pick', { step: 'mafia', ids: ['p6', 'p7'] });
  assert.deepEqual(t.game.view('r').desk.night.dead, ['p7'], 'one a night again');
});

test('أبو الطگاگيات: يفجّر روحه بالنهار وياخذ واحد وياه، ومحد غيره يگدر', () => {
  const t = round('bomber', 'mafia', C, C, C, C, C);
  t.act('p1', 'boom', { id: 'p3' });
  assert.ok(!dead(t, 'p1'), 'not before the first morning');
  t.night();
  assert.throws(() => t.act('p3', 'boom', { id: 'p1' }), Oops);
  assert.throws(() => t.act('p1', 'boom', { id: 'p1' }), Oops);
  t.act('p1', 'boom', { id: 'p4' });
  assert.deepEqual(t.game.news, [{ id: 'p1', how: 'boom' }, { id: 'p4', how: 'boom' }]);
  assert.throws(() => t.act('p1', 'boom', { id: 'p5' }), Oops, 'once');
});

test('المزوّر يلبّس واحد تهمة لليلة وحدة، والمشبوه تهمته دائمة', () => {
  const t = round('forger', 'mafia', 'detective', 'suspect', C, C, C);
  t.ref('night'); t.ref('pick', { step: 'forger', id: 'p5' });
  assert.deepEqual(['p5', 'p6', 'p4', 'p1'].map(id => says(t, 'detective', id).yes), [true, false, true, true]);
  t.ref('day'); t.ref('night');
  assert.equal(says(t, 'detective', 'p5').yes, false);
});

test('المسكّت والعجوز: يوم واحد بس، والكل يعرف منو', () => {
  const t = round('hush', 'granny', C, C, C, C);
  t.night({ hush: 'p3', granny: 'p4' });
  const seat = id => t.game.view('p6').seats.find(s => s.id === id);
  assert.deepEqual([seat('p3').quiet, seat('p3').gone, seat('p4').quiet, seat('p4').gone], [true, undefined, undefined, true]);
  t.night();
  assert.deepEqual([seat('p3').quiet, seat('p4').gone], [undefined, undefined]);
});

test('الجاسوس يعرف المحقق، والعين تعرف المافيا وهم ما يعرفوها، والشاهد يعرف المحقق', () => {
  const t = round('spy', 'mafia', 'eye', 'detective', 'beholder', C, C);
  t.ref('night');
  assert.deepEqual([says(t, 'spy', 'p4').yes, says(t, 'spy', 'p5').yes], [true, false]);
  assert.equal(says(t, 'detective', 'p3').yes, false, 'she looks innocent');
  t.ref('day');
  assert.deepEqual(t.game.view('p3').card.kin, ['p1', 'p2']);
  assert.deepEqual(t.game.view('p1').card.kin, ['p2']);
  assert.deepEqual(t.game.view('p5').card.kin, ['p4']);
  assert.equal(t.game.view('p4').card.kin, undefined);
  for (const id of ['p4', 'p5', 'p6']) t.ref('dead', { id });
  assert.equal(hint(t), 'mafia', 'the eye is not counted, on either side of the family: 2 against 2');
});

test('مساعد المحقق يستلم الشغل، والمقلّد ياخذ ورقة صاحبه وفريقه', () => {
  const t = round('mafia', 'detective', 'helper', 'mimic', C, C, C, C);
  t.night({ mimic: 'p1', mafia: 'p2' });
  assert.equal(role(t, 'p3'), 'detective');
  assert.equal(t.game.view('p3').card.fresh, true);
  t.ref('night');
  assert.equal(t.game.steps().some(s => s.kind === 'mimic'), false, 'asked once');
  assert.deepEqual(t.game.steps().find(s => s.kind === 'detective').who, ['p3']);
  t.ref('day');
  vote(t, 'p1');
  assert.equal(role(t, 'p4'), 'mafia');
  assert.equal(hint(t), null, 'the family goes on with him');
});

test('العطّارة: الدوا ينقذ، والسم يقتل، وكل قنينة مرة', () => {
  const t = round('mafia', 'witch', C, C, C, C, C, C);
  assert.deepEqual(t.night({ mafia: 'p3', cure: 'p3', poison: 'p4' }), ['p4']);
  t.ref('night');
  const [, cure, poison] = t.game.steps();
  assert.deepEqual([cure.kind, cure.pick, cure.decoy, poison.pick], ['cure', false, 'used', false], 'she is still called, nobody hears that they are empty');
  const u = round('mafia', 'witch', C, C); u.ref('night');
  assert.throws(() => u.ref('pick', { step: 'poison', id: 'p2' }), Oops, 'not herself');
});

test('القنّاص: يصيب المذنب، وإذا طلع بريء يروح هو بداله', () => {
  const t = round('mafia', 'sniper', 'killer', 'doctor', C, C, C);
  assert.deepEqual(t.night({ sniper: 'p5' }), ['p2']);
  const u = round('mafia', 'sniper', 'killer', 'doctor', C, C, C);
  assert.deepEqual(u.night({ sniper: 'p1' }), ['p1']);
  assert.deepEqual(u.night({ sniper: 'p3' }), ['p3']);
  const v = round('mafia', 'sniper', C, 'doctor', C);
  assert.deepEqual(v.night({ sniper: 'p3', doctor: 'p2' }), [], 'the doctor saves him from himself');
});

test('المفتّش يفحص ثلاثة سوا، مرة باللعبة، والميت ما ينحسب جار', () => {
  const t = round('mafia', C, 'inspector', C, C, C);
  t.ref('night');
  assert.deepEqual(says(t, 'inspector', 'p2'), { yes: true, near: ['p3', 'p1'] });
  assert.deepEqual(says(t, 'inspector', 'p6'), { yes: true, near: ['p1', 'p5'] }, 'the circle closes');
  assert.equal(says(t, 'inspector', 'p1').yes, true);
  assert.equal(says(t, 'inspector', 'p4').yes, false);
  t.ref('day'); vote(t, 'p6'); t.ref('night');
  assert.equal(t.game.steps().find(s => s.kind === 'inspector').pick, false);
  const u = round('mafia', C, C, C, 'inspector', C);
  u.night({ mafia: 'p6' }); u.ref('night');
  assert.deepEqual(says(u, 'inspector', 'p5'), { yes: true, near: ['p1', 'p4'] });
});

test('أبو الثار ياخذ وياه اللي براسه، بالليل وبالنهار', () => {
  const t = round('mafia', 'avenger', C, C, C, C, C);
  assert.deepEqual(t.night({ mafia: 'p2', avenger: 'p1' }), ['p2', 'p1']);
  const u = round('mafia', 'avenger', C, C, C, C, C);
  u.night({ avenger: 'p3' });
  u.night({ avenger: 'p4' });
  vote(u, 'p2');
  assert.deepEqual(u.game.news.map(x => [x.id, x.how]), [['p2', 'vote'], ['p4', 'with']]);
});

test('أبو النخوة يطلع بدال اللي اختاره، لليوم البعده بس', () => {
  const t = round('mafia', 'hero', C, C, C, C, C);
  t.night({ hero: 'p3' });
  vote(t, 'p3');
  assert.deepEqual([dead(t, 'p2'), dead(t, 'p3')], [true, false]);
  const u = round('mafia', 'hero', C, C, C, C, C);
  u.night({ hero: 'p3' }); u.night();
  vote(u, 'p3');
  assert.deepEqual([dead(u, 'p2'), dead(u, 'p3')], [false, true]);
});

test('ابن الأكابر: أول طردة تكشف ورقته وبس، والثانية ما ترحم', () => {
  const t = round('mafia', 'prince', C, C, C, C);
  t.night();
  vote(t, 'p2');
  const seat = () => t.game.view('p5').seats.find(s => s.id === 'p2');
  assert.deepEqual([seat().dead, seat().open, seat().card], [null, true, { role: 'prince', gang: 0 }]);
  t.night(); vote(t, 'p2');
  assert.equal(seat().dead, 'vote');
});

test('أبو العضلات يموت بعد ليلة، والملعون يصير منهم', () => {
  const t = round('mafia', 'tough', 'cursed', C, C, C, C);
  assert.deepEqual(t.night({ mafia: 'p2' }), []);
  assert.deepEqual(t.night({ mafia: 'p3' }), ['p2'], 'and the cursed one is still there');
  assert.equal(role(t, 'p3'), 'mafia');
  assert.equal(t.game.view('p3').card.fresh, true);
  assert.deepEqual(t.game.view('p1').card.kin, ['p3']);
  const u = round('mafia', 'tough', 'cursed', 'killer', 'doctor', C, C);
  assert.deepEqual(u.night({ killer: 'p3' }), ['p3'], 'only the family turns him');
  assert.deepEqual(u.night({ mafia: 'p2', doctor: 'p2' }), []);
  assert.deepEqual(u.night(), [], 'saved is saved');
});

test('أبو الزكام: العصابة اللي قتلته ما تقتل الليلة البعدها', () => {
  const t = round('mafia', 'sick', C, C, C, C, C);
  t.night({ mafia: 'p2' });
  t.ref('night');
  const [step] = t.game.steps();
  assert.deepEqual([step.kind, step.sick, step.pick], ['mafia', true, false]);
  t.ref('day'); t.ref('night');
  assert.equal(t.game.steps()[0].pick, true);
  const u = round('mafia1', 'mafia2', 'sick', C, C, C, C, C, C, C);
  u.night({ mafia2: 'p3' }); u.ref('night');
  assert.deepEqual(u.game.steps().slice(0, 2).map(s => s.pick), [true, false], 'the other family is healthy');
});

test('الأخوان: يعرفون بعض، وثنينهم أبرياء', () => {
  const t = round('mafia', 'brother', 'brother', C, C);
  assert.deepEqual([t.game.view('p2').card.kin, t.game.view('p3').card.kin, t.game.view('p4').card.kin], [['p3'], ['p2'], undefined]);
});

test('أبو المولدة: ليلة بلا كهربا، كلشي يخرب ومحد يخسر شغلته', () => {
  const t = round('mafia', 'power', 'witch', 'matchmaker', 'detective', 'doctor', C, C, C);
  assert.deepEqual(t.night({ power: YES, mafia: 'p7', poison: 'p8', match: ['p7', 'p8'], detective: 'p1' }), []);
  assert.deepEqual(t.game.view('p9').paper, { cut: true });
  t.ref('night');
  assert.ok(!t.game.steps().some(s => s.kind === 'power'), 'once');
  assert.ok(t.game.steps().find(s => s.kind === 'poison').pick && t.game.steps().some(s => s.kind === 'match'), 'the rest can still be done');
});

test('أبو المشاكل: باچر طردتين، مرة باللعبة', () => {
  const t = round('mafia', 'trouble', C, C, C, C);
  t.night({ trouble: YES });
  assert.deepEqual([t.game.rounds, t.game.view('p5').paper], [2, { two: true }]);
  t.night();
  assert.deepEqual([t.game.rounds, t.game.view('p5').paper], [1, {}]);
  t.ref('night');
  assert.ok(!t.game.steps().some(s => s.kind === 'trouble'));
});

test('أبو الچلب: الكل يسمع النباح إذا يمّه مافيا', () => {
  const t = round('mafia', 'dog', C, C, C, C);
  t.night();
  assert.deepEqual(t.game.view('p6').paper, { bark: true });
  vote(t, 'p1'); t.night();
  assert.deepEqual(t.game.view('p6').paper, {});
});

test('النايم يعرف نفسه بالليلة الثالثة، والحكم يعرفه من البداية', () => {
  const t = round('mafia', 'sleeper', C, C, C, C);
  t.game.who('p2').card.later = 'sniper';
  assert.deepEqual([t.game.view('p2').card.role, t.game.view('r').seats.find(s => s.id === 'p2').card.role], [C, 'sleeper']);
  t.night();
  assert.equal(t.game.view('p2').card.role, C);
  t.night();
  assert.deepEqual([t.game.view('p2').card.role, t.game.view('p2').card.fresh], ['sniper', true]);
  t.ref('night');
  assert.ok(t.game.steps().some(s => s.kind === 'sniper'));
});

test('الشبح: يموت أول ليلة ويكتب حرف باليوم', () => {
  const t = round('mafia', 'ghost', C, C, C, C, C);
  assert.throws(() => { t.ref('night'); t.ref('day'); t.act('p3', 'letter', { c: 'س' }); }, Oops);
  assert.ok(dead(t, 'p2'));
  assert.equal(t.game.view('p2').card.wrote, false);
  for (const c of ['', '7', ' ', '😀', 5]) assert.throws(() => t.act('p2', 'letter', { c }), Oops);
  t.act('p2', 'letter', { c: 'سامر' });
  assert.throws(() => t.act('p2', 'letter', { c: 'ا' }), Oops);
  assert.deepEqual([t.game.view('p5').letters, t.game.view('p2').card.wrote], ['س', true]);
  t.night(); t.act('p2', 'letter', { c: 'ا' });
  assert.equal(t.game.view('p5').letters, 'سا');
});

test('الخطّابة: يروح واحد يروح الثاني، وتفوز إذا بقوا', () => {
  const t = round('mafia', 'matchmaker', C, C, C, C, C);
  t.ref('night'); t.ref('pick', { step: 'match', ids: ['p3'] }); t.ref('day');
  t.ref('night');
  assert.ok(t.game.steps().some(s => s.kind === 'match'), 'one alone is not a couple: she is asked again');
  t.ref('pick', { step: 'match', ids: ['p1', 'p3'] }); t.ref('day');
  assert.deepEqual([t.game.view('p3').card.bond, t.game.view('p1').card.bond, t.game.view('p4').card.bond], ['p1', 'p3', undefined]);
  vote(t, 'p3');
  assert.deepEqual([dead(t, 'p1'), hint(t)], [true, 'town']);
  assert.ok(!win(t, 'town').includes('p2'));
  const u = round('mafia', 'matchmaker', C, C, C);
  u.night({ match: ['p3', 'p4'] }); vote(u, 'p1');
  assert.deepEqual(win(u, 'town'), ['p2', 'p3', 'p4', 'p5']);
});

test('الخاين يفوز وحده إذا بقى آخر واحد من المافيا، والباقي ينقهرون', () => {
  const t = round('mafia', 'traitor', C, C, C, C);
  t.night(); vote(t, 'p1');
  for (const id of ['p3', 'p4', 'p5']) t.ref('dead', { id });
  assert.equal(hint(t), 'traitor');
  assert.deepEqual(win(t, 'traitor'), ['p2']);
  const u = round('mafia', 'traitor', C, C, C);
  u.night(); u.ref('dead', { id: 'p3' });
  assert.equal(hint(u), 'mafia');
  assert.deepEqual(win(u, 'mafia'), ['p1']);
});

test('السفّاح يلعب لحد ما يبقى وحده، والمشاغب يفوز من يروحون ثنينهم', () => {
  const t = round('mafia', 'killer', 'rascal', C, C, C, C);
  assert.deepEqual(t.night({ rascal: ['p4', 'p5'], mafia: 'p4', killer: 'p5' }), ['p4', 'p5']);
  vote(t, 'p1');
  assert.equal(hint(t), null, 'no mafia any more, but he goes on');
  t.ref('dead', { id: 'p6' }); assert.equal(hint(t), null);
  t.ref('dead', { id: 'p7' }); assert.equal(hint(t), 'killer');
  assert.deepEqual(win(t, 'killer'), ['p2', 'p3']);
});

test('محد بقى: محد فاز', () => {
  const t = round('mafia', 'avenger', C, C);
  t.night({ avenger: 'p1' });
  for (const id of ['p3', 'p4']) t.ref('dead', { id });
  vote(t, 'p2');
  assert.equal(hint(t), 'none');
  assert.deepEqual(win(t, 'none'), []);
});

test('ليالي عشوائية بكل الشخصيات: ولا وحدة توگع اللعبة', () => {
  let seed = 11;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  for (let g = 0; g < 250; g++) {
    const n = 5 + (g % 8), t = table(n, { seed: g + 1, set: { preset: ['chaos', 'surprise', 'gangs'][g % 3 === 2 && n < 10 ? 0 : g % 3], rules: { reveal: g % 2 === 0, calm: g % 5 === 0 } } });
    t.act('r', 'start');
    for (let k = 0; k < 9 && t.game.phase !== 'over'; k++) {
      t.ref('night');
      for (const step of t.game.steps()) {
        if (!step.pick || rnd(5) === 0) continue;
        const who = t.game.list.filter(s => s.card && !s.dead && !step.ban[s.id]).map(s => s.id), ids = step.yes ? [YES] : Array.from({ length: step.count }, () => who[rnd(who.length)]);
        if (ids.every(Boolean)) t.ref('pick', { step: step.id, ids });
      }
      const { night } = t.game.view('r').desk;
      t.ref('day');
      assert.deepEqual(new Set(t.game.news.map(x => x.id)), new Set(night.dead));
      for (const id of t.ids) t.game.view(id);
      const alive = t.game.list.filter(s => s.card && !s.dead);
      if (alive.length && !hint(t)) vote(t, alive[rnd(alive.length)].id);
      if (hint(t)) { t.ref('over', { win: hint(t) }); assert.equal(t.game.phase, 'over'); for (const id of t.game.won) assert.ok(t.game.who(id).card); }
    }
  }
});

test('كل شخصية إلها اختبار بهذا الملف', async () => {
  const { readFile } = await import('node:fs/promises'), text = await readFile(new URL(import.meta.url), 'utf8');
  // the plain ones are in game.test.js, those of the vote in auto.test.js
  for (const r of SPECIALS) if (!['mayor', 'goat', 'fool', 'dove'].includes(r)) assert.ok(text.includes(`'${r}'`), `${r}: ${ROLES[r].name}`);
});
