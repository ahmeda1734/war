// Does anything lie inside anything else? Every kind of thing in every place of the table against its neighbours, the gun, the plates, the candles and the hands,
// and the tray with the shells against all of that on its way in and out, whoever brings it.
// And a lighter that somebody throws off the table: through nobody and nothing, never out of the picture, and onto the floor.
// npm run touch   (needs `node tools/dev.mjs`; draws nothing, takes half a minute; ALL=1 tells every distance)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright'); const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
/** In cubes of 5 mm. Two things may brush against each other (the string of the beads over the blade of the saw), nothing more. */
const BRUSH = 45, INTO = 8;
/** The tray keeps this far from everything (m). */
const CLEAR = 0.005;
const TRAYS = [[2, 0, [], 3, 2], [2, 0, [], 4, 4], [3, 0, [], 1, 1], [3, 0, [1], 2, 2], [3, 0, [2], 2, 1], [4, 1, [], 2, 2], [4, 1, [2], 2, 2], [4, 1, [2, 1], 1, 1], [4, 1, [2, 3], 1, 1]]; // people, round, who is dead, live, blank

const lie = async ({ n, BRUSH, INTO }) => {
  const { board, stage, scene } = window.stagehand, { itemSpot } = await import('/src/client/table.ts'), { ITEM_IDS } = await import('/src/sim/rules.ts'); const V3 = stage.scene.position.constructor, C = 0.005, out = [];
  const settle = async (t) => { for (let i = 0; i < t * 20; i++) { stage.update(0.05); for (let k = 0; k < 6; k++) await Promise.resolve(); } };
  /** The cubes a thing fills with its skin, above the wood. */
  const cubes = (o) => {
    const s = new Set(), a = new V3(), b = new V3(), c = new V3(); o.updateWorldMatrix(true, true);
    o.traverse((m) => {
      if (!m.isMesh || !m.visible) return; const ix = m.geometry.index, pos = m.geometry.attributes.position, get = (i, v) => { const k = ix ? ix.getX(i) : i; if (m.isSkinnedMesh) m.getVertexPosition(k, v); else v.fromBufferAttribute(pos, k); return v.applyMatrix4(m.matrixWorld); };
      for (let i = 0, end = ix ? ix.count : pos.count; i < end; i += 3) { get(i, a); get(i + 1, b); get(i + 2, c); const q = Math.min(60, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (C * 0.8)))); for (let u = 0; u <= q; u++) for (let v = 0; v <= q - u; v++) { const f = u / q, g = v / q, e = 1 - f - g, y = a.y * e + b.y * f + c.y * g; if (y > 0.766) s.add((Math.floor((a.x * e + b.x * f + c.x * g) / C) + 512) * 1048576 + (Math.floor((a.z * e + b.z * f + c.z * g) / C) + 512) * 1024 + Math.floor(y / C)); } }
    }); return s;
  };
  const both = (a, b) => { if (a.size > b.size) [a, b] = [b, a]; let k = 0; for (const x of a) if (b.has(x)) k++; return k; };
  await scene('rest', n, 0); board.snap({ seats: Array.from({ length: n }, () => ({ name: 'x', lives: 4, max: 4, items: [], hidden: false, tied: false, spared: false, wins: 0 })), you: 0, notes: [], left: 4, round: 0, turn: 0, dir: 1, phase: 'turn', oath: null, hot: false, winner: -1 }); await settle(3); stage.scene.updateMatrixWorld(true);
  const base = [['the gun', cubes(board.gun.root)]]; for (const s of board.seats) { base.push([`the boat of ${s.i}`, cubes(s.candles.boat)]); s.candles.each.forEach((c, i) => { if (c.o.visible) base.push([`candle ${i} of ${s.i}`, cubes(c.o)]); }); if (!s.me) { base.push([`the plate of ${s.i}`, cubes(s.plate)]); for (const h of ['L', 'R']) base.push([`hand ${h} of ${s.i}`, cubes(s.p.hands[h].root)]); } }
  let looked = 0; const tell = (what, k, most) => { looked++; if (k > 1) out.push([k > most, `${n} people: ${what}: ${k}`]); };
  for (let i = 0; i < base.length; i++) for (let j = i + 1; j < base.length; j++) if (!(base[i][0].includes('boat') && base[j][0].startsWith('candle') && base[i][0].at(-1) === base[j][0].at(-1))) tell(`${base[i][0]} in ${base[j][0]}`, both(base[i][1], base[j][1]), INTO);
  for (const s of board.seats) {
    const at = Array.from({ length: 8 }, (_, slot) => ITEM_IDS.map((id) => { const t = board.give(s, id), w = itemSpot(slot, n, id); board.toss(s, t); stage.scene.add(t.o); board.spot(t.o, s.a, w.x, w.z, w.turn, w.s); const c = cubes(t.o); stage.scene.remove(t.o); return c; }));
    at.forEach((row, slot) => row.forEach((c, i) => { for (const [name, o] of base) tell(`${ITEM_IDS[i]} of ${s.i} in place ${slot} in ${name}`, both(c, o), INTO); }));
    if (s.i < 2) for (let p = 0; p < 8; p++) for (let q = p + 1; q < 8; q++) at[p].forEach((x, i) => at[q].forEach((y, j) => tell(`${ITEM_IDS[i]} in place ${p} in ${ITEM_IDS[j]} in place ${q} (seat ${s.i})`, both(x, y), BRUSH)));
  }
  return { looked, out };
};

const tray = async ({ job: [n, round, dead, live, blank], CLEAR }) => {
  const { board, stage, scene } = window.stagehand; const V3 = stage.scene.position.constructor, TY = 0.76; const step = async (dt) => { stage.update(dt); for (let k = 0; k < 12; k++) await Promise.resolve(); };
  await scene('rest', n, round); for (const i of dead) { let ok = false; void board.play({ e: 'out', seat: i }, []).then(() => { ok = true; }); for (let q = 0; q < 900 && !ok; q++) await step(0.025); }
  board.snap({ seats: Array.from({ length: n }, (_, i) => ({ name: 'x', lives: dead.includes(i) ? 0 : 4, max: 4, items: dead.includes(i) ? [] : i ? ['saw', 'hook', 'cup', 'beads', 'can', 'lighter', 'eye', 'smoke'] : ['eye'], hidden: false, tied: false, spared: false, wins: 0 })), you: 0, notes: [], left: 4, round, turn: 0, dir: 1, phase: 'turn', oath: null, hot: false, winner: -1 }); for (let i = 0; i < 60; i++) await step(0.05);
  const things = [], grab = (name, o) => { const v = []; o.updateWorldMatrix(true, true); o.traverse((m) => { if (!m.isMesh || !m.visible) return; const p = m.geometry.attributes.position; for (let i = 0, k = Math.max(1, Math.floor(p.count / 400)); i < p.count; i += k) v.push(new V3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); }); things.push({ name, v, min: 9, at: 0 }); };
  for (const s of board.seats) if (!s.me) { for (const q of s.items) grab(`the ${q.id} of ${s.i}`, q.o); s.candles.each.forEach((c, i) => { if (c.o.visible) grab(`candle ${i} of ${s.i}`, c.o); }); grab(`the boat of ${s.i}`, s.candles.boat); grab(`the plate of ${s.i}`, s.plate); if (dead.includes(s.i)) grab(`the face of ${s.i}`, s.p.face); } grab('the gun', board.gun.root);
  const g = board.tray.root, [ax, az] = n > 2 ? [0.918, 0.82] : [1.18, 0.763]; let end = false, wood = 9, t = 0; void board.play({ e: 'load', live, blank }, []).then(() => { end = true; });
  while (!end && t < 30) {
    await step(0.025); t += 0.025; if (!g.visible) continue; const p = g.position, low = p.y - 0.305;
    for (const s of things) { if (s.name === 'the gun' && board.holder) continue; for (const q of s.v) { const h = q.y - low, d = Math.max(Math.hypot(q.x - p.x, q.z - p.z) - 0.166, Math.max(-h, h - 0.13)); if (d < s.min) { s.min = d; s.at = t; } } }
    for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283; if (Math.hypot((p.x + Math.cos(a) * 0.16) / ax, (p.z + Math.sin(a) * 0.16) / az) < 1) wood = Math.min(wood, low - TY); }
  }
  const who = `${n} people${dead.length ? `, ${dead} dead` : ''}, ${live}+${blank}`; return { looked: things.length + 1, out: [...things.map((s) => [s.min < CLEAR, `${who}: the tray passes ${s.name} by ${(s.min * 1000).toFixed(0)} mm at ${s.at.toFixed(1)} s`, s.min > 0.05]), [wood < 0 || wood > 0.004, `${who}: the tray stands ${(wood * 1000).toFixed(1)} mm over the wood`]] };
};

const thrown = async ({ n, k }) => {
  const { board, stage, scene } = window.stagehand, T = await import('/node_modules/.vite/deps/three.js'), rc = new T.Raycaster(), who = `${n} people, thrown by ${k}`, out = []; let o = null, last = null, looked = 0, lost = 0, free = 0; const c = new T.Vector3(), e = new T.Vector3();
  await scene(`throw/${k}`, n, 0); for (let t = 0; t < 4; t += 1 / 60) {
    stage.update(1 / 60); for (let i = 0; i < 12; i++) await Promise.resolve(); if (!o) { o = board.litter[0] ?? null; if (!o) continue; } looked++; stage.scene.updateMatrixWorld(true); c.set(0, 0.025, 0).multiplyScalar(o.scale.x).applyQuaternion(o.quaternion).add(o.position); e.copy(c).project(stage.camera); if (Math.abs(e.x) > 1 || Math.abs(e.y) > 1) lost++;
    if (last && c.y > 0.05) { const all = []; stage.scene.traverseVisible((m) => { for (let p = m; p; p = p.parent) if (p === o || p === board.seats[0].p.root || (free < 0.1 && p === board.seats[k].p.root)) return; /* it still leaves his own fingers */ const q = [m.material].flat()[0]; if (m.isMesh && !q.transparent && q.depthWrite) all.push(m); }); free += 1 / 60; const d = c.clone().sub(last), far = d.length(); rc.set(last, d.normalize()); rc.far = far + 0.02; const hit = rc.intersectObjects(all, false)[0]; if (hit) out.push([true, `${who}: the lighter goes through ${hit.object.isSkinnedMesh ? 'somebody' : hit.object.name || hit.object.geometry.type} at ${hit.point.toArray().map((x) => x.toFixed(2))}`]); }
    if (last && last.distanceTo(c) < 1e-6) break; last = c.clone();
  }
  if (!last || last.y > 0.02 || Math.abs(last.x) > 3.1 || last.z < -3.8) out.push([true, `${who}: the lighter lies at ${last?.toArray().map((x) => x.toFixed(2))}`]); if (lost) out.push([true, `${who}: the lighter is out of the picture for ${lost} of ${looked}`]); return { looked, out };
};

const JOBS = [...[4, 3, 2].map((n) => [lie, { n, BRUSH, INTO }]), ...TRAYS.map((job) => [tray, { job, CLEAR }]), ...[2, 3, 4].flatMap((n) => Array.from({ length: n }, (_, k) => [thrown, { n, k }]))]; let bad = 0, looked = 0, k = 0; const told = [];
await Promise.all([0, 1, 2].map(async () => { const p = await b.newPage({ viewport: { width: 160, height: 90 } }); p.on('pageerror', (e) => { bad++; console.log('PAGE', e.stack?.slice(0, 400)); }); await p.routeWebSocket(/.*/, () => {}); await p.goto('http://127.0.0.1:5199/dev.html'); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 180000 }); while (k < JOBS.length) { const i = k++, r = await p.evaluate(JOBS[i][0], JOBS[i][1]); looked += r.looked; told.push(...r.out.map((x) => [i, ...x])); } }));
told.sort((x, y) => x[0] - y[0]); for (const [, wrong, text, far] of told) { if (wrong) bad++; if (wrong || (process.env.ALL && !far)) console.log(`${wrong ? 'TOUCHES ' : '        '} ${text}`); }
console.log(`${looked} pairs looked at, ${bad} wrong`); await b.close(); process.exit(bad ? 1 : 0);
