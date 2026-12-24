/** What goes over the line, and nothing else. */
import { ITEM_IDS, type Action, type Event, type ItemId, type View } from '../sim/rules.ts';

export const ROOM = 'table';
/** Raised whenever an old page could not follow a new server. */
export const VERSION = 2;
/** Chairs at the table for now. The rules already allow six. */
export const CHAIRS = 4;
export const FACES = 4;
export interface LobbySeat { name: string; look: number; bot: boolean; on: boolean }
export interface Lobby { code: string; seats: LobbySeat[]; you: number; host: number; playing: boolean }
/** One step of the match: what happened, and how the table stands afterwards. `left` is the time the next move may take. */
export interface Step { n: number; ev: Event[]; v: View; wait: number; left: number }
export type ToServer = { m: 'name'; name: string } | { m: 'look' } | { m: 'bot' } | { m: 'kick'; i: number } | { m: 'start' };

const BAD = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069<>]/g;
export const cleanName = (v: unknown): string => (typeof v === 'string' ? v.replace(BAD, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim() : '') || 'غريب';

const int = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < max;
const isItem = (v: unknown): v is ItemId => ITEM_IDS.includes(v as ItemId);
/** Anything may arrive from outside; only a well formed action goes on to the rules. */
export function readAction(a: unknown): Action | null {
  if (!a || typeof a !== 'object') return null; const o = a as Record<string, unknown>;
  switch (o.k) {
    case 'shoot': return int(o.at, 6) ? { k: 'shoot', at: o.at } : null;
    case 'swear': return o.says === 'live' || o.says === 'blank' ? { k: 'swear', says: o.says } : null;
    case 'call': return { k: 'call' };
    case 'trust': return { k: 'trust' };
    case 'use': return isItem(o.item) ? { k: 'use', item: o.item, ...(int(o.at, 6) ? { at: o.at } : {}), ...(isItem(o.take) ? { take: o.take } : {}) } : null;
    default: return null;
  }
}
