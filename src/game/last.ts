import type { EType } from './enemies';

/** the boss a whole world ends with: it is born, changes twice and falls in scenes of its own (origin.ts, zero.ts) */
export const isLast = (t: EType | undefined): t is 'origin' | 'zero' => t === 'origin' || t === 'zero';
