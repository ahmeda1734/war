// The night on the players' own phones: what each of them is asked, and what it comes down to. It is the same with a referee,
// who may press for them, and without one. Everything pressed tonight is `said` (game.night.said), the newest last:
//   { id: whose choice, kind: of which step, ids: whom, ref: the referee has pressed it for him }
import { mob } from '../public/js/shared/roles.js';

/** What everybody without anything to do is asked, so that nobody can be found out by a phone that stays dark. */
export const GUESS = 'guess';

/** What has been said about one step, by those it belongs to. */
export const about = (step, said) => said.filter(x => x.kind === step.kind && step.who.includes(x.id));

/** What a step comes down to: what its owner has chosen, and in a family what most of them want. If they cannot agree, whoever pressed last. */
export function gather(step, said) {
  const n = {}, last = {};
  about(step, said).forEach(({ ids }, i) => ids.forEach(id => { n[id] = (n[id] ?? 0) + 1; last[id] = i; }));
  return Object.keys(n).sort((a, b) => n[b] - n[a] || last[b] - last[a]).slice(0, step.count);
}

/** What one phone asks tonight: what its character may do, or the question everybody else gets. */
export function tasks(s, { seats, steps, said }) {
  const mine = steps.filter(x => x.who.includes(s.id)), last = (id, kind) => said.find(x => x.id === id && x.kind === kind);
  const why = mine.some(x => x.sick) ? 'sick' : mine.some(x => x.meet) ? 'meet' : undefined;
  const own = mine.filter(x => x.pick).map(({ id, kind, ban, yes, count, who, gang }) => {
    const task = { id, kind, yes, count, ban: { ...ban } };
    if (kind === 'mafia') {
      for (const x of seats) if (x.card && mob(x.card.role) && x.card.gang === gang) task.ban[x.id] = 'kin';
      task.kin = Object.fromEntries(who.filter(id => id !== s.id).map(id => [id, last(id, kind)?.ids ?? []]));
    }
    return task;
  });
  return (own.length ? own : [{ id: GUESS, kind: GUESS, count: 1, ban: { [s.id]: 'self' } }]).map(t => {
    const { ids = [], ref } = last(s.id, t.kind) ?? {};
    return { ...t, why, pick: ids, ...(ref && { ref }) }; // `ref`: the referee has pressed it for him
  });
}

/** Whom most of those without anything to do had in mind; only when it is really one. */
export function rumour(said) {
  const n = {};
  for (const x of said) if (x.kind === GUESS) for (const id of x.ids) n[id] = (n[id] ?? 0) + 1;
  const most = Math.max(0, ...Object.values(n)), them = Object.keys(n).filter(id => n[id] === most);
  return most > 1 && them.length === 1 ? them[0] : null;
}
