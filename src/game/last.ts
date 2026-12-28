import type { EType } from './enemies';

/** the boss a whole world ends with: it is born, changes twice and falls in scenes of its own (origin.ts, zero.ts, duel.ts, valzer.ts, kardia.ts) */
export const isLast = (t: EType | undefined): t is 'origin' | 'zero' | 'seraph' | 'valzer' | 'kardia' => t === 'origin' || t === 'zero' || t === 'seraph' || t === 'valzer' || t === 'kardia';
/** the swordsman: twice as a visitor, then as himself */
export const DUELISTS: EType[] = ['herald', 'rival', 'seraph'];
export const isDuelist = (t: EType) => DUELISTS.includes(t);
