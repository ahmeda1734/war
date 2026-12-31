// what the tests share: the physics, a run, a table of people with real sockets
import RAPIER from '@dimforge/rapier2d-compat';
import { io } from 'socket.io-client';
import { Run } from '../shared/sim.js';
import { Bot } from '../shared/bots.js';
import { CHAPTERS, HOME } from '../shared/chapters.js';
import { dice } from '../shared/river.js';
import { STEP } from '../shared/tuning.js';
import { registerHooks } from 'node:module';
// the pages find shared/ beside js/, as the server lays it out; on the disk it is one folder further up
registerHooks({ resolve: (what, from, next) => next(what.startsWith('../shared/') && from.parentURL?.includes('/public/js/') ? `../${what}` : what, from) });
const w = console.warn; console.warn = () => {}; await RAPIER.init(); console.warn = w;
export const CREW = ['buffalo', 'donkey', 'sheep', 'dog'], R = RAPIER;
export const run = (chapter = 1, animals = CREW, seed = 7) => new Run(RAPIER, { chapter: chapter === 0 ? HOME : typeof chapter === 'number' ? CHAPTERS[chapter - 1] : chapter, seats: animals.map((animal) => ({ animal })), seed });
/** a still, straight, endless river without anything in it */
export const EMPTY = { id: 9, length: 900, river: [[-14, 0, 9, 0], [900, 0, 9, 0]], hard: 1 };
export const go = (r, seconds, each) => { const seen = []; for (let k = 0; k < seconds / STEP; k++) { each?.(r); r.step(); seen.push(...r.drain()); if (r.over || r.done) break; } return seen; };
export const hold = (r, i, seconds, x = 0, y = 0) => { r.press(i, x, y); const seen = go(r, seconds); r.release(i); return seen; };
export const bots = (r, seed = 1, skill = 0.75) => { const roll = dice(seed * 91), all = r.p.map((_, i) => new Bot(i, { skill, dice: roll })); return () => { for (const b of all) b.think(r, STEP); }; };

/** a phone without a screen */
export function friend(port, who = {}) {
  const s = io(`http://127.0.0.1:${port}`, { transports: ['websocket'], forceNew: true, reconnection: false }), me = { s, who, seen: [], room: null, go: null, shots: [], seat: null };
  s.on('room', (r) => { me.room = r; }); s.on('go', (g) => { me.go = g; me.shots = []; }); s.on('s', (q) => me.shots.push(q)); s.on('ev', ([, , l]) => me.seen.push(...l)); s.on('out', (o) => { me.out = o.why; }); s.on('hi', (h) => { me.hi = h; });
  me.ask = (what, more = {}) => new Promise((ok, no) => s.timeout(4000).emit(what, more, (e, r) => (e ? no(e) : ok(r)))); me.act = (t, more = {}) => me.ask('act', { t, ...more }); me.put = (...row) => s.emit('in', row); me.close = () => s.disconnect();
  me.create = async () => { const r = await me.ask('create', { who }); me.seat = r; return r; }; me.join = async (code) => { const r = await me.ask('join', { code, who }); me.seat = r; return r; }; me.mine = () => me.go.seats.findIndex((q) => q.id === me.seat.id);
  return new Promise((ok, no) => { s.on('connect', () => ok(me)); s.on('connect_error', no); });
}
export const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
export async function until(what, ms = 3000) { const end = Date.now() + ms; while (Date.now() < end) { const v = what(); if (v) return v; await wait(15); } throw new Error(`waited in vain for ${what}`); }
