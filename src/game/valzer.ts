// The demon lord. He sits, rises and draws his sword; twice he is brought down and gets up the greater for it; and he
// ends on his knees behind his own blade, when the morning comes in through the rose window. This file holds the beats of
// those scenes; keep.ts the games he plays, keepArt.ts what he looks like, castle.ts how all of it is staged.
import type { Enemy } from './enemies';
import { BIRTH, FALL, SHIFT } from './origin';
import type { Run } from './run';

export { BIRTH, FALL, SHIFT };
export const LONG: Record<number, number> = { [BIRTH]: 7.6, [SHIFT]: 3.4, [FALL]: 6.6 };
/** birth: candles, two by two; the rose window; he stands; the blade is called; it burns; it comes down */
export const CANDLES = [0.4, 0.75, 1.1, 1.45], ROSE = 2.1, STANDS = 2.9, CALLS = 3.9, BURNS = 4.6, SWINGS = 5.6, OPENS = 5.85;
/** shift: on one knee, the dark comes in to him, he rises */
export const KNEEL = 0.35, GATHER = 0.9, RISES = 1.9;
/** fall: he plants the blade, light breaks out of him, he goes up in embers, the sun, the blade falls */
export const PLANT = 0.9, CRACKS = [1.6, 2.1, 2.5, 2.8], EMBERS = 3.1, GONE = 4.9, SUN = 4.2, TOPPLE = 5.6;

export const HUES = [0xff5a7a, 0xff7a3a, 0xc060ff];
const RADIUS = [22, 24, 28];
export const girth = (phase: number) => RADIUS[phase];

/** the scenes come before everything else; true while one is playing */
export function valzerScene(e: Enemy, run: Run) {
  const sc = e.scene();
  if (sc) {
    if (e.t < LONG[sc]) return true;
    if (sc === FALL) { run.bossFell(e); return true; }
    e.state = 'chase';
    e.t = 0;
    e.pattern = 0;
    e.chain = 0;
    e.cd = sc === BIRTH ? 0.7 : 0.4;
    return false;
  }
  if (e.hp > e.least() + 0.01) return false;
  if (e.phase < 2) { e.phase++; e.pattern = SHIFT; } else e.pattern = FALL;
  e.r = girth(e.phase);
  e.state = 'recover';
  e.sub = LONG[e.pattern];
  e.t = e.stun = e.z = e.kx = e.ky = 0;
  e.marks = [];
  run.clearSky();
  return true;
}
