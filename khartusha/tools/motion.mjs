// Finds jerks in how arms move, in numbers: node tools/motion.mjs scene[:players[:round]][@until] ... (`shot/12:4`: seat 1 shoots seat 2 of four)
// Steps through a scene at 60 pictures a second without drawing and lists every moment when a hand, an elbow or a sleeve
// changes its speed faster than a body can. `RAW=1` prints one line for each step, `QUIET=1` only the worst moments.
import { createRequire } from 'node:module';

/** Runs inside dev.html: where every visible hand, elbow and sleeve is, sixty times a second. */
export const sample = `async (until) => {
  const { board, stage } = window.stagehand; const cap = document.getElementById('cap'); const rows = []; const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); }; const DT = 1 / 60; const P = board.hold.position, Q = board.hold.quaternion;
  for (let t = 0; t < until; t += DT) {
    stage.update(DT); await flush(); const row = { t: +t.toFixed(3), a: {} };
    for (const s of board.seats) { if (!s.p.root.visible) continue; s.p.root.updateWorldMatrix(true, true); const b = s.p.rig.skeleton.bones; for (const [k, h] of Object.entries(s.p.hands)) { const f = b[k === 'L' ? 3 : 6]; const seen = (v) => { const q = v.project(stage.camera); return q.z < 1 && Math.abs(q.x) < 1.06 && Math.abs(q.y) < 1.06; }; row.a[s.i + k] = { see: !s.me || seen(h.root.getWorldPosition(P.clone())) || seen(h.root.getWorldPosition(P.clone()).lerp(f.getWorldPosition(P.clone()), 0.5)), p: h.root.getWorldPosition(P.clone()).toArray(), q: h.root.getWorldQuaternion(Q.clone()).toArray(), e: f.getWorldPosition(P.clone()).toArray(), f: f.getWorldQuaternion(Q.clone()).toArray(), c: b[k === 'L' ? 4 : 7].getWorldQuaternion(Q.clone()).toArray(), m: h.state, short: h.root.position.distanceTo(h.p), near: b[k === 'L' ? 2 : 5].getWorldPosition(P.clone()).distanceTo(h.root.getWorldPosition(P.clone())), in: ((v) => Math.max(0, Math.min(0.19 - Math.abs(v.x), v.y - 0.78, 1.18 - v.y, v.z + 0.13, 0.17 - v.z)))(s.p.rig.up.worldToLocal(f.getWorldPosition(P.clone()))) }; } }
    rows.push(row); if (cap.dataset.end) break;
  } return rows;
}`;
const F = 60, sub = (a, b) => a.map((x, i) => x - b[i]), len = (a) => Math.hypot(...a), ang = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.reduce((s, x, i) => s + x * b[i], 0))));
export function report(what, rows) {
  console.log(`== ${what}: ${(rows.length / F).toFixed(1)} s`);
  for (const k of [...new Set(rows.flatMap((r) => Object.keys(r.a)))]) {
    const out = [], worst = {}, at = {}; const most = (n, x, t) => { if (!(worst[n] > x)) { worst[n] = x; at[n] = t; } };
    for (let i = 2; i < rows.length; i++) {
      const [A, B, C] = [rows[i - 2].a[k], rows[i - 1].a[k], rows[i].a[k]]; if (!A || !B || !C || !C.see) continue; const t = rows[i].t; const spin = (n) => ang(C[n], B[n]) * F; const now = { hand: len(sub(sub(C.p, B.p), sub(B.p, A.p))) * F * F, elbow: len(sub(sub(C.e, B.e), sub(B.e, A.e))) * F * F, turn: spin('q'), forearm: spin('f'), sleeve: spin('c'), fingers: Math.abs(C.m - B.m) * F, short: C.short * 1000, folded: Math.max(0, 0.27 - C.near) * 1000, inside: C.in * 1000 };
      for (const n in now) most(n, now[n], t); const LIMIT = { hand: 60, elbow: 60, turn: 20, forearm: 13, sleeve: 14, fingers: 22, short: 12, folded: 1, inside: 15 }; const say = Object.entries(now).filter(([n, x]) => x > LIMIT[n]).map(([n, x]) => `${n} ${x.toFixed(0)}`); if (say.length) out.push(`   ${t.toFixed(2)} ${say.join(', ')}`); if (process.env.RAW) console.log(k, t, C.p.map((x) => x.toFixed(3)).join(' '), 'e', C.e.map((x) => x.toFixed(3)).join(' '), 'turn', now.turn.toFixed(1), 'forearm', now.forearm.toFixed(1), 'shut', C.m.toFixed(2));
    }
    if (!('hand' in worst)) { console.log(` ${k}  never seen`); continue; } console.log(` ${k}  hand ${worst.hand.toFixed(0)} m/s² @${at.hand} · elbow ${worst.elbow.toFixed(0)} @${at.elbow} · turns ${worst.turn.toFixed(0)} rad/s @${at.turn} · forearm ${worst.forearm.toFixed(0)} @${at.forearm} · sleeve ${worst.sleeve.toFixed(0)} @${at.sleeve} · fingers ${worst.fingers.toFixed(0)} · arm too short by ${worst.short.toFixed(0)} mm @${at.short} · hand too near its shoulder by ${worst.folded.toFixed(0)} mm @${at.folded} · elbow in the chest ${worst.inside.toFixed(0)} mm @${at.inside}`); if (!process.env.QUIET && out.length) console.log(out.join('\n'));
  }
}
export const read = (what) => { const [, name, n = '2', r = '0', until = '30'] = /^([\w/]+)(?::(\d))?(?::(\d))?(?:@([\d.]+))?$/.exec(what); return { name, n: +n, r: +r, until: +until }; };
if (process.argv[1]?.endsWith('motion.mjs')) {
  const { chromium } = createRequire(import.meta.url)('playwright'); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const list = process.argv.slice(2), done = new Map(); let k = 0;
  await Promise.all(Array.from({ length: Math.min(3, list.length) }, async () => { const p = await b.newPage({ viewport: { width: 160, height: 90 } }); p.on('pageerror', (e) => console.log('PAGE', e.stack?.slice(0, 500))); await p.goto('http://127.0.0.1:5199/dev.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 280000 }); while (k < list.length) { const w = list[k++], o = read(w); await p.evaluate(([a, n, r]) => window.stagehand.scene(a, n, r), [o.name, o.n, o.r]); done.set(w, await p.evaluate(`(${sample})(${o.until})`)); } }));
  for (const w of list) report(w, done.get(w)); await b.close();
}
