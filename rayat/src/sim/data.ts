// Game data: every number that shapes play lives here. No logic, no DOM.

export const TPS = 10; // simulation ticks per second

export type Res = 0 | 1 | 2 | 3; // food, wood, gold, stone
export const FOOD: Res = 0, WOOD: Res = 1, GOLD: Res = 2, STONE: Res = 3;
export type Cost = readonly [number, number, number, number];

export type UnitType = 'worker' | 'sword' | 'spear' | 'archer' | 'rider' | 'knight' | 'ram' | 'catapult' | 'bearer'
  | 'reaper' | 'hawker' | 'axeman' | 'horsebow' | 'javelin' | 'firepot';
export type BuildingType =
  | 'hall' | 'house' | 'store' | 'mill' | 'farm' | 'barracks' | 'range' | 'stable'
  | 'smithy' | 'market' | 'tower' | 'workshop' | 'castle' | 'fence' | 'wall' | 'gate' | 'beacon';

export type UnitClass = 'civ' | 'inf' | 'arc' | 'cav' | 'siege';

export interface UnitDef {
  cls: UnitClass;
  hp: number;
  atk: number;
  /** 0 = melee, 1 = arrow, 2 = boulder */
  shot: 0 | 1 | 2;
  range: number;
  /** ticks between attacks */
  rate: number;
  /** ticks from swing to impact or release */
  wind: number;
  armor: number; // against melee
  pierce: number; // against arrows
  speed: number; // tiles per second
  sight: number;
  radius: number;
  cost: Cost;
  time: number; // seconds
  pop: number;
  age: number;
  from: BuildingType;
  bonus?: Partial<Record<UnitClass | 'bld', number>>; // percent of attack
  splash?: number;
  max?: number;
  /** only this people can train it, in their castle */
  people?: FactionId;
}

export const UNITS: Record<UnitType, UnitDef> = {
  worker: { cls: 'civ', hp: 40, atk: 3, shot: 0, range: 0.35, rate: 15, wind: 5, armor: 0, pierce: 0, speed: 2.3, sight: 6, radius: 0.3, cost: [50, 0, 0, 0], time: 14, pop: 1, age: 1, from: 'hall' },
  sword: { cls: 'inf', hp: 70, atk: 8, shot: 0, range: 0.4, rate: 14, wind: 5, armor: 2, pierce: 0, speed: 2.2, sight: 7, radius: 0.34, cost: [55, 0, 20, 0], time: 15, pop: 1, age: 1, from: 'barracks', bonus: { bld: 50 } },
  spear: { cls: 'inf', hp: 60, atk: 5, shot: 0, range: 0.75, rate: 16, wind: 6, armor: 0, pierce: 1, speed: 2.3, sight: 7, radius: 0.34, cost: [35, 25, 0, 0], time: 13, pop: 1, age: 1, from: 'barracks', bonus: { cav: 420 } },
  archer: { cls: 'arc', hp: 42, atk: 7, shot: 1, range: 6.5, rate: 16, wind: 6, armor: 0, pierce: 0, speed: 2.3, sight: 8, radius: 0.32, cost: [0, 35, 40, 0], time: 17, pop: 1, age: 2, from: 'range', bonus: { bld: 20, inf: 30 } },
  rider: { cls: 'cav', hp: 95, atk: 8, shot: 0, range: 0.5, rate: 17, wind: 6, armor: 0, pierce: 2, speed: 3.9, sight: 10, radius: 0.42, cost: [80, 0, 0, 0], time: 18, pop: 1, age: 2, from: 'stable', bonus: { arc: 170, civ: 130, siege: 170 } },
  knight: { cls: 'cav', hp: 140, atk: 14, shot: 0, range: 0.5, rate: 17, wind: 6, armor: 3, pierce: 3, speed: 3.4, sight: 7, radius: 0.44, cost: [70, 0, 75, 0], time: 24, pop: 2, age: 3, from: 'stable' },
  ram: { cls: 'siege', hp: 230, atk: 9, shot: 0, range: 0.55, rate: 32, wind: 12, armor: -3, pierce: 16, speed: 1.4, sight: 5, radius: 0.55, cost: [0, 170, 60, 0], time: 28, pop: 3, age: 3, from: 'workshop', bonus: { bld: 900 } },
  catapult: { cls: 'siege', hp: 70, atk: 32, shot: 2, range: 8.5, rate: 60, wind: 10, armor: 0, pierce: 5, speed: 1.4, sight: 10, radius: 0.55, cost: [0, 160, 130, 0], time: 34, pop: 3, age: 3, from: 'workshop', bonus: { bld: 280, siege: 150, cav: -50 }, splash: 1.0 },
  bearer: { cls: 'cav', hp: 220, atk: 8, shot: 0, range: 0.5, rate: 17, wind: 6, armor: 3, pierce: 4, speed: 3.3, sight: 9, radius: 0.44, cost: [120, 0, 120, 0], time: 35, pop: 2, age: 2, from: 'hall', max: 1 },
  // one of a kind: each people has its own soldier
  reaper: { cls: 'inf', hp: 80, atk: 9, shot: 0, range: 0.4, rate: 11, wind: 4, armor: 1, pierce: 2, speed: 2.5, sight: 7, radius: 0.34, cost: [70, 35, 0, 0], time: 14, pop: 1, age: 3, from: 'castle', bonus: { bld: 40 }, people: 'palm' },
  hawker: { cls: 'arc', hp: 50, atk: 12, shot: 1, range: 8, rate: 18, wind: 6, armor: 0, pierce: 0, speed: 2.3, sight: 12, radius: 0.32, cost: [0, 45, 45, 0], time: 18, pop: 1, age: 3, from: 'castle', bonus: { bld: 10, inf: 20 }, people: 'falcon' },
  axeman: { cls: 'inf', hp: 110, atk: 13, shot: 0, range: 0.5, rate: 18, wind: 7, armor: 3, pierce: 1, speed: 2, sight: 7, radius: 0.36, cost: [80, 0, 45, 0], time: 19, pop: 1, age: 3, from: 'castle', bonus: { bld: 120 }, people: 'mount' },
  horsebow: { cls: 'cav', hp: 94, atk: 9, shot: 1, range: 5, rate: 15, wind: 6, armor: 0, pierce: 1, speed: 3.7, sight: 9, radius: 0.42, cost: [50, 25, 40, 0], time: 20, pop: 1, age: 3, from: 'castle', bonus: { inf: 25 }, people: 'storm' },
  javelin: { cls: 'inf', hp: 66, atk: 10, shot: 1, range: 3.6, rate: 18, wind: 6, armor: 0, pierce: 4, speed: 2.5, sight: 8, radius: 0.34, cost: [50, 35, 15, 0], time: 15, pop: 1, age: 3, from: 'castle', bonus: { arc: 90, cav: 50 }, people: 'river' },
  firepot: { cls: 'inf', hp: 58, atk: 12, shot: 2, range: 4.6, rate: 32, wind: 8, armor: 0, pierce: 1, speed: 2.2, sight: 8, radius: 0.34, cost: [50, 25, 50, 0], time: 19, pop: 1, age: 3, from: 'castle', bonus: { bld: 200, siege: 60, cav: -30 }, splash: 0.7, people: 'ember' },
};
export const UNIT_TYPES = Object.keys(UNITS) as UnitType[];

/** The banner bearer lifts every ally around him. */
export const AURA = { radius: 6, atk: 20, speed: 10, bounty: 150 };

export interface BuildingDef {
  w: number; // footprint is square
  hp: number;
  cost: Cost;
  time: number;
  age: number;
  pop?: number;
  sight: number;
  armor: number;
  pierce: number;
  drop?: readonly Res[];
  atk?: number;
  range?: number;
  rate?: number;
  walk?: boolean;
  /** walls are left alone until they stand in the way */
  wall?: boolean;
  limit?: number;
}

export const BUILDINGS: Record<BuildingType, BuildingDef> = {
  hall: { w: 4, hp: 3200, cost: [0, 300, 0, 200], time: 90, age: 3, pop: 12, sight: 11, armor: 2, pierce: 8, drop: [0, 1, 2, 3], atk: 8, range: 7, rate: 8 },
  house: { w: 2, hp: 650, cost: [0, 40, 0, 0], time: 16, age: 1, pop: 8, sight: 4, armor: 0, pierce: 7 },
  store: { w: 2, hp: 600, cost: [0, 80, 0, 0], time: 18, age: 1, sight: 5, armor: 0, pierce: 7, drop: [1, 2, 3] },
  mill: { w: 2, hp: 600, cost: [0, 80, 0, 0], time: 18, age: 1, sight: 5, armor: 0, pierce: 7, drop: [0] },
  farm: { w: 3, hp: 250, cost: [0, 60, 0, 0], time: 9, age: 1, sight: 2, armor: 0, pierce: 0, walk: true },
  barracks: { w: 3, hp: 1400, cost: [0, 140, 0, 0], time: 28, age: 1, sight: 6, armor: 2, pierce: 8 },
  range: { w: 3, hp: 1250, cost: [0, 160, 0, 0], time: 28, age: 2, sight: 6, armor: 2, pierce: 8 },
  stable: { w: 3, hp: 1250, cost: [0, 160, 0, 0], time: 28, age: 2, sight: 6, armor: 2, pierce: 8 },
  smithy: { w: 3, hp: 1250, cost: [0, 130, 0, 0], time: 26, age: 2, sight: 6, armor: 2, pierce: 8 },
  market: { w: 3, hp: 1200, cost: [0, 150, 0, 0], time: 26, age: 2, sight: 6, armor: 2, pierce: 8 },
  tower: { w: 2, hp: 1100, cost: [0, 40, 0, 110], time: 32, age: 2, sight: 10, armor: 2, pierce: 9, atk: 8, range: 8, rate: 14 },
  workshop: { w: 3, hp: 1400, cost: [0, 220, 0, 0], time: 34, age: 3, sight: 6, armor: 2, pierce: 8 },
  castle: { w: 4, hp: 3400, cost: [0, 0, 0, 500], time: 110, age: 3, pop: 12, sight: 12, armor: 5, pierce: 11, atk: 12, range: 9, rate: 8, limit: 3 },
  fence: { w: 1, hp: 260, cost: [0, 3, 0, 0], time: 3, age: 1, sight: 2, armor: 1, pierce: 9, wall: true },
  wall: { w: 1, hp: 1000, cost: [0, 0, 0, 5], time: 6, age: 2, sight: 2, armor: 5, pierce: 13, wall: true },
  gate: { w: 2, hp: 1500, cost: [0, 0, 0, 30], time: 18, age: 2, sight: 5, armor: 5, pierce: 13, wall: true },
  beacon: { w: 2, hp: 1, cost: [0, 0, 0, 0], time: 0, age: 9, sight: 9, armor: 0, pierce: 0 },
};
export const BUILDING_TYPES = Object.keys(BUILDINGS) as BuildingType[];
export const BUILD_MENU: BuildingType[] = ['house', 'farm', 'store', 'mill', 'barracks', 'range', 'stable', 'smithy', 'market', 'tower', 'workshop', 'castle', 'hall', 'fence', 'wall', 'gate'];

/** Castles train every fighting unit, one step faster. */
export const TRAINS: Partial<Record<BuildingType, UnitType[]>> = {
  hall: ['worker', 'bearer'],
  barracks: ['sword', 'spear'],
  range: ['archer'],
  stable: ['rider', 'knight'],
  workshop: ['ram', 'catapult'],
  castle: ['sword', 'archer', 'knight'],
};

/** a people for one more seat: the ones least seen in this match come first (r: 0..1) */
export function freshPeople(taken: FactionId[], r: number): FactionId { const n = (f: FactionId) => taken.filter((q) => q === f).length, low = Math.min(...FACTION_IDS.map(n)), free = FACTION_IDS.filter((f) => n(f) === low); return free[Math.floor(r * free.length) % free.length]!; }
/** what a building of this people trains */
export const trainsOf = (b: BuildingType, f: FactionId): UnitType[] => (b === 'castle' ? [...UNIT_TYPES.filter((t) => UNITS[t].people === f), ...TRAINS.castle!] : TRAINS[b] ?? []);

/** The market: a hundred of anything against gold. Every deal moves the price for all players, and it drifts home. */
export const MARKET = { lot: 100, base: [100, 100, 0, 120] as const, step: 4, fee: 25, low: 30, high: 260, drift: 30 /* ticks for one step home */ };

export const AGE_MAX = 4;
export const AGE_UP: Record<number, { cost: Cost; time: number; needs: number }> = {
  2: { cost: [400, 0, 0, 0], time: 45, needs: 2 },
  3: { cost: [700, 0, 250, 0], time: 60, needs: 2 },
  4: { cost: [1000, 0, 600, 0], time: 75, needs: 2 },
};

// ---------------------------------------------------------------- modifiers
// Every bonus is an additive percentage (or a flat amount when the key says so).
export type ModKey =
  | 'gFood' | 'gWood' | 'gGold' | 'gStone' | 'gFarm' | 'carry' | 'workSpeed' | 'workHp'
  | 'aMelee' | 'aRange' | 'dArmor' | 'dPierce' | 'range'
  | 'hInf' | 'hArc' | 'hCav' | 'hSiege' | 'hBld'
  | 'sInf' | 'sArc' | 'sCav' | 'sSiege' | 'rAtk'
  | 'cInf' | 'cArc' | 'cCav' | 'cSiege' | 'cBld' | 'cAge'
  | 'train' | 'trainWork' | 'build' | 'pop' | 'bldAtk' | 'sight' | 'trickleFood' | 'trickleWood' | 'trickleGold' | 'trickleStone'
  | 'regen' | 'loot' | 'aura' | 'bonusBld';
export type Mods = Partial<Record<ModKey, number>>;

export type TechId = 'axe' | 'pick' | 'plow' | 'cart' | 'blade1' | 'blade2' | 'arrow1' | 'arrow2' | 'mail1' | 'mail2' | 'mason' | 'levy';
export interface TechDef { at: BuildingType; age: number; cost: Cost; time: number; mods: Mods; needs?: TechId }
export const TECHS: Record<TechId, TechDef> = {
  axe: { at: 'store', age: 1, cost: [100, 50, 0, 0], time: 22, mods: { gWood: 20 } },
  pick: { at: 'store', age: 2, cost: [150, 75, 0, 0], time: 28, mods: { gGold: 20, gStone: 20 } },
  plow: { at: 'mill', age: 1, cost: [0, 125, 0, 0], time: 24, mods: { gFarm: 20, gFood: 10 } },
  cart: { at: 'mill', age: 2, cost: [175, 50, 0, 0], time: 30, mods: { carry: 5, workSpeed: 12 } },
  blade1: { at: 'smithy', age: 2, cost: [150, 0, 60, 0], time: 30, mods: { aMelee: 1 } },
  blade2: { at: 'smithy', age: 3, cost: [250, 0, 150, 0], time: 40, mods: { aMelee: 2 }, needs: 'blade1' },
  arrow1: { at: 'smithy', age: 2, cost: [100, 0, 80, 0], time: 30, mods: { aRange: 1, range: 0.5 } },
  arrow2: { at: 'smithy', age: 3, cost: [200, 0, 160, 0], time: 40, mods: { aRange: 2, range: 0.5 }, needs: 'arrow1' },
  mail1: { at: 'smithy', age: 2, cost: [130, 0, 60, 0], time: 30, mods: { dArmor: 1, dPierce: 1 } },
  mail2: { at: 'smithy', age: 3, cost: [230, 0, 140, 0], time: 40, mods: { dArmor: 1, dPierce: 2 }, needs: 'mail1' },
  mason: { at: 'castle', age: 3, cost: [0, 200, 0, 200], time: 40, mods: { hBld: 25, bldAtk: 3 } },
  levy: { at: 'castle', age: 4, cost: [300, 0, 300, 0], time: 45, mods: { train: 40 } },
};
export const TECH_IDS = Object.keys(TECHS) as TechId[];

/** Decrees: at each new age the player picks one of three. This is the run-to-run variety. */
export type DecreeId =
  | 'granary' | 'lumber' | 'vein' | 'quarry' | 'families' | 'masons' | 'tribute' | 'harvest'
  | 'oath' | 'fletch' | 'saddle' | 'shield' | 'drums' | 'medics' | 'plunder' | 'engineers'
  | 'eagle' | 'fortress' | 'warBanner' | 'steel' | 'storm' | 'golden';
export interface DecreeDef { tier: 1 | 2 | 3; mods: Mods; gift?: Cost; units?: [UnitType, number] }
export const DECREES: Record<DecreeId, DecreeDef> = {
  granary: { tier: 1, mods: { gFood: 15, gFarm: 15 } },
  lumber: { tier: 1, mods: { gWood: 20 } },
  vein: { tier: 1, mods: { gGold: 20 } },
  quarry: { tier: 1, mods: { gStone: 30, cBld: -10 } },
  families: { tier: 1, mods: { trainWork: 40, workHp: 15 } },
  masons: { tier: 1, mods: { build: 50, hBld: 15 } },
  tribute: { tier: 1, mods: {}, gift: [180, 180, 100, 80] },
  harvest: { tier: 1, mods: { trickleFood: 45, trickleWood: 45 } },
  oath: { tier: 2, mods: { hInf: 20, cInf: -10 } },
  fletch: { tier: 2, mods: { range: 1, cArc: -15 } },
  saddle: { tier: 2, mods: { sCav: 10, cCav: -15 } },
  shield: { tier: 2, mods: { dPierce: 2 } },
  drums: { tier: 2, mods: { train: 30 } },
  medics: { tier: 2, mods: { regen: 8 } },
  plunder: { tier: 2, mods: { loot: 12 } },
  engineers: { tier: 2, mods: { cSiege: -25, sSiege: 25 } },
  eagle: { tier: 3, mods: { sight: 2, rAtk: 12 } },
  fortress: { tier: 3, mods: { hBld: 35, bldAtk: 6 } },
  warBanner: { tier: 3, mods: { aura: 20 } },
  steel: { tier: 3, mods: { aMelee: 2, dArmor: 1 } },
  storm: { tier: 3, mods: { sInf: 12, sCav: 12, sArc: 12 } },
  golden: { tier: 3, mods: { trickleGold: 150 } },
};
export const DECREE_IDS = Object.keys(DECREES) as DecreeId[];

export type FactionId = 'palm' | 'falcon' | 'mount' | 'storm' | 'river' | 'ember';
export const FACTIONS: Record<FactionId, { mods: Mods; start?: Cost }> = {
  palm: { mods: { gFarm: 9, gFood: 5, pop: 5 } },
  falcon: { mods: { cArc: -20, sight: 1, sArc: 8 } },
  mount: { mods: { hBld: 20, gStone: 25, hInf: 10 } },
  storm: { mods: { sCav: 8, hCav: 12, cCav: -14 } },
  river: { mods: { gGold: 15, cAge: -14 } },
  ember: { mods: { loot: 14, cSiege: -25, bonusBld: 20 } },
};
export const FACTION_IDS = Object.keys(FACTIONS) as FactionId[];

export const START_RES: Cost = [250, 250, 100, 100];
export const POP_MAX = 120;
export const CARRY = 10;
/** units gathered per second by one worker: berries, wood, gold, stone, farm */
export const GATHER = { food: 1.05, wood: 0.95, gold: 0.88, stone: 0.82, farm: 0.86 };
export const RES_AMOUNT = { berry: 200, tree: 110, gold: 700, stone: 500 };
export const BEACON = { radius: 4.5, captureTicks: 80, gold: 7 /* tenths per second */, winSeconds: 300 };
export const CHEST_GOLD: Cost[] = [[120, 0, 0, 0], [0, 120, 0, 0], [0, 0, 90, 0], [0, 0, 0, 90], [60, 60, 40, 0]];

export const MAX_PLAYERS = 8;
