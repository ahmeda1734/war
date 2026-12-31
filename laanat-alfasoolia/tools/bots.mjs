// node tools/bots.mjs [chapter] [players] [tries] : bots play a chapter, to see whether it can be done, how long it takes and where it hurts
import RAPIER from '@dimforge/rapier2d-compat';
import { Run } from '../shared/sim.js'; import { Bot } from '../shared/bots.js'; import { CHAPTERS } from '../shared/chapters.js'; import { dice } from '../shared/river.js'; import { STEP } from '../shared/tuning.js';
const log = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = log;
const [ch, n, tries] = process.argv.slice(2).map(Number); const animals = ['buffalo', 'donkey', 'sheep', 'dog'];
for (const chapter of CHAPTERS) {
  if (ch && chapter.id !== ch) continue;
  for (const players of n ? [n] : [4, 3, 2]) {
    const rows = [];
    for (let k = 1; k <= (tries || 6); k++) {
      const run = new Run(RAPIER, { chapter, seats: animals.slice(0, players).map((animal) => ({ animal, bot: true })), seed: k }), roll = dice(k * 91), bots = run.p.map((_, i) => new Bot(i, { skill: 0.75, dice: roll })), seen = {}; let still = 0, stuck = 0, top = 0;
      const t0 = performance.now();
      while (run.time < 420 && !run.over && !run.done) { for (const b of bots) b.think(run, STEP); run.step(); for (const e of run.drain()) seen[e.k] = (seen[e.k] ?? 0) + 1; const y = run.body.translation().y; if (y > top + 0.5) { top = y; still = 0; } else if ((still += STEP) > 12) { stuck++; still = 0; if (process.env.WHERE) console.log('   stuck at', y.toFixed(1), run.body.translation().x.toFixed(1), JSON.stringify(run.view().p.map((p) => [p.m, p.c.toFixed(1), p.l.toFixed(1), p.b]))); } }
      const r = run.result(); rows.push({ end: run.done ? 'done' : run.over ? run.over.why : 'time', t: r.time, y: run.body.translation().y | 0, amount: r.amount, heat: r.heat, stars: r.stars, beans: `${r.beans}/${r.all}`, stuck, ms: ((performance.now() - t0) / run.tick).toFixed(3), fart: seen.fart, bump: seen.bump, fall: seen.fall ?? 0, hole: seen.hole ?? 0, burst: seen.burst ?? 0, leap: seen.leap ?? 0, dizzy: seen.dizzy ?? 0 }); run.free();
    }
    console.log(`chapter ${chapter.id}, ${players} players, way cost ${chapter.cost.toFixed(0)}, beans ${chapter.beans.length}`); console.table(rows);
  }
}
