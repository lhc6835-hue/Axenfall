// What can change hands: gold, candy and owned things. The same few functions run on the account server (which
// decides) and in the game (which carries it out), so both always come to the same result.
import { GUNS, JOBS, SKINS, SWORDS, type Rarity } from '../game/data';
import { AWAKEN_LV } from '../game/awaken';

export type Cat = 'gun' | 'sword' | 'job' | 'skin';
/** what it is, which, and its enhancement (weapons) */
export type Thing = [cat: Cat, id: string, lv: number];
export interface Goods {
  gold?: number;
  candy?: number;
  items?: Thing[];
}
/** gift: from the developer; out: put into an offer; back: an offer fell through; trade: an exchange went through */
export type MailKind = 'gift' | 'out' | 'back' | 'trade';
export interface Mail {
  id: number;
  kind: MailKind;
  from: string;
  note: string;
  give: Goods;
  take: Goods;
  at: number;
}
export interface Trade {
  id: number;
  /** offered by this account */
  mine: boolean;
  who: string;
  give: Goods;
  want: Goods;
  at: number;
}
export interface Inbox {
  mail: Mail[];
  trades: Trade[];
}

/** accounts that may hand out gifts */
export const ADMINS = ['dev'];
export const TRADE_ITEMS = 4;
export const TRADE_GOLD = 1_000_000;
export const TRADE_OPEN = 10;
export const TRADE_DAYS = 7;
export const GIFT = { gold: 1_000_000, candy: 10_000, items: 8, note: 80, people: 200 };
export const CATS: Cat[] = ['gun', 'sword', 'job', 'skin'];
const BOOK: Record<Cat, { id: string; rarity: Rarity; price: number; starter?: boolean }[]> = { gun: GUNS, sword: SWORDS, job: JOBS, skin: SKINS };
const START: Record<Cat, string> = { gun: 'g_pistol', sword: 's_dagger', job: 'j_merc', skin: 'k_basic' };

/** what everyone starts with stays, and so does what was made for one person */
export function passable(cat: unknown, id: unknown): cat is Cat {
  const d = CATS.includes(cat as Cat) ? BOOK[cat as Cat].find((o) => o.id === id) : undefined;
  return !!d && !d.starter && d.id !== START[cat as Cat] && d.rarity !== 'admin';
}
export const levelled = (cat: Cat) => cat === 'gun' || cat === 'sword';

/** the part of a save this is about */
export interface Purse {
  gold: number;
  guns: Record<string, number>;
  swords: Record<string, number>;
  skins: string[];
  jobs: string[];
  xmas: { candy: number };
  eq?: Record<Cat, string>;
  mail?: number[];
}
/** the level it is owned at (0 for what has none), or -1 */
export function ownedAt(s: Purse, cat: Cat, id: string): number {
  if (cat === 'job' || cat === 'skin') return (cat === 'job' ? s.jobs : s.skins).includes(id) ? 0 : -1;
  return (cat === 'gun' ? s.guns : s.swords)[id] ?? -1;
}
/** everything in a save that could be passed on */
export const thingsOf = (s: Purse): Thing[] =>
  CATS.flatMap((c) => BOOK[c].filter((d) => passable(c, d.id) && ownedAt(s, c, d.id) >= 0).map((d): Thing => [c, d.id, ownedAt(s, c, d.id)]));

/** something that is owned already turns into this much gold */
export const instead = (cat: Cat, id: string) => {
  const p = BOOK[cat].find((d) => d.id === id)?.price ?? 0;
  return p ? Math.min(3000, Math.round(p * 0.3)) : 3000;
};

/** carries a letter out: first what leaves, then what comes. Returns the gold that came in place of things already owned. */
export function settle(s: Purse, m: { give: Goods; take: Goods }): number {
  let paid = 0;
  s.gold = Math.max(0, s.gold - (m.take.gold ?? 0));
  for (const [cat, id] of m.take.items ?? []) {
    if (cat === 'job') s.jobs = s.jobs.filter((x) => x !== id);
    else if (cat === 'skin') s.skins = s.skins.filter((x) => x !== id);
    else delete (cat === 'gun' ? s.guns : s.swords)[id];
    if (s.eq && s.eq[cat] === id) s.eq[cat] = START[cat];
  }
  s.gold += m.give.gold ?? 0;
  s.xmas.candy += m.give.candy ?? 0;
  for (const [cat, id, lv] of m.give.items ?? []) {
    const own = ownedAt(s, cat, id);
    if (own >= (levelled(cat) ? lv : 0)) {
      paid += instead(cat, id);
      s.gold += instead(cat, id);
    } else if (cat === 'job') s.jobs = [...s.jobs, id];
    else if (cat === 'skin') s.skins = [...s.skins, id];
    else (cat === 'gun' ? s.guns : s.swords)[id] = Math.min(AWAKEN_LV, Math.max(0, lv));
  }
  return paid;
}
export const nothing = (g: Goods) => !g.gold && !g.candy && !g.items?.length;
