// The order of the night: who is called, whom they may point at, and what it adds up to in the morning.
// The referee decides everything; this only remembers for him and suggests.
import { ROLES, looksMafia } from '../public/js/shared/roles.js';

/** In the order they are called. `family`: with two families each one is called on its own. */
const STEPS = [
  { kind: 'doctor' },
  { kind: 'mafia', family: true },
  { kind: 'detective' },
];

/**
 * seats [{ id, card: { role, gang }, dead }], rules, n the number of the night, gangs 1 or 2, last { doctor }.
 * Only characters somebody has are called. When all of a kind are dead and everybody has seen their card there is
 * nobody to call; while the cards of the dead stay secret they are still called (`decoy`), or the silence tells.
 */
export function script({ seats, rules, n, gangs, last = {} }) {
  const calm = rules.calm && n === 1, out = [];
  for (const { kind, family } of STEPS) {
    if (calm && kind === 'doctor') continue; // nothing to protect from
    for (const gang of family && gangs > 1 ? [1, 2] : [0]) {
      const all = seats.filter(s => s.card && ROLES[s.card.role].wakes === kind && (!gang || s.card.gang === gang));
      const who = all.filter(s => !s.dead).map(s => s.id);
      if (!all.length || (!who.length && rules.reveal)) continue;
      const ban = {};
      if (kind === 'detective') for (const id of who) ban[id] = 'self';
      if (kind === 'doctor') {
        if (!rules.self) for (const id of who) ban[id] = 'self';
        if (!rules.twice && last.doctor) ban[last.doctor] ??= 'twice';
      }
      out.push({ id: `${kind}${gang || ''}`, kind, gang, who, ban, decoy: !who.length, meet: calm && kind === 'mafia', pick: !!who.length && !(calm && kind === 'mafia') });
    }
  }
  return [...out, { id: 'dawn', kind: 'dawn', gang: 0, who: [], ban: {}, pick: false }];
}

/** Who does not wake up, if the referee leaves it at what was pointed at. */
export function fallen(steps, picks) {
  const hit = steps.filter(s => s.kind === 'mafia' && s.pick).map(s => picks[s.id]).filter(Boolean);
  return [...new Set(hit)].filter(id => id !== picks.doctor);
}

/** The referee's answer to the detective: thumb down (true) or up. */
export const answer = card => (card ? looksMafia(card.role) : null);

/**
 * Whether the game looks decided: 'town', 'mafia', or 1 or 2 for a family. A hint for the referee, who may know better.
 */
export function decided(seats, gangs) {
  const alive = seats.filter(s => s.card && !s.dead), bad = alive.filter(s => ROLES[s.card.role].team === 'mafia');
  if (!alive.length) return null;
  if (!bad.length) return 'town';
  if (gangs > 1) {
    const g = bad[0].card.gang;
    if (bad.some(s => s.card.gang !== g)) return null; // the families still have each other
    return bad.length >= alive.length - bad.length ? g : null;
  }
  return bad.length >= alive.length - bad.length ? 'mafia' : null;
}
