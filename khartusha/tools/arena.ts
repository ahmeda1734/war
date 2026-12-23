// Balance: thousands of computer matches. `npm run arena`
import { Bot } from '../src/sim/bot.ts';
import { ITEM_IDS, act, alive, newGame, viewFor, type ItemId } from '../src/sim/rules.ts';
const N = Number(process.argv[2] ?? 4000);
for (const n of [2, 3, 4, 6]) {
  let first = 0, rounds = 0, turns = 0, shots = 0, selfs = 0, calls = 0, caught = 0, oaths = 0;
  const used = new Map<ItemId, [number, number]>(ITEM_IDS.map((i) => [i, [0, 0]]));
  for (let seed = 1; seed <= N; seed++) {
    const rnd = Math.random;
    const { game: g, events } = newGame(Array.from({ length: n }, (_, i) => `${i}`), seed * 31);
    const bots = g.seats.map(() => new Bot(rnd)); for (const b of bots) b.watch(events);
    let opener = g.turn; let mine: ItemId[][] = g.seats.map(() => []);
    while (g.phase !== 'over') {
      const who = g.phase === 'oath' ? alive(g).find((i) => i !== g.oath!.by && !g.oath!.trusted.includes(i))! : g.turn;
      const ev = act(g, who, bots[who]!.act(viewFor(g, who))); for (const b of bots) b.watch(ev);
      for (const e of ev) {
        if (e.e === 'turn') turns++;
        if (e.e === 'shot') { shots++; if (e.by === e.at) selfs++; }
        if (e.e === 'swear') oaths++;
        if (e.e === 'judge' && e.caller >= 0) { calls++; if (e.loser === e.by) caught++; }
        if (e.e === 'use') mine[e.seat]!.push(e.item);
        if (e.e === 'win') {
          rounds++; if (e.seat === opener) first++;
          mine.forEach((m, i) => { for (const it of m) { const u = used.get(it)!; u[0]++; if (i === e.seat) u[1]++; } });
          mine = g.seats.map(() => []); opener = g.turn;
        }
      }
    }
  }
  const pc = (a: number, b: number) => `${((100 * a) / b).toFixed(1)}%`;
  console.log(`\n${n} seats: opener wins ${pc(first, rounds)} (fair ${pc(1, n)}), ${(turns / rounds).toFixed(1)} turns and ${(shots / rounds).toFixed(1)} shots a round, ${pc(selfs, shots)} at self, ${(oaths / rounds).toFixed(2)} oaths a round, ${pc(calls, oaths)} called`);
  console.log('  round won by the seat that used it: ' + [...used].map(([i, [u, w]]) => `${i} ${pc(w, u)}`).join('  '));
}
