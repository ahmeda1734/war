// What travels between the browser and the server. The server never simulates: it orders
// commands into turns and every browser plays the same turns.
import type { FactionId } from '../sim/data.ts';
import type { Command, Seat } from '../sim/sim.ts';

export const ROOM = 'war';
export const TURN_MS = 100;
/** Raise it whenever the simulation changes: old saves and open tabs must not mix with new code. */
export const SIM_VERSION = 4;
export const COLORS = ['#2f63c0', '#b8322c', '#dba520', '#2f8f5b', '#7f4fb0', '#d86f22', '#c9588f', '#2b9aa6'];

export interface LobbySeat { name: string; team: number; faction: FactionId; color: number; ai: 0 | 1 | 2 | 3; ready: boolean; on: boolean }
export type TeamMode = 'ffa' | 'teams' | 'coop';
export interface Lobby { code: string; seats: LobbySeat[]; host: number; you: number; mode: TeamMode; started: boolean; speed: number }

/** one turn: its number and the orders inside, or only the number when nobody did anything */
export type Turn = [number] | [number, [number, Command][]];
export interface Go { seed: number; seats: Seat[]; you: number; turn: number; log: Turn[]; speed: number; paused: boolean }

export type ToServer =
  | { m: 'me'; name?: string; faction?: FactionId; color?: number; team?: number; ready?: boolean }
  | { m: 'bot'; op: 'add' | 'del' | 'lvl' | 'team' | 'faction'; i?: number }
  | { m: 'mode'; mode: TeamMode } | { m: 'speed'; speed: number } | { m: 'kick'; i: number } | { m: 'start' } | { m: 'pause'; on: boolean };

export function teamsFor(mode: TeamMode, seats: { ai: number }[]): number[] {
  if (mode === 'coop') return seats.map((s) => (s.ai ? 1 : 0));
  if (mode === 'teams') { let a = 0; return seats.map(() => a++ % 2); }
  return seats.map((_, i) => i);
}
export const cleanName = (s: unknown): string => (typeof s === 'string' ? s.replace(/[\u0000-\u001f<>\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, 14) : '') || 'لاعب';
