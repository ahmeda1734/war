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
let clock = 0; const tape: [number, 'sfx' | 'music', string, unknown[] | null, unknown?][] = []; const copy = (a: unknown) => (a && typeof a === 'object' && 'clone' in a ? (a as { clone(): unknown }).clone() : a);
/** Everything that is asked of the loudspeaker, with the second it was asked in. */
const heard = <T extends object>(o: T, who: 'sfx' | 'music'): T => new Proxy(o, { get: (t, k) => { const f = Reflect.get(t, k, t) as unknown; if (k === 'music') return song; return typeof f === 'function' ? (...a: unknown[]) => { tape.push([clock, who, String(k), a.map(copy)]); return (f as (...a: unknown[]) => unknown).apply(t, a); } : f; }, set: (t, k, v) => { tape.push([clock, who, String(k), null, v]); return Reflect.set(t, k, v, t); } });
const mute = new Sound(), song = heard(mute.music, 'music');
await stage.build(); const board = new Board(stage, new Fx(stage), heard(mute, 'sfx'), { say: (h) => { cap.innerHTML = h; }, banner: (a, b) => { cap.innerHTML = `${a} — ${b}`; }, reveal: (_k, t) => { cap.textContent = t; }, tied() {}, hush() {} }); await board.preload(ITEM_IDS);
const view = (n: number, round: number, o: Partial<View> = {}): View => ({ seats: names.slice(0, n).map((name, i) => ({ name, lives: 3 - (i % 2), max: 3, items: (i ? ['saw', 'hook', 'cup', 'beads'] : ['eye', 'saw', 'coin', 'drug', 'lighter', 'cup']) as ItemId[], hidden: false, tied: false, spared: false, wins: 0 })), you: 0, notes: [], left: 4, loaded: { live: 2, blank: 2 }, round, toWin: 2, turn: 0, dir: 1, phase: 'turn', oath: null, sworn: false, hot: false, winner: -1, ...o });
/** As full as a table can get. */
const full = (n: number, round: number): Partial<View> => ({ seats: view(n, round).seats.map((s, i) => ({ ...s, items: Array.from({ length: 8 }, (_, k) => ITEM_IDS[(i * 5 + k * (i % 2 ? 1 : 3)) % ITEM_IDS.length]!) })) });
/** The first things of a round: nothing lies there yet. */
const bare = (n: number, round: number): Partial<View> => ({ seats: view(n, round).seats.map((s) => ({ ...s, items: [] })) });
const shot = (by: number, at: number, kind: 'live' | 'blank' = 'live', hurt = 1, missed = false): Event => ({ e: 'shot', by, at, kind, hurt: kind === 'live' ? hurt : 0, missed });
const SCENES: Record<string, Event[]> = {
  rest: [], full: [], round: [{ e: 'round', round: 1, lives: 4 }], load: [{ e: 'load', live: 3, blank: 2 }], deal: [{ e: 'deal', seat: 0, items: ['dice', 'domino'] }, { e: 'deal', seat: 1, items: ['smoke', 'can'] }], everyone: [['eye', 'saw', 'can'], ['smoke', 'drug', 'coin'], ['cup', 'hook', 'lighter'], ['beads', 'spoon', 'dice']].map((items, seat) => ({ e: 'deal', seat, items: items as ItemId[] })),
  hit: [shot(1, 0)], die: [shot(1, 0), { e: 'out', seat: 0 }, { e: 'win', seat: 1, match: false }], mine: [shot(0, 1)], kill: [shot(0, 1), { e: 'out', seat: 1 }, { e: 'win', seat: 0, match: true }], click: [shot(1, 0, 'blank')], self: [shot(1, 1)], me: [shot(0, 0, 'blank')], other: [shot(1, 2)],
  blood: [shot(0, 1), shot(1, 0), shot(0, 1), shot(1, 0)],
  saw: [{ e: 'use', seat: 0, item: 'saw' }, shot(0, 1, 'live', 2)], hissaw: [{ e: 'use', seat: 1, item: 'saw' }, shot(1, 0, 'live', 2)], eye: [{ e: 'use', seat: 0, item: 'eye' }, { e: 'peek', seat: 0, kind: 'live' }], hiseye: [{ e: 'use', seat: 1, item: 'eye' }, { e: 'peek', seat: 1 }],
  hook: [{ e: 'use', seat: 0, item: 'hook', at: 1 }, { e: 'steal', seat: 0, from: 1, item: 'cup' }], beads: [{ e: 'use', seat: 1, item: 'beads', at: 0 }], hisbeads: [{ e: 'use', seat: 0, item: 'beads', at: 1 }], swear: [{ e: 'swear', seat: 1, says: 'live' }], call: [{ e: 'judge', by: 1, caller: 0, says: 'live', truth: 'blank', loser: 1, cost: 'candle', stole: null, from: -1 }],
  ...Object.fromEntries((['lighter', 'can', 'coin', 'cup', 'drug', 'spoon', 'smoke', 'dice', 'domino'] as const).map((i) => [i, [{ e: 'use', seat: 0, item: i }, ...(i === 'can' ? [{ e: 'eject', kind: 'blank' }] : i === 'drug' ? [{ e: 'dose', seat: 0, good: false, candles: 1 }] : i === 'cup' ? [{ e: 'fate', seat: 0, pos: 2, kind: 'live' }] : [])] as Event[]])),
  throw: [{ e: 'use', seat: 0, item: 'lighter', off: true }], histhrow: [{ e: 'use', seat: 1, item: 'lighter', off: true }],
  ...Object.fromEntries((['lighter', 'coin', 'smoke', 'drug', 'can', 'cup', 'dice', 'domino', 'spoon'] as const).map((i) => [`his${i}`, [{ e: 'use', seat: 1, item: i }] as Event[]])),
};
/** `shot/12`: seat 1 shoots seat 2, `click/12`: with a blank, `saw/2`: seat 2 uses that thing (on somebody: `beads/21`), `throw/2`: he throws a lighter away, `out/2`: seat 2 is dead. One after the other: `out/2_load`. */
const made = (name: string): Event[] => { const [what, who = ''] = name.split('/') as [string, string?], a = +who[0]!, b = +(who[1] ?? a); if (what === 'out') return [{ e: 'out', seat: a }]; if (what === 'throw') return [{ e: 'use', seat: a, item: 'lighter', off: true }]; if (what === 'shot' || what === 'click') return [shot(a, b, what === 'shot' ? 'live' : 'blank')]; const item = what as ItemId; return [{ e: 'use', seat: a, item, ...(who[1] ? { at: b } : {}) }, ...(item === 'eye' ? [{ e: 'peek', seat: a }] : item === 'can' ? [{ e: 'eject', kind: 'blank' }] : [])] as Event[]; };
let now = 0; const DT = 1 / 40; const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
let run: Promise<void> | null = null;
const stagehand = {
  async scene(name: string, n = 2, round = 0, looks = [3, 0, 1, 2]) { for (let i = 0; run && i < 900; i++) { stage.update(DT); await flush(); } stage.grade.wipe(1); stage.grade.dim = 1; board.fx.wash(true); delete cap.dataset.end; await board.setup(names.slice(0, n), looks, 0); board.snap(view(n, round, name.startsWith('full') ? full(n, round) : name.startsWith('everyone') ? bare(n, round) : {})); void stage.go(board.wide, 0); now = 0; cap.textContent = ''; for (let i = 0; i < 20; i++) { stage.update(DT); await flush(); } const ev = name.split('_').flatMap((x) => SCENES[x] ?? made(x)).filter((e) => !('seat' in e) || e.seat < n); run = (async () => { for (let i = 0; i < ev.length; i++) await board.play(ev[i]!, ev.slice(i + 1)); cap.dataset.end = String(now); run = null; })(); await flush(); },
  async at(sec: number, cam?: Shot) { while (now < sec) { clock = now; stage.update(DT); now += DT; await flush(); } if (cam) void stage.go(cam, 0); stage.fit(true); stage.update(0); stage.render(0.016); stage.render(0.016); return { t: now, end: cap.dataset.end, ...stage.renderer.info.render }; }, SCENES, board, stage,
  /** One picture of a film: `dt` later (it goes there in small steps), drawn once. */
  async frame(dt: number, draw = true) { const n = Math.max(1, Math.round(dt / DT)); for (let i = 0; i < n; i++) { clock = now; stage.update(dt / n); now += dt / n; await flush(); } if (draw) { stage.fit(true); stage.render(dt); } return now; },
  /** Plays a scene without looking and gives back what was heard: 16 bit, two channels, 48000, as text. `before`: seconds of music first; `danger`: how bad it looks before and after. */
  async listen(name: string, sec: number, o: { n?: number; r?: number; before?: number; danger?: number; then?: number } = {}): Promise<string> {
    await stagehand.scene(name, o.n ?? 2, o.r ?? 0); tape.length = 0; const wait = o.before ?? 0; while (now < sec - wait) { clock = now; stage.update(DT); now += DT; await flush(); } const list = tape.map((c) => [c[0] + wait, ...c.slice(1)] as (typeof tape)[number]); const R = 48000, off = new OfflineAudioContext(2, R * sec, R), real = new Sound(); real.music.volume = 0.8; real.music.danger = o.danger ?? 0.2; real.music.night = (o.r ?? 0) % 2 === 1; await real.wake(off as unknown as AudioContext);
    const at = new Map<number, (typeof tape)[number][]>(); for (const c of list) { const k = Math.min(sec - 0.02, Math.round(c[0] * 40) / 40); at.set(k, [...(at.get(k) ?? []), c]); } for (let t = 0; t < sec - 0.05; t += 0.025) { const k = Math.round(t * 40) / 40; if (!at.has(k)) at.set(k, []); }
    for (const [t, calls] of at) void off.suspend(t).then(() => { if (t === 0) real.music.go('table', 1); if (o.then !== undefined && calls.some((c) => c[1] === 'music' && c[2] === 'go' && c[3]![0] === 'table')) real.music.danger = o.then; for (const [, who, k, a, v] of calls) { const to = (who === 'sfx' ? real : real.music) as unknown as Record<string, unknown>; if (a) (to[k] as (...a: unknown[]) => unknown).apply(to, a); else if (k !== 'danger') to[k] = v; } real.music.tick(); void off.resume(); });
    const out = await off.startRendering(), l = out.getChannelData(0), r = out.getChannelData(1), b = new Int16Array(l.length * 2); for (let i = 0; i < l.length; i++) { b[i * 2] = Math.max(-1, Math.min(1, l[i]!)) * 32767; b[i * 2 + 1] = Math.max(-1, Math.min(1, r[i]!)) * 32767; } const u = new Uint8Array(b.buffer); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s);
  },
};
Object.assign(window, { stagehand }); document.title = 'ready';
