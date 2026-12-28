// The heart under the reactor, last of World Apocalypse. It is heard long before it is seen: the hall goes dark, a pulse runs
// through the floor, what is left of the two that fell is drawn back in, and a cage comes up out of the pool with the heart in
// it. Broken once, its arteries weave it a body; broken twice, there is nothing left but the light. It dies as hearts do.
// The birth is staged in heartBirth.ts. This file holds the beats of those scenes; reactors.ts its blows, kardiaArt.ts its looks, meltdown.ts the staging.
import type { Enemy } from './enemies';
import { BIRTH, FALL, SHIFT } from './origin';
import type { Run } from './run';

export { BIRTH, FALL, SHIFT };
export const LONG: Record<number, number> = { [BIRTH]: 10.6, [SHIFT]: 3.6, [FALL]: 7.2 };
/** birth: a flat line starts to beat, nearer each time, and the clamps on the lid go; what is left of the two before it is
 *  dragged under; two hooks take the lid by its rim, lift it, and throw it into the picture; */
export const KNOCKS = [0.9, 2, 2.95, 3.7, 4.3, 4.8], REMAINS = 2.1, GRIPS = [5, 5.3], LIFTS = 5.55, BURST = 6.1, COVERS = 0.3;
/** they plant themselves on the edge and haul up what they belong to, three pulls, no light on it; then not a sound; the first beat
 *  in the open; the hooks come down */
export const RISES = 6.6, PLANTS = [6.62, 7.2, 7.5, 6.88], HAULS = [6.95, 7.3, 7.66], HUSH = 8.05, OPENS = 8.75, SLAMS = 9.45;
/** how deep it still hangs in the shaft */
export function depthAt(t: number) {
  let d = 116;
  for (const [i, T] of HAULS.entries()) { const f = Math.max(0, Math.min(1, (t - T) / 0.36)); d -= [34, 40, 42][i] * (1 - (1 - f) ** 3); }
  return t > HAULS[0] && t < HAULS[2] ? d + 2.4 * Math.sin((t - HAULS[0]) * 11) : d;
}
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
