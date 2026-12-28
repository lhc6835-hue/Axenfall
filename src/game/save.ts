import { AWAKEN_LV, awakenCost, awakenOf } from './awaken';
import { ADVANCES, jobAt, type Path } from './advance';
import { ADVANCE_LV, advanceCost, masteryOf } from './mastery';
import { GUNS, JOBS, jobById, type JobDef, SKINS, SWORDS, RARITY, RARITY_ORDER, UNSOLD, ENHANCE_MAX, type Rarity } from './data';
import { LAST_WORLD, worldById } from './worlds';
import type { AutoUp } from './auto';
import type { Build } from './builds';
import { TREE, levelIn, lockOf, treeCost, treeSpent, type Grown } from './tree';

export type ShopCat = 'sword' | 'gun' | 'skin' | 'job';
export interface Slot {
  id: string;
  stock: number;
  max: number;
}

export interface Save {
  gold: number;
  /** weapon id -> enhance level (0 = just owned) */
  swords: Record<string, number>;
  guns: Record<string, number>;
  skins: string[];
  jobs: string[];
  /** job id -> mastery experience */
  mastery: Record<string, number>;
  /** job id -> the ways it has advanced (bit 0, bit 1) and the one in use */
  adv: Record<string, { own: number; on: Path }>;
  eq: { sword: string; gun: string; skin: string; job: string };
  shop: { sword: Slot[]; gun: Slot[]; skin: Slot[]; job: Slot[]; rerolls: number; restockAt: number; gen: number; /** seconds fought since the last delivery */ fought: number; /** deliveries in a row without a new mythic or transcendent job */ jobMiss: number };
  best: { time: number; kills: number; level: number };
  runs: number;
  /** highest classic stage beaten (0 = none) */
  cleared: number;
  /** the stages of the other worlds that were beaten (realms.ts) */
  beaten: number[];
  /** the stage picked in the lobby */
  world: number;
  /** automatic upgrades (auto.ts) */
  auto: AutoUp;
  /** saved characters (builds.ts) */
  builds: Build[];
  /** the Christmas event (xmas.ts): candy gathered, whether the way to its world is open, clears of it */
  xmas: { candy: number; open: boolean; wins: number; /** the difficulty last chosen (event.ts) */ tier: number };
  /** gold given to this account by hand that has already arrived (net/cloud.ts) */
  purses?: string[];
  /** numbers of the letters already carried out: gifts and trades (net/goods.ts) */
  mail?: number[];
  /** the skill tree: skill id -> level (tree.ts) */
  tree: Grown;
  /** the tutorial has been finished or skipped */
  tutorial: boolean;
  sound: boolean;
  music: boolean;
  fullscreen: boolean;
  sfxVol: number;
  musicVol: number;
}

const KEY = 'parrycube_save_v1';
export const SLOTS_PER_CAT = 6;
/** jobs are few and precious: a smaller shelf keeps the high tiers rare */
export const JOB_SLOTS = 3;
/** after this many deliveries without one, a new mythic or transcendent job is sure to come */
const JOB_SURE = 10;
export const RESTOCK_MS = 15 * 60 * 1000;
/** this many seconds of fighting, over one run or several, bring a delivery early */
export const RESTOCK_FIGHT = 180;

function fresh(): Save {
  const s: Save = {
    gold: 250,
    swords: { s_dagger: 0 },
    guns: { g_pistol: 0 },
    skins: ['k_basic'],
    jobs: ['j_merc'],
    mastery: {},
    adv: {},
    eq: { sword: 's_dagger', gun: 'g_pistol', skin: 'k_basic', job: 'j_merc' },
    shop: { sword: [], gun: [], skin: [], job: [], rerolls: 0, restockAt: 0, gen: 0, fought: 0, jobMiss: 0 },
    best: { time: 0, kills: 0, level: 0 },
    runs: 0,
    cleared: 0,
    beaten: [],
    world: 1,
    auto: { on: false, list: [], rest: 'ask' },
    builds: [],
    xmas: { candy: 0, open: false, wins: 0, tier: 1 },
    tree: {},
    tutorial: false,
    sound: true,
    music: true,
    fullscreen: true,
    sfxVol: 0.8,
    musicVol: 0.45,
  };
  restock(s);
  return s;
}

/** called after every save to disk (the cloud sync listens here) */
export const onPersist: (() => void)[] = [];

export let save: Save = load();
persist();

function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Save;
      const f = fresh();
      return { ...f, ...s, auto: { ...f.auto, ...s.auto }, eq: { ...f.eq, ...s.eq }, xmas: { ...f.xmas, ...s.xmas }, shop: { ...f.shop, ...s.shop }, best: { ...f.best, ...s.best } };
    }
  } catch {
    /* storage unavailable */
  }
  return fresh();
}

/** device settings stay on the device; everything else is progress */
const DEVICE_KEYS = ['sound', 'music', 'fullscreen', 'sfxVol', 'musicVol'] as const;
export function progressOf(s: Save): Partial<Save> {
  const out: Record<string, unknown> = { ...s };
  for (const k of DEVICE_KEYS) delete out[k];
  return JSON.parse(JSON.stringify(out));
}
/** take progress from elsewhere (the cloud) and keep this device's settings */
export function replaceProgress(p: Partial<Save>) {
  const f = fresh();
  const keep: Record<string, unknown> = {};
  for (const k of DEVICE_KEYS) keep[k] = save[k];
  save = { ...f, ...p, auto: { ...(p.auto ?? save.auto) }, eq: { ...f.eq, ...p.eq }, xmas: { ...f.xmas, ...p.xmas }, shop: { ...f.shop, ...p.shop }, best: { ...f.best, ...p.best }, ...keep } as Save;
  persist();
}

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    /* ignore */
  }
  for (const f of onPersist) f();
}

export function resetSave() {
  // (what was given or traded before stays settled)
  const { mail, purses } = save;
  save = { ...fresh(), mail, purses };
  persist();
}

// ---------------- shop stock ----------------
/** how often each rarity comes: jobs have half the shelf the weapons have, so their rarest come twice as often */
export function weightOf(cat: ShopCat, r: Rarity) {
  const w = RARITY[r].weight;
  return cat !== 'job' ? w : isTop(r) ? w * 2 : r === 'common' ? w - 1 : w;
}
function isTop(r: Rarity) {
  return r === 'mythic' || r === 'transcendent';
}
function rollRarity(cat: ShopCat, among: Rarity[] = RARITY_ORDER): Rarity {
  let total = 0;
  for (const r of among) total += weightOf(cat, r);
  let x = Math.random() * total;
  for (const r of among) {
    x -= weightOf(cat, r);
    if (x <= 0) return r;
  }
  return among[among.length - 1] ?? 'common';
}

interface Item { id: string; rarity: Rarity; starter?: boolean }

export function catalog(cat: ShopCat): Item[] {
  const list: Item[] = cat === 'sword' ? SWORDS : cat === 'gun' ? GUNS : cat === 'job' ? JOBS : SKINS;
  return list.filter((i) => !i.starter && !UNSOLD(i.rarity));
}

/** can this item still be bought at all (not maxed / not owned skin)? */
export function purchasable(cat: ShopCat, id: string) {
  if (cat === 'skin') return !save.skins.includes(id);
  if (cat === 'job') return !save.jobs.includes(id);
  const lv = (cat === 'sword' ? save.swords : save.guns)[id];
  return lv === undefined || lv < ENHANCE_MAX;
}

/** deliveries left until then, or 0 when there is none left to find */
export const jobSureIn = () => (catalog('job').some((i) => isTop(i.rarity) && !save.jobs.includes(i.id)) ? Math.max(1, JOB_SURE - save.shop.jobMiss) : 0);
/** a job is bought once, so one already owned only fills a place nothing new is left for */
function rollJobs(s: Save): Slot[] {
  const items = catalog('job'), fresh = items.filter((i) => !s.jobs.includes(i.id)), out: Item[] = [];
  const draw = (from: Item[]) => {
    const left = from.filter((i) => !out.includes(i));
    if (!left.length || out.length >= JOB_SLOTS) return false;
    const rar = rollRarity('job', RARITY_ORDER.filter((r) => left.some((i) => i.rarity === r))), pool = left.filter((i) => i.rarity === rar);
    out.push(pool[Math.floor(Math.random() * pool.length)]);
    return true;
  };
  const top = fresh.filter((i) => isTop(i.rarity));
  if (top.length && s.shop.jobMiss >= JOB_SURE - 1) draw(top);
  while (draw(fresh));
  while (draw(items));
  s.shop.jobMiss = !top.length || out.some((i) => top.includes(i)) ? 0 : s.shop.jobMiss + 1;
  return out.sort((x, y) => RARITY_ORDER.indexOf(x.rarity) - RARITY_ORDER.indexOf(y.rarity)).map((i) => ({ id: i.id, stock: 1, max: 1 }));
}

function rollCategory(s: Save, cat: ShopCat): Slot[] {
  if (cat === 'job') return rollJobs(s);
  const items = catalog(cat);
  const chosen: Slot[] = [];
  let guard = 0;
  const slots = SLOTS_PER_CAT;
  // whoever has reached the last world always finds one weapon made for its kings
  if (s.cleared >= LAST_WORLD - 1 && (cat === 'gun' || cat === 'sword')) {
    const own = cat === 'gun' ? s.guns : s.swords;
    const odds: Partial<Record<Rarity, number>> = { epic: 5, legendary: 3, mythic: 1 };
    const pool = (cat === 'gun' ? GUNS : SWORDS).filter((d) => d.supply && (own[d.id] ?? -1) < ENHANCE_MAX);
    let x = Math.random() * pool.reduce((n, d) => n + (odds[d.rarity] ?? 1), 0);
    const it = pool.find((d) => (x -= odds[d.rarity] ?? 1) <= 0);
    if (it) chosen.push({ id: it.id, stock: 1, max: 1 });
  }
  while (chosen.length < slots && guard++ < 200) {
    const rar = rollRarity(cat);
    let pool = items.filter((i) => i.rarity === rar && !chosen.some((c) => c.id === i.id));
    // prefer things the player can still use (unowned skins etc.)
    const useful = pool.filter((i) => (cat === 'skin' ? !s.skins.includes(i.id) : true));
    if (useful.length) pool = useful;
    if (!pool.length) continue;
    const it = pool[Math.floor(Math.random() * pool.length)];
    const [a, b] = RARITY[it.rarity].stock;
    const stock = cat === 'skin' ? 1 : a + Math.floor(Math.random() * (b - a + 1));
    chosen.push({ id: it.id, stock, max: stock });
  }
  // order by rarity so the shelf reads cheap -> expensive
  chosen.sort((x, y) => RARITY_ORDER.indexOf(items.find((i) => i.id === x.id)!.rarity) - RARITY_ORDER.indexOf(items.find((i) => i.id === y.id)!.rarity));
  return chosen;
}

export function restock(s: Save = save) {
  s.shop.sword = rollCategory(s, 'sword');
  s.shop.gun = rollCategory(s, 'gun');
  s.shop.skin = rollCategory(s, 'skin');
  s.shop.job = rollCategory(s, 'job');
  s.shop.rerolls = 0;
  s.shop.restockAt = Date.now() + RESTOCK_MS;
  s.shop.fought = 0;
  s.shop.gen++;
}

/** a run is over: only time really spent fighting counts, so giving up at once brings nothing */
export function restockAfter(seconds: number) {
  save.shop.fought += Math.max(0, seconds);
  if (save.shop.fought < RESTOCK_FIGHT) return false;
  restock();
  return true;
}

export function checkTimedRestock() {
  if (Date.now() >= save.shop.restockAt) {
    restock();
    persist();
    return true;
  }
  return false;
}

export const rerollCost = () => 60 * (save.shop.rerolls + 1) * (save.shop.rerolls + 1);

export function reroll(): boolean {
  const c = rerollCost();
  if (save.gold < c) return false;
  save.gold -= c;
  const n = save.shop.rerolls + 1;
  const { restockAt, fought } = save.shop;
  restock();
  Object.assign(save.shop, { rerolls: n, restockAt, fought });
  persist();
  return true;
}

export function priceOf(cat: ShopCat, id: string) {
  const it = (cat === 'sword' ? SWORDS : cat === 'gun' ? GUNS : cat === 'job' ? JOBS : SKINS).find((i) => i.id === id)!;
  return it.price;
}

/** what a fallen king left behind: a relic (new, or one level up), or gold once both of its relics are complete */
export interface Spoil { king: number; stage?: number; cat?: 'gun' | 'sword' | 'job'; id?: string; lv: number; gold: number }

/** a stage with relics of its own, cleared: one it has not given yet, else its gun or sword grows, else gold */
export function claimStage(stage: number): Spoil[] {
  const of = <T extends { stage?: number }>(l: T[]) => l.filter((d) => d.stage === stage);
  const all = [
    ...of(GUNS).map((d) => ({ cat: 'gun' as const, id: d.id, lv: save.guns[d.id] ?? -1 })),
    ...of(SWORDS).map((d) => ({ cat: 'sword' as const, id: d.id, lv: save.swords[d.id] ?? -1 })),
    ...of(JOBS).map((d) => ({ cat: 'job' as const, id: d.id, lv: save.jobs.includes(d.id) ? ENHANCE_MAX : -1 })),
  ];
  if (!all.length) return [];
  const open = all.filter((w) => w.lv < ENHANCE_MAX);
  if (!open.length) {
    const gold = Math.round(worldById(stage).gold * 12) * 100;
    save.gold += gold;
    return [{ king: -1, stage, lv: 0, gold }];
  }
  const low = Math.min(...open.map((w) => w.lv)), best = open.filter((w) => w.lv === low), w = best[Math.floor(Math.random() * best.length)];
  if (w.cat === 'job') save.jobs.push(w.id);
  else (w.cat === 'gun' ? save.guns : save.swords)[w.id] = w.lv + 1;
  return [{ king: -1, stage, cat: w.cat, id: w.id, lv: w.lv + 1, gold: 0 }];
}

/** `done[i]`: king i of the last world fell this run. Unowned relics come first, then the lesser of the two grows */
export function claimRelics(done: boolean[]): Spoil[] {
  const out: Spoil[] = [];
  done.forEach((d, king) => {
    if (!d) return;
    const pair = [
      ...GUNS.filter((w) => w.king === king).map((w) => ({ cat: 'gun' as const, id: w.id, lv: save.guns[w.id] ?? -1 })),
      ...SWORDS.filter((w) => w.king === king).map((w) => ({ cat: 'sword' as const, id: w.id, lv: save.swords[w.id] ?? -1 })),
    ].filter((w) => w.lv < ENHANCE_MAX);
    if (!pair.length) {
      save.gold += 3000;
      out.push({ king, lv: 0, gold: 3000 });
      return;
    }
    const low = Math.min(...pair.map((w) => w.lv)), best = pair.filter((w) => w.lv === low);
    const w = best[Math.floor(Math.random() * best.length)];
    (w.cat === 'gun' ? save.guns : save.swords)[w.id] = w.lv + 1;
    out.push({ king, cat: w.cat, id: w.id, lv: w.lv + 1, gold: 0 });
  });
  return out;
}

/** a weapon at full enhancement takes its awakened form */
export function awaken(cat: 'gun' | 'sword', id: string): 'ok' | 'gold' | 'no' {
  const book = cat === 'sword' ? save.swords : save.guns, def = (cat === 'sword' ? SWORDS : GUNS).find((d) => d.id === id);
  if (!def || def.rarity === 'limited' || !awakenOf(id) || book[id] !== ENHANCE_MAX) return 'no';
  const price = awakenCost(def.rarity);
  if (save.gold < price) return 'gold';
  save.gold -= price;
  book[id] = AWAKEN_LV;
  persist();
  return 'ok';
}

// ---------------- the skill tree ----------------
export function growSkill(id: string): 'ok' | 'gold' | 'no' {
  const n = TREE.find((o) => o.id === id), lv = n ? levelIn(save.tree, n) : 0;
  if (!n || lv >= n.max || lockOf(save.tree, n)) return 'no';
  if (save.gold < treeCost(n, lv)) return 'gold';
  save.gold -= treeCost(n, lv);
  save.tree = { ...save.tree, [id]: lv + 1 };
  persist();
  return 'ok';
}
/** something in the tree can be had with the gold in hand */
export const treeReady = () => TREE.some((n) => levelIn(save.tree, n) < n.max && !lockOf(save.tree, n) && save.gold >= treeCost(n, levelIn(save.tree, n)));
/** unlearn everything: every coin comes back */
export function regrow() {
  const back = treeSpent(save.tree);
  save.gold += back;
  save.tree = {};
  persist();
  return back;
}

// ---------------- job mastery ----------------
/** a job as this player has it: advanced along the way in use, if any */
export const myJob = (id: string): JobDef => jobAt(jobById(id), save.adv[id]?.on ?? 0);
export const masteryLv = (id: string) => masteryOf(save.mastery[id]).lv;
export const hasPath = (id: string, path: Path) => !!((save.adv[id]?.own ?? 0) & path);
/** can this job take a way it hasn't yet, gold aside? */
export const canAdvance = (id: string) => ADVANCES[id]?.length === 2 && masteryLv(id) >= ADVANCE_LV && (save.adv[id]?.own ?? 0) < 3;

/** learn one of a job's two classes, or go over to it if it was learned before */
export function advance(id: string, path: Path): 'ok' | 'gold' | 'no' {
  if (ADVANCES[id]?.length !== 2 || !save.jobs.includes(id)) return 'no';
  const now = save.adv[id];
  if (!hasPath(id, path)) {
    if (masteryLv(id) < ADVANCE_LV) return 'no';
    const price = advanceCost(jobById(id).rarity);
    if (save.gold < price) return 'gold';
    save.gold -= price;
  }
  save.adv[id] = { own: (now?.own ?? 0) | path, on: path };
  persist();
  return 'ok';
}

export type BuyResult = 'ok' | 'gold' | 'stock' | 'owned';

export function buy(cat: ShopCat, slot: Slot): BuyResult {
  if (slot.stock <= 0) return 'stock';
  if (!purchasable(cat, slot.id)) return 'owned';
  const price = priceOf(cat, slot.id);
  if (save.gold < price) return 'gold';
  save.gold -= price;
  slot.stock--;
  if (cat === 'skin') save.skins.push(slot.id);
  else if (cat === 'job') save.jobs.push(slot.id);
  else {
    const book = cat === 'sword' ? save.swords : save.guns;
    book[slot.id] = book[slot.id] === undefined ? 0 : book[slot.id] + 1;
  }
  persist();
  return 'ok';
}
