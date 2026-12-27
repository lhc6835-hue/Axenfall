// Boss practice, for the makers' own account: a run that opens moments before one boss, grown as a player would be by
// then. Nothing of it is kept: no gold, no records, no mastery.
import { autoPick, AUTO_PRESETS } from './auto';
import type { Run } from './run';
import { save } from './save';
import type { WorldDef } from './worlds';

export interface DrillPlan {
  /** the stage by its play code, and which of its bosses */
  world: number;
  boss: number;
  /** blows are felt but take nothing */
  safe: boolean;
  /** no lesser foes beside the ones the boss calls */
  alone: boolean;
  /** it arrives with half of its health gone */
  half: boolean;
  /** start with the upgrades of that hour */
  grown: boolean;
}
export interface Drill extends DrillPlan {
  /** health lost, and when the boss appeared (-1: not yet) */
  lost: number;
  since: number;
}

/** the level a run usually stands at by then */
export const levelAt = (t: number) => Math.max(1, Math.round(LEVELS.reduce((lv, [at, v], i) => {
  const [a0, v0] = LEVELS[i - 1] ?? [0, 1];
  return t >= at ? v : t > a0 ? v0 + ((v - v0) * (t - a0)) / (at - a0) : lv;
}, 1)));
const LEVELS: [number, number][] = [[120, 11], [240, 21], [360, 28], [480, 35]];

/** the clock is put forward to just before the boss, with those before it already down */
export function startDrill(run: Run, plan: DrillPlan) {
  const W: WorldDef = run.world, B = W.bosses[plan.boss];
  run.drill = { ...plan, lost: 0, since: -1 };
  run.time = B.at - 2.5;
  run.bossDone = W.bosses.map((_, i) => i < plan.boss);
  (run.halls ?? run.climb)?.jump(plan.boss, 2.5);
  run.swarms = plan.alone ? [] : W.swarms.filter((t) => t > run.time);
  if (!plan.grown) return;
  run.level = levelAt(B.at);
  const list = save.auto.list.length ? save.auto.list : AUTO_PRESETS[0].list;
  for (let i = 1; i < run.level; i++) {
    const u = autoPick(run.rollUpgrades(), { on: true, list, rest: 'any' });
    if (!u) break;
    run.pending++;
    run.applyUpgrade(u);
  }
  run.player.hp = run.mods.maxHp;
}
