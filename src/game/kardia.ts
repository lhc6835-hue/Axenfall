// The heart under the reactor, last of World Apocalypse. It is heard long before it is seen: the hall goes dark, a pulse runs
// through the floor, what is left of the two that fell is drawn back in, and a cage comes up out of the pool with the heart in
// it. Broken once, its arteries weave it a body; broken twice, there is nothing left but the light. It dies as hearts do.
// This file holds the beats of those scenes; reactors.ts its blows, kardiaArt.ts its looks, meltdown.ts the staging.
import type { Enemy } from './enemies';
import { BIRTH, FALL, SHIFT } from './origin';
import type { Run } from './run';

export { BIRTH, FALL, SHIFT };
export const LONG: Record<number, number> = { [BIRTH]: 7.6, [SHIFT]: 3.6, [FALL]: 7.2 };
/** birth: beats, nearer each time; the remains fly in; the floor bursts; it comes up; the first beat in the open */
export const KNOCKS = [0.35, 1.45, 2.4, 3.2, 3.85, 4.4], REMAINS = 1.6, BURST = 4.4, RISES = 4.6, OPENS = 5.9;
/** shift: it cracks; it gathers; it stands */
export const CRACK = 0, WEAVE = 0.8, STANDS = 2.15;
/** fall: the last beats, each later than the one before; then none; it opens; the pool goes blue again */
export const LASTS = [0.7, 1.55, 2.7, 4.1], FLAT = 4.6, LIGHT = 5.1, GONE = 6, DAWN = 5.2;

export const HUES = [0xff5a6a, 0xff7a5a, 0x8ae8ff];
const RADIUS = [24, 27, 26];
export const girth = (phase: number) => RADIUS[phase];

/** the scenes come before everything else; true while one is playing */
export function kardiaScene(e: Enemy, run: Run) {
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
