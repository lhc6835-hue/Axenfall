// The Christmas event's fixed points, kept free of everything else so that the co-op server can use them too.
/** the whole event; off: the lobby, the drops and the world are as if it had never been */
export const EVENT_ON = true;
/** midnight of Christmas Day in Korea */
export const OPENS = Date.UTC(2026, 11, 24, 15, 0, 0);
export const EVENT_WORLD = 5;

/** how hard its world is, and with that how likely a clear is to bring one of the limited things */
export interface Tier {
  name: string;
  /** strength against the hardest: lesser foes' health (their blows follow it), the bosses' health and blows */
  foe: number;
  boss: number;
  blow: number;
  /** chance of each limited reward in a clear (the stronger a thing proved in play, the rarer it is and the harder the
   * world has to be), the gold when none comes, and the gold once everything this difficulty gives is had */
  drop: { job: number; sword: number; gun: number };
  miss: number;
  gold: number;
  /** gold multiplier of the run itself */
  mul: number;
  note: string;
}
export const TIERS: Tier[] = [
  { name: '쉬움', foe: 0.25, boss: 0.2, blow: 0.5, drop: { job: 0.3, sword: 0, gun: 0 }, miss: 800, gold: 1500, mul: 2.2, note: '클래식 3 정도' },
  { name: '보통', foe: 0.6, boss: 0.6, blow: 0.78, drop: { job: 0.4, sword: 0.2, gun: 0 }, miss: 1500, gold: 3000, mul: 3.2, note: '클래식 4 정도' },
  { name: '어려움', foe: 1, boss: 1, blow: 1, drop: { job: 0.5, sword: 0.3, gun: 0.2 }, miss: 0, gold: 5000, mul: 5.5, note: '가장 어려움' },
];
const TOP = TIERS.length - 1;
/** what goes over the wire for a tier: 5 is the hardest, 6 and 7 the easier ones */
export const eventCode = (tier: number) => EVENT_WORLD + TOP - Math.max(0, Math.min(TOP, Math.floor(tier) || 0));
export const isEventCode = (id: number) => Number.isInteger(id) && id >= EVENT_WORLD && id <= EVENT_WORLD + TOP;
export const tierOfCode = (id: number) => EVENT_WORLD + TOP - id;
