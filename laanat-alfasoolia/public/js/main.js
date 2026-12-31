// Ties it together: a finger, a raft, a picture, a noise. Playing alone runs right here; rooms run on the server and arrive through net.js.
import { World } from './view/world.js';
import { Input } from './input.js';
import { UI, NAMES } from './ui.js';
import { Local } from './local.js';
import * as noise from './sound.js';
import { CAST, CHAPTER_TEXT, chance, line, num } from './say.js';
import { CHAPTERS, HOME, chapterOf } from '../shared/chapters.js';
import { clamp, wrap } from '../shared/river.js';
import { FART } from '../shared/tuning.js';

const read = (k, or) => { try { return JSON.parse(localStorage.getItem(`fasoolia.${k}`)) ?? or; } catch { return or; } }, keep = (k, v) => { try { localStorage.setItem(`fasoolia.${k}`, JSON.stringify(v)); } catch { /* a private window forgets */ } };
const HERE = new URL('..', import.meta.url).href; // works at the top of a site and in any folder
const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 700, BASE = ['buffalo', 'donkey', 'sheep', 'dog'], UP = Math.PI / 2;
const me = { animal: 'donkey', tint: 0, name: '', ...read('me', {}) }, save = { done: {}, open: {}, seen: {}, ...read('save', {}) }; if (!NAMES.includes(me.animal)) me.animal = 'donkey';
const S = { link: null, seats: [], mine: [], focus: 0, mode: 'home', chapter: HOME, alone: read('solo', 'one') === 'one', fails: 0, station: 0, st: null, frozen: 0, slow: 1, ended: false, online: null, told: {}, loud: [], dread: 0, heart: 0, tries: 0 };
let R = null, world, ui, input;
const open = (n) => !CAST[n].after || !!save.done[CAST[n].after] || S.gift === n;

const SHIFT = () => (innerHeight > 760 ? 1.1 : 0.4);
// ---- who sits on the raft ---------------------------------------------------------------------------------------------
function friends(n = 4) { const rest = [...BASE, ...NAMES.filter((x) => !BASE.includes(x) && open(x))].filter((x) => x !== me.animal), out = [{ animal: me.animal, tint: me.tint, name: '' }]; while (out.length < n) out.push({ animal: rest.shift(), tint: 0, name: '' }); return out; }
/** a chapter with these animals in the picture; taken: the beans that are gone already */
function stage(chapter, seats, mine, taken = [], station = 0) {
  Object.assign(S, { chapter, seats, mine, focus: mine[0], ended: false, frozen: 0, slow: 1, station, tries: 0, dread: 0, told: {}, loud: (chapter.things ?? []).filter((q) => BEDS[q.k]) }); if (world.chapter !== chapter) world.load(chapter); world.again(taken); world.crew(seats); world.mark(mine.length === 1 ? mine[0] : null); world.poolShift = SHIFT();
  ui.crew(seats, mine); ui.route(chapter, station); ui.hush(); noise.easeAll(); noise.scene({}); input.held.clear(); input.lift?.();
}
function home() { S.mode = 'home'; S.link?.stop?.(); const seats = friends(); S.link = new Local(R, { chapter: HOME, seats, mine: [0, 1, 2, 3] }); stage(HOME, seats, [0, 1, 2, 3]); ui.faces(me); ui.screen('home'); teach.start(); }
/** one phone: one animal and the whole ring is its own; or with three friends made of code */
function play(id) { S.mode = 'solo'; S.link?.stop?.(); const seats = friends(S.alone ? 1 : 4), chapter = chapterOf(id); S.link = new Local(R, { chapter, seats, mine: [0] }); stage(chapter, seats, [0]); begin(); }
function begin() { const c = CHAPTER_TEXT[S.chapter.id]; ui.screen('play'); ui.card(`الفصل ${num(S.chapter.id)}`, c.name, c.say); noise.sound('go'); teach.start(); say.last = performance.now() + 1500; }
/** a lost try goes on from its last station, everything else from the beginning */
function retry() { const tries = S.tries; if (S.link.run.over) S.link.again(); else S.link.start(); const { taken, n } = S.link.run.saved; stage(S.chapter, S.seats, S.mine, taken, n); S.tries = tries; ui.screen('play'); noise.sound('go'); teach.start(); }

// ---- what the finger does ---------------------------------------------------------------------------------------------
/** where a seat's bottom is on the glass: 0 = right, a quarter turn = up. The rules count from the river's own direction, the eye is always a little behind it */
const glass = (i) => wrap(S.st.a + (S.st.p[i]?.a ?? 0) - world.cam.yaw + UP), tilt = () => (S.chapter.pool ? 0 : world.cam.yaw - world.river.look(S.st.s));
/** which seat a touch means: with one seat always that one, in the own pool the one on that side of the pot */
function pick(x, y) {
  if (S.mine.length < 2) return S.mine[0] ?? null; if (x === null) return S.focus; const c = world.raftOnScreen(), dx = x - c.x, dy = c.y - y; if (Math.hypot(dx, dy) < 30) return world.nearest(x, y);
  const a = Math.atan2(dy * 1.25, dx); return S.mine.filter((i) => !S.st.p[i]?.m).sort((i, k) => Math.abs(wrap(glass(i) - a)) - Math.abs(wrap(glass(k) - a)))[0] ?? null;
}
const ears = () => { noise.unlock(); };
const hands = {
  pick, first: ears, place: glass, press(i, want) { const ok = S.link.press(i, want === null ? null : wrap(want + tilt())); if (ok) S.focus = i; return ok; }, aim: (i, want) => S.link.aim(i, wrap(want + tilt())),
  release(i) { if (!S.online && S.st.p[i]?.h > 0.86) say.go('mega', i, 1, 0.4); S.link.release(i); }, cancel: (i) => S.link.cancel(i),
};
let puller = null;
function help({ what, on }) {
  ears(); const st = S.st, sits = S.mine.filter((i) => st.p[i].m === 0); if (what === 'stop' && on) S.link.halt(S.mine.find((i) => !st.p[i].n) ?? S.focus);
  if (what === 'pull') { if (on) { puller = sits.includes(S.focus) ? S.focus : sits[0]; if (puller !== undefined) S.link.pull(puller, true); noise.sound('rubber', 0.6); } else if (puller !== null && puller !== undefined) { S.link.pull(puller, false); puller = null; } }
}
function act({ i }) { ears(); if (S.link.act(i)) { teach.did('act'); noise.buzz(20); } else { noise.sound('no'); const p = S.st.p[i]; if (p?.w > 0 && !p.on) ui.toast(`بعد ${num(Math.ceil(p.w))} ثواني`, 900); } }

// ---- jokes: one at a time, the loudest first ---------------------------------------------------------------------------
const say = {
  last: 0, rank: 0, key: null, /** set while an event of the server is looked at: then every phone in the room says the same */
  go(kind, seat = -1, rank = 1, odds = 1) {
    if (S.st?.feast && kind !== 'leap') return; const now = performance.now(), gap = now - this.last, k = this.key; if ((k === null ? Math.random() : chance(k, kind + 'x')) > odds || gap < (rank > this.rank ? 700 : 2600)) return; if (S.chapter.pool && !['mega', 'red', 'burst', 'chorus', 'dizzy'].includes(kind)) return;
    const text = line(kind, k); if (!text) return; this.last = now; this.rank = rank; const s = S.seats[seat] ?? S.seats[Math.floor((k === null ? Math.random() : chance(k, 'who')) * S.seats.length)]; ui.say(text, s?.animal, s?.tint); if (s) noise.talk(text, s.animal, { at: 0.28 });
  },
};

// ---- the teaching hand: three pictures, each only until it was done once ------------------------------------------------
const teach = {
  at: 0, idle: 0, tap: 0, start() { this.at = this.idle = this.tap = 0; }, did(k) { if (save.seen[k]) return; save.seen[k] = 1; keep('save', save); },
  show(st, dt) {
    this.at += dt; if (!S.mine.length) return ui.point(null); const held = [...input.held.values()], now = performance.now(), low = () => { const i = S.mine.reduce((a, b) => (world.seatOnScreen(b).y > world.seatOnScreen(a).y ? b : a)), p = world.seatOnScreen(i); return [p.x, p.y + 26]; }; this.idle = held.length ? 0 : this.idle + dt;
    for (const h of held) if (h.live && typeof h.x === 'number') { if (now - h.from > 900) this.did('go'); if (h.want !== null && Math.abs(wrap(h.want - h.a0)) > 0.5) this.did('slide'); }
    const seen = save.seen, wet = st.p[S.focus]?.m === 1 && S.mine.length === 1; if (wet || S.ended || !['home', 'room', 'play'].includes(ui.at)) return ui.point(null);
    if (ui.at !== 'play') return this.idle > (seen.go && seen.slide ? 6 : 0.6) ? ui.point(seen.go ? 'slide' : 'hold', ...low()) : ui.point(null);
    if (!seen.go) return held.length || this.at < 0.9 ? ui.point(null) : ui.point('hold', ...low()); if (!seen.slide) return st.s > 7 && !st.feast ? ui.point('slide', ...low()) : ui.point(null);
    if (!seen.act && st.s > 62 && this.tap < 7) { const a = ui.acts.find((q) => st.p[q.i].w <= 0 && !st.p[q.i].m); if (a) { this.tap += dt; const r = a.b.getBoundingClientRect(); return ui.point('tap', r.left + r.width / 2, r.top + 20); } } ui.point(null);
  },
};

// ---- what just happened: heard, felt and laughed about -----------------------------------------------------------------
const HIT = { rock: 'rock', isle: 'rock', pier: 'rock', wall: 'rock', stake: 'wood', wheel: 'wood', boat: 'wood', bridge: 'wood', net: 'reed', reed: 'reed', dry: 'reed', weak: 'reed', boom: 'metal', swing: 'metal', rotor: 'reed', doors: 'metal', drop: 'metal', pump: 'metal', jaws: 'metal' }, JOKE = new Set(['wheel', 'herd', 'boat', 'rotor', 'swing', 'doors']);
function heard(e, st) {
  const who = S.seats[e.s], a = who?.animal, mine = S.mine.includes(e.s), pan = e.s >= 0 && st.p[e.s] ? Math.cos(glass(e.s)) * 0.45 : 0, n = noise.sound, lost = (i) => { if (S.mine.includes(i)) input.lost(i); noise.ease(i); };
  switch (e.k) {
    case 'fart': if (!e.shown) { const vol = mine ? 1 : 0.55; if (e.p < 1.2 && e.kind !== 'slap') noise.puff(e.p, a, e.kind, pan, vol); else noise.fart(e.p, a, e.kind, pan, vol); if (mine) noise.buzz(e.p > 1.2 ? 45 : 12); } if (e.kind === 'radish' || e.kind === 'rocket') { stop(0.055); say.go('mega', e.s, 2, 0.8); } break;
    case 'red': if (mine) noise.buzz([16, 40, 16]); say.go('red', e.s, 1, mine ? 0.5 : 0.2); break;
    case 'burst': lost(e.s); n('burst'); noise.cry(a, { at: 0.35, high: 1.25 }); stop(0.09); if (mine) noise.buzz([60, 40, 90]); ui.flash(); say.go('burst', e.s, 4); break;
    case 'cool': if (mine) n('pop'); break;
    case 'chorus': n('chorus', e.n); if (e.n > 2) say.go('chorus', e.s, 2, 0.4); break;
    case 'bump': n(HIT[e.w] ?? 'rubber', Math.min(1.6, e.p * 0.5)); if (e.p > 1.1) n('splash', e.p * 0.3); if (e.w === 'herd') noise.cry('buffalo', { high: 1.1 }); else if (e.s >= 0 && e.p > 1.2) noise.cry(a, { vol: 0.7, high: 1.12 }); if (e.p > 1.6) { noise.buzz(35); stop(0.04); } if (JOKE.has(e.w) && e.p > 0.9) say.go(e.w, -1, 2, 0.8); break;
    case 'smash': n('smash'); noise.buzz([30, 20, 40]); stop(0.07); say.go('smash', -1, 3); break;
    case 'halt': n('halt'); say.go('halt', -1, 3); break; case 'lift': n('lift'); say.go('lift', -1, 4, 0.9); break; case 'ram': n('ram'); noise.buzz([40, 30, 40]); stop(0.05); say.go('ram', -1, 4); break;
    case 'net': n('net'); noise.buzz(40); say.go('net', -1, 4); break;
    case 'crash': n('crash', e.hit ? 1 : 0.6 / (1 + (e.r ?? 0) / 9)); if (e.hit) { noise.buzz([70, 30, 50]); stop(0.07); say.go('crash', -1, 4); } else if (e.r < 8) say.go('near', -1, 1, 0.5); break;
    case 'crush': n('crush'); noise.buzz([80, 30, 80]); stop(0.09); say.go('crush', -1, 4); break; case 'squash': n('wood', 1.3); noise.buzz(40); if (JOKE.has(e.w)) say.go(e.w, -1, 2); break;
    case 'spill': n('spill', e.n); ui.bump('amount'); if (e.n > 0.02) { noise.buzz(25); say.go('spill', e.s ?? -1, 2, 0.5); } if (st.amount < 0.3) say.go('low', -1, 3, 0.8); break;
    case 'bean': n('bean'); ui.bump('amount'); break; case 'food': n('food'); if (e.w === 'bagilla') n('go'); break;
    case 'hole': n('hole'); say.go('hole', -1, 4); noise.buzz([20, 30, 60]); break; case 'pump': n('pump', 0.6); break; case 'mended': n('mended'); break; case 'sinking': n('no'); say.go('sinking', -1, 4); break;
    case 'fall': lost(e.s); n('splash', 1.3); noise.cry(a, { at: 0.1, high: 1.3 }); if (e.w === 'kick') say.go('friend', e.s, 5); else say.go('fall', e.s, 4); noise.buzz(40); break; case 'back': n('splash', 0.8); n('pop'); break;
    case 'throw': n('whoosh'); break; case 'plop': n('splash', 0.3); break; case 'slap': n('slap'); say.go(e.d !== undefined ? 'slap' : 'slapfriend', e.s, 2, 0.8); break;
    case 'duck': if (e.w === 'chase') { noise.cry('duck'); say.go('chase', -1, 2, 0.6); } else if (e.w === 'ring') { noise.cry('duck', { high: 1.1 }); say.go('eat', -1, 3, 0.9); } else { noise.cry('duck', { high: 1.35 }); say.go('duck', -1, 1, 0.4); } break;
    case 'drop': n('drop'); say.go('drop', -1, 3, 0.85); break; case 'land': n('splash', 1.3); n('rubber', e.p); S.slow = 1; if (e.p > 0.7) { noise.buzz(60); stop(0.05); } break;
    case 'leap': S.mine.forEach(lost); n('leap'); say.go('leap', -1, 5); noise.buzz([80, 40, 120]); if (S.link instanceof Local) S.slow = 0.62; break; case 'boing': n('boing'); say.go(e.w === 'over' ? 'over' : 'boing', -1, 4); break; case 'ready': n('pop'); break; case 'feastend': n('no'); say.go('feastend', -1, 3); break;
    case 'act': noise.cry(a); break; case 'actend': if (a === 'jackal') say.go('hungry', e.s, 3); break; case 'kick': n('slap'); noise.cry('donkey', { at: 0.05 }); if (e.w === 'duck') say.go('duck', e.s, 2); break; case 'blender': n('dizzy'); say.go('blender', e.s, 4); break; case 'scratch': noise.cry('cat', { high: 1.3 }); say.go('scratch', e.s, 4); break;
    case 'dizzy': n('dizzy'); say.go('dizzy', -1, 3); break; case 'fish': n('splash', 0.6); break; case 'hop': lost(e.s); noise.cry('dog', { high: 1.2 }); say.go('fish', e.s, 2, 0.6); break; case 'stop': n('slap'); break; case 'shake': n('splash', 0.7); break;
    case 'wool': n('boing'); noise.cry('sheep', { high: 1.25 }); noise.buzz([40, 30, 40]); stop(0.06); say.go('wool', e.s, 5); break; case 'close': n('phew'); say.go('close', -1, 1, 0.4); break; case 'hiss': n('sizzle'); noise.buzz(20); say.go('hiss', e.s, 3, 0.6); break;
    case 'hunt': n(e.w === 'flood' ? 'drop' : 'rev'); noise.buzz([60, 40, 60, 40, 120]); say.go('hunt', -1, 5); break; case 'stuck': n('clunk'); say.go('stuck', -1, 5); break;
    case 'save': S.tries = 0; S.station = e.n; ui.station(e.n); n('save'); noise.buzz([20, 40, 20]); say.go('save', -1, 5); break;
    case 'wreck': S.mine.forEach(lost); wrecked(e); break; case 'return': ui.cut(); n('back'); ui.bump('amount'); say.go('return', -1, 5, 0.8); break;
    case 'lose': lose(e.w); break; case 'finish': finish(e.result); break;
  }
}
/** the ring is gone: what did it is heard first, then the crack, then everybody on board */
const TOUCH = { stake: 'wood', burr: 'wood', wheel: 'wood', swing: 'metal', saw: 'sawn', jaws: 'crush', crash: 'crash' }, BLAME = { wheel: 'wheel', saw: 'saw', swing: 'swing', jaws: 'crush', crash: 'crash', fire: 'boom', dredger: 'dredger', cutter: 'cutter', flood: 'flood' };
function wrecked(e) {
  const n = noise.sound, dry = !['sunk', 'gorge'].includes(e.w); S.slow = 1; S.tries++; noise.buzz(dry ? [120, 40, 60, 40, 160] : [90, 50, 90]); if (!dry) { n(e.w === 'sunk' ? 'glug' : 'gone'); return say.go(e.w, -1, 6); }
  if (TOUCH[e.by]) n(TOUCH[e.by], 1); n({ boom: 'blast', caught: 'caught' }[e.w] ?? 'blow'); ui.flash('pop'); stop(0.07); S.seats.forEach((s, i) => noise.cry(s.animal, { at: 0.16 + i * 0.13, high: 1.3, vol: 0.75 })); say.go(S.tries > 3 && S.tries % 3 === 1 ? 'many' : BLAME[e.by] ?? 'pop', e.s ?? -1, 6, 0.85);
}
const stop = (s) => { if (S.link instanceof Local) S.frozen = Math.max(S.frozen, s); };
function lose(why) { if (S.ended) return; S.ended = true; S.fails++; input.drop(); noise.easeAll(); noise.sound('sad'); ui.hush(); ui.lost(why, S.mode === 'solo' && S.fails >= 2 && S.chapter.id < CHAPTERS.length, S.station); setTimeout(() => { if (S.ended && ui.at === 'play') ui.screen('lost'); }, 900); }
function finish(result) {
  if (S.ended) return; S.ended = true; S.fails = 0; input.drop(); noise.easeAll(); const id = S.chapter.id, old = save.done[id], first = !old, gift = first ? NAMES.find((n) => CAST[n].after === id) : null; save.done[id] = { stars: Math.max(result.stars, old?.stars ?? 0), amount: Math.max(result.amount, old?.amount ?? 0) }; keep('save', save); noise.sound('win'); ui.confetti(); ui.hush();
  setTimeout(() => { if (!S.ended) return; noise.scene({}); result.crew.forEach((p, i) => { if (S.online && !p.name) p.name = S.seats[i]?.label || ''; }); ui.end(result, S.seats, { unlock: gift, last: id >= CHAPTERS.length, chapter: S.chapter }); ui.screen('end'); }, 2100);
}

// ---- what stands along the river ---------------------------------------------------------------------------------------
/** heard from so many metres away */
const BEDS = { wheel: ['wheel', 34], pump: ['pump', 30], whirl: ['falls', 16], wind: ['wind', 18], jaws: ['pump', 26], saw: ['saw', 19], fire: ['fire', 15] }, MEET = { pump: 'pump', wind: 'wind', dark: 'dark' }; let ear = 0;
function around(st, dt) {
  if ((ear -= dt) > 0) return; ear = 0.1; const near = {}, hear = (k, v) => { if (v > (near[k] ?? 0)) near[k] = Math.min(1, v); }; if (!S.ended || S.st.wreck) { for (const q of S.loud) { const [k, far] = BEDS[q.k], half = (q.len ?? 0) / 2; hear(k, 1 - Math.max(0, Math.abs(q.s + half - st.s) - half) / far); } for (const f of world.river.falls) hear('falls', 1 - Math.abs(f.s + 1 - st.s) / 34); }
  if (hunted(st)) hear(S.chapter.hunt.kind === 'flood' ? 'falls' : 'engine', 0.35 + 0.65 * hunted(st)); if (!S.chapter.pool) { hear('cave', world.land.dark(st.s)); hear('feast', 1 - (S.chapter.length + 12 - st.s) / (S.chapter.id === 3 ? 110 : 60)); } noise.scene(near);
}
/** how near the one behind is: 1 right at the ring, never nothing while it still comes, nothing once it has been left behind */
function hunted(st) { const h = S.chapter.hunt; return !h || typeof st.chase !== 'number' || st.wreck ? 0 : Math.max(st.chase < h.to - 0.02 ? 0.15 : 0, clamp(1.6 - (st.s - st.chase) / 6.8)); }
/** what is worth a heartbeat: somebody comes from behind, or the pot is good for one more knock. The edge of the glass beats with it */
function dread(st, dt) {
  const k = S.ended || S.chapter.pool ? 0 : Math.max(hunted(st), st.amount < 0.13 && !st.wreck ? 0.3 : 0); S.dread += (k - S.dread) * Math.min(1, dt * 5); if (S.dread < 0.05) { S.heart = 0.9; return 0; }
  S.heart += dt / (1 - 0.56 * S.dread); if (S.heart >= 1) { S.heart -= 1; noise.sound('heart', S.dread); if (S.dread > 0.6) noise.buzz(14); } return S.dread * (0.35 + 0.65 * Math.exp(-5 * S.heart));
}
/** said once on the way: half of it is done, the pot is getting cold, here comes something */
function milestones(st) {
  if (S.chapter.pool || S.ended) return; const tell = (id, kind, rank) => { if (S.told[id]) return; S.told[id] = 1; if (S.online) say.key = S.link.n * 100; say.go(kind, -1, rank); say.key = null; }; if (st.s > S.chapter.length / 2 && !S.station) tell('half', 'half', 1); if (st.heat < 0.3) tell('cold', 'cold', 2);
  for (const q of S.chapter.things) if (MEET[q.k] && st.s > q.s - 5 && st.s < q.s + 3) tell(MEET[q.k], MEET[q.k], 2);
}

// ---- every picture ------------------------------------------------------------------------------------------------------
let last = 0; const tempo = { sum: 0, n: 0, drops: 0, first: null, held: false, good: 0 };
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(0.05, (now - last) / 1000 || 0.016); const raw = now - last; last = now; pace(raw); if (!S.link || document.hidden) return; if (ui.at === 'pause' && S.link instanceof Local) return;
  if (S.frozen > 0) { S.frozen -= dt; dt = 0.0001; } else dt *= S.slow; input.on = ['play', 'home', 'room'].includes(ui.at) && !(S.ended && !S.chapter.pool); const st = S.link.update(dt); if (!st) return; S.st = st; input.tick(); step(st, dt);
}
function step(st, dt) {
  for (const e of S.link.drain()) { world.event(e, st); say.key = e.t === undefined ? null : Math.round(e.t * 1000); heard(e, st); } say.key = null; milestones(st); around(st, dt); const own = S.mine.length === 1 ? S.mine[0] : null, p = st.p[own];
  st.p.forEach((q, i) => { if (q.c >= 0 && !q.m && !(q.l > 0) && !st.wreck && !S.ended) noise.gas(i, q.h, S.seats[i]?.animal, { mine: S.mine.includes(i), kind: q.f === 'laban' ? 'laban' : st.turbo > 0 ? 'rapid' : '', pan: Math.cos(glass(i)) * 0.45 }); else noise.ease(i); });
  world.frame(dt, st, { me: own, rush: tempo.drops > 1 ? 0.6 : 1 }); noise.rush(Math.hypot(st.vx, st.vy)); ui.warn(Math.max(dread(st, dt), p && p.c >= 0 && !p.m ? clamp((p.h - FART.red) / (1 - FART.red)) : 0));
  if (ui.at === 'play') { const wet = st.p.some((q) => q.m === 1), dry = S.mine.some((i) => st.p[i].m === 0); ui.hud(st, { stop: st.p.some((q, i) => q.n && (S.mine.length > 1 || !S.mine.includes(i))), pull: wet && dry && st.p.length > 1 }); } teach.show(st, dt); if (S.tags) ui.tags((i) => world.seatOnScreen(i), S.tagsFor > 0 && (S.tagsFor -= dt) <= 0);
}
/** keeps the picture smooth: less sharp when the phone cannot follow. If that does not help (an iPhone that saves its battery draws 30 pictures a second whatever we do), sharp again and left alone */
function pace(ms) {
  if (ms > 200 || ms <= 0) return; tempo.sum += ms; if (++tempo.n < 50) return; const mean = tempo.sum / tempo.n, r = world.ratio; tempo.sum = tempo.n = 0;
  if (mean > 21 && !tempo.held) {
    if (!tempo.drops++) tempo.first = { mean, r }; else if (tempo.drops > 3 && mean > tempo.first.mean * 0.92) { tempo.held = true; world.ratio = tempo.first.r; return world.resize(); }
    if (r > 0.95) { world.ratio = Math.max(0.95, r - 0.15); world.resize(); }
  } else if (mean < 17.3 && !tempo.drops && r < world.best && ++tempo.good > 6) { tempo.good = 0; world.ratio = Math.min(world.best, r + 0.1); world.resize(); }
}

// ---- buttons ------------------------------------------------------------------------------------------------------------
const DO = {
  help, act, star: (i) => noise.sound('star', i), mute() { noise.setMute(!noise.isMuted()); ui.muted(noise.isMuted()); ears(); noise.sound('pop'); },
  solo() { sheetSolo(); ui.screen('solo'); }, home() { ui.screen('home'); }, pause() { input.drop(); noise.easeAll(); noise.scene({}); ui.screen('pause'); }, resume() { ui.screen('play'); }, retry() { if (S.online) { ui.screen('play'); return S.online.act('retry'); } retry(); }, quit() { if (S.online) return S.online.quit(); home(); },
  skip() { save.open[S.chapter.id + 1] = 1; keep('save', save); S.fails = 0; play(S.chapter.id + 1); }, next() { if (S.online) return S.online.act('next'); if (S.chapter.id >= CHAPTERS.length) { ui.toast('الفصل الرابع: البط والسمچ المفترس... بالطريق'); return; } play(S.chapter.id + 1); },
  pick() { S.from = ui.at; dress(); ui.screen('pick'); world.poolShift = -4.6; world.wantNear = 0.66; turnToMe(); }, 'pick-done'() { const n = document.querySelector('#myName').value.trim().slice(0, 12); me.name = n; keep('me', me); world.poolShift = SHIFT(); world.wantNear = 1; if (S.online) { S.online.act('me'); ui.faces(me); ui.screen('room'); } else home(); },
};
function sheetSolo() { ui.chapters(document.querySelector('#solo .chapters'), save, (id, shut) => { if (shut && !save.open[id]) { save.open[id] = 1; keep('save', save); ui.toast('مستعجل؟ يلا فتحناه إلك'); noise.sound('pop'); sheetSolo(); return; } ears(); play(id); }); for (const b of document.querySelectorAll('#soloWho button')) { b.classList.toggle('on', (b.dataset.v === 'one') === !!S.alone); b.onclick = () => { S.alone = b.dataset.v === 'one'; keep('solo', b.dataset.v); noise.sound('tap'); sheetSolo(); }; } }
/** in the own pool: the raft turns so that the chosen one looks at you */
function turnToMe() { const b = S.link?.run?.body; if (S.mode !== 'home' || !b) return; b.setTranslation({ x: 0, y: 0 }, true); b.setLinvel({ x: 0, y: 0 }, true); b.setAngvel(0, true); b.setRotation(Math.PI, true); }
/** the same raft with other clothes */
function recast() { world.crew(S.seats); world.mark(S.mine.length === 1 ? S.mine[0] : null); ui.crew(S.seats, S.mine); }
function show() { if (S.mode !== 'home') { S.online?.act('me'); return; } S.seats = friends(); S.seats.forEach((s, i) => { S.link.run.p[i].animal = s.animal; }); recast(); world.animals[0].feel('joy', 2.2); world.animals[0].puff.kick(4); turnToMe(); }
function dress() { document.querySelector('#myName').value = me.name; ui.cast(me, open, (more, shut) => { if (shut) { ui.who(more.animal, true); noise.sound('no'); return; } Object.assign(me, more); keep('me', me); dress(); show(); if (more.animal) noise.cry(me.animal); else noise.sound('pop'); }); }

// ---- the first seconds ---------------------------------------------------------------------------------------------------
/** a phone network drops a file now and then: ask again before giving up */
const again = async (get, times = 3) => { for (let k = 1; ; k++) try { return await get(); } catch (e) { if (k >= times) throw e; await new Promise((ok) => setTimeout(ok, 700 * k)); } };
async function boot() {
  ui = new UI((what, more) => { if (!['help', 'act', 'star'].includes(what)) { ears(); noise.sound('tap'); } DO[what]?.(more); }); ui.muted(noise.isMuted()); let part = 0; const tick = (k, t) => (r) => { part += k; ui.load(part, t); return r; };
  const canvas = document.querySelector('#view'); world = new World(canvas, { phone }); input = new Input(document.querySelector('#pad'), hands); addEventListener('resize', () => { clearTimeout(boot.turn); boot.turn = setTimeout(() => world.resize(), 60); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); try { if (!sessionStorage.getItem('fasoolia.lost')) { sessionStorage.setItem('fasoolia.lost', '1'); location.reload(); } } catch { location.reload(); } });
  const physics = again(() => import('../vendor/rapier.js')).then(async (m) => { const w = console.warn; console.warn = () => {}; try { await again(() => m.default.init()); } finally { console.warn = w; } return m.default; }).then(tick(0.35, 'دا نشد الحزام...')); const cast = again(() => world.ready(NAMES, `${HERE}models/`)).then(tick(0.35, 'دا نصحّي المطي...'));
  [R] = await Promise.all([physics, cast, document.fonts.ready.then(tick(0.1))]); noise.load(`${HERE}sounds/`).catch(() => {}); // the noises wait until what the picture needs is here
  home(); S.st = S.link.update(0); world.frame(0.016, S.st); await world.warm().catch(() => {}); world.frame(0.016, S.st); tick(0.2)(); try { sessionStorage.removeItem('fasoolia.lost'); } catch { /* fine */ }
  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { S, world, ui, input, play, home, noise, save, me, step, retry }); const extra = document.documentElement.dataset.v ? await import('./net.js').catch((e) => { console.warn(e); return null; }) : null; if (!extra) document.body.dataset.alone = ''; // a copy of the page without the server plays alone
  last = performance.now(); requestAnimationFrame(frame); const invited = extra?.start({ S, ui, world, input, me, save, stage, begin, home, noise, keep, DO, say, teach, recast }); if (invited) await Promise.race([invited, new Promise((ok) => setTimeout(ok, 6000))]); if (ui.at === 'boot') ui.screen('home'); window.ready = 1;
}
boot().then(() => { try { sessionStorage.removeItem('fasoolia.boot'); } catch { /* fine */ } }).catch((e) => {
  console.error(e); try { if (!sessionStorage.getItem('fasoolia.boot')) { sessionStorage.setItem('fasoolia.boot', '1'); setTimeout(() => location.reload(), 1200); return; } } catch { /* then only say it */ } const p = document.querySelector('#bootSay'); if (p) p.textContent = 'المتصفح ما گدر يفتح اللعبة. جرّب تحدّث الصفحة أو متصفح ثاني.'; });
