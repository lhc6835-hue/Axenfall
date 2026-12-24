// Automatic upgrades: the player ranks the ones they want, and at each level-up the best-ranked of the
// three on offer is taken for them. The offer itself is as random as ever.
import { UPGRADES, type Upgrade } from './data';
import { save } from './save';

export interface AutoUp {
  on: boolean;
  /** upgrade ids, the most wanted first */
  list: string[];
  /** when none of the three is on the list: ask the player, or take what suits the list best */
  rest: 'ask' | 'any';
}

/** ready-made lists to start from */
export const AUTO_PRESETS: { name: string; list: string[] }[] = [
  { name: '총 위주', list: ['gd', 'ex', 'fr', 'cr', 'pc', 'rc', 'mg', 'rl', 'hp', 'rg'] },
  { name: '검·패리 위주', list: ['sd', 'pr', 'sc', 'pv', 'sr', 'pw', 'hp', 'rg', 'mv'] },
  { name: '스킬 위주', list: ['kd', 'kc', 'gd', 'sd', 'hp', 'rg', 'dc'] },
  { name: '생존 위주', list: ['hp', 'rg', 'dc', 'mv', 'pw', 'pr', 'pv', 'sd', 'gd'] },
];

/** the one to take from this offer, or null to let the player choose */
export function autoPick(offer: Upgrade[], a: AutoUp = save.auto): Upgrade | null {
  if (!a.on || !a.list.length || !offer.length) return null;
  const rank = (u: Upgrade) => {
    const i = a.list.indexOf(u.id);
    return i < 0 ? Infinity : i;
  };
  const best = offer.reduce((p, u) => (rank(u) < rank(p) ? u : p));
  if (rank(best) < Infinity) return best;
  if (a.rest === 'ask') return null;
  // nothing asked for: the kind (gun, blade, body, skill) that the list wants most, early places counting for more
  const want = (tag: Upgrade['tag']) => a.list.reduce((n, id, i) => n + (UPGRADES.find((u) => u.id === id)?.tag === tag ? 1 / (i + 1) : 0), 0);
  return offer.reduce((p, u) => (want(u.tag) > want(p.tag) ? u : p));
}
