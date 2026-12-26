// Mastery: every job grows with the fights it is taken into. Level 10 opens its advancement, a choice between
// two classes; past that the numbers keep climbing slowly up to 20.
import type { Rarity } from './data';

export const MASTERY_MAX = 20;
/** the level at which a job may advance */
export const ADVANCE_LV = 10;

/** experience from level lv to the next */
const step = (lv: number) => 150 + 100 * (lv - 1);

/** the level some experience amounts to, and how far into it that is */
export function masteryOf(xp = 0): { lv: number; into: number; need: number } {
  let lv = 1;
  while (lv < MASTERY_MAX && xp >= step(lv)) xp -= step(lv++);
  return lv >= MASTERY_MAX ? { lv, into: 1, need: 1 } : { lv, into: xp, need: step(lv) };
}

/** what a level is worth */
export const masteryBonus = (lv: number) => ({ dmg: 0.02 * (lv - 1), cd: 0.02 * Math.floor(lv / 5), hp: 2 * Math.floor(lv / 2) });

/** what a run teaches: time on the field and bosses brought down, more in the harder worlds */
export const masteryGain = (r: { time: number; won: boolean; world: number }, bosses: number) =>
  Math.round((Math.max(0, r.time - 10) + bosses * 100 + (r.won ? 250 : 0)) * (0.85 + 0.15 * r.world));

const COST: Record<Rarity, number> = { common: 5000, uncommon: 8000, rare: 12000, epic: 18000, legendary: 26000, mythic: 36000, transcendent: 48000, relic: 42000, limited: 0, admin: 0 };
export const advanceCost = (r: Rarity) => COST[r];
