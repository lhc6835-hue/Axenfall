// How much a boss can take. Decks range from a rusty dagger to a pair of awakened relics, some ten times
// apart in strength, so one number is either a wall for the first or a blink for the second: the bosses
// grow with what is brought against them.
import { gunById, RARITY_ORDER, swordById } from './data';

export interface Arms {
  gun: string;
  gunLvl: number;
  sword: string;
  swordLvl: number;
}

/** 0 for plain starting weapons, 1 for awakened relics; relics stand well above everything the shop sells */
export function power(a: Arms) {
  const one = (rarity: string, lvl: number) => (rarity === 'relic' ? 1 : RARITY_ORDER.indexOf(rarity as never) / 9) * 0.5 + (Math.min(6, Math.max(0, lvl)) / 6) * 0.5;
  return ((one(gunById(a.gun).rarity, a.gunLvl) + one(swordById(a.sword).rarity, a.swordLvl)) / 2) ** 3;
}

/** boss health on top of its base: `grow` runs from the weakest deck to the strongest */
export const bossHp = (grow: [number, number], p: number) => grow[0] + (grow[1] - grow[0]) * p;
