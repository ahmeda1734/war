// The order of the night: who is asked, whom they may point at, and what it adds up to in the morning.
// Plain functions, the same with a referee and without one. What has to be remembered from one night to the next is `mem`.
import { ROLES, looksMafia, mob, team } from '../public/js/shared/roles.js';

/** For the steps that are a question with «إي» as an answer, not a person. */
export const YES = 'yes';
/**
 * In the order they are called.
 *   family  with two families each one is called on its own      kills  not in a first night without blood
 *   first   asked until it is done, all of it, then never again   once   may be used one time in the game
 *   yes     «إي» or nothing, instead of a person                  asks   gets an answer
 *   count   how many are pointed at (1)                           self   may point at himself
 */
const STEPS = [
  { kind: 'power', yes: true, once: true },
  { kind: 'match', first: true, count: 2 },
  { kind: 'mimic', first: true },
  { kind: 'rascal', first: true, count: 2 },
  { kind: 'doctor', kills: true, self: true },
  { kind: 'mafia', family: true, self: true },
  { kind: 'killer', kills: true },
  { kind: 'cure', kills: true, once: true, self: true },
  { kind: 'poison', kills: true, once: true },
  { kind: 'sniper', kills: true },
  { kind: 'forger' },
  { kind: 'detective', asks: true },
  { kind: 'spy', asks: true },
  { kind: 'inspector', asks: true, once: true, self: true },
  { kind: 'hush' },
  { kind: 'granny' },
  { kind: 'avenger' },
  { kind: 'hero' },
  { kind: 'trouble', yes: true, once: true },
];
const ONCE = STEPS.filter(s => s.first || s.once).map(s => s.kind);

/** What the night has to remember. Targets are kept by the id of whoever chose them. */
export const blank = () => ({
  doctor: [],      // protected the night before
  used: {},        // steps of first and once that are done
  bond: [],        // the two the matchmaker tied together
  mimic: {}, rascal: {}, avenger: {}, hero: {},
  doomed: [],      // hit, and still on his feet for a day
  rage: [],        // families (0 when there is only one) whose son of the boss is dead: two tonight
  sick: [],        // families that caught a cold: none tonight
});

/**
 * seats [{ id, card: { role, gang }, dead }], rules, n the number of the night, gangs 1 or 2, mem as above.
 * Only characters somebody has are called. When all of a kind are dead and everybody has seen their card there is
 * nobody to call; while the cards of the dead stay secret they are still called (`decoy`), or the silence tells.
 */
export function script({ seats, rules, n, gangs, mem = blank() }) {
  const calm = rules.calm && n === 1, out = [];
  for (const { kind, family, first = false, once, kills, yes = false, asks = false, count = 1, self } of STEPS) {
    if (calm && kills) continue; // nothing to protect from
    if (mem.used[kind] && (first || yes)) continue; // over, and everybody has noticed
    for (const gang of family && gangs > 1 ? [1, 2] : [0]) {
      const all = seats.filter(s => s.card && ROLES[s.card.role].wakes?.includes(kind) && (!gang || s.card.gang === gang));
      const alive = all.filter(s => !s.dead).map(s => s.id);
      if (!all.length || (!alive.length && (rules.reveal || first))) continue;
      // a second one of a kind (somebody has taken over the card of the dead) has a step of his own
      for (const [i, who] of (family || !alive.length ? [alive] : alive.map(id => [id])).entries()) {
        const ban = {}, mafia = kind === 'mafia', idle = !who.length || (once && !!mem.used[kind]) || (mafia && (calm || mem.sick.includes(gang)));
        if (!self || (kind === 'doctor' && !rules.self)) for (const id of who) ban[id] = 'self';
        if (kind === 'doctor' && !rules.twice) for (const id of mem.doctor) ban[id] ??= 'twice';
        out.push({
          id: `${kind}${gang || ''}${i ? `~${i + 1}` : ''}`, kind, gang, who, ban, yes, asks, first, count: mafia && mem.rage.includes(gang) ? 2 : count,
          decoy: !who.length ? 'dead' : idle && !mafia ? 'used' : false, meet: mafia && calm, sick: mafia && !calm && mem.sick.includes(gang), pick: !idle,
        });
      }
    }
  }
  return [...out, { id: 'dawn', kind: 'dawn', gang: 0, who: [], ban: {}, pick: false }];
}

/** The steps of one kind in which something was chosen. Half a pair is nothing. */
const done = (steps, picks, kind) => steps.filter(s => s.kind === kind && s.pick && picks[s.id]?.length >= (s.first ? s.count : 1));
/** What was pointed at in all steps of one kind. */
export const got = (steps, picks, kind) => done(steps, picks, kind).flatMap(s => picks[s.id]);
/** Step by step: { whoever chose: the first one chosen }. */
const each = (steps, picks, kind) => Object.fromEntries(done(steps, picks, kind).map(s => [s.who[0], picks[s.id][0]]));

/** Whom this one takes along: the other half of a pair, and the one an avenger has in mind. */
export const along = (id, { bond, avenger }, seat) => [
  ...(bond.includes(id) ? bond.filter(x => x !== id) : []),
  ...(seat(id)?.card?.role === 'avenger' && avenger[id] ? [avenger[id]] : []),
];

/**
 * Who does not wake up, if it is left at what was pointed at. → { dead: Map of id to who did it, turned, doomed, cut }
 * turned: joins the family instead of dying. doomed: still walks around for a day. cut: the lights were out, nothing worked.
 */
export function fallen({ seats, steps, picks, mem = blank() }) {
  const seat = id => seats.find(s => s.id === id), of = kind => got(steps, picks, kind), cut = of('power').length > 0;
  const dead = new Map(), turned = [], doomed = [], safe = cut ? [] : [...of('doctor'), ...of('cure')];
  const hit = (id, by) => {
    const s = seat(id);
    if (!s?.card || s.dead || dead.has(id) || (by !== 'late' && safe.includes(id))) return;
    if (by === 'mafia' && s.card.role === 'cursed') { if (!turned.includes(id)) turned.push(id); return; }
    if (by !== 'late' && s.card.role === 'tough' && !mem.doomed.includes(id)) { if (!doomed.includes(id)) doomed.push(id); return; }
    dead.set(id, by);
  };
  if (!cut) {
    for (const kind of ['mafia', 'killer', 'poison']) for (const id of of(kind)) hit(id, kind);
    for (const [who, id] of Object.entries(each(steps, picks, 'sniper'))) hit(team(seat(id)?.card?.role) === 'town' ? who : id, 'sniper');
  }
  for (const id of mem.doomed) hit(id, 'late');
  for (const s of seats) if (s.card?.role === 'ghost') hit(s.id, 'late');
  const now = { bond: !cut && of('match').length ? of('match') : mem.bond, avenger: cut ? mem.avenger : { ...mem.avenger, ...each(steps, picks, 'avenger') } };
  for (const [id] of dead) for (const x of along(id, now, seat)) if (seat(x)?.card && !seat(x).dead && !dead.has(x)) dead.set(x, 'with'); // a Map goes on with what is added
  return { dead, turned, doomed, cut };
}

/** What to remember after this night. `by`: the dead and who did it. In the dark nobody finds his bottle or his notebook: all of it can be done another night. */
export function remember({ steps, picks, mem, seats, by, doomed, cut }) {
  if (cut) return { ...mem, used: { ...mem.used, power: true }, doctor: [], hero: {}, doomed, sick: [] };
  const next = { ...mem, used: { ...mem.used }, doctor: got(steps, picks, 'doctor'), hero: each(steps, picks, 'hero'), doomed, rage: [], sick: [] };
  for (const kind of ONCE) if (done(steps, picks, kind).length) next.used[kind] = true;
  if (next.used.match && !mem.used.match) next.bond = got(steps, picks, 'match');
  next.mimic = { ...mem.mimic, ...each(steps, picks, 'mimic') };
  next.rascal = { ...mem.rascal, ...Object.fromEntries(done(steps, picks, 'rascal').map(s => [s.who[0], picks[s.id]])) };
  next.avenger = { ...mem.avenger, ...each(steps, picks, 'avenger') };
  for (const s of seats) if (s.card?.role === 'sick' && by.get(s.id) === 'mafia') next.sick = done(steps, picks, 'mafia').filter(x => picks[x.id].includes(s.id)).map(x => x.gang);
  return next;
}

/** The answer to whoever asks about somebody: yes, no, or null while there is none. `forged`: whom the forger has framed. */
export function answer(kind, id, { seats, forged = [] }) {
  const s = seats.find(x => x.id === id);
  if (!s?.card) return null;
  if (kind === 'detective') return forged.includes(id) || looksMafia(s.card.role);
  if (kind === 'spy') return s.card.role === 'detective';
  if (kind === 'inspector') return beside(id, seats).some(x => mob(x.card.role)) || mob(s.card.role);
  return null;
}
/** The living to the left and to the right in the circle. */
export function beside(id, seats) {
  const round = seats.filter(s => s.card && (!s.dead || s.id === id)), i = round.findIndex(s => s.id === id), n = round.length;
  return i < 0 ? [] : [round[(i + 1) % n], round[(i + n - 1) % n]].filter(s => s.id !== id);
}

/**
 * Whether the game looks decided: 'town', 'mafia' (1 or 2 when there are two families), 'traitor', 'killer', 'none' (nobody left).
 * With a referee it is a hint, he may know better; without one it is the end.
 */
export function decided(seats, gangs) {
  const alive = seats.filter(s => s.card && !s.dead), bad = alive.filter(s => mob(s.card.role));
  if (!seats.some(s => s.card)) return null;
  if (!alive.length) return 'none';
  if (alive.some(s => s.card.role === 'killer')) return alive.length < 3 ? 'killer' : null; // he goes on until he is alone
  if (!bad.length) return 'town';
  const { gang } = bad[0].card;
  // while there are two families they still have each other
  if (bad.some(s => s.card.gang !== gang) || bad.length < alive.length - bad.length) return null;
  return bad.every(s => s.card.role === 'traitor') ? 'traitor' : gangs > 1 ? gang : 'mafia';
}

/** Everybody who may cheer, the dead too: the side that won, and those who had a plan of their own. */
export function winners({ seats, win, mem }) {
  const live = id => seats.some(s => s.id === id && !s.dead);
  return seats.filter(s => {
    if (!s.card) return false;
    const { role, gang } = s.card;
    if (role === 'traitor' || role === 'killer') return win === role && !s.dead;
    if (role === 'matchmaker') return mem.bond.length > 1 && mem.bond.every(live);
    if (role === 'rascal') return !s.dead && !!mem.rascal[s.id]?.length && !mem.rascal[s.id].some(live);
    return team(role) === 'town' ? win === 'town' : team(role) === 'mafia' && (win === 'mafia' || win === gang);
  }).map(s => s.id);
}
