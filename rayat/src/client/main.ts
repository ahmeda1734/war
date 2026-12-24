import * as Phaser from 'phaser';
import './style.css';
import type { Seat } from '../sim/sim.ts';
import { SIM_VERSION } from '../shared/protocol.ts';
import { base, loadIcons } from './assets.ts';
import { Sfx } from './audio.ts';
import { Fog } from './fog.ts';
import { Hud } from './hud.ts';
import { Input } from './input.ts';
import { Live } from './live.ts';
import { FAR, Match, type Save } from './match.ts';
import { Menu, type Host } from './menu.ts';
import { Net, lastSeat, type End } from './net.ts';
import { Play } from './play.ts';
import { keep, profile, reward, saveGame, savedGame } from './store.ts';
import { $, h, isTouch, materials, setText } from './ui.ts';
import { World } from './world.ts';
import { local, session } from './storage.ts';

const sfx = new Sfx(), world = new World();
let game: Phaser.Game, input: Input, menu: Menu, hud: Hud | null = null, match: Match | null = null, net: Net | null = null, live: Live | null = null, linked = true, curtain = 0, demo = true, ended = false, watching = false, daily: string | undefined, spectating = false, savedAt = 0, demoT = 0;

const size = () => { const dpr = Math.min(2, window.devicePixelRatio || 1), w = innerWidth, hh = innerHeight; world.dpr = dpr; game.scale.resize(Math.round(w * dpr), Math.round(hh * dpr)); game.canvas.style.width = `${w}px`; game.canvas.style.height = `${hh}px`; };
const startZoom = () => (Math.min(innerWidth, innerHeight) < 520 ? (innerWidth > innerHeight ? 0.62 : 0.68) : innerWidth > 1500 ? 0.95 : 0.8);

function closeMatch() { lift(); if (match) match.leave(); hud?.destroy(); hud = null; input.play = null; input.hud = null; input.reset(); world.close(); match = null; document.querySelectorAll('.modal').forEach((e) => e.remove()); document.body.classList.remove('playing'); }

/** the curtain in front of turns that are played out of sight */
const lift = () => { curtain = 0; $('load').classList.add('hide'); };
/** the line at the top: what keeps the battle from going on */
const status = () => { hud?.link(!linked ? 'انقطع الاتصال، جاي نرجّعك...' : match?.online && match.paused ? 'وقفة' : ''); menu.link(linked ? '' : 'انقطع الاتصال، جاي نرجّعك...'); };
/** Writes down where the battle is, for a page that the phone throws away while the player answers a message. */
function remember() {
  const m = match; if (!m || demo || m.sim.over >= 0 || world.broken) return; savedAt = m.sim.tick;
  const eyes: Partial<Save> = { seen: world.fog.off ? undefined : world.fog.memory(), view: [world.cx, world.cy, world.zoom], out: ended || undefined };
  if (m.online) live?.keep(eyes); else if (m.me >= 0 && !ended) saveGame({ ...m.save(daily), ...eyes });
}

/** a battle between computers behind the menu; `quick`: something else comes in a moment */
function startDemo(quick = false) {
  closeMatch(); demo = true; ended = false; sfx.music.scene = 'title'; sfx.music.heat = 0; const f = ['palm', 'falcon', 'storm', 'ember'] as const, seats: Seat[] = f.map((q, i) => ({ name: '', team: i % 2, faction: q, ai: 3, color: [0, 1, 0, 1][i]! }));
  match = new Match(1 + Math.floor(Math.random() * 1e6), seats, -1); const m = match, fog = new Fog(m.sim); fog.off = true; const t0 = performance.now(); while (!quick && m.sim.tick < 2600 && performance.now() - t0 < 700) m.sim.step();
  world.zoom = startZoom() * 1.05; world.open(m, fog, null); m.onEvents = () => { if (m.sim.cleared.length) world.hear([]); }; demoT = 0;
}
function driftDemo(dt: number) {
  const m = match!; demoT -= dt; if (m.sim.over >= 0 || m.sim.tick > 14000) { startDemo(); return; }
  if (demoT <= 0) { demoT = 13000; const u = m.sim.units.filter((q) => q.act === 3), b = m.sim.buildings.filter((q) => q.t === 'hall' || q.t === 'barracks' || q.t === 'castle' || q.t === 'smithy'), e = u.length > 6 ? u[Math.floor(Math.random() * u.length)]! : b[Math.floor(Math.random() * b.length)]; if (e) world.look(e.x + 1, e.y + 1, true); }
  world.pan(dt * 0.012, dt * 0.005);
}

/** `k`: what was kept beside the battle when it goes on after a pause */
function begin(m: Match, k?: Save | null) {
  closeMatch(); demo = false; ended = watching = false; sfx.music.scene = 'game'; sfx.music.heat = 0; window.setTimeout(() => sfx.music.ready(), 25000); match = m; spectating = m.me < 0; savedAt = m.sim.tick;
  const fog = new Fog(m.sim); fog.off = m.me < 0; fog.recall(k?.seen); const play = new Play(m, fog, sfx); world.zoom = startZoom(); world.open(m, fog, play); if (k?.view) [world.cx, world.cy, world.zoom] = k.view; play.mark = (x, y, w) => world.mark(x, y, w); if (!isTouch) play.aggressive = false;
  hud = new Hud(m, play, world, spectating); document.body.append(hud.root); document.body.classList.add('playing'); menu.hide(); input.reset(); input.play = play; input.hud = hud;
  play.ping = (x, y) => net?.ping(x, y); hud.onChat = (s) => net?.say(s); hud.onMenu = pauseMenu;
  m.onEvents = (ev) => { world.hear(ev); hud?.hear(ev); if (m.me >= 0) { for (const e of ev) if (e.e === 'defeat' && e.o === m.me) finish(); } }; let told = false; m.onTick = () => { if (m.sim.over >= 0) { if (!told) { told = true; if (m.online) net?.over(); } finish(); } };
  const n = net; if (m.online && n) n.onLobby = (l) => { if (!l.started) window.setTimeout(() => missed(m, n), 1500); };
  if (k?.out) { ended = true; watch(m); } else if (m.me >= 0 && !m.sim.tick) sfx.play('flag'); status();
  // a tab that is loaded again goes on with the battle; not at once, so that a battle which breaks the page cannot trap anybody
  if (!m.online) { remember(); window.setTimeout(() => { if (match === m && !ended) session.setItem('rayat.in', '1'); }, 4000); }
}
/** The others finished while this player was away: there are no more turns to come. */
function missed(m: Match, n: Net) { if (match !== m || net !== n || (ended && !watching) || n.lobby?.started) return; if (m.inbox.length) { window.setTimeout(() => missed(m, n), 1000); return; } live?.forget(); startDemo(); menu.room(n, 'خلصت المعركة وانت بره'); }
/** he lost, the others go on */
function watch(m: Match) { watching = true; menu.hide(); hud?.root.classList.remove('hide'); hud?.root.classList.add('watch'); world.fog.off = true; world.refreshFog(false); input.play = world.play; input.hud = hud; m.me = -1; world.play?.clear(); }

function finish() {
  const m = match; if (!m || demo || (ended && !(watching && m.sim.over >= 0))) return; ended = true; watching = false; if (m.online) { if (m.sim.over >= 0) live?.forget(); } else { saveGame(null); session.removeItem('rayat.in'); }
  const won = m.me >= 0 && m.sim.over === m.sim.players[m.me]!.team; if (m.me >= 0) sfx.play(won ? 'win' : 'lose'); world.fog.off = true; world.refreshFog(false);
  const o = m.me >= 0 ? reward(m.sim, m.me, { online: m.online, humans: m.seats.filter((s) => !s.ai).length, daily, lost: m.fallen }) : null;
  hud?.banner(m.me < 0 ? 'خلصت المعركة' : won ? 'النصر إلك!' : 'سقطت رايتك'); window.setTimeout(() => { if (match !== m) return; const running = m.sim.over < 0; hud?.root.classList.add('hide'); input.play = null; menu.result(m.sim, m.me, o, () => { if (net) { if (running && m.sim.over < 0) { watch(m); return; } backToRoom(); } else { const s = structuredClone(m.seats); if (daily) begin(new Match(m.seed, s, m.me)); else { const k = new Match(1 + Math.floor(Math.random() * 2 ** 30), s, m.me); k.speed = m.speed; begin(k); } } }, home, running && !net ? () => watch(m) : undefined, running); }, 2600);
}
/** Embedded pages may refuse to change the address; the game goes on without it. */
function address(q = '') { try { history.replaceState(null, '', location.pathname + q); } catch { /* embedded */ } }
/** Out of a running battle the seat stays: the title offers the way back. */
function home() { const stay = !!match?.online && !ended; if (stay) remember(); leaveRoom(stay); session.removeItem('rayat.in'); startDemo(); menu.title(); }
function leaveRoom(stay = false) { if (net && !stay) { live?.forget(); local.removeItem('rayat.seat'); } net?.close(); net = live = null; linked = true; address(); }
function backToRoom() { const n = net; if (!n) { home(); return; } startDemo(); menu.room(n); }

function pauseMenu() {
  const m = match; if (!m || demo) return; const boss = !!net && net.lobby?.host === net.lobby?.you; if (!m.online) m.paused = true; const back = () => { if (match === m && !m.online) m.paused = false; };
  const e: Node[] = [h('div', 'stack', null, boss ? h('button', 'go soft', { onclick: () => { net!.tell({ m: 'pause', on: !m.paused }); x.remove(); } }, m.paused ? 'كمّل للكل' : 'وقفة للكل') : null, h('button', 'go soft', { onclick: () => { x.remove(); menu.help(back); } }, 'شلون ألعب؟'),
    m.me >= 0 && m.sim.players[m.me]!.alive && !ended ? h('button', 'go warn', { onclick: (ev: Event) => { const b = ev.target as HTMLElement; if (b.dataset.sure) { x.remove(); back(); m.send({ k: 'gg' }); } else { b.dataset.sure = '1'; setText(b, 'متأكد؟ اضغط مرة ثانية'); } } }, 'استسلام') : null, h('button', 'go warn', { onclick: () => { remember(); home(); } }, m.online ? 'اطلع من المعركة' : 'احفظ واطلع'))];
  menu.settings(back, e); const x = document.querySelector('.modal.sys')!; setText(x.querySelector('h2')!, 'القائمة');
}

const WHY: [RegExp, string][] = [[/version/i, 'أكو نسخة أحدث، حدّث الصفحة'], [/not found|invalid|no rooms/i, 'ماكو غرفة بهذا الرمز'], [/full|locked/i, 'الغرفة ممتلئة'], [/./, 'ما كدرنا نتصل بالسيرفر. جرّب مرة ثانية']];
const END: Record<End, string> = { kicked: 'صاحب الغرفة طلّعك', moved: 'كمّلت اللعبة بصفحة ثانية. إذا تريدها هنا اضغط ادخل', gone: 'الغرفة خلصت. سوّي غرفة جديدة', lost: 'النت مقطوع. مكانك محفوظ، من يرجع النت اضغط ادخل', version: 'أكو نسخة أحدث، حدّث الصفحة' };
const host: Host = {
  sfx,
  solo(seed, seats, d, speed = 1) { daily = d; const m = new Match(seed, seats, 0); m.speed = speed; begin(m); },
  resume(s: Save) { const m = Match.load(s); if (!m) { saveGame(null); startDemo(); menu.title(); return; } daily = s.daily; begin(m, s); },
  leaveRoom: () => leaveRoom(),
  back() { const s = lastSeat(local); return s && Date.now() - s.at < 20 * 60000 ? s.code : null; },
  async online(code) {
    net?.close(); net = live = null; linked = true; const n = new Net({ name: profile.name, faction: profile.faction }), l = new Live(n);
    l.onMatch = (m) => { daily = undefined; begin(m, l.kept); }; l.onBack = l.onPause = status; l.onRedo = () => { hud?.toast('صار اختلاف بالمعركة، عدنا المزامنة'); };
    n.onSay = (p, s) => { hud?.say(p, s); sfx.play('tap'); }; n.onPing = (p, x, y) => { world.ping(x, y, p); sfx.play('tick'); }; n.onLink = (up) => { linked = up; status(); };
    n.onEnd = (why) => { if (net !== n) return; const again = why === 'lost' || why === 'moved'; if (again) remember(); leaveRoom(again); startDemo(); menu.friends(again ? n.code : '', END[why]); };
    try { if (code) await n.join(code); else await n.create(); } catch (e) { n.close(); const s = String((e as Error)?.message ?? e); if (/not found/i.test(s) && lastSeat(local)?.code === n.code) local.removeItem('rayat.seat'); return WHY.find((q) => q[0].test(s))![1]; }
    net = n; live = l; address(`?r=${n.code}`); return n;
  },
};

async function boot() {
  materials(); const idx = (await (await fetch(`${base()}art/index.json`)).json()) as string[]; await loadIcons(); void document.fonts?.load('700 20px "Aref Ruqaa"'); void document.fonts?.load('800 17px Tajawal');
  menu = new Menu(host); world.pages = idx; world.sfx = sfx; world.onProgress = (v) => { $('loadbar').style.width = `${Math.round(v * 100)}%`; };
  world.onReady = () => {
    input = new Input(game.canvas, world); input.onEsc = () => { const x = document.querySelector<HTMLElement>('.modal .back'); if (x) x.click(); else if (document.querySelector('.modal')) document.querySelector('.modal')!.remove(); else pauseMenu(); };
    input.onSelf = () => { const b = match?.sim.buildings.find((q) => q.o === match!.me && q.t === 'hall'); if (b) world.look(b.x + 2, b.y + 2); };
    world.onFrame = (dt) => { if (demo) { if (match) driftDemo(dt); return; } input.frame(dt); hud?.frame(); sfx.music.heat = world.heat; if (match && match.sim.tick - savedAt >= (match.online ? 300 : 150)) remember(); };
    world.onSkip = (left) => {
      const m = match; if (!m) return; if (left > FAR && !curtain) { curtain = left; $('load').classList.remove('hide'); }
      if (curtain) { const p = Math.max(0, Math.round(100 * (1 - left / curtain))); setText($('loadtx'), `نرجّعك لمعركتك... ${p}%`); $('loadbar').style.width = `${p}%`; }
      if (!left) { lift(); if (m.me >= 0 && !m.sim.players[m.me]!.alive) finish(); }
    };
    lift(); guard(); const r = new URLSearchParams(location.search).get('r')?.toUpperCase() ?? '', s = session.getItem('rayat.in') ? savedGame(SIM_VERSION, 0) : null; session.removeItem('rayat.in');
    // a link of a room this tab or this device was part of leads straight back in
    if (/^[A-Z0-9]{5}$/.test(r)) { const known = !!profile.name && (lastSeat(local)?.code === r || !!session.getItem('rayat.key')); startDemo(known); menu.friends(r, '', known); } else if (s) host.resume(s); else { startDemo(); menu.title(); }
  };
  game = new Phaser.Game({ type: Phaser.WEBGL, parent: 'game', backgroundColor: '#1d1611', scale: { mode: Phaser.Scale.NONE, width: innerWidth, height: innerHeight }, render: { antialias: true, mipmapFilter: 'LINEAR_MIPMAP_LINEAR', powerPreference: 'high-performance', roundPixels: false }, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false }, banner: false, scene: world, fps: { smoothStep: false } });
  game.events.once('ready', size); addEventListener('resize', size); visualViewport?.addEventListener('resize', size);
  addEventListener('pagehide', () => { remember(); keep(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { remember(); input?.reset(); } });
  if (new URLSearchParams(location.search).has('debug')) session.setItem('rayat.debug', '1');
  if (import.meta.env?.DEV || session.getItem('rayat.debug')) Object.assign(window, { rayat: { get match() { return match; }, get hud() { return hud; }, get play() { return world.play; }, get net() { return net; }, world, sfx, get game() { return game; } } });
}
/** Some browsers forget to wake a page that slept, and some lose its pictures for good. Neither may end a battle. */
function guard() {
  let last = performance.now(), idle = 0, frame = -1, dark = 0;
  window.setInterval(() => {
    const now = performance.now(), dt = Math.min(now - last, 1500), f = game.loop.frame; last = now; if (document.hidden) { idle = dark = 0; return; }
    idle = f === frame ? idle + dt : 0; frame = f; if (idle > 3000) { idle = 0; game.loop.sleep(); game.loop.wake(); }
    dark = world.broken || (game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl.isContextLost() ? dark + dt : 0; if (dark < 6000) return; dark = 0;
    const t = Date.now(), done = (session.getItem('rayat.again') ?? '').split(',').filter((q) => q && t - +q < 300_000); if (done.length > 1) return;
    remember(); session.setItem('rayat.again', [...done, t].join()); if (match && !demo && !match.online && !ended) session.setItem('rayat.in', '1'); location.reload();
  }, 1000);
}
boot().catch((e) => { console.error(e); setText($('loadtx'), 'ما اشتغلت اللعبة على هذا الجهاز. حدّث الصفحة أو جرّب متصفح ثاني'); });
