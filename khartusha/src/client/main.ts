import './offline.ts'; // first: it says where the pictures are, and the others ask for them at once
import * as THREE from 'three';
import '@fontsource/aref-ruqaa/700.css';
import '@fontsource/tajawal/arabic-500.css';
import '@fontsource/tajawal/latin-500.css';
import '@fontsource/tajawal/arabic-700.css';
import '@fontsource/tajawal/latin-700.css';
import './style.css';
import { ITEM_IDS, type View } from '../sim/rules.ts';
import { Host } from '../shared/host.ts';
import { tempo } from '../shared/pace.ts';
import { cleanName, type Lobby } from '../shared/protocol.ts';
import { Board, esc } from './board.ts';
import { Fx } from './fx.ts';
import { Net, type Why } from './net.ts';
import { OFFLINE, again, store } from './offline.ts';
import { Play } from './play.ts';
import { Sound } from './sound.ts';
import { Stage, type Level } from './stage.ts';
import { Ui, type Sets } from './ui.ts';

const WHY: Record<Why, string> = { full: 'الميز مليان.', none: 'ماكو ميز بهالكود. يمكن خلصت گعدتهم.', version: 'اللعبة تحدّثت. سوّي تحديث للصفحة.', line: 'ماكو خط ويا الگهوة. شوف الانترنت وجرّب مرة ثانية.', kicked: 'گوّموك من الميز.', elsewhere: 'فتحت الميز بصفحة ثانية.' };
const sets: Sets = { volume: 1, music: 0.8, tune: 0.8, shake: true, labels: true, quality: 'auto', ...JSON.parse(store.get('kh-sets') ?? '{}') as Partial<Sets> };
const coarse = matchMedia('(pointer: coarse)').matches;
const stage = new Stage(new URLSearchParams(location.search).has('still')); document.body.prepend(stage.renderer.domElement);
const sfx = new Sound(); let level: Level = 3;
const apply = () => { sfx.volume = sets.volume; if (sfx.music.volume !== sets.music) sfx.music.volume = sets.music; stage.shakeScale = sets.shake ? 1 : 0; stage.quality(sets.quality === 'high' ? 3 : sets.quality === 'low' ? 1 : level); if (sets.quality !== 'auto') stage.thrift = sets.quality === 'low'; store.set('kh-sets', JSON.stringify(sets)); };
const ui = new Ui(sets, apply);
THREE.DefaultLoadingManager.onProgress = (_u, n, all) => ui.progress(n / Math.max(all, 60));
await Promise.all([document.fonts.load('700 40px "Aref Ruqaa"', 'شوتكن روليت'), document.fonts.load('500 16px Tajawal', 'گهوة')]);
await stage.build(); const board = new Board(stage, new Fx(stage), sfx, ui); await board.preload(ITEM_IDS); const play = new Play(stage, board, ui); ui.nearly();
for (const e of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(e, () => void sfx.wake()); // a finger only counts when it leaves the glass

let net: Net | null = null; let solo = 0; let last: Lobby | null = null; let name = cleanName(store.get('kh-name') ?? ''); if (!store.get('kh-name')) name = '';
const link = (code: string) => `${location.origin}${location.pathname}?t=${code}`; const address = (code: string) => OFFLINE || history.replaceState(null, '', code ? `?t=${code}` : location.pathname);
/** Phones: use the whole screen, sideways, and do not let it sleep. */
function wide() { if (!coarse) return; const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }; void document.documentElement.requestFullscreen?.().then(() => o.lock?.('landscape')).catch(() => { /* an iPhone will not; the page asks to be turned instead */ }); void navigator.wakeLock?.request('screen').catch(() => {}); }

ui.onTilt = wide;
/** An iPhone may leave the page pushed up when its keyboard goes away or when it is turned, and then a finger meets something else than what it sees. */
for (const w of [window, window.visualViewport]) w?.addEventListener('resize', () => { if (!(document.activeElement instanceof HTMLInputElement)) scrollTo(0, 0); });

function title(code = '', err = '') {
  leave(); address(code); const there = board.setup(['', ''], [0, 0], 0).then(() => { if (stage.isNight) stage.power(true); void stage.go({ p: [0.10, 1.40, 0.72], t: [0.40, 1.16, -0.9], f: 50, roll: -0.03 }, 0); });
  ui.title(name, code, {
    create: async (n) => { wide(); name = n; const w = await connect(n); return w && WHY[w]; }, join: async (n, k) => { wide(); name = n; const w = await connect(n, k); if (w === 'none') address(''); return w && WHY[w]; }, solo: (n, foes) => { wide(); name = n; practise(foes); },
  }); if (err) { const e = document.querySelector('#title .err'); if (e) e.textContent = err; } return there;
}
function leave() { net?.leave(); net = null; last = null; clearInterval(solo); solo = 0; again.set('kh-back', ''); play.stop(); ui.lost(false); ui.close(); }
ui.onLeave = () => title();

// ---- friends ----------------------------------------------------------------------------------------
async function connect(n: string, code?: string): Promise<Why | null> {
  net?.leave(); const line = new Net({ lobby: (l) => { if (net === line) lobby(l); }, step: (s) => { if (net === line) play.push(s); }, lost: (v) => ui.lost(v), over: (w) => { if (net === line) title('', WHY[w]); } }); net = line; const w = await line.open(cleanName(n), code); if (w && net === line) net = null; return w;
}
let shown = '';
function lobby(l: Lobby) {
  const was = last; last = l; address(l.code); again.set('kh-back', l.code); play.send = (a) => net?.act(a);
  if (l.you < 0) { if (!l.playing) { void net?.rejoin(); return; } ui.end('بدوا قبلك', 'انتظر يخلصون هالجولة وتگعد وياهم.', null, () => title()); return; }
  if (l.playing) { if (!play.on || !was?.playing) { ui.close(); shown = ''; play.over = finish; play.begin(l.seats.map((s) => s.name), l.seats.map((s) => s.look), l.you); } else l.seats.forEach((s, i) => { if (was.seats[i]?.on !== s.on && i !== l.you) ui.say(s.on ? `<b>${esc(s.name)}</b> رجع` : `انقطع الخط ويا <b>${esc(s.name)}</b>`, 3); }); return; }
  if (!play.on) sit(l);
}
/** The chairs before a match, with whoever already sits in them. */
function sit(l: Lobby) {
  play.stop(); const k = JSON.stringify([l.seats.map((s) => [s.name, s.look]), l.you]); if (k !== shown) { shown = k; void board.setup(l.seats.map((s) => s.name), l.seats.map((s) => s.look), l.you).then(() => { if (stage.isNight) stage.power(true); stage.grade.colour = 0.84; void stage.go({ p: [0.10, 1.74, 1.42], t: [0.52, 0.98, -0.35], f: 60 }, 0.6); }); }
  ui.lobby(l, link(l.code), { look: () => net?.set({ m: 'look' }), bot: () => net?.set({ m: 'bot' }), kick: (i) => net?.set({ m: 'kick', i }), start: () => net?.set({ m: 'start' }), leave: () => title() });
}
const said = (v: View) => (v.winner === v.you ? ['طلعت عايش', 'الكل يعرف هسه منو يحلف صدگ ومنو يچذب.'] : [`فاز ${esc(v.seats[v.winner]!.name)}`, 'الگهوة تنتظرك مرة ثانية.']) as [string, string];
function finish(v: View) { const [a, b] = said(v); ui.end(a, b, { t: 'گعدة ثانية', f: () => { if (last && !last.playing) sit(last); else { play.stop(); } } }, () => title()); }

// ---- against the computer, without a server ---------------------------------------------------------
const FOES = ['الحاج صبري', 'عبّود الأعور', 'سيد مجبل'];
function practise(foes: number) {
  leave(); let clock = 0, seen = performance.now(); const looks = [2, 0, 1, 3]; const names = [cleanName(name), ...FOES.slice(0, foes)]; play.over = (v) => { clearInterval(solo); const [a, b] = said(v); ui.end(a, b, { t: 'مرة ثانية', f: () => practise(foes) }, () => title()); }; play.begin(names, looks.slice(0, names.length), 0);
  // its clock stops when nobody is looking
  const tick = () => { const t = performance.now(); if (!document.hidden) clock += Math.min(1000, t - seen); seen = t; return clock; }; const host = new Host(names.map((n, i) => ({ name: n, bot: i > 0 })), (seat, s) => { if (seat === 0) play.push(s); }, tick()); play.send = (a) => { host.act(0, a, tick()); }; solo = window.setInterval(() => host.tick(tick()), 150);
}

// ---- when the picture is taken away -----------------------------------------------------------------
/** A phone that runs short of memory takes the whole picture back, most of all while it is being turned or after another app was open. What was painted for it is gone too, so the page starts again by itself, once. */
stage.renderer.domElement.addEventListener('webglcontextlost', () => {
  const start = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', start); if (Date.now() - Number(again.get('kh-lost')) < 30_000) { ui.lost(true, 'التلفون ما كفت ذاكرته. سد البرامج الثانية وسوّي تحديث للصفحة.'); return; } again.set('kh-lost', String(Date.now())); location.reload(); };
  ui.lost(true, 'لحظة… الصورة ترجع'); document.addEventListener('visibilitychange', start); start();
});

// ---- every frame ------------------------------------------------------------------------------------
/** Everybody gets the same lines and the same colours. A slow machine only works some of it out in a cheaper way; which one this is is found out behind the curtain, with four people at the table: it used to be found out in the first minute of a match, and that was seen. */
function choose() { const told = import.meta.env.DEV || OFFLINE ? new URLSearchParams(location.search).get('level') : null; if (told) { level = Number(told) as Level; apply(); return; } if (store.get('kh-slow') || stage.took() > 12) { level = 2; stage.thrift = true; apply(); stage.took(1); } }
// ?quick=6 (development): everything six times as fast and drawn only when asked, for tools/playtest.mjs
const quick = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('quick') ?? 0) : 0; tempo.k = quick || 1;
apply(); void sfx.load(); if (!quick) { await board.setup(['١', '٢', '٣', '٤'], [0, 1, 2, 3], 0); await board.warm(); if (sets.quality === 'auto') choose(); } const start = new URLSearchParams(location.search).get('t')?.toUpperCase() ?? ''; const back = again.get('kh-back'); await title(/^[A-Z0-9]{4}$/.test(start) ? start : ''); if (!quick) { stage.update(0); stage.render(0); /* what only this scene needs is made here too, not when the phone is turned */ } ui.loaded();
// whoever sat at this table a moment ago, before the page was loaded again, does not have to ask for his chair
if (back && back === start && name) void connect(name, back).then((w) => { if (w) title('', WHY[w]); else if (coarse) addEventListener('click', wide, { once: true }); });
let before = performance.now(), slow = 0, count = 0;
stage.renderer.setAnimationLoop(() => {
  const t = performance.now(), dt = Math.min(quick ? 1 : 0.1, (t - before) / 1000); const real = t - before; before = t; for (let i = 0; i < (quick || 1); i++) stage.update(dt); if (stage.upright) return; /* nobody sees it, and the phone stays cool */ stage.fit(); play.frame(); if (quick) return; stage.render(dt);
  // a phone that gets hot and slow during a match: what can be spared without a new shader at once, the rest the next time the page is opened
  if (sets.quality === 'auto' && !stage.thrift && !document.hidden && real < 400) { slow += real; if (++count === 60) { if (slow / count > 30) { stage.thrift = true; store.set('kh-slow', '1'); } slow = count = 0; } }
});
Object.assign(window, { khartusha: { stage, board, play } });
