// A neighbour who presses things. It knows only what its phone would know: the view.
export function press(v, person, rng, { bold = 0.5, doubt = 0.12, block = 0.35 } = {}) {
  const P = v.phase, me = v.me, pick = l => l[Math.floor(rng() * l.length)];
  if (!me) return null;
  const n = P.n, mine = P.seat === me.seat, asked = P.who?.includes(me.seat) && !P.passed?.includes(person);
  switch (P.name) {
    case 'turn': {
      if (!mine || me.decider !== person) return null;
      const can = me.moves.filter(m => !m.no);
      // leans towards what it really has
      const honest = can.filter(m => m.id === 'work' || m.id === 'debt' || m.id === 'scandal' || (OWN[m.id] && me.hand.some(c => c.char === OWN[m.id])));
      const m = pick(rng() < bold ? can : honest.length ? honest : can);
      return { t: 'move', n, move: m.id, ...(m.to ? { to: pick(m.to) } : {}) };
    }
    case 'salfa': return mine ? { t: 'told', n } : null;
    case 'doubt': return asked ? { t: rng() < doubt ? 'doubt' : 'pass', n } : null;
    case 'block': case 'shield': return asked && !P.said?.includes(me.seat) ? (rng() < block ? { t: 'block', n, char: pick(P.chars) } : { t: 'pass', n }) : null;
    case 'lose': return mine ? { t: 'lose', n, card: pick(me.hand).uid } : null;
    case 'show': return mine ? { t: 'show', n, card: pick(me.hand).uid } : null;
    case 'judge': return mine ? { t: rng() < 0.5 ? 'fly' : 'keep', n } : null;
    case 'swap': return mine ? { t: 'swap', n, card: pick([P.secret.card, ...me.hand]).uid } : null;
    case 'match': {
      if (!mine) return null;
      const fresh = [P.secret.got.uid, P.secret.drew.uid], all = [...fresh, ...me.hand.map(c => c.uid)], give = pick(all);
      return { t: 'match', n, give, deck: pick((fresh.includes(give) ? all : fresh).filter(u => u !== give)) };
    }
    default: return null;
  }
}
const OWN = { tax: 'shaykh', steal: 'harami', hit: 'harbaka', peek: 'mtayrchi', swap: 'mtayrchi', collect: 'muwallida', gamble: 'mudharib', favour: 'wasta', match: 'khattaba' };
