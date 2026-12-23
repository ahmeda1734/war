// For looking at one moment at a time (dev.html, never shipped). Time stands still between calls:
//   await stagehand.scene('aim', 2)   sets the table for a scene and starts it
//   await stagehand.at(1.4)           runs it up to that second and draws it
import '@fontsource/aref-ruqaa/700.css';
import '@fontsource/tajawal/arabic-500.css';
import type { Event, ItemId, View } from '../sim/rules.ts';
import { ITEM_IDS } from '../sim/rules.ts';
import { Board } from './board.ts';
import { Fx } from './fx.ts';
import { Sound } from './sound.ts';
import { Stage, type Shot } from './stage.ts';

const cap = document.getElementById('cap')!; const names = ['كرار', 'ياسر', 'حيدر', 'مصطفى'];
const stage = new Stage(true); document.body.prepend(stage.renderer.domElement); await document.fonts.load('700 40px "Aref Ruqaa"', 'أ');
await stage.build(); const board = new Board(stage, new Fx(stage), new Sound(), { say: (h) => { cap.innerHTML = h; }, banner: (a, b) => { cap.innerHTML = `${a} — ${b}`; }, reveal: (_k, t) => { cap.textContent = t; }, tied() {}, hush() {} }); await board.preload(ITEM_IDS);
const view = (n: number, round: number, o: Partial<View> = {}): View => ({ seats: names.slice(0, n).map((name, i) => ({ name, lives: 3 - (i % 2), max: 3, items: (i ? ['saw', 'hook', 'cup', 'beads'] : ['eye', 'saw', 'coin', 'drug', 'tea', 'cup']) as ItemId[], hidden: false, tied: false, spared: false, wins: 0 })), you: 0, notes: [], left: 4, loaded: { live: 2, blank: 2 }, round, toWin: 2, turn: 0, dir: 1, phase: 'turn', oath: null, sworn: false, hot: false, winner: -1, ...o });
const shot = (by: number, at: number, kind: 'live' | 'blank' = 'live', hurt = 1, missed = false): Event => ({ e: 'shot', by, at, kind, hurt: kind === 'live' ? hurt : 0, missed });
const SCENES: Record<string, Event[]> = {
  rest: [], round: [{ e: 'round', round: 1, lives: 4 }], load: [{ e: 'load', live: 3, blank: 2 }], deal: [{ e: 'deal', seat: 0, items: ['dice', 'domino'] }, { e: 'deal', seat: 1, items: ['smoke', 'can'] }],
  hit: [shot(1, 0)], die: [shot(1, 0), { e: 'out', seat: 0 }, { e: 'win', seat: 1, match: false }], mine: [shot(0, 1)], kill: [shot(0, 1), { e: 'out', seat: 1 }, { e: 'win', seat: 0, match: true }], click: [shot(1, 0, 'blank')], self: [shot(1, 1)], me: [shot(0, 0, 'blank')], other: [shot(1, 2)],
  saw: [{ e: 'use', seat: 0, item: 'saw' }, shot(0, 1, 'live', 2)], hissaw: [{ e: 'use', seat: 1, item: 'saw' }, shot(1, 0, 'live', 2)], eye: [{ e: 'use', seat: 0, item: 'eye' }, { e: 'peek', seat: 0, kind: 'live' }], hiseye: [{ e: 'use', seat: 1, item: 'eye' }, { e: 'peek', seat: 1 }],
  hook: [{ e: 'use', seat: 0, item: 'hook', at: 1 }, { e: 'steal', seat: 0, from: 1, item: 'cup' }], beads: [{ e: 'use', seat: 1, item: 'beads', at: 0 }], hisbeads: [{ e: 'use', seat: 0, item: 'beads', at: 1 }], swear: [{ e: 'swear', seat: 1, says: 'live' }], call: [{ e: 'judge', by: 1, caller: 0, says: 'live', truth: 'blank', loser: 1, cost: 'glass', stole: null, from: -1 }],
  ...Object.fromEntries((['tea', 'can', 'coin', 'cup', 'drug', 'spoon', 'smoke', 'dice', 'domino'] as const).map((i) => [i, [{ e: 'use', seat: 0, item: i }, ...(i === 'can' ? [{ e: 'eject', kind: 'blank' }] : i === 'drug' ? [{ e: 'dose', seat: 0, good: false, glasses: 1 }] : i === 'cup' ? [{ e: 'fate', seat: 0, pos: 2, kind: 'live' }] : [])] as Event[]])),
  ...Object.fromEntries((['tea', 'coin', 'smoke', 'drug', 'can'] as const).map((i) => [`his${i}`, [{ e: 'use', seat: 1, item: i }] as Event[]])),
};
let now = 0; const DT = 1 / 40; const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
let run: Promise<void> | null = null;
const stagehand = {
  async scene(name: string, n = 2, round = 0, looks = [3, 0, 1, 2]) { for (let i = 0; run && i < 900; i++) { stage.update(DT); await flush(); } stage.grade.wet = 0; stage.grade.dim = 1; delete cap.dataset.end; await board.setup(names.slice(0, n), looks, 0); board.snap(view(n, round)); void stage.go(board.wide, 0); now = 0; cap.textContent = ''; for (let i = 0; i < 20; i++) { stage.update(DT); await flush(); } const ev = SCENES[name]!; run = (async () => { for (let i = 0; i < ev.length; i++) await board.play(ev[i]!, ev.slice(i + 1)); cap.dataset.end = String(now); run = null; })(); await flush(); },
  async at(sec: number, cam?: Shot) { while (now < sec) { stage.update(DT); now += DT; await flush(); } if (cam) void stage.go(cam, 0); stage.update(0); stage.render(0.016); stage.render(0.016); return { t: now, end: cap.dataset.end, ...stage.renderer.info.render }; }, SCENES, board, stage,
};
Object.assign(window, { stagehand }); document.title = 'ready';
