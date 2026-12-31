// Ties it together: a finger, a raft, a picture, a noise. Playing alone runs right here; rooms run on the server and arrive through net.js.
import { World } from './view/world.js';
import { Input } from './input.js';
import { UI, NAMES } from './ui.js';
import { Local } from './local.js';
import * as noise from './sound.js';
import { CAST, CHAPTER_TEXT, chance, line, num } from './say.js';
import { CHAPTERS, HOME, chapterOf } from '../shared/chapters.js';
import { FART } from '../shared/tuning.js';
import { SEATS } from '../shared/sim.js';

const read = (k, or) => { try { return JSON.parse(localStorage.getItem(`fasoolia.${k}`)) ?? or; } catch { return or; } }, keep = (k, v) => { try { localStorage.setItem(`fasoolia.${k}`, JSON.stringify(v)); } catch { /* a private window forgets */ } };
const HERE = new URL('..', import.meta.url).href; // works at the top of a site and in any folder
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), phone = matchMedia('(pointer:coarse)').matches || innerWidth < 700, BASE = ['buffalo', 'donkey', 'sheep', 'dog'];
const me = { animal: 'donkey', tint: 0, name: '', ...read('me', {}) }, save = { done: {}, open: {}, seen: {}, ...read('save', {}) }; if (!NAMES.includes(me.animal)) me.animal = 'donkey';
const S = { link: null, seats: [], mine: [], focus: 0, mode: 'home', chapter: HOME, all: read('all', true), fails: 0, st: null, frozen: 0, slow: 1, ended: false, online: null };
let R = null, world, ui, input;
const open = (n) => !CAST[n].after || !!save.done[CAST[n].after] || S.gift === n;

const SHIFT = () => (innerHeight > 760 ? 1.1 : 0.4);
// ---- who sits on the raft ---------------------------------------------------------------------------------------------
function friends(n = 4) { const rest = [...BASE, ...NAMES.filter((x) => !BASE.includes(x) && open(x))].filter((x) => x !== me.animal), out = [{ animal: me.animal, tint: me.tint, name: '' }]; while (out.length < n) out.push({ animal: rest.shift(), tint: 0, name: '' }); return out; }
function stage(chapter, seats, mine) {
  S.chapter = chapter; S.told = {}; S.seats = seats; S.mine = mine; S.focus = mine[0]; S.ended = false; S.frozen = 0; S.slow = 1; const at = SEATS[seats.length];
  if (world.chapter !== chapter) world.load(chapter); else world.again(); world.crew(seats.map((s, i) => ({ ...s, a: (at[i] * Math.PI) / 180 }))); world.mark(mine.length === 1 && seats.length > 1 ? mine[0] : null); world.poolShift = SHIFT(); ui.crew(seats, mine); ui.route(chapter); ui.hush(); noise.easeAll(); input.held.clear(); noise.fresh?.();
}
function home() { S.mode = 'home'; S.link?.stop?.(); const seats = friends(); S.link = new Local(R, { chapter: HOME, seats, mine: [0, 1, 2, 3] }); stage(HOME, seats, [0, 1, 2, 3]); ui.faces(me); ui.screen('home'); teach.home = 0; }
function play(id) {
  S.mode = 'solo'; S.link?.stop?.(); const seats = friends(), mine = S.all ? [0, 1, 2, 3] : [0], chapter = chapterOf(id); S.link = new Local(R, { chapter, seats, mine }); stage(chapter, seats, mine); begin();
}
function begin() { const c = CHAPTER_TEXT[S.chapter.id]; ui.screen('play'); ui.card(`الفصل ${num(S.chapter.id)}`, c.name, c.say); noise.sound('go'); teach.start(); say.last = performance.now() + 1500; }
function retry() { S.link.start(); stage(S.chapter, S.seats, S.mine); ui.screen('play'); noise.sound('go'); teach.start(); }

// ---- what the finger does ---------------------------------------------------------------------------------------------
const DIR = (i) => S.st.a + world.animals[i].a;
/** which seat a touch means: with one seat always that one, with all of them the one on that side of the pot */
function pick(x, y) {
  if (S.mine.length < 2) return S.mine[0] ?? null; const c = world.toScreen({ x: S.st.x, y: 0.5, z: -S.st.y }), dx = x - c.x, dy = c.y - y; if (Math.hypot(dx, dy) < 26) return world.nearest(x, y);
  const a = Math.atan2(dy * 1.25, dx); let best = S.mine[0], d = 9; for (const i of S.mine) { if (S.st.p[i]?.m) continue; const q = Math.abs(wrap(DIR(i) - a)); if (q < d) { d = q; best = i; } } for (const i of S.mine) if (S.st.p[i]?.m === 1) { const p = world.seatOnScreen(i); if (Math.hypot(p.x - x, p.y - y) < 70) return i; } return best;
}
/** arrow keys: the seat whose push goes that way */
function keySeat(kx, ky) { if (S.mine.length < 2) return S.mine[0] ?? null; if (!kx && !ky) return S.focus; const want = Math.atan2(ky, kx); return [...S.mine].filter((i) => !S.st.p[i].m).sort((i, k) => Math.abs(wrap(DIR(i) + Math.PI - want)) - Math.abs(wrap(DIR(k) + Math.PI - want)))[0] ?? null; }
const ears = () => { noise.unlock(); };
const hands = {
  pick, press(i, x, y) { const p = S.st.p[i]; if (p?.b) S.link.patch(i, false); const ok = S.link.press(i, x, y); if (ok) S.focus = i; return ok; }, aim: (i, x, y) => S.link.aim(i, x, y),
  release(i, h) { S.link.release(i, h); noise.ease(i); if (h.pulled > 0.35) teach.did('pull'); teach.did('hold'); }, cancel(i) { S.link.cancel(i); noise.ease(i); }, first: ears,
};
let blower = null, puller = null;
function help({ what, on }) {
  ears(); const st = S.st, sits = S.mine.filter((i) => st.p[i].m === 0 && !(st.p[i].l > 0));
  if (what === 'stop' && on) S.link.halt(S.mine.find((i) => !st.p[i].n) ?? S.focus);
  if (what === 'pull') { if (on) { puller = sits.includes(S.focus) ? S.focus : sits[0]; if (puller !== undefined) S.link.pull(puller, true); noise.sound('rubber', 0.6); } else if (puller !== null && puller !== undefined) S.link.pull(puller, false); }
  if (what === 'blow') { if (on) { const hole = st.holes[0] ?? 0; blower = [...sits].sort((i, k) => Math.abs(wrap(world.animals[i].a - hole)) - Math.abs(wrap(world.animals[k].a - hole)))[0] ?? null; if (blower !== null) { S.link.patch(blower, true); if (!S.link.press(blower, 0, 0)) blower = null; } } else if (blower !== null) { S.link.release(blower, { pulled: 0 }); noise.ease(blower); blower = null; } }
}
function act({ i }) { ears(); if (S.link.act(i)) { teach.did('act'); noise.buzz(20); } else { noise.sound('no'); const p = S.st.p[i]; if (p?.w > 0 && !p.on) ui.toast(`بعد ${num(Math.ceil(p.w))} ثواني`, 900); } }

// ---- jokes: one at a time, the loudest first ---------------------------------------------------------------------------
const say = {
  last: 0, rank: 0, key: null, /** set while an event of the server is looked at: then every phone in the room says the same */
  go(kind, seat = -1, rank = 1, odds = 1) {
    if (S.st?.feast && kind !== 'leap' && kind !== 'flop') return; const now = performance.now(), gap = now - this.last, k = this.key; if ((k === null ? Math.random() : chance(k, kind + 'x')) > odds || gap < (rank > this.rank ? 700 : 2600)) return; if (S.chapter.pool && !['mega', 'burst', 'chorus', 'dizzy'].includes(kind)) return;
    const text = line(kind, k); if (!text) return; this.last = now; this.rank = rank; const s = S.seats[seat] ?? S.seats[Math.floor((k === null ? Math.random() : chance(k, 'who')) * S.seats.length)]; ui.say(text, s?.animal, s?.tint); if (s) noise.talk(text, s.animal, { at: 0.28 });
  },
};

// ---- the teaching hand: three pictures, each only until it was done once ------------------------------------------------
const teach = {
  home: 0, n: { hold: 0, pull: 0, act: 0 }, at: 0, start() { this.at = 0; },
  did(k) { this.n[k]++; if (k === 'hold' && this.n.hold >= 3 && !save.seen.hold) this.learned('hold'); if ((k === 'pull' || k === 'act') && !save.seen[k]) this.learned(k); }, learned(k) { save.seen[k] = 1; keep('save', save); },
  show(st, dt) {
    this.at += dt; if (!S.mine.length) return ui.point(null); const busy = input.held.size > 0, bottom = () => S.mine.reduce((a, b) => (world.seatOnScreen(b).y > world.seatOnScreen(a).y ? b : a)), low = () => { const p = world.seatOnScreen(bottom()); return [p.x, p.y + 26]; };
    if (ui.at === 'home' || ui.at === 'room') { const idle = (this.home += busy ? -this.home : dt); return !busy && (this.n.hold < 2 || idle > 7) && idle > 0.6 ? ui.point('hold', ...low()) : ui.point(null); }
    if (ui.at !== 'play' || S.ended) return ui.point(null); if (st.p[S.focus]?.m === 1 && S.mine.length === 1) return ui.point(null);
    if (!save.seen.hold && !busy && this.at > 0.9) return ui.point('hold', ...low()); if (save.seen.hold && !save.seen.pull && st.y > 14 && !st.feast) return busy ? ui.point(null) : ui.point('pull', ...low());
    if (save.seen.hold && save.seen.pull && !save.seen.act && st.y > 40 && !busy) { const a = ui.acts.find((q) => st.p[q.i].w <= 0 && !st.p[q.i].m); if (a) { const r = a.b.getBoundingClientRect(); return ui.point('tap', r.left + r.width / 2, r.top + 20); } } ui.point(null);
  },
};

// ---- what just happened: heard, felt and laughed about -----------------------------------------------------------------
function heard(e, st) {
  const who = S.seats[e.s], a = who?.animal, mine = S.mine.includes(e.s), pan = e.s >= 0 && world.animals[e.s] ? Math.cos(DIR(e.s)) * 0.45 : 0, n = noise.sound;
  switch (e.k) {
    case 'fart': case 'local-fart': if (!e.shown) { noise.fart(e.p, a, e.kind, pan); if (mine) noise.buzz(12 + 34 * Math.min(1.3, e.p)); } if (e.kind === 'mega' || e.kind === 'radish' || e.kind === 'rocket') { stop(0.055); if (e.k === 'fart') say.go('mega', e.s, 2, S.chapter.pool ? 0.6 : 0.75); } break;
    case 'burst': n('burst'); noise.cry(a, { at: 0.35, high: 1.25 }); stop(0.09); if (mine) { noise.buzz([60, 40, 90]); input.lost(e.s); noise.ease(e.s); } ui.flash(); say.go('burst', e.s, 4); break;
    case 'hot': if (mine) { input.lost(e.s); noise.ease(e.s); } n('no'); say.go('hot', e.s, 1, 0.35); break; case 'cool': break;
    case 'chorus': n('chorus', e.n); if (e.n > 2) say.go('chorus', e.s, 2, 0.7); break;
    case 'bump': n({ rock: 'rock', log: 'wood', bridge: 'wood', reed: 'reed', dry: 'reed', weak: 'reed' }[e.w] ?? 'rubber', Math.min(1.6, e.p * 0.5)); if (e.p > 1.1) n('splash', e.p * 0.3); if (e.s >= 0 && e.p > 1.2) noise.cry(a, { vol: 0.7, high: 1.12 }); if (e.p > 1.6) { noise.buzz(35); stop(0.04); } break;
    case 'smash': n('smash'); noise.buzz([30, 20, 40]); stop(0.07); say.go('smash', -1, 3); break;
    case 'spill': n('spill', e.n); ui.bump('amount'); if (e.n > 0.02) { noise.buzz(25); say.go('spill', e.s ?? -1, 2, 0.6); } if (st.amount < 0.3) say.go('low', -1, 3, 0.8); break;
    case 'bean': n('bean'); ui.bump('amount'); break; case 'food': n('food'); if (e.w === 'bagilla') n('go'); break;
    case 'hole': n('hole'); say.go('hole', -1, 4); noise.buzz([20, 30, 60]); break; case 'pump': n('pump', e.p); break; case 'mended': n('mended'); break; case 'sinking': n('no'); say.go('sinking', -1, 4); break;
    case 'fall': n('splash', 1.3); noise.cry(a, { at: 0.1, high: 1.3 }); if (mine) { input.lost(e.s); noise.ease(e.s); } if (e.w === 'kick') say.go('friend', e.s, 5); else say.go('fall', e.s, 4); noise.buzz(40); break; case 'back': n('splash', 0.8); n('pop'); break;
    case 'throw': n('whoosh'); break; case 'plop': n('splash', 0.3); break; case 'slap': n('slap'); say.go(e.d !== undefined ? 'slap' : 'slapfriend', e.s, 2, 0.8); break;
    case 'duck': if (e.w === 'chase') { noise.cry('duck'); say.go('chase', -1, 2, 0.6); } else if (e.w === 'ring') { noise.cry('duck', { high: 1.1 }); say.go('eat', -1, 3, 0.9); } else { noise.cry('duck', { high: 1.35 }); say.go('duck', -1, 1, 0.4); } break;
    case 'leap': n('leap'); say.go('leap', -1, 5); noise.buzz([80, 40, 120]); if (S.link instanceof Local) S.slow = 0.62; break; case 'land': n('splash', 1.3); n('rubber', e.p); S.slow = 1; if (e.p > 0.7) { noise.buzz(60); stop(0.05); } break; case 'flop': n('no'); noise.fart(0.2, 'sheep'); say.go('flop', -1, 4); break; case 'boing': n('boing'); say.go(e.w === 'over' ? 'over' : 'boing', -1, 4); break; case 'ready': n('pop'); break;
    case 'act': noise.cry(a); break; case 'actend': if (a === 'jackal') say.go('hungry', e.s, 3); break; case 'kick': n('slap'); noise.cry('donkey', { at: 0.05 }); if (e.w === 'duck') say.go('duck', e.s, 2); break; case 'blender': n('dizzy'); say.go('blender', e.s, 4); break; case 'scratch': noise.cry('cat', { high: 1.3 }); say.go('scratch', e.s, 4); break;
    case 'dizzy': n('dizzy'); say.go('dizzy', -1, 3); break; case 'fish': n('splash', 0.6); break; case 'hop': noise.cry('dog', { high: 1.2 }); say.go('fish', e.s, 2, 0.8); if (mine) { input.lost(e.s); noise.ease(e.s); } break; case 'stop': n('slap'); break; case 'shake': n('splash', 0.7); break;
    case 'lose': lose(e.w); break; case 'finish': finish(e.result); break;
  }
}
const stop = (s) => { if (S.link instanceof Local) S.frozen = Math.max(S.frozen, s); };
function lose(why) { if (S.ended) return; S.ended = true; S.fails++; input.drop(); noise.easeAll(); noise.sound('sad'); ui.hush(); ui.lost(why, S.mode === 'solo' && S.fails >= 2 && S.chapter.id < CHAPTERS.length); setTimeout(() => { if (S.ended && ui.at === 'play') ui.screen('lost'); }, 900); }
function finish(result) {
  if (S.ended) return; S.ended = true; S.fails = 0; input.drop(); noise.easeAll(); const id = S.chapter.id, old = save.done[id], first = !old, gift = first ? NAMES.find((n) => CAST[n].after === id) : null; save.done[id] = { stars: Math.max(result.stars, old?.stars ?? 0), amount: Math.max(result.amount, old?.amount ?? 0) }; keep('save', save); noise.sound('win'); ui.confetti(); ui.hush();
  setTimeout(() => { if (!S.ended) return; result.crew.forEach((p, i) => { if (S.online && !p.name) p.name = S.seats[i]?.label || ''; }); ui.end(result, S.seats, { unlock: gift, last: id >= CHAPTERS.length, chapter: S.chapter }); ui.screen('end'); }, 2100);
}

// ---- every picture ------------------------------------------------------------------------------------------------------
let last = 0; const tempo = { sum: 0, n: 0, drops: 0, first: null, held: false, good: 0 };
function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(0.05, (now - last) / 1000 || 0.016); const raw = now - last; last = now; pace(raw); if (!S.link || document.hidden) return; const still = ui.at === 'pause' && S.link instanceof Local; if (still) return;
  if (S.frozen > 0) { S.frozen -= dt; dt = 0.0001; } else dt *= S.slow; input.on = ['play', 'home', 'room'].includes(ui.at) && !(S.ended && !S.chapter.pool); input.tick(); const st = S.link.update(dt); if (!st) return; S.st = st; if (S.waiting) { S.waiting = false; world.cam.y = st.y; world.cam.x = st.x; } step(st, dt, now);
}
function step(st, dt) {
  for (const e of S.link.drain()) { world.event(e, st); say.key = e.t === undefined ? null : Math.round(e.t * 1000); heard(e, st); } say.key = null; milestones(st); const mine = {}; for (const i of S.mine) { const h = input.of(i), own = S.link.own?.(i); mine[i] = own ? { ...own, aim: h?.aim ?? own.aim } : { t: st.p[i].c, k: st.p[i].k, aim: h?.aim }; const t = mine[i].t; if (t >= 0) noise.strain(i, clamp(t / FART.full), clamp((t - FART.red) / (FART.burst - FART.red)), S.seats[i].animal); else noise.ease(i); }
  world.frame(dt, st, { me: S.mine.length === 1 ? S.mine[0] : null, mine }); noise.rush(Math.hypot(st.vx, st.vy));
  if (ui.at === 'play') { const wet = st.p.some((p) => p.m === 1), dry = S.mine.some((i) => st.p[i].m === 0); ui.hud(st, { help: { stop: st.p.some((p, i) => p.n && (S.mine.length > 1 || !S.mine.includes(i))), pull: wet && dry, blow: dry && !st.feast && (st.holes.length > 0 || st.air < 0.9) }, pump: blower !== null ? clamp((mine[blower]?.t ?? 0) / FART.full) : 0 }); } teach.show(st, dt); if (S.tags) ui.tags((i) => world.seatOnScreen(i), S.tagsFor > 0 && (S.tagsFor -= dt) <= 0);
}
/** said once on the way: half of it is done, the pot is getting cold */
function milestones(st) { if (S.chapter.pool || S.ended) return; for (const [k, now, rank] of [['half', st.y > S.chapter.length / 2, 1], ['cold', st.heat < 0.3, 2]]) if (now && !S.told[k]) { S.told[k] = 1; if (S.online) say.key = S.link.n * 100; say.go(k, -1, rank); say.key = null; } }
/** a phone that cannot keep up gets a little less sharpness, never less movement */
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
  solo() { sheetSolo(); ui.screen('solo'); }, home() { ui.screen('home'); }, pause() { input.drop(); ui.screen('pause'); }, resume() { ui.screen('play'); }, retry() { if (S.online) { ui.screen('play'); return S.online.act('retry'); } retry(); }, quit() { if (S.online) return S.online.quit(); home(); },
  skip() { save.open[S.chapter.id + 1] = 1; keep('save', save); S.fails = 0; play(S.chapter.id + 1); }, next() { if (S.online) return S.online.act('next'); if (S.chapter.id >= CHAPTERS.length) { ui.toast('الفصل الرابع: البط والسمچ المفترس... بالطريق'); return; } play(S.chapter.id + 1); },
  pick() { S.from = ui.at; dress(); ui.screen('pick'); world.poolShift = -4.6; world.wantNear = 0.66; turnToMe(); }, 'pick-done'() { const n = document.querySelector('#myName').value.trim().slice(0, 12); me.name = n; keep('me', me); world.poolShift = SHIFT(); world.wantNear = 1; if (S.online) { S.online.act('me'); ui.faces(me); ui.screen('room'); } else home(); },
};
function sheetSolo() { ui.chapters(document.querySelector('#solo .chapters'), save, (id, shut) => { if (shut && !save.open[id]) { save.open[id] = 1; keep('save', save); ui.toast('مستعجل؟ يلا فتحناه إلك'); noise.sound('pop'); sheetSolo(); return; } ears(); play(id); }); for (const b of document.querySelectorAll('#soloWho button')) { b.classList.toggle('on', (b.dataset.v === 'all') === S.all); b.onclick = () => { S.all = b.dataset.v === 'all'; keep('all', S.all); noise.sound('tap'); sheetSolo(); }; } }
/** in the own pool: the raft turns so that the chosen one looks at you */
function turnToMe() { const b = S.link?.run?.body; if (S.mode !== 'home' || !b) return; b.setTranslation({ x: 0, y: 0 }, true); b.setLinvel({ x: 0, y: 0 }, true); b.setAngvel(0, true); b.setRotation(Math.PI, true); }
/** the same raft with other clothes */
function recast() { world.crew(S.seats.map((s, i) => ({ ...s, a: (SEATS[S.seats.length][i] * Math.PI) / 180 }))); ui.crew(S.seats, S.mine); }
function show() { if (S.mode !== 'home') { S.online?.act('me'); return; } S.seats = friends(); S.seats.forEach((s, i) => { S.link.run.p[i].animal = s.animal; }); recast(); world.animals[0].feel('joy', 2.2); world.animals[0].puff.kick(4); turnToMe(); }
function dress() { document.querySelector('#myName').value = me.name; ui.cast(me, open, (more, shut) => { if (shut) { ui.who(more.animal, true); noise.sound('no'); return; } Object.assign(me, more); keep('me', me); dress(); show(); if (more.animal) noise.cry(me.animal); else noise.sound('pop'); }); }

// ---- the first seconds ---------------------------------------------------------------------------------------------------
/** a phone network drops a file now and then: ask again before giving up */
const again = async (get, times = 3) => { for (let k = 1; ; k++) try { return await get(); } catch (e) { if (k >= times) throw e; await new Promise((ok) => setTimeout(ok, 700 * k)); } };
async function boot() {
  ui = new UI((what, more) => { if (!['help', 'act', 'star'].includes(what)) { ears(); noise.sound('tap'); } DO[what]?.(more); }); ui.muted(noise.isMuted()); let part = 0; const tick = (k, t) => (r) => { part += k; ui.load(part, t); return r; };
  const canvas = document.querySelector('#view'); world = new World(canvas, { phone }); input = new Input(document.querySelector('#pad'), hands); input.keySeat = keySeat; addEventListener('resize', () => { clearTimeout(boot.turn); boot.turn = setTimeout(() => world.resize(), 60); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); try { if (!sessionStorage.getItem('fasoolia.lost')) { sessionStorage.setItem('fasoolia.lost', '1'); location.reload(); } } catch { location.reload(); } });
  const physics = again(() => import('../vendor/rapier.js')).then(async (m) => { const w = console.warn; console.warn = () => {}; try { await again(() => m.default.init()); } finally { console.warn = w; } return m.default; }).then(tick(0.4, 'دا نشد الحزام...')); const cast = again(() => world.ready(NAMES, `${HERE}models/`)).then(tick(0.3, 'دا نصحّي المطي...')); 
  [R] = await Promise.all([physics, cast, document.fonts.ready.then(tick(0.1))]); noise.load(`${HERE}sounds/`).catch(() => {}); // the noises wait until what the picture needs is here
  home(); S.st = S.link.update(0); world.frame(0.016, S.st, {}); await world.warm().catch(() => {}); world.frame(0.016, S.st, {}); tick(0.2)(); try { sessionStorage.removeItem('fasoolia.lost'); } catch { /* fine */ }
  if (new URLSearchParams(location.search).has('test')) Object.assign(window, { S, world, ui, input, play, home, noise, save, me, step, retry }); const extra = document.documentElement.dataset.v ? await import('./net.js').catch((e) => { console.warn(e); return null; }) : null; if (!extra) document.body.dataset.alone = ''; // a copy of the page without the server plays alone
  last = performance.now(); requestAnimationFrame(frame); const invited = extra?.start({ S, ui, world, input, me, save, stage, begin, home, noise, keep, DO, say, teach, recast }); if (invited) await Promise.race([invited, new Promise((ok) => setTimeout(ok, 6000))]); if (ui.at === 'boot') ui.screen('home'); window.ready = 1;
}
boot().then(() => { try { sessionStorage.removeItem('fasoolia.boot'); } catch { /* fine */ } }).catch((e) => {
  console.error(e); try { if (!sessionStorage.getItem('fasoolia.boot')) { sessionStorage.setItem('fasoolia.boot', '1'); setTimeout(() => location.reload(), 1200); return; } } catch { /* then only say it */ } const p = document.querySelector('#bootSay'); if (p) p.textContent = 'المتصفح ما گدر يفتح اللعبة. جرّب تحدّث الصفحة أو متصفح ثاني.'; });
