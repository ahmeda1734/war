// The real server and the real client library, over a real socket.
import { build } from 'esbuild';
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { Client, type Room } from '@colyseus/sdk';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROOM, VERSION, type Lobby, type Step } from '../src/shared/protocol.ts';
const PORT = 25680 + Math.floor(Math.random() * 300); let srv: ChildProcess; const url = `http://127.0.0.1:${PORT}`;
beforeAll(async () => {
  mkdirSync('node_modules/.cache', { recursive: true }); const out = `node_modules/.cache/test-server-${PORT}.mjs`; await build({ entryPoints: ['src/server/index.ts'], bundle: true, platform: 'node', target: 'node22', format: 'esm', outfile: out, packages: 'external', logLevel: 'error' });
  srv = spawn(process.execPath, [out], { env: { ...process.env, PORT: String(PORT), PUBLIC_DIR: '../../public', AWAY_MS: '300' }, stdio: 'inherit' });
  for (let i = 0; i < 100; i++) { try { if ((await fetch(`${url}/health`)).ok) return; } catch { /* not up yet */ } await new Promise((r) => setTimeout(r, 100)); } throw new Error('no server');
}, 20000);
afterAll(() => { srv?.kill(); });
interface Guest { room: Room; lobby: Lobby | null; steps: Step[]; left: number }
const watch = (room: Room): Guest => { const g: Guest = { room, lobby: null, steps: [], left: 0 }; room.reconnection.enabled = false; room.onMessage('lobby', (l: Lobby) => { g.lobby = l; }); room.onMessage('step', (s: Step) => { g.steps.push(s); }); room.onLeave((c) => { g.left = c; }); return g; };
const opts = (name: string, key = name) => ({ name, key, v: VERSION }); const until = async (f: () => boolean, ms = 4000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await new Promise((r) => setTimeout(r, 20)); } };
const table = async () => { const a = watch(await new Client(url).create(ROOM, opts('علي', 'ka'))); await until(() => !!a.lobby); return a; };

describe('online', () => {
  it('seats friends by code, keeps faces apart, and only the host may start', async () => {
    const a = await table(); expect(a.room.roomId).toMatch(/^[A-Z2-9]{4}$/); const b = watch(await new Client(url).joinById(a.room.roomId, opts('حيدر', 'kb'))); await until(() => a.lobby!.seats.length === 2 && !!b.lobby);
    expect(a.lobby!.seats.map((s) => s.name)).toEqual(['علي', 'حيدر']); expect(new Set(a.lobby!.seats.map((s) => s.look)).size).toBe(2); expect(b.lobby!.you).toBe(1); expect(b.lobby!.host).toBe(0);
    b.room.send('set', { m: 'start' }); b.room.send('set', { m: 'bot' }); a.room.send('set', { m: 'bot' }); await until(() => a.lobby!.seats.length === 3); expect(a.lobby!.playing).toBe(false);
    a.room.send('set', { m: 'start' }); await until(() => a.steps.length > 0 && b.steps.length > 0); expect(a.lobby!.playing).toBe(true); expect(a.steps[0]!.v.you).toBe(0); expect(b.steps[0]!.v.you).toBe(1); expect(JSON.stringify(a.steps[0]).includes('shells')).toBe(false);
    const turn = a.steps[0]!.v.turn; const who = [a, b][turn], other = [b, a][turn];
    if (who && other) { const n = who.steps.length; other.room.send('do', { k: 'shoot', at: 0 }); other.room.send('do', 'rubbish'); await new Promise((r) => setTimeout(r, 200)); expect(who.steps.length).toBe(n); who.room.send('do', { k: 'shoot', at: turn }); await until(() => other.steps.length > n); expect(other.steps.at(-1)!.ev.some((e) => e.e === 'shot')).toBe(true); }
    a.room.leave(); b.room.leave();
  });
  it('lets somebody who lost the line sit down again in the same match', async () => {
    const a = await table(); const b = watch(await new Client(url).joinById(a.room.roomId, opts('كرار', 'kc'))); await until(() => a.lobby!.seats.length === 2); a.room.send('set', { m: 'start' }); await until(() => b.steps.length > 0);
    b.room.connection.close(); await until(() => a.lobby!.seats[1]!.on === false); await new Promise((r) => setTimeout(r, 700)); const again = watch(await new Client(url).joinById(a.room.roomId, opts('كرار', 'kc'))); await until(() => again.steps.length > 0);
    expect(again.lobby!.you).toBe(1); expect(again.steps[0]!.ev).toEqual([]); expect(again.steps[0]!.v.seats[1]!.name).toBe('كرار'); await until(() => a.lobby!.seats[1]!.on);
    const late = watch(await new Client(url).joinById(a.room.roomId, opts('زائر', 'kz'))); await until(() => !!late.lobby); expect(late.lobby!.you).toBe(-1); expect(late.steps.length).toBe(0); a.room.leave(); again.room.leave(); late.room.leave();
  });
  it('turns away an old page', async () => { const a = await table(); await expect(new Client(url).joinById(a.room.roomId, { ...opts('x'), v: -1 })).rejects.toThrow(); a.room.leave(); });
});
