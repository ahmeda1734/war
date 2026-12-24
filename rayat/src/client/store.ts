// What the browser remembers: name, rank, records and the unfinished battle.
import type { FactionId } from '../sim/data.ts';
import type { Sim } from '../sim/sim.ts';
import type { Save } from './match.ts';
import { RANKS } from './text.ts';
import { local } from './storage.ts';

export interface Profile { name: string; faction: FactionId; xp: number; wins: number; games: number; kills: number; done: string[]; tips: number; daily: string; streak: number; best: Record<string, number> }
const get = <T>(k: string, d: T): T => { try { return { ...d, ...(JSON.parse(local.getItem(k) ?? 'null') as T) }; } catch { return d; } };
export const profile: Profile = get('rayat.me', { name: '', faction: 'palm', xp: 0, wins: 0, games: 0, kills: 0, done: [], tips: 0, daily: '', streak: 0, best: {} } as Profile);
export const keep = () => { try { local.setItem('rayat.me', JSON.stringify(profile)); } catch { /* private window */ } };

export function rank(xp: number): { name: string; i: number; from: number; to: number } { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1]![0]) i++; return { name: RANKS[i]![1], i, from: RANKS[i]![0], to: RANKS[i + 1]?.[0] ?? RANKS[i]![0] }; }

export const DEEDS: Record<string, [string, string]> = {
  first: ['أول راية', 'فوز بمعركة'], hard: ['كاسر الصعاب', 'فوز على الآلي الصعب'], quick: ['البرق', 'فوز قبل الدقيقة 12'], beacons: ['حارس المنارات', 'فوز بالسيطرة على المنارات'],
  untouched: ['حصن ما ينكسر', 'فوز بدون ما ينهدم لك مبنى'], hundred: ['قاهر الجيوش', '100 عدو بمعركة وحدة'], outnumbered: ['واحد ضد الكل', 'فوز ضد 3 خصوم أو أكثر وحدك'], glory: ['عصر المجد', 'وصول العصر الرابع'],
  friends: ['لمّة الربع', 'معركة ويا 3 أصدقاء أو أكثر'], builder: ['المهندس', '30 مبنى واقف بنفس الوقت'], daily: ['وفي كل يوم', 'فوز بتحدي اليوم'], streak: ['سبعة أيام', 'سبع أيام تحدي متتالية'],
};
export interface Outcome { won: boolean; xp: number; parts: [string, number][]; fresh: string[]; before: number }
/** Turns a finished match into experience and deeds. */
export function reward(sim: Sim, me: number, o: { online: boolean; humans: number; daily?: string; lost: number }): Outcome {
  const p = sim.players[me]!, won = sim.over === p.team, foes = sim.players.filter((q) => q.team !== p.team), lvl = Math.max(0, ...foes.map((q) => q.ai)), min = sim.tick / 600, before = profile.xp;
  const parts: [string, number][] = [['المعركة', Math.min(60, Math.round(min * 4))], ['المقاتلين', Math.min(80, Math.round(p.score.kills / 2))], ['الأبنية المهدومة', Math.min(60, p.score.razed * 4)], ['المنارات', Math.min(40, p.score.beacons * 8)]];
  if (won) parts.push(['الفوز', Math.round((o.online ? 120 : [40, 50, 90, 150][lvl]! + (foes.length - 1) * 20) * Math.min(1, min / 5))]); if (o.daily && won) parts.push(['تحدي اليوم', 100]);
  const fresh: string[] = [], deed = (k: string, ok: boolean) => { if (ok && !profile.done.includes(k)) { profile.done.push(k); fresh.push(k); } };
  profile.games++; profile.kills += p.score.kills; if (won) profile.wins++;
  if (o.daily && won && profile.daily !== o.daily) { const y = new Date(Date.parse(o.daily) - 864e5).toISOString().slice(0, 10); profile.streak = profile.daily === y ? profile.streak + 1 : 1; profile.daily = o.daily; }
  deed('first', won && min > 2); deed('hard', won && !o.online && lvl === 3); deed('quick', won && min < 12 && min > 2); deed('beacons', won && sim.holdTicks >= 2400); deed('untouched', won && o.lost === 0 && min > 5); deed('hundred', p.score.kills >= 100); deed('outnumbered', won && foes.length >= 3 && !sim.players.some((q) => q !== p && q.team === p.team)); deed('glory', p.age >= 4); deed('friends', o.online && o.humans >= 4 && min > 5); deed('builder', sim.buildings.filter((b) => b.o === me && b.done && b.w > 1).length >= 30); deed('daily', !!o.daily && won); deed('streak', profile.streak >= 7);
  if (fresh.length) parts.push(['إنجازات جديدة', fresh.length * 50]);
  const xp = parts.reduce((a, q) => a + q[1], 0); profile.xp += xp; keep();
  return { won, xp, parts: parts.filter((q) => q[1] > 0), fresh, before };
}

export const saveGame = (s: Save | null) => { try { if (s) local.setItem('rayat.save', JSON.stringify(s)); else local.removeItem('rayat.save'); } catch { /* full */ } };
export function savedGame(v: number, from = 300): Save | null { try { const s = JSON.parse(local.getItem('rayat.save') ?? 'null') as Save | null; return s && s.v === v && s.snap && s.tick >= from ? s : null; } catch { return null; } }
export const today = (): string => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
