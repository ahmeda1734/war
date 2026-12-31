// Rooms: the way in, who is there, and the line to the server when it breaks. The raft itself comes through line.js.
import { CHAPTERS, chapterOf } from '../shared/chapters.js';
import { River } from '../shared/river.js';
import { seatsFor } from '../shared/sim.js';
import { SOLO } from '../shared/tuning.js';
import { Line } from './line.js';
import { CAST, latin, num } from './say.js';
import { face } from './ui.js';
const $ = (s) => document.querySelector(s);

export function start(game) {
  const { S, ui, me, save, noise, DO, teach } = game, read = () => { try { return JSON.parse(localStorage.getItem('fasoolia.rooms')) ?? []; } catch { return []; } }, write = (l) => { try { localStorage.setItem('fasoolia.rooms', JSON.stringify(l.slice(0, 6))); } catch { /* a private window */ } };
  let sock = null, room = null, seat = null, down = 0, away = 0; const who = () => ({ animal: me.animal, tint: me.tint, name: me.name }), link = () => `${location.origin}/?r=${seat.code}`;
  const ask = (what, more = {}, ms = 9000) => new Promise((ok, no) => sock.timeout(ms).emit(what, more, (e, r) => (e ? no(new Error('الخط ضعيف، جرّب بعد.')) : r.ok ? ok(r) : no(Object.assign(new Error(r.err), { gone: r.gone })))));
  const say = (t) => { for (const e of document.querySelectorAll('#doorSay,#roomSay')) e.textContent = t; }, oops = (e) => { noise.sound('no'); if (ui.at === 'join') say(e.message); else ui.toast(e.message); };

  async function connect() {
    if (sock?.connected) return; if (!sock) {
      const { io } = await import('../vendor/socket.io.js'); sock = io({ transports: ['websocket', 'polling'], tryAllTransports: true, reconnectionDelay: 500, reconnectionDelayMax: 2500, timeout: 20000 });
      sock.on('hi', ({ v }) => { const mine = document.documentElement.dataset.v; if (!mine || v === mine) return; try { if (sessionStorage.getItem('fasoolia.v') === v) return; sessionStorage.setItem('fasoolia.v', v); } catch { return; } location.reload(); }); // the game was updated while this page slept
      sock.on('connect', () => { clearTimeout(down); ui.offline(false); if (seat) ask('back', seat).catch((e) => e.gone && lose(e.message)); }); sock.on('disconnect', () => { if (!seat) return; clearTimeout(down); down = setTimeout(() => ui.offline(true, 'النت راح يجيب صمون... هسه يرجع'), 1300); });
      sock.on('room', show); sock.on('go', go); sock.on('s', ([n, q]) => { if (S.link?.n === n) S.link.shot(q); }); sock.on('ev', ([n, t, l]) => { if (S.link?.n === n) S.link.heard(t, l); }); sock.on('out', ({ why }) => lose(why === 'taken' ? 'فتحت اللعبة بمكان ثاني.' : 'انسدّت الغرفة.'));
    }
    if (sock.connected) return; let slow = setTimeout(() => ui.toast('دا نصحّي السيرفر من النوم... شوية صبر', 40000), 2500); try { await new Promise((ok, no) => { sock.once('connect', ok); if (sock.disconnected && !sock.active) sock.connect(); setTimeout(() => no(new Error('السيرفر ما گعد. جرّب بعد شوية.')), 75000); }); } finally { clearTimeout(slow); ui.toast('', 1); }
  }
  let early = {};
  const settle = (r) => { seat = { code: r.code, id: r.id, key: r.key }; write([seat, ...read().filter((s) => s.code !== r.code)]); S.online = api; const { go: g, room: q } = early; early = {}; if (q) room = q; if (g) go(g); try { history.replaceState(null, '', `?r=${r.code}`); } catch { /* inside a frame */ } };
  async function enter(code) { await connect(); const old = read().find((s) => s.code === code); if (old) try { seat = old; await ask('back', old); settle(old); return; } catch { seat = null; } settle(await ask('join', { code, who: who() })); }
  function lose(text) { seat = room = null; S.online = null; sock?.disconnect(); sock = null; ui.offline(false); $('#pause [data-go=quit]').lastChild.textContent = 'البيت'; $('#pause [data-go=retry]').style.display = ''; S.tags = false; try { history.replaceState(null, '', location.pathname); } catch { /* inside a frame */ } game.home(); if (text) ui.toast(text, 3200); }

  /** a new raft: the pool, a chapter from its start, or where the friends are right now */
  function go(g) {
    if (!seat) { early.go = g; return; } // the raft can be here before the answer that says who we are
    const i = g.seats.findIndex((s) => s.id === seat?.id), pool = g.chapter === 0, chapter = chapterOf(g.chapter), seats = g.seats.map((s, k) => ({ ...s, label: k === i ? '' : s.name || (s.id ? CAST[s.animal].nick : 'الموبايل') })); S.link?.stop?.(); S.link = new Line({ send: (row) => sock?.connected && sock.emit('in', row), n: g.n, seats: g.seats, seat: i, place: i >= 0 ? seatsFor(g.seats.length)[i] : null, strong: i >= 0 && g.lead === i ? SOLO.strong : 1, river: new River(chapter), solid: chapter.solid ?? [], open: (s, side) => (chapter.gaps ?? []).some((q) => q.side === side && s > q.from && s < q.to) }); S.mode = pool ? 'room' : 'online'; S.tags = true; S.tagsFor = pool ? 1e9 : 6; game.stage(chapter, seats, i >= 0 ? [i] : [], g.taken ?? [], g.station ?? 0); if (pool) game.world.poolShift = -6 - Math.max(0, Math.min(1, (800 - innerHeight) / 180)) * 1.8; // the raft floats between the code and the friends, on small phones too
    const out = $('#pause [data-go=quit]'); out.lastChild.textContent = room?.host === seat?.id ? 'رجّعنا للغرفة' : 'اطلع'; $('#pause [data-go=retry]').style.display = room?.host === seat?.id ? '' : 'none';
    if (pool) ui.screen('room'); else if (g.fresh) game.begin(); else { ui.screen('play'); teach.start(); if (!g.again) { ui.cut(); noise.sound('go'); } if (i < 0) ui.toast('تركب وياهم أول ما يرجعون للچك بوينت', 3500); } show(room);
  }
  function show(r) {
    if (!r) return; if (!seat) { early.room = r; return; } const before = room; room = r; const boss = r.host === seat?.id, mine = r.people.find((p) => p.id === seat?.id); if (mine && (mine.animal !== me.animal || mine.tint !== me.tint)) { me.animal = mine.animal; me.tint = mine.tint; ui.faces(me); } $('#room .code b').textContent = num(r.code); if (before && r.people.length > before.people.length) noise.sound('join', r.people.length);
    const box = $('#room .friends'); box.replaceChildren(...Array.from({ length: 4 }, (_, k) => { const p = r.people[k], bot = !p && k < r.people.length + r.extra, b = document.createElement('button'); b.className = `friend${p ? (p.on ? '' : ' off') : bot ? ' bot' : ' none'}${p && p.id === r.host ? ' host' : ''}`; const i = document.createElement('i'), t = document.createElement('span'); if (p) { i.className = 'face'; face(i, p.animal, p.tint); t.textContent = p.id === seat?.id ? 'إنت' : p.name || CAST[p.animal].nick; } else { i.textContent = bot ? '🤖' : '+'; t.textContent = bot ? 'الموبايل' : 'فارغ'; if (boss) b.onclick = () => { noise.sound('pop'); ask('act', { t: 'extra', n: bot ? r.extra - 1 : r.extra + 1 }).catch(oops); }; } b.append(i, t); return b; }));
    ui.chapters($('#room .chapters'), save, (id, shut) => { if (!boss) return ui.toast('صاحب الغرفة يختار الفصل'); if (shut) { save.open[id] = 1; game.keep('save', save); } noise.sound('tap'); ask('act', { t: 'chapter', c: id }).catch(oops); }, { chosen: r.chapter, mini: true }); $('[data-go=start]').style.display = boss ? '' : 'none'; say(boss ? (r.people.length < 2 && !r.extra ? 'دز الرابط لربعك، أو اضغط + حتى يلعب الموبايل وياك' : '') : 'صاحب الغرفة يبدي...');
    document.body.classList.toggle('boss', boss); if (r.phase === 'lobby' && before && before.phase === 'lobby' && S.link && S.chapter.pool) redress(r); // somebody changed clothes in the pool
  }
  function redress(r) { let new_ = false; S.seats.forEach((s) => { const p = r.people.find((q) => q.id === s.id); if (p && (p.animal !== s.animal || p.tint !== s.tint || (p.id !== seat.id && (p.name || CAST[p.animal].nick) !== s.label))) { Object.assign(s, { animal: p.animal, tint: p.tint, name: p.name, label: p.id === seat.id ? '' : p.name || CAST[p.animal].nick }); new_ = true; } }); if (new_) game.recast(); }

  const act = (t, more = {}) => { if (t === 'me') return ask('act', { t, ...who() }).then((r) => { if (r.tint !== me.tint) { me.tint = r.tint; game.keep('me', me); } }).catch(oops); return ask('act', { t, ...more }).catch(oops); };
  const api = { act, quit() { if (S.mode === 'online' && room?.host === seat?.id) return act('lobby'); const s = seat; if (s) write(read().filter((q) => q.code !== s.code)); ask('leave').catch(() => {}); lose(); }, get boss() { return room?.host === seat?.id; } };
  Object.assign(DO, {
    async create(b) { if (b) b.disabled = true; try { await connect(); settle(await ask('create', { who: who() })); } catch (e) { oops(e); } if (b) b.disabled = false; }, join() { say(''); $('#code').value = ''; ui.screen('join'); setTimeout(() => $('#code').focus(), 60); },
    async enter(b) { const code = latin($('#code').value).replace(/\D/g, ''); if (code.length !== 4) return oops(new Error('الرمز أربع أرقام.')); if (b) b.disabled = true; try { await enter(code); $('#code').blur(); } catch (e) { oops(e); } if (b) b.disabled = false; },
    leave() { api.quit(); }, start() { act('start', { c: room.chapter }); }, room() { ui.screen('room'); }, async qr() { try { const { svg } = await ask('qr', { origin: location.origin }); $('#qr .qr').innerHTML = svg; ui.screen('qr'); } catch (e) { oops(e); } },
    async share() { const data = { title: 'لعنة الفاصولية', text: 'تعال اضرط ويانا! النجادة ناقصها واحد 💨', url: link() }; try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(link()); ui.toast('نسخنالك الرابط، دزه لربعك'); } } catch (e) { if (e.name !== 'AbortError') ui.toast(link(), 6000); } },
  });
  $('#code').addEventListener('input', (e) => { const v = latin(e.target.value).replace(/\D/g, '').slice(0, 4); e.target.value = num(v); if (v.length === 4) DO.enter(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { away = Date.now(); return; } if (!sock || !seat || Date.now() - away < 3000) return; if (sock.connected) sock.timeout(1600).emit('alive', {}, (e) => { if (e) sock.disconnect().connect(); }); else sock.connect(); }); addEventListener('online', () => sock && seat && !sock.connected && sock.connect());
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
  const code = latin(new URLSearchParams(location.search).get('r') ?? ''); void CHAPTERS; if (/^\d{4}$/.test(code)) return enter(code).then(() => true).catch((e) => { ui.toast(e.message, 3500); try { history.replaceState(null, '', location.pathname); } catch { /* inside a frame */ } return false; }); return null;
}
