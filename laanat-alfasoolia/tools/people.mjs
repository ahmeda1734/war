// node tools/people.mjs [chapter] [players] [tries] [clumsy 0..1] : a guess at real people. Everybody looks with their own eyes: late, wrong about when a
// thing will be where, holding too long, all at once. Shows how hard a chapter is. players = 5: one person and three friends made of code, as when
// somebody plays alone. ROWS=1 shows every try.
import RAPIER from '@dimforge/rapier2d-compat';
import { Run } from '../shared/sim.js'; import { Bot, Pilot } from '../shared/bots.js'; import { CHAPTERS } from '../shared/chapters.js'; import { dice } from '../shared/river.js'; import { STEP } from '../shared/tuning.js';
const log = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = log;
const [ch, players, tries = 10, clumsy = 0.7] = process.argv.slice(2).map(Number), ANIMALS = ['buffalo', 'donkey', 'sheep', 'dog'];
/** where in the chapter, by name */
const place = (c, s) => { let at = 0; for (const p of c.course) { at += p.len; if (s < at) return p.name; } return 'home'; };
for (const chapter of CHAPTERS) { if (ch && chapter.id !== ch) continue; for (const crew_ of players ? [players] : [4, 3, 2, 1]) { const n = Math.min(4, crew_), solo = crew_ === 5;
  const rows = [], hurt = {}, died = {}; for (let t = 1; t <= tries; t++) {
    const roll = dice(t * 131 + n), run = new Run(RAPIER, { chapter, seats: Array.from({ length: n }, (_, i) => ({ animal: ANIMALS[(i + t) % 4], })), seed: t, leader: solo ? 0 : -1 }), crew = run.p.map((_, i) => new Bot(i, { skill: 1 - clumsy * (0.75 + 0.5 * roll()), dice: roll, eyes: solo && i ? null : new Pilot(run, { blur: clumsy, dice: roll }) })), seen = {}; if (solo) { crew.forEach((c, i) => { if (i) c.skill = 0.85; }); }
    while (run.time < 420 && !run.over && !run.done) { for (const c of crew) { c.think(run, STEP); if (roll() < STEP / 25) run.act(c.i); } run.step(); for (const e of run.drain()) { seen[e.k] = (seen[e.k] ?? 0) + 1; if (e.k === 'wreck') { const k = `${place(chapter, run.s)}:${e.by ?? e.w}`; died[k] = (died[k] ?? 0) + 1 / tries; } if (e.k === 'spill') { const k = `${place(chapter, run.s)}`; hurt[k] = (hurt[k] ?? 0) + e.n / tries; } } }
    const r = run.result(); rows.push({ end: run.done ? 'done' : run.over?.why ?? 'time', at: place(chapter, run.s), t: r.time, amount: r.amount, heat: r.heat, stars: r.stars, wrecks: r.wrecks, fall: seen.fall ?? 0, hole: seen.hole ?? 0, burst: seen.burst ?? 0, dizzy: seen.dizzy ?? 0, bump: seen.bump ?? 0, crush: (seen.crush ?? 0) + (seen.squash ?? 0), crash: 0, ram: seen.ram ?? 0, net: seen.net ?? 0 }); run.free();
  }
  const won = rows.filter((r) => r.end === 'done'), mean = (k, l = rows) => (l.reduce((s, r) => s + r[k], 0) / (l.length || 1)).toFixed(2);
  console.log(`chapter ${chapter.id} players ${solo ? 'one and three friends' : n} clumsy ${clumsy}: won ${won.length}/${rows.length}, time ${mean('t', won)}, amount ${mean('amount', won)}, heat ${mean('heat', won)}, stars ${mean('stars', won)}, wrecks ${mean('wrecks')}, falls ${mean('fall')}, holes ${mean('hole')}, bursts ${mean('burst')}, dizzy ${mean('dizzy')}, bumps ${mean('bump')}; lost ${rows.filter((r) => r.end !== 'done').map((r) => `${r.end}@${r.at}`).join(' ')}`);
  console.log('   died at', Object.entries(died).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
  console.log('   spilled at', Object.entries(hurt).sort((a, b) => b[1] - a[1]).slice(0, 9).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')); if (process.env.ROWS) console.table(rows);
} }
