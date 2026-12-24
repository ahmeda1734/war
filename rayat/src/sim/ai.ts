import { AGE_UP, BUILDINGS, DECREES, TECHS, TPS, TRAINS, trainsOf, UNITS, type BuildingType, type FactionId, type TechId, type UnitType } from './data.ts';
import { S, type Building, type Player, type Sim, type Unit } from './sim.ts';
import { R_BERRY, R_GOLD, R_STONE, R_TREE } from './map.ts';

/** Computer player. Runs inside the simulation, so every client computes the same moves. */
export interface Brain {
  lvl: 1 | 2 | 3;
  wave: number; // soldiers wanted before the next attack
  attacking: boolean;
  target: number;
  victim: number; // whose land the army is in
  nextOrder: number;
  nextBuild: number;
  taste: number; // -1 until rolled: which army this opponent likes
  scout: number;
  raids: number;
  walled: number;
  rest: number; // no attack before this second
  lost: number; // ticks spent beaten, before giving up
  guard: boolean; // looks after an absent player: builds and defends, attacks nobody, leaves the decrees to him
}
export function newBrain(lvl: 1 | 2 | 3, guard = false): Brain {
  return { lvl, wave: lvl === 1 ? 5 : lvl === 2 ? 11 : 14, attacking: false, target: 0, victim: -1, nextOrder: 0, nextBuild: 0, taste: -1, scout: 0, raids: 0, walled: guard ? 1 : 0, rest: 0, lost: 0, guard };
}

/** first: second of the first attack, pause: rest between attacks, gang: tribes that may be at one player's gate together, breath: seconds of peace he gets before the next one sets out, beacon: when beacons start to matter, gather: percent of what a load is worth */
export const LV = {
  1: { workers: 18, army: 14, farms: 7, first: 720, pause: 180, gang: 1, breath: 75, beacon: 600, gather: 55, prod: 1, ageWorkers: [0, 15, 18, 99] },
  2: { workers: 32, army: 36, farms: 14, first: 600, pause: 110, gang: 1, breath: 45, beacon: 360, gather: 75, prod: 2, ageWorkers: [0, 15, 23, 32] },
  3: { workers: 50, army: 70, farms: 20, first: 330, pause: 30, gang: 2, breath: 15, beacon: 150, gather: 100, prod: 3, ageWorkers: [0, 15, 25, 36] },
} as const;

/** 0 infantry, 1 archers, 2 riders */
const LIKES: Partial<Record<FactionId, number>> = { falcon: 1, storm: 2, mount: 0, ember: 0 };

export function aiThink(sim: Sim, p: Player) {
  const br = p.brain!, L = LV[br.lvl], pid = p.id, sec = sim.tick / TPS;
  // most armies follow what the people are good at; some surprise you
  if (br.taste < 0) br.taste = sim.rng.int(5) < 3 && LIKES[p.faction] !== undefined ? LIKES[p.faction]! : sim.rng.int(3);
  const work: Unit[] = [], army: Unit[] = [], blds: Building[] = [];
  for (const u of sim.units) if (u.o === pid && !u.dead) (u.t === 'worker' ? work : army).push(u);
  for (const b of sim.buildings) if (b.o === pid && !b.dead) blds.push(b);
  const hall = blds.find((b) => b.t === 'hall' && b.done) ?? blds.find((b) => b.t === 'castle');
  if (!hall) { br.attacking = false; return; }
  const hx = hall.x + 2, hy = hall.y + 2;
  const cnt = (t: BuildingType, done = false) => { let c = 0; for (const b of blds) if (b.t === t && (!done || b.done)) c++; return c; };
  const go = (c: Parameters<Sim['command']>[1]) => sim.command(pid, c);

  // beaten and outnumbered for a minute and a half: lower the flag instead of hiding. Never while a person is on this side.
  if (p.ai && sec > 480 && !sim.players.some((q) => q.team === p.team && !q.ai && q.alive)) {
    let foes = 0, most = 0;
    for (const u of sim.units) if (!u.dead && u.t !== 'worker' && u.o >= 0 && sim.players[u.o]!.team !== p.team) foes++;
    for (const q of sim.players) if (q.team !== p.team && q.alive) most = Math.max(most, q.pop);
    br.lost = army.length <= 3 && foes >= 10 && p.pop * 1.6 < most ? br.lost + 8 : Math.max(0, br.lost - 16);
    if (br.lost > 900) { go({ k: 'gg' }); return; }
  }

  if (p.pend.length && !br.guard) {
    // prefer decrees that suit the army
    const set = p.pend[0]!;
    let bi = 0, bs = -1;
    set.forEach((d, i) => { const m = DECREES[d].mods; let s = sim.rng.next(); if (m.train || m.dArmor || m.regen || m.gFood) s += 0.3; if (br.taste === 1 && (m.range || m.rAtk)) s += 0.6; if (br.taste === 2 && (m.sCav || m.hCav)) s += 0.6; if (s > bs) { bs = s; bi = i; } });
    go({ k: 'dc', i: bi });
  }

  // ---------------------------------------------------------------- economy
  const by = [0, 0, 0, 0], idle: Unit[] = [];
  let farmers = 0;
  for (const u of work) {
    if (u.st === S.Gather || u.st === S.Return) { by[u.ck]!++; if (u.rt === -2) farmers++; }
    else if (u.st === S.Idle) idle.push(u);
  }
  const W = work.length;
  const saving0 = p.age < 4 && W >= L.ageWorkers[p.age]! - 3;
  let want: number[];
  if (p.age === 1) want = W < 8 ? [0.65, 0.35, 0, 0] : [0.5, 0.45, 0.05, 0];
  else if (p.age === 2) want = [0.44, 0.33, 0.18, 0.05];
  else want = [0.42, 0.22, 0.28, 0.08];
  if (saving0) { want[0]! += 0.12; if (p.age > 1) want[2]! += 0.06; want[1]! -= 0.1; }
  if (br.taste === 1) { want[2]! += 0.05; want[1]! += 0.05; want[0]! -= 0.1; }
  // correct for stockpiles
  for (let r = 0; r < 4; r++) if (p.res[r]! > 700) want[r]! *= 0.35; else if (p.res[r]! < 60 && want[r]! > 0) want[r]! += 0.06;
  const need = () => { let bi = 0, bd = -1e9; for (let r = 0; r < 4; r++) { const d = want[r]! * W - by[r]!; if (d > bd) { bd = d; bi = r; } } return bi; };

  const nodeFor = (r: number, u: Unit): number => {
    const type = r === 0 ? R_BERRY : r === 1 ? R_TREE : r === 2 ? R_GOLD : R_STONE;
    // near an existing drop site first, home otherwise
    let best = -1, bd = 1e9;
    for (const b of blds) {
      if (!b.done || !BUILDINGS[b.t].drop?.includes(r as 0)) continue;
      const f = sim.findNode(b.x + b.w / 2, b.y + b.w / 2, type, b.t === 'hall' ? 15 : 10);
      if (f < 0) continue;
      const fx = f % sim.n, fy = Math.floor(f / sim.n);
      const d = Math.abs(fx - b.x) + Math.abs(fy - b.y) + (Math.abs(fx - u.x) + Math.abs(fy - u.y)) * 0.3;
      if (d < bd) { bd = d; best = f; }
    }
    return best;
  };
  const send = (u: Unit): boolean => {
    let r = need();
    for (let tries = 0; tries < 4; tries++) {
      if (r === 0) {
        const f = sim.freeFarm(u);
        const b = nodeFor(0, u);
        if (b >= 0 && (by[0]! - farmers < 8 || !f)) { go({ k: 'gt', u: [u.id], i: b }); by[0]!++; return true; }
        if (f) { go({ k: 'tg', u: [u.id], t: f.id }); by[0]!++; farmers++; return true; }
      } else { const f = nodeFor(r, u); if (f >= 0) { go({ k: 'gt', u: [u.id], i: f }); by[r]!++; return true; } }
      want[r] = -1; r = need();
    }
    const any = sim.findNode(u.x, u.y, R_TREE, 40);
    if (any >= 0) { go({ k: 'gt', u: [u.id], i: any }); return true; }
    return false;
  };
  for (const u of idle.slice(0, 4)) send(u);
  if (!idle.length && sim.tick % 40 < 8 && W > 8 && !br.guard) {
    const r = need();
    let over = -1, od = 1.5;
    for (let q = 0; q < 4; q++) { const d = by[q]! - want[q]! * W; if (d > od) { od = d; over = q; } }
    if (over >= 0 && over !== r) { const u = work.find((w) => w.st === S.Gather && w.ck === over && w.ca < 3); if (u) { by[over]!--; send(u); } }
  }

  // ---------------------------------------------------------------- building
  const builder = (x: number, y: number): Unit | null => {
    let b: Unit | null = null, bd = 1e9;
    for (const u of work) { if (u.st === S.Build) continue; const d = (u.x - x) * (u.x - x) + (u.y - y) * (u.y - y) + (u.ca > 5 ? 20 : 0) + (u.st === S.Idle ? -30 : 0); if (d < bd) { bd = d; b = u; } }
    return b;
  };
  const pending = blds.filter((b) => !b.done && !BUILDINGS[b.t].wall).length;
  const place = (t: BuildingType, cx: number, cy: number, r0: number, r1: number, helpers = 1, margin = 1): boolean => {
    if (BUILDINGS[t].age > p.age || !sim.can(p, sim.bCost(p, t))) return false;
    const s = findSpot(sim, t, cx, cy, r0, r1, margin);
    if (!s) return false;
    const ids: number[] = [];
    for (let i = 0; i < helpers; i++) { const u = builder(s.x, s.y); if (!u) break; ids.push(u.id); u.st = S.Build; }
    if (!ids.length) return false;
    go({ k: 'bd', u: ids, b: t, x: s.x, y: s.y });
    return true;
  };
  // unfinished work nobody attends
  for (const b of blds) if (!b.done && !work.some((u) => u.st === S.Build && u.tg === b.id)) { const u = builder(b.x, b.y); if (u) go({ k: 'tg', u: [u.id], t: b.id }); break; }

  const readyAge = p.age < 4 && W >= L.ageWorkers[p.age]!;
  const blocked = sim.ageBlock(p);
  const saving = readyAge && blocked === '' && !sim.can(p, sim.ageCost(p, p.age + 1));
  const threatened = sim.tick - p.attacked < 100;

  if (sim.tick >= br.nextBuild && pending < 1 + br.lvl) {
    let did = false;
    const slack = p.cap - p.pop;
    if (slack < 3 + br.lvl * 2 && p.cap < 120 && blds.filter((b) => b.t === 'house' && !b.done).length < (br.lvl > 1 ? 2 : 1)) did = place('house', hx, hy, 5, 16);
    if (!did && W >= 7) {
      // drop sites by the goods
      for (const [type, r] of [[R_TREE, 1], [R_GOLD, 2], [R_STONE, 3]] as const) {
        if (did || (r === 2 && W < 11) || (r === 3 && p.age < 2)) continue;
        const near = blds.some((b) => BUILDINGS[b.t].drop?.includes(r) && sim.findNode(b.x + b.w / 2, b.y + b.w / 2, type, b.t === 'hall' ? 5 : 6) >= 0);
        if (near) continue;
        const f = sim.findNode(hx, hy, type, 30);
        if (f >= 0) did = place('store', (f % sim.n) + 0.5, Math.floor(f / sim.n) + 0.5, 1, 5, 1, 0);
      }
    }
    if (!did && W >= 9 && !cnt('mill')) { const f = sim.findNode(hx, hy, R_BERRY, 16); did = f >= 0 ? place('mill', f % sim.n, Math.floor(f / sim.n), 1, 5, 1, 0) : place('mill', hx, hy, 6, 12); }
    const berry = blds.some((b) => b.done && BUILDINGS[b.t].drop?.includes(0) && sim.findNode(b.x + 1, b.y + 1, R_BERRY, 9) >= 0);
    const farms = cnt('farm'), foodCrew = want[0]! > 0 ? want[0]! * W : by[0]!;
    if (!did && farms < L.farms && farms < foodCrew - (berry ? 6 : 0) + 1 && !blds.some((b) => b.t === 'farm' && !b.done)) {
      const site = farms % 9 < 5 || !cnt('mill', true) ? hall : blds.find((b) => b.t === 'mill' && b.done)!;
      did = place('farm', site.x + site.w / 2, site.y + site.w / 2, 2, 9, 1, 0);
    }
    if (!did && W >= 10 && !cnt('barracks')) did = place('barracks', hx, hy, 7, 15, 2);
    if (!did && !(saving && !threatened)) {
      if (p.age === 1 && W >= 12 && !cnt('store')) did = place('store', hx, hy, 5, 12);
      if (!did && p.age >= 2) {
        const first: BuildingType = br.taste === 2 ? 'stable' : 'range', second: BuildingType = br.taste === 2 ? 'range' : 'stable';
        if (!cnt(first)) did = place(first, hx, hy, 7, 16, 2);
        else if (!cnt('smithy')) did = place('smithy', hx, hy, 7, 16, 2);
        else if (!cnt(second) && W > 20) did = place(second, hx, hy, 7, 16, 2);
        else if (cnt('tower') < br.lvl && p.res[3]! > 160) did = place('tower', hx, hy, 7, 12, 2);
      }
      if (!did && !br.walled && br.lvl >= 2 && p.age >= 2 && W > 22 && cnt('tower') && p.res[3]! > 190) did = bulwark(sim, p, hx, hy, work, go);
      if (!did && p.age >= 3) {
        if (!cnt('workshop')) did = place('workshop', hx, hy, 8, 17, 2);
        else if (!cnt('castle')) did = place('castle', hx, hy, 8, 17, 4);
        else if (br.lvl > 1 && !cnt('market') && p.res[1]! > 260) did = place('market', hx, hy, 7, 17, 2);
        else if (cnt('barracks') < L.prod && p.res[1]! > 350) did = place('barracks', hx, hy, 8, 18, 2);
        else if (cnt(first3(br.taste)) < L.prod && p.res[1]! > 400) did = place(first3(br.taste), hx, hy, 8, 18, 2);
      }
    }
    br.nextBuild = sim.tick + (did ? 20 : 12) * (4 - br.lvl);
  }

  // ---------------------------------------------------------------- hall: workers and ages
  if (readyAge && blocked === '' && sim.can(p, sim.ageCost(p, p.age + 1))) go({ k: 'ag', b: hall.id });
  const halls = blds.filter((b) => b.t === 'hall' && b.done);
  for (const h of halls) if (W < L.workers && h.q.length < (br.lvl > 1 ? 2 : 1) && !(saving && W >= L.ageWorkers[p.age]! + 2)) go({ k: 'tr', b: h.id, t: 'worker' });
  if (p.age >= 2 && army.length > 8 && !army.some((u) => u.t === 'bearer') && p.res[0]! > 260 && p.res[2]! > 240) go({ k: 'tr', b: hall.id, t: 'bearer' });

  // trade what is piling up for what is missing
  if (br.lvl > 1 && sim.tick % 40 < 8) {
    const m = blds.find((b) => b.t === 'market' && b.done), fat = ([1, 0, 3] as const).find((r) => p.res[r]! > (r === 3 ? 450 : 600));
    if (m && p.res[2]! < 260 && fat !== undefined && sim.deal(fat, false) >= 45) go({ k: 'mk', b: m.id, r: fat, y: 0 });
    else if (m && p.res[2]! > 650) { const thin = ([0, 1, 3] as const).find((r) => p.res[r]! < (r === 3 && !saving ? 60 : 90)); if (thin !== undefined && sim.deal(thin, true) <= 170) go({ k: 'mk', b: m.id, r: thin, y: 1 }); }
  }

  // techs
  if (sim.tick % 48 < 8 && !saving) {
    const list: TechId[] = br.lvl === 1 ? ['axe', 'plow', 'blade1'] : ['axe', 'plow', 'pick', 'cart', br.taste === 1 ? 'arrow1' : 'blade1', 'mail1', br.taste === 1 ? 'arrow2' : 'blade2', 'mail2', 'mason', 'levy'];
    for (const id of list) {
      if (sim.techBlock(p, id)) continue;
      const d = TECHS[id], b = blds.find((q) => q.t === d.at && q.done && q.q.length === 0);
      if (b && p.res[0]! >= d.cost[0] + 60 && p.res[1]! >= d.cost[1] + 60 && p.res[2]! >= d.cost[2]) { go({ k: 'rs', b: b.id, r: id }); break; }
    }
  }

  // ---------------------------------------------------------------- soldiers
  const count = (t: UnitType) => army.reduce((a, u) => a + (u.t === t ? 1 : 0), 0);
  if (army.length < L.army && (!saving || threatened || (p.age > 1 && army.length < 4 + br.lvl * 2))) {
    for (const b of blds) {
      const list = b.done ? trainsOf(b.t, p.faction) : [];
      if (!list.length || b.t === 'hall' || b.q.length >= (br.lvl > 2 ? 2 : 1)) continue;
      if (p.age === 1 && army.length >= 3 && !threatened) continue;
      if (p.age < 3 && W < L.ageWorkers[p.age]! && army.length >= 7 + br.lvl && !threatened) continue;
      let pick: UnitType = list[0]!;
      if (b.t === 'barracks') pick = count('spear') * 2 < count('sword') + (br.taste === 1 ? 6 : 0) || p.res[2]! < 60 ? 'spear' : 'sword';
      if (b.t === 'stable') pick = p.age >= 3 && p.res[2]! > 120 ? 'knight' : 'rider';
      if (b.t === 'workshop') { if (count('ram') + count('catapult') >= 2 + br.lvl) continue; pick = count('ram') <= count('catapult') ? 'ram' : 'catapult'; }
      if (b.t === 'castle') { const own = list[0]!; pick = (count(own) < 6 + army.length * 0.35 || p.res[2]! < 80) ? own : br.taste === 1 ? 'archer' : 'knight'; }
      if (UNITS[pick].age > p.age) continue;
      go({ k: 'tr', b: b.id, t: pick });
    }
  }
  if (sim.tick % 80 < 8 && !br.guard) for (const b of blds) if (TRAINS[b.t] && b.t !== 'hall' && b.done) { const m = towardsCentre(sim, hx, hy, 9); b.rx = m.x; b.ry = m.y; b.rt = -1; }

  if (sim.tick < br.nextOrder) return;
  br.nextOrder = sim.tick + 24;
  const free = army.filter((u) => u.st === S.Idle || u.st === S.AMove);
  // defend first
  if (sim.tick - p.attacked < 50 && dist2(p.ax, p.ay, hx, hy) < 26 * 26 && !br.attacking) {
    const ids = army.filter((u) => u.st !== S.Attack).map((u) => u.id);
    if (ids.length) go({ k: 'mv', u: ids, x: p.ax, y: p.ay, a: 1 });
    return;
  }
  // the first rider scouts chests and beacons
  const sc = army.find((u) => u.id === br.scout) ?? army.find((u) => u.t === 'rider');
  if (sc && !br.attacking && !br.guard) {
    br.scout = sc.id;
    if (sc.st === S.Idle) {
      let tx = -1, ty = -1, bd = 1e9;
      for (const c of sim.chests) { const d = dist2(c.x, c.y, sc.x, sc.y); if (d < bd && dist2(c.x, c.y, hx, hy) < (br.lvl === 1 ? 900 : 2500)) { bd = d; tx = c.x; ty = c.y; } }
      if (tx >= 0) go({ k: 'mv', u: [sc.id], x: tx, y: ty });
    }
  }
  const main = army.filter((u) => u !== sc || br.attacking);
  if (!br.attacking && !br.guard && sec > L.beacon && main.length >= 4) {
    // take the nearest beacon that is not ours
    let bb: Building | null = null, bd = 1e9;
    for (const b of sim.buildings) if (b.t === 'beacon' && !(b.wk && sim.players[b.wk - 1]!.team === p.team)) { const d = dist2(b.x, b.y, hx, hy); if (d < bd) { bd = d; bb = b; } }
    if (bb && bd < (br.lvl === 1 ? 34 * 34 : 60 * 60)) {
      const party = main.filter((u) => UNITS[u.t].cls !== 'siege' && (u.st === S.Idle)).slice(0, 4 + br.lvl * 2);
      if (party.length >= 3 && !main.some((u) => u.st === S.AMove && dist2(u.tx, u.ty, bb!.x, bb!.y) < 40)) go({ k: 'mv', u: party.map((u) => u.id), x: bb.x + 1, y: bb.y + 3, a: 1 });
    }
  }
  // tribes take turns instead of all standing at one gate: whoever finds it taken goes for somebody else, or waits
  const open = (q: Player): boolean => { let n = 0; for (const o of sim.players) if (o !== p && o.alive && o.brain?.attacking && o.brain.victim === q.id) n++; return n < L.gang && (n > 0 || sec > q.raided + L.breath); };
  if (!br.attacking && !br.guard && sec > L.first && sec > br.rest && main.length >= br.wave) {
    const t = pickTarget(sim, p, hx, hy, open);
    if (t) { br.attacking = true; br.target = t.id; br.victim = t.o; br.raids++; }
  }
  if (br.attacking) {
    if (main.length < Math.max(3, br.wave * 0.3)) {
      // the more tribes share a victim, the longer until it is this one's turn again
      let mates = 0, foes = 0; for (const q of sim.players) if (q.alive) { if (q.team !== p.team) foes++; else if (q.brain && !q.brain.guard) mates++; }
      br.attacking = false; br.rest = sec + L.pause * Math.max(1, mates / Math.max(1, foes)); br.wave = Math.min(L.army - 4, br.wave + (br.lvl === 1 ? 2 : br.lvl * 3));
      const m = towardsCentre(sim, hx, hy, 8);
      go({ k: 'mv', u: main.map((u) => u.id), x: m.x, y: m.y });
      return;
    }
    let t = sim.ents.get(br.target);
    if (!t || t.k !== 1) { const { x, y } = main[0]!, q = pickTarget(sim, p, x, y, (o) => o.id === br.victim) ?? pickTarget(sim, p, x, y, open); if (!q) { br.attacking = false; return; } br.target = q.id; br.victim = q.o; t = q; }
    sim.players[br.victim]!.raided = sec;
    const ids = main.filter((u) => u.st === S.Idle || (u.st === S.AMove && (sim.tick + u.id) % 120 < 24)).map((u) => u.id);
    if (ids.length) go({ k: 'mv', u: ids, x: t.x + (t as Building).w / 2, y: t.y + (t as Building).w + 0.7, a: 1 });
  } else if (free.length > 3 && sim.tick % 240 < 24) {
    // gather stragglers in front of the hall
    const m = towardsCentre(sim, hx, hy, 9);
    const far = free.filter((u) => u !== sc && u.st === S.Idle && dist2(u.x, u.y, m.x, m.y) > 400 && !sim.buildings.some((b) => b.t === 'beacon' && dist2(b.x, b.y, u.x, u.y) < 50));
    if (far.length) go({ k: 'mv', u: far.map((u) => u.id), x: m.x, y: m.y, a: 1 });
  }
}

const first3 = (taste: number): BuildingType => (taste === 2 ? 'stable' : 'range');
const dist2 = (ax: number, ay: number, bx: number, by: number) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);
function towardsCentre(sim: Sim, x: number, y: number, d: number) {
  const c = sim.n / 2, dx = c - x, dy = c - y, l = Math.sqrt(dx * dx + dy * dy) || 1;
  return sim.freeNear(x + (dx / l) * d, y + (dy / l) * d);
}
/** A gate with a stretch of wall on both sides, facing the middle of the map. */
function bulwark(sim: Sim, p: Player, hx: number, hy: number, work: Unit[], go: (c: Parameters<Sim['command']>[1]) => void): boolean {
  p.brain!.walled = 1;
  const c = sim.n / 2, dx = c - hx, dy = c - hy, l = Math.sqrt(dx * dx + dy * dy) || 1, along = Math.abs(dx) > Math.abs(dy) ? 1 : 0; // 1: the wall runs along y
  const gx = Math.floor(hx + (dx / l) * 14), gy = Math.floor(hy + (dy / l) * 14), us = work.filter((u) => u.st !== S.Build).slice(0, 2).map((u) => u.id);
  if (!us.length) return false;
  for (const o of [0, 1, -1, 2, -2, 3, -3]) {
    const x = along ? gx : gx + o, y = along ? gy + o : gy;
    if (!sim.canPlace('gate', x, y)) continue;
    go({ k: 'bd', u: us, b: 'gate', x, y });
    for (const s of [-1, 1]) { const a = s < 0 ? -1 : 2, z = s < 0 ? -7 : 8; const v = (q: number) => Math.max(1, Math.min(sim.n - 2, q)); go({ k: 'wl', u: us, b: 'wall', x: along ? x : v(x + a), y: along ? v(y + a) : y, x1: along ? x : v(x + z), y1: along ? v(y + z) : y, q: 1 }); }
    return true;
  }
  return false;
}
function pickTarget(sim: Sim, p: Player, x: number, y: number, ok: (q: Player) => boolean): Building | null {
  const free = sim.players.map((q) => q.team !== p.team && ok(q));
  let best: Building | null = null, bs = 1e9;
  for (const b of sim.buildings) {
    if (b.o < 0 || b.dead || !free[b.o] || b.t === 'farm' || BUILDINGS[b.t].wall) continue;
    const s = Math.sqrt(dist2(b.x, b.y, x, y)) + (b.t === 'hall' ? -8 : b.t === 'castle' ? 6 : b.t === 'house' ? 4 : 0);
    if (s < bs) { bs = s; best = b; }
  }
  return best;
}
/** Closest legal spot in rings around a point. A margin keeps lanes between buildings. */
export function findSpot(sim: Sim, t: BuildingType, cx: number, cy: number, r0: number, r1: number, margin: number): { x: number; y: number } | null {
  const w = BUILDINGS[t].w, n = sim.n, ox = Math.floor(cx - w / 2), oy = Math.floor(cy - w / 2);
  for (let r = r0; r <= r1; r++) {
    const ring: number[] = [];
    for (let i = -r; i <= r; i++) { ring.push(i, -r, i, r); if (i > -r && i < r) ring.push(-r, i, r, i); }
    const k = ring.length / 2, s = sim.rng.int(k);
    for (let i = 0; i < k; i++) {
      const j = ((i + s) % k) * 2, x = ox + ring[j]!, y = oy + ring[j + 1]!;
      if (!sim.canPlace(t, x, y)) continue;
      let ok = true;
      if (margin) for (let yy = y - margin; ok && yy < y + w + margin; yy++) for (let xx = x - margin; xx < x + w + margin; xx++) { if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const q = yy * n + xx; if (sim.bld[q] || (sim.map.resType[q]! > 0)) { ok = false; break; } }
      if (ok) return { x, y };
    }
  }
  return null;
}
void AGE_UP;
