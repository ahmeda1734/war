// The line to the friends. The server owns the raft; this file sends what the finger does, smooths what comes back, and shows the own push before the answer arrives.
import { CHAPTERS, chapterOf } from '../shared/chapters.js';
import { FART } from '../shared/tuning.js';
import { SEATS, kickOf, powerOf, tiltOf } from '../shared/sim.js';
import { blend, unpack } from '../shared/wire.js';
import { CAST, num } from './say.js';
import { face } from './ui.js';
const $ = (s) => document.querySelector(s), now = () => performance.now() / 1000, wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** one raft that lives on the server; the same calls as Local */
class Line {
  constructor(send, go, seat) { Object.assign(this, { send, n: go.n, seats: go.seats, seat, t: -1, aimed: { x: 0, y: 0 }, mem: {}, snaps: [], queue: [], soon: [], marks: [], rt: null, gap: 0, expect: [], lead: { x: 0, y: 0, a: 0 }, pushes: [], last: null, sent: 0 }); }
  stop() { if (this.t >= 0) this.cancel(this.seat); }
  shot(q) { const v = unpack(q), at = now(); if (this.snaps.length && v.t <= this.snaps.at(-1).t) return; this.snaps.push(v); if (this.snaps.length > 40) this.snaps.shift(); this.marks.push([at, v.t - at]); while (this.marks.length > 3 && at - this.marks[0][0] > 3) this.marks.shift(); }
  heard(t, list) { for (const e of list) (['pump', 'ready', 'turn', 'throw', 'hot', 'mended'].includes(e.k) && e.s === this.seat ? this.soon : this.queue).push({ ...e, t: t / 1000 }); }
  /** how far behind the newest news we draw: just enough that the picture never has to wait */
  #time(dt) { if (!this.marks.length) return null; const best = Math.max(...this.marks.map((m) => m[1])), late = this.marks.map((m) => best - m[1]).sort((a, b) => a - b), slack = late[Math.floor(late.length * 0.92)] ?? 0, want = now() + best - Math.min(0.32, 0.066 + slack), top = this.snaps.at(-1).t + 0.1; if (this.rt === null || Math.abs(want - this.rt) > 0.5) this.rt = want; else this.rt += dt * (1 + Math.max(-0.25, Math.min(0.25, (want - this.rt - dt) * 3))); return (this.rt = Math.min(this.rt, top)); }
  update(dt) {
    const rt = this.#time(dt); if (rt === null) return this.last; const s = this.snaps; while (s.length > 2 && s[1].t <= rt) s.shift(); const a = s[0], b = s[1]; let v = b ? blend(a, b, (rt - a.t) / Math.max(0.001, b.t - a.t)) : a; if (!b || rt > b.t) { const l = s.at(-1), o = Math.max(0, Math.min(0.1, rt - l.t)); v = { ...l, x: l.x + l.vx * o, y: l.y + l.vy * o, a: l.a + l.w * o }; }
    this.gap = Math.max(0, this.gap - dt); const p = v.p[this.seat]; if (this.t >= 0) { this.t = Math.min(FART.burst + 0.1, this.t + dt); if (p && (p.l > 0 || p.d)) this.t = -1; }
    const L = this.lead, melt = Math.exp(-dt * 3.2); for (const k of this.pushes) { k.age += dt; const part = Math.min(1, k.now + (1 - k.now) * (k.age / k.time)); if (k.age < k.until) { L.x += k.vx * part * dt; L.y += k.vy * part * dt; L.a += k.w * part * dt; } } this.pushes = this.pushes.filter((k) => k.age < k.until); if (!this.pushes.length) { L.x *= melt; L.y *= melt; L.a *= melt; }
    this.last = { ...v, x: v.x + L.x, y: v.y + L.y, a: v.a + L.a }; this.now = v; return this.last;
  }
  drain() { const out = this.soon; this.soon = []; this.expect = this.expect.filter((t) => now() - t < 1.6); while (this.queue.length && this.queue[0].t <= (this.rt ?? 0) + 0.02) { const e = this.queue.shift(); if (e.k === 'fart' && e.s === this.seat && this.expect.length) { this.expect.shift(); e.shown = true; } if (['burst', 'fall', 'hop', 'leap'].includes(e.k) && (e.s === this.seat || e.k === 'leap')) this.t = -1; out.push(e); } return out; }
  own(i) { return i === this.seat && this.last ? { t: this.t, k: this.t >= 0 ? tiltOf(this.last.a + this.a, this.aimed, this.mem) : 0, aim: this.aimed } : null; }
  press(i, x, y) { const p = this.last?.p[i]; if (i !== this.seat || !p || this.t >= 0 || this.gap > 0 || p.l > 0 || p.d) return false; this.t = 0; this.mem = {}; this.aimed = { x, y }; this.send(['p', x, y]); return true; }
  aim(i, x, y) { this.aimed = { x, y }; const t = now(); if (t - this.sent > 0.07) { this.sent = t; this.send(['a', +x.toFixed(2), +y.toFixed(2)]); } }
  release(i) {
    if (this.t < 0) return; const t = this.t, { x, y } = this.aimed, v = this.last, p = v.p[i], k = tiltOf(v.a + this.a, this.aimed, this.mem), power = powerOf(t); this.t = -1; this.gap = FART.gap; this.send(['r', +x.toFixed(2), +y.toFixed(2), +t.toFixed(3)]);
    const milk = p.f === 'laban'; if (p.m || p.b || v.feast || p.f === 'radish' || p.f === 'lablabi' || (p.on > 0 && ['dog', 'cat', 'horse'].includes(this.seats[i].animal))) return; // these the server has to tell
    this.soon.push({ k: 'local-fart', s: i, p: power, a: v.a + this.a + k, kind: milk ? 'laban' : power > 1.18 ? 'mega' : '' }); this.expect.push(now()); const best = Math.max(...this.marks.map((m) => m[1])), until = Math.min(0.4, now() + best - (this.rt ?? 0) + (this.trip ?? 0.06)); this.pushes.push({ ...kickOf(v.a + this.a, k, power * (milk ? 0.55 : 1), this.seats.length), age: 0, until });
  }
  cancel() { if (this.t < 0) return; this.t = -1; this.send(['c']); }
  act(i) { const p = this.last?.p[i]; if (i !== this.seat || !p || p.w > 0 || p.on > 0 || p.m || p.d) return false; this.send(['k']); return true; }
  patch(i, on) { this.send(['t', on ? 1 : 0]); }
  pull(i, on) { this.send(['u', on ? 1 : 0]); }
  halt() { this.send(['h']); }
}

export function start(game) {
  const { S, ui, me, save, noise, DO, teach } = game, read = () => { try { return JSON.parse(localStorage.getItem('fasoolia.rooms')) ?? []; } catch { return []; } }, write = (l) => { try { localStorage.setItem('fasoolia.rooms', JSON.stringify(l.slice(0, 6))); } catch { /* a private window */ } };
  let sock = null, room = null, seat = null, down = 0, away = 0; const who = () => ({ animal: me.animal, tint: me.tint, name: me.name }), link = () => `${location.origin}/?r=${seat.code}`;
  const ask = (what, more = {}, ms = 9000) => new Promise((ok, no) => sock.timeout(ms).emit(what, more, (e, r) => (e ? no(new Error('الخط ضعيف، جرّب بعد.')) : r.ok ? ok(r) : no(Object.assign(new Error(r.err), { gone: r.gone })))));
  const say = (t) => { for (const e of document.querySelectorAll('#doorSay,#roomSay')) e.textContent = t; }, oops = (e) => { noise.sound('no'); if (ui.at === 'join') say(e.message); else ui.toast(e.message); };

  async function connect() {
    if (sock?.connected) return; if (!sock) {
      const { io } = await import('../vendor/socket.io.js'); sock = io({ transports: ['websocket', 'polling'], tryAllTransports: true, reconnectionDelay: 500, reconnectionDelayMax: 2500, timeout: 20000 });
      sock.on('hi', ({ v }) => { const mine = document.documentElement.dataset.v; if (!mine || v === mine) return; try { if (sessionStorage.getItem('fasoolia.v') === v) return; sessionStorage.setItem('fasoolia.v', v); } catch { return; } location.reload(); }); // the game was updated while this page slept
      sock.on('connect', () => { clearTimeout(down); ui.offline(false); if (seat) ask('back', seat).then(measure).catch((e) => e.gone && lose(e.message)); }); sock.on('disconnect', () => { if (!seat) return; clearTimeout(down); down = setTimeout(() => ui.offline(true, 'النت راح يجيب صمون… هسه يرجع'), 1300); });
      sock.on('room', show); sock.on('go', go); sock.on('s', ([n, q]) => { if (S.link?.n === n) S.link.shot(q); }); sock.on('ev', ([n, t, l]) => { if (S.link?.n === n) S.link.heard(t, l); }); sock.on('out', ({ why }) => lose(why === 'taken' ? 'فتحت اللعبة بمكان ثاني.' : 'الغرفة سدّت.'));
    }
    if (sock.connected) return; let slow = setTimeout(() => ui.toast('دا نصحّي السيرفر من النوم… شوية صبر', 40000), 2500); try { await new Promise((ok, no) => { sock.once('connect', ok); if (sock.disconnected && !sock.active) sock.connect(); setTimeout(() => no(new Error('السيرفر ما گعد. جرّب بعد شوية.')), 75000); }); } finally { clearTimeout(slow); ui.toast('', 1); }
  }
  async function measure() { const t = now(); await ask('alive', {}, 4000).catch(() => {}); trip = Math.min(0.25, now() - t); if (S.link) S.link.trip = trip; } let trip = 0.06, early = {};
  const settle = (r) => { seat = { code: r.code, id: r.id, key: r.key }; write([seat, ...read().filter((s) => s.code !== r.code)]); S.online = api; const { go: g, room: q } = early; early = {}; if (q) room = q; if (g) go(g); measure(); try { history.replaceState(null, '', `?r=${r.code}`); } catch { /* inside a frame */ } };
  async function enter(code) { await connect(); const old = read().find((s) => s.code === code); if (old) try { seat = old; await ask('back', old); settle(old); return; } catch { seat = null; } settle(await ask('join', { code, who: who() })); }
  function lose(text) { seat = room = null; S.online = null; sock?.disconnect(); sock = null; ui.offline(false); $('#pause [data-go=quit]').lastChild.textContent = 'البيت'; $('#pause [data-go=retry]').style.display = ''; S.tags = false; try { history.replaceState(null, '', location.pathname); } catch { /* inside a frame */ } game.home(); if (text) ui.toast(text, 3200); }

  /** a new raft: the pool, a chapter from its start, or where the friends are right now */
  function go(g) {
    if (!seat) { early.go = g; return; } // the raft can be here before the answer that says who we are
    const i = g.seats.findIndex((s) => s.id === seat?.id), pool = g.chapter === 0, chapter = chapterOf(g.chapter), seats = g.seats.map((s, k) => ({ ...s, label: k === i ? '' : s.name || (s.id ? CAST[s.animal].nick : 'الموبايل') })); S.link?.stop?.(); S.link = new Line((row) => sock?.connected && sock.emit('in', row), g, i); S.link.a = ((SEATS[g.seats.length]?.[i] ?? 0) * Math.PI) / 180; S.link.trip = trip; S.mode = pool ? 'room' : 'online'; S.tags = true; S.tagsFor = pool ? 1e9 : 6; S.waiting = true; game.stage(chapter, seats, i >= 0 ? [i] : []); if (pool) game.world.poolShift = innerHeight > 760 ? -4.4 : -5; const out = $('#pause [data-go=quit]'); out.lastChild.textContent = room?.host === seat?.id ? 'رجّعنا للغرفة' : 'اطلع'; $('#pause [data-go=retry]').style.display = room?.host === seat?.id ? '' : 'none';
    if (pool) ui.screen('room'); else if (g.fresh) game.begin(); else { ui.screen('play'); teach.start(); if (!g.again) noise.sound('go'); if (i < 0) ui.toast('تتفرج هالجولة، بالجاية تركب وياهم', 3500); } show(room);
  }
  function show(r) {
    if (!r) return; if (!seat) { early.room = r; return; } const before = room; room = r; const boss = r.host === seat?.id, mine = r.people.find((p) => p.id === seat?.id); if (mine && (mine.animal !== me.animal || mine.tint !== me.tint)) { me.animal = mine.animal; me.tint = mine.tint; ui.faces(me); } $('#room .code b').textContent = num(r.code); if (before && r.people.length > before.people.length) noise.sound('join', r.people.length);
    const box = $('#room .friends'); box.replaceChildren(...Array.from({ length: 4 }, (_, k) => { const p = r.people[k], bot = !p && k < r.people.length + r.extra, b = document.createElement('button'); b.className = `friend${p ? (p.on ? '' : ' off') : bot ? ' bot' : ' none'}${p && p.id === r.host ? ' host' : ''}`; const i = document.createElement('i'), t = document.createElement('span'); if (p) { i.className = 'face'; face(i, p.animal, p.tint); t.textContent = p.id === seat?.id ? 'إنت' : p.name || CAST[p.animal].nick; } else { i.textContent = bot ? '🤖' : '+'; t.textContent = bot ? 'الموبايل' : 'فارغ'; if (boss) b.onclick = () => { noise.sound('pop'); ask('act', { t: 'extra', n: bot ? r.extra - 1 : r.extra + 1 }).catch(oops); }; } b.append(i, t); return b; }));
    ui.chapters($('#room .chapters'), save, (id, shut) => { if (!boss) return ui.toast('صاحب الغرفة يختار الفصل'); if (shut) { save.open[id] = 1; game.keep('save', save); } noise.sound('tap'); ask('act', { t: 'chapter', c: id }).catch(oops); }, { chosen: r.chapter, mini: true }); $('[data-go=start]').style.display = boss ? '' : 'none'; say(boss ? (r.people.length < 2 && !r.extra ? 'دز الرابط لربعك، أو اضغط + حتى يلعب الموبايل وياك' : '') : 'صاحب الغرفة يبدي…');
    document.body.classList.toggle('boss', boss); if (r.phase === 'lobby' && before && before.phase === 'lobby' && S.link && S.chapter.pool) redress(r); // somebody changed clothes in the pool
  }
  function redress(r) { let new_ = false; S.seats.forEach((s) => { const p = r.people.find((q) => q.id === s.id); if (p && (p.animal !== s.animal || p.tint !== s.tint || (p.id !== seat.id && (p.name || CAST[p.animal].nick) !== s.label))) { Object.assign(s, { animal: p.animal, tint: p.tint, name: p.name, label: p.id === seat.id ? '' : p.name || CAST[p.animal].nick }); new_ = true; } }); if (new_) game.recast(); }

  const act = (t, more = {}) => { if (t === 'me') return ask('act', { t, ...who() }).then((r) => { if (r.tint !== me.tint) { me.tint = r.tint; game.keep('me', me); } }).catch(oops); return ask('act', { t, ...more }).catch(oops); };
  const api = { act, quit() { if (S.mode === 'online' && room?.host === seat?.id) return act('lobby'); const s = seat; if (s) write(read().filter((q) => q.code !== s.code)); ask('leave').catch(() => {}); lose(); }, get boss() { return room?.host === seat?.id; } };
  Object.assign(DO, {
    async create(b) { if (b) b.disabled = true; try { await connect(); settle(await ask('create', { who: who() })); } catch (e) { oops(e); } if (b) b.disabled = false; }, join() { say(''); $('#code').value = ''; ui.screen('join'); setTimeout(() => $('#code').focus(), 60); },
    async enter(b) { const code = $('#code').value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, ''); if (code.length !== 4) return oops(new Error('الرمز أربع أرقام.')); if (b) b.disabled = true; try { await enter(code); $('#code').blur(); } catch (e) { oops(e); } if (b) b.disabled = false; },
    leave() { api.quit(); }, start() { act('start', { c: room.chapter }); }, room() { ui.screen('room'); }, async qr() { try { const { svg } = await ask('qr', { origin: location.origin }); $('#qr .qr').innerHTML = svg; ui.screen('qr'); } catch (e) { oops(e); } },
    async share() { const data = { title: 'لعنة الفاصولية', text: 'تعال اضرط ويانا! النجادة ناقصها واحد 💨', url: link() }; try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(link()); ui.toast('انسخ الرابط، دزه لربعك'); } } catch (e) { if (e.name !== 'AbortError') ui.toast(link(), 6000); } },
  });
  $('#code').addEventListener('input', (e) => { const v = e.target.value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\D/g, '').slice(0, 4); e.target.value = num(v); if (v.length === 4) DO.enter(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { away = Date.now(); return; } if (!sock || !seat || Date.now() - away < 3000) return; if (sock.connected) sock.timeout(1600).emit('alive', {}, (e) => { if (e) sock.disconnect().connect(); }); else sock.connect(); }); addEventListener('online', () => sock && seat && !sock.connected && sock.connect());
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  const code = new URLSearchParams(location.search).get('r'); void CHAPTERS; if (/^\d{4}$/.test(code ?? '')) return enter(code).then(() => true).catch((e) => { ui.toast(e.message, 3500); try { history.replaceState(null, '', location.pathname); } catch { /* inside a frame */ } return false; }); return null;
}
void wait;
