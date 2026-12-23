import * as Phaser from 'phaser';
import './style.css';
import type { Seat } from '../sim/sim.ts';
import { base, loadIcons } from './assets.ts';
import { Sfx } from './audio.ts';
import { Fog } from './fog.ts';
import { Hud } from './hud.ts';
import { Input } from './input.ts';
import { Match, type Save } from './match.ts';
import { Menu, type Host } from './menu.ts';
import { Net } from './net.ts';
import { Play } from './play.ts';
import { keep, profile, reward, saveGame } from './store.ts';
import { $, h, isTouch, materials, setText } from './ui.ts';
import { World } from './world.ts';
import { session } from './storage.ts';

const sfx = new Sfx(), world = new World();
let game: Phaser.Game, input: Input, menu: Menu, hud: Hud | null = null, match: Match | null = null, net: Net | null = null, demo = true, ended = false, daily: string | undefined, spectating = false, savedAt = 0, demoT = 0;

const size = () => { const dpr = Math.min(2, window.devicePixelRatio || 1), w = innerWidth, hh = innerHeight; world.dpr = dpr; game.scale.resize(Math.round(w * dpr), Math.round(hh * dpr)); game.canvas.style.width = `${w}px`; game.canvas.style.height = `${hh}px`; };
const startZoom = () => (Math.min(innerWidth, innerHeight) < 520 ? (innerWidth > innerHeight ? 0.62 : 0.68) : innerWidth > 1500 ? 0.95 : 0.8);

function closeMatch() { if (match) match.leave(); hud?.destroy(); hud = null; input.play = null; input.hud = null; input.reset(); world.close(); match = null; document.querySelectorAll('.modal').forEach((e) => e.remove()); document.body.classList.remove('playing'); }

/** a battle between computers behind the menu */
function startDemo() {
  closeMatch(); demo = true; ended = false; sfx.music.scene = 'title'; sfx.music.heat = 0; const f = ['palm', 'falcon', 'storm', 'ember'] as const, seats: Seat[] = f.map((q, i) => ({ name: '', team: i % 2, faction: q, ai: 3, color: [0, 1, 0, 1][i]! }));
  match = new Match(1 + Math.floor(Math.random() * 1e6), seats, -1); const m = match, fog = new Fog(m.sim); fog.off = true; const t0 = performance.now(); while (m.sim.tick < 2600 && performance.now() - t0 < 700) m.sim.step();
  world.zoom = startZoom() * 1.05; world.open(m, fog, null); m.onEvents = () => { if (m.sim.cleared.length) world.hear([]); }; demoT = 0;
}
function driftDemo(dt: number) {
  const m = match!; demoT -= dt; if (m.sim.over >= 0 || m.sim.tick > 14000) { startDemo(); return; }
  if (demoT <= 0) { demoT = 13000; const u = m.sim.units.filter((q) => q.act === 3), b = m.sim.buildings.filter((q) => q.t === 'hall' || q.t === 'barracks' || q.t === 'castle' || q.t === 'smithy'), e = u.length > 6 ? u[Math.floor(Math.random() * u.length)]! : b[Math.floor(Math.random() * b.length)]; if (e) world.look(e.x + 1, e.y + 1, true); }
  world.pan(dt * 0.012, dt * 0.005);
}

function begin(m: Match, turnsBehind = false) {
  closeMatch(); demo = false; ended = false; sfx.music.scene = 'game'; sfx.music.heat = 0; window.setTimeout(() => sfx.music.ready(), 25000); match = m; spectating = m.me < 0; savedAt = 0;
  const fog = new Fog(m.sim); fog.off = m.me < 0; const play = new Play(m, fog, sfx); world.zoom = startZoom(); world.open(m, fog, play); play.mark = (x, y, k) => world.mark(x, y, k); if (!isTouch) play.aggressive = false;
  hud = new Hud(m, play, world, spectating); document.body.append(hud.root); document.body.classList.add('playing'); menu.hide(); input.reset(); input.play = play; input.hud = hud;
  play.ping = (x, y) => net?.ping(x, y); hud.onChat = (s) => net?.say(s); hud.onMenu = pauseMenu;
  m.onEvents = (ev) => { world.hear(ev); hud?.hear(ev); if (m.me >= 0) { for (const e of ev) if (e.e === 'defeat' && e.o === m.me) finish(); } }; let told = false; m.onTick = () => { if (m.sim.over >= 0) { if (!told) { told = true; if (m.online) net?.over(); } finish(); } };
  const n = net; if (m.online && n) n.onLobby = (l) => { if (!l.started) window.setTimeout(() => { if (match === m && !ended && m.sim.over < 0 && !n.lobby?.started) { startDemo(); menu.room(n); } }, 6000); };
  if (turnsBehind) catchUp(m); else if (m.me >= 0) { sfx.play('flag'); }
}
function catchUp(m: Match) { $('load').classList.remove('hide'); setText($('loadtx'), 'نرجّعك لمعركتك...'); const ev = m.onEvents; m.onEvents = () => {}; const go = () => { if (match !== m) return; if (m.catchUp(24)) { m.onEvents = ev; world.resync(); $('load').classList.add('hide'); if (m.me >= 0) { const b = m.sim.buildings.find((q) => q.o === m.me && q.t === 'hall'); if (b) world.look(b.x + 2, b.y + 2.6, true); } } else requestAnimationFrame(go); }; go(); }

function finish() {
  const m = match; if (!m || ended || demo) return; ended = true; if (!m.online) saveGame(null);
  const won = m.me >= 0 && m.sim.over === m.sim.players[m.me]!.team; sfx.play(won ? 'win' : 'lose'); world.fog.off = true; world.refreshFog(false);
  const o = m.me >= 0 ? reward(m.sim, m.me, { online: m.online, humans: m.seats.filter((s) => !s.ai).length, daily, lost: m.fallen }) : null;
  const watch = () => { menu.hide(); hud?.root.classList.remove('hide'); hud?.root.classList.add('watch'); input.play = world.play; input.hud = hud; m.me = -1; world.play?.clear(); };
  hud?.banner(won ? 'النصر إلك!' : 'سقطت رايتك'); window.setTimeout(() => { if (match !== m) return; const running = m.sim.over < 0; hud?.root.classList.add('hide'); input.play = null; menu.result(m.sim, m.me, o, () => { if (net) { if (running && m.sim.over < 0) { watch(); return; } backToRoom(); } else { const s = structuredClone(m.seats); if (daily) begin(new Match(m.seed, s, m.me)); else { const k = new Match(1 + Math.floor(Math.random() * 2 ** 30), s, m.me); k.speed = m.speed; begin(k); } } }, home, running && !net ? watch : undefined, running); }, 2600);
}
/** Embedded pages may refuse to change the address; the game goes on without it. */
function address(q = '') { try { history.replaceState(null, '', location.pathname + q); } catch { /* embedded */ } }
function home() { leaveRoom(); address(); startDemo(); menu.title(); }
function leaveRoom() { net?.close(); net = null; address(); }
async function backToRoom() { const n = net; if (!n) return home(); startDemo(); menu.room(n); }

function pauseMenu() {
  const m = match; if (!m || demo) return; const boss = !!net && net.lobby?.host === net.lobby?.you; if (!m.online) m.paused = true; const back = () => { if (match === m && !m.online) m.paused = false; };
  const e: Node[] = [h('div', 'stack', null, boss ? h('button', 'go soft', { onclick: () => { net!.tell({ m: 'pause', on: !m.paused }); x.remove(); } }, m.paused ? 'كمّل للكل' : 'وقفة للكل') : null, h('button', 'go soft', { onclick: () => { x.remove(); menu.help(back); } }, 'شلون ألعب؟'),
    m.me >= 0 && m.sim.players[m.me]!.alive && !ended ? h('button', 'go warn', { onclick: (ev: Event) => { const b = ev.target as HTMLElement; if (b.dataset.sure) { x.remove(); back(); m.send({ k: 'gg' }); } else { b.dataset.sure = '1'; setText(b, 'متأكد؟ اضغط مرة ثانية'); } } }, 'استسلام') : null, h('button', 'go warn', { onclick: () => { if (!m.online && m.me >= 0 && !ended) saveGame(m.save(daily)); home(); } }, m.online ? 'اطلع من المعركة' : 'احفظ واطلع'))];
  menu.settings(back, e); const x = document.querySelector('.modal.sys')!; setText(x.querySelector('h2')!, 'القائمة');
}

const WHY: [RegExp, string][] = [[/version/i, 'أكو نسخة أحدث، حدّث الصفحة'], [/not found|invalid|no rooms/i, 'ماكو غرفة بهذا الرمز'], [/full|locked/i, 'الغرفة ممتلئة'], [/./, 'ما كدرنا نتصل بالسيرفر. جرّب مرة ثانية']];
const host: Host = {
  sfx,
  solo(seed, seats, d, speed = 1) { daily = d; const m = new Match(seed, seats, 0); m.speed = speed; begin(m); },
  resume(s: Save) { daily = s.daily; const m = Match.load(s); begin(m, true); },
  leaveRoom,
  async online(code) {
    leaveRoom(); const n = new Net({ name: profile.name, faction: profile.faction }); let live: Match | null = null;
    n.onGo = (g) => {
      const re = live && match === live && live.seed === g.seed; const m = new Match(g.seed, g.seats, g.you, { online: true, send: (c) => n.cmd(c), hash: (t, v) => n.hash(t, v) }); m.speed = g.speed; m.paused = g.paused; live = m; daily = undefined;
      const by = new Map(g.log.map((t) => [t[0], t] as const)); for (let t = 0; t < g.turn; t++) m.inbox.push(by.get(t) ?? [t]); void re; begin(m, g.turn > 20); if (g.paused) hud?.link('وقفة');
    };
    n.onTurn = (t) => { live?.inbox.push(t); }; n.onSay = (p, s) => { hud?.say(p, s); sfx.play('tap'); }; n.onPing = (p, x, y) => { world.ping(x, y, p); sfx.play('tick'); };
    n.onLink = (up) => { hud?.link(up ? '' : 'انقطع الاتصال، جاي نرجّعك...'); }; n.onPause = (on) => { if (live) live.paused = on; hud?.link(on ? 'وقفة' : ''); }; n.onDesync = () => { hud?.toast('صار اختلاف بالمعركة، نعيد المزامنة'); };
    n.onEnd = (w) => { if (net !== n) return; net = null; startDemo(); menu.friends('', w === 'kicked' ? 'صاحب الغرفة طلّعك' : 'انقطع الاتصال بالغرفة'); };
    try { if (code) await n.join(code); else await n.create(); } catch (e) { const s = String((e as Error)?.message ?? e); return WHY.find((q) => q[0].test(s))![1]; }
    net = n; address(`?r=${n.code}`); return n;
  },
};

async function boot() {
  materials(); const idx = (await (await fetch(`${base()}art/index.json`)).json()) as string[]; await loadIcons(); void document.fonts?.load('700 20px "Aref Ruqaa"'); void document.fonts?.load('800 17px Tajawal');
  menu = new Menu(host); world.pages = idx; world.sfx = sfx; world.onProgress = (v) => { $('loadbar').style.width = `${Math.round(v * 100)}%`; };
  world.onReady = () => {
    input = new Input(game.canvas, world); input.onEsc = () => { const x = document.querySelector<HTMLElement>('.modal .back'); if (x) x.click(); else if (document.querySelector('.modal')) document.querySelector('.modal')!.remove(); else pauseMenu(); };
    input.onSelf = () => { const b = match?.sim.buildings.find((q) => q.o === match!.me && q.t === 'hall'); if (b) world.look(b.x + 2, b.y + 2); };
    world.onFrame = (dt) => { if (demo) { if (match) driftDemo(dt); return; } input.frame(dt); hud?.frame(); sfx.music.heat = world.heat; if (match && !match.online && !ended && match.me >= 0 && match.sim.tick - savedAt > 300) { savedAt = match.sim.tick; saveGame(match.save(daily)); } };
    $('load').classList.add('hide'); startDemo(); const r = new URLSearchParams(location.search).get('r'); if (r && /^[A-Za-z0-9]{5}$/.test(r)) { void rejoin(r.toUpperCase()); } else menu.title();
  };
  game = new Phaser.Game({ type: Phaser.WEBGL, parent: 'game', backgroundColor: '#1d1611', scale: { mode: Phaser.Scale.NONE, width: innerWidth, height: innerHeight }, render: { antialias: true, mipmapFilter: 'LINEAR_MIPMAP_LINEAR', powerPreference: 'high-performance', roundPixels: false }, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false }, banner: false, scene: world, fps: { smoothStep: false } });
  game.events.once('ready', size); addEventListener('resize', size); visualViewport?.addEventListener('resize', size);
  addEventListener('pagehide', () => { if (match && !demo && !match.online && !ended && match.me >= 0) saveGame(match.save(daily)); keep(); });
  if (new URLSearchParams(location.search).has('debug')) session.setItem('rayat.debug', '1');
  if (import.meta.env?.DEV || session.getItem('rayat.debug')) Object.assign(window, { rayat: { get match() { return match; }, get hud() { return hud; }, get play() { return world.play; }, get net() { return net; }, world, sfx, get game() { return game; } } });
}
/** a link was opened: go straight back in when this tab was already part of that battle */
async function rejoin(code: string) { if (!profile.name || !session.getItem('rayat.key')) { menu.friends(code); return; } const r = await host.online(code); if (typeof r === 'string') menu.friends(code, r); else menu.room(r); }
boot().catch((e) => { console.error(e); setText($('loadtx'), 'ما اشتغلت اللعبة على هذا الجهاز. حدّث الصفحة أو جرّب متصفح ثاني'); });
