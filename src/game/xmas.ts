// The Christmas event: when it opens, what the candy is worth, and what clearing its world gives.
import { AWAKEN_LV } from './awaken';
import { ENHANCE_MAX } from './data';
import { EVENT_ON, EVENT_WORLD, OPENS, TIERS, eventCode } from './event';
import { persist, save } from './save';

/** candy that opens the way to its world, once and for all */
export const TICKET = 100;

export { EVENT_ON, EVENT_WORLD, OPENS, TIERS } from './event';

// ---------------- the clock ----------------
let skew = 0;
/** the time by the game server, once it has been asked: a device's own clock may be wrong, or set wrong */
export const now = () => (early ? Math.max(Date.now() + skew, OPENS) : Date.now() + skew);
/** an account that tries things out before everyone else: for it the hour has always struck */
let early = false;
export const letIn = (on: boolean) => void (early = on);
export const isOpen = () => EVENT_ON && now() >= OPENS;
/** ms until it opens */
export const untilOpen = () => Math.max(0, OPENS - now());

export async function syncClock(url: string) {
  if (rehearsing()) return;
  if (!EVENT_ON) return;
  try {
    const t0 = Date.now(), r = await fetch(url, { cache: 'no-store' }), t1 = Date.now();
    const t = Number((await r.json()).t);
    // (a slow answer says little about seconds)
    if (r.ok && Number.isFinite(t) && t1 - t0 < 4000) skew = t - (t0 + t1) / 2;
  } catch {
    /* the device's clock has to do */
  }
}
if (import.meta.env?.DEV && typeof location !== 'undefined') {
  // rehearsal: ?xmas=-10 starts ten seconds before it opens, ?xmas=5 five seconds after
  const q = new URLSearchParams(location.search).get('xmas');
  if (q !== null) skew = OPENS + Number(q) * 1000 - Date.now();
}
export const rehearsing = () => !!import.meta.env?.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('xmas');

/** "3일 04:12:09" */
export function clockText(ms: number) {
  const s = Math.ceil(ms / 1000), d = Math.floor(s / 86400), p = (n: number) => String(n).padStart(2, '0');
  return `${d ? d + '일 ' : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`;
}

// ---------------- candy ----------------
/** how much candy a foe leaves behind: a few in a hundred of the ordinary ones, all elites and bosses */
export function candyOf(elite: boolean, boss: boolean) {
  if (boss) return 10;
  if (elite) return 2;
  return Math.random() < 0.045 ? 1 : 0;
}

export function openTicket() {
  if (!isOpen() || save.xmas.open || save.xmas.candy < TICKET) return false;
  save.xmas.candy -= TICKET;
  save.xmas.open = true;
  persist();
  return true;
}
/** candy to spare, once the way is open */
export const SWAP = { candy: 50, gold: 1500 };
export function swapCandy() {
  if (save.xmas.candy < SWAP.candy) return false;
  save.xmas.candy -= SWAP.candy;
  save.gold += SWAP.gold;
  persist();
  return true;
}
/** the cube's present wrapping, for candy */
export const WRAP = { id: 'k_xmas', candy: 200 };
export const hasWrap = () => save.skins.includes(WRAP.id);
export function buyWrap() {
  if (!isOpen() || hasWrap() || save.xmas.candy < WRAP.candy) return false;
  save.xmas.candy -= WRAP.candy;
  save.skins.push(WRAP.id);
  persist();
  return true;
}
export const mayEnter = () => isOpen() && save.xmas.open;
/** the number a run or a room is started with: the event's world carries its difficulty along */
export const playCode = (world: number) => (world === EVENT_WORLD ? eventCode(save.xmas.tier) : world);
export function pickTier(i: number) {
  if (!TIERS[i]) return;
  save.xmas.tier = i;
  persist();
}

// ---------------- the reward ----------------
export const PRIZE = { gun: 'g_xmas', sword: 's_xmas', job: 'j_xmas' } as const;
export type PrizeCat = keyof typeof PRIZE;
/** 0: not owned, 1: owned, 2: awakened (the job: advanced) */
export function prizeStage(cat: PrizeCat): 0 | 1 | 2 {
  if (cat === 'job') return !save.jobs.includes(PRIZE.job) ? 0 : save.adv[PRIZE.job]?.own ? 2 : 1;
  const lv = (cat === 'gun' ? save.guns : save.swords)[PRIZE[cat]];
  return lv === undefined ? 0 : lv >= AWAKEN_LV ? 2 : 1;
}
/** weakest first, by how much each shortened the fights when put to the test */
export const PRIZES: PrizeCat[] = ['job', 'sword', 'gun'];
export interface Prize { cat?: PrizeCat; id?: string; /** the second one of its kind wakes it */ woke: boolean; gold: number; /** there was something to win, but not this time */ missed?: boolean; /** this difficulty has nothing left to give, another one does */ dry?: boolean }
export const hasAll = () => PRIZES.every((c) => prizeStage(c) === 2);

/** the chance of each reward right now: what is already complete leaves its share to the others of that difficulty */
export function odds(tier: number): Record<PrizeCat, number> {
  const d = (TIERS[tier] ?? TIERS[0]).drop, sum = (cs: PrizeCat[]) => cs.reduce((a, c) => a + d[c], 0);
  const left = PRIZES.filter((c) => d[c] > 0 && prizeStage(c) < 2), k = left.length ? sum(PRIZES) / sum(left) : 0;
  const of = (c: PrizeCat) => (left.includes(c) ? d[c] * k : 0);
  return { job: of('job'), sword: of('sword'), gun: of('gun') };
}

/** A clear may bring one of the three: first the thing itself, then its awakening. Gold when it does not. */
export function claimPrize(tier: number): Prize {
  const T = TIERS[tier] ?? TIERS[0], o = odds(tier);
  save.xmas.wins++;
  if (!PRIZES.some((c) => o[c] > 0)) {
    save.gold += T.gold;
    return { woke: false, gold: T.gold, dry: !hasAll() };
  }
  let r = Math.random();
  // (the shares of the hardest add up to one, give or take the last digit)
  const cat = PRIZES.find((c) => o[c] > 0 && (r -= o[c]) < 1e-9);
  if (!cat) {
    save.gold += T.miss;
    return { woke: false, gold: T.miss, missed: true };
  }
  const id = PRIZE[cat], woke = prizeStage(cat) === 1;
  if (cat === 'job') {
    if (woke) save.adv[id] = { own: 1, on: 1 };
    else save.jobs.push(id);
  } else (cat === 'gun' ? save.guns : save.swords)[id] = woke ? AWAKEN_LV : ENHANCE_MAX;
  return { cat, id, woke, gold: 0 };
}
