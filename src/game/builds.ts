// Saved characters: a gun, a blade, a job (with the way it has taken), a skin and the list for automatic
// upgrades, kept under one name and put on together.
import { ADVANCES, type Path } from './advance';
import { AUTO_PRESETS, type AutoUp } from './auto';
import { AWAKEN_LV, gunAt, levelMul, swordAt } from './awaken';
import { RARITY_ORDER, gunById, jobById, swordById } from './data';
import { hasPath, persist, save } from './save';

export interface Build {
  name: string;
  gun: string;
  sword: string;
  job: string;
  /** the way the job had taken; 0: none yet, so whichever it has by now */
  path: 0 | Path;
  skin: string;
  auto: AutoUp;
}
export const BUILD_MAX = 12;
export const NAME_MAX = 10;

const copyAuto = (a: AutoUp): AutoUp => ({ on: a.on, list: [...a.list], rest: a.rest });
export const copyBuild = (b: Build): Build => ({ ...b, auto: copyAuto(b.auto) });

/** what is worn right now, as a character */
export function wornBuild(name = ''): Build {
  const { gun, sword, job, skin } = save.eq;
  return { name, gun, sword, job, path: save.adv[job]?.on ?? 0, skin, auto: copyAuto(save.auto) };
}

/** a name nobody has yet */
export function freeName(base = '캐릭터') {
  const used = new Set(save.builds.map((b) => b.name));
  if (base !== '캐릭터' && !used.has(base)) return base;
  let n = base === '캐릭터' ? 1 : 2;
  while (used.has(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}

/** the way the job is shown and used as */
export const pathOf = (b: Build): 0 | Path => (b.path && hasPath(b.job, b.path) ? b.path : save.adv[b.job]?.on ?? 0);

const autoKey = (a: AutoUp) => (a.on ? `${a.rest}:${a.list.join()}` : 'off');
export const sameBuild = (a: Build, b: Build) => a.gun === b.gun && a.sword === b.sword && a.job === b.job && a.skin === b.skin && pathOf(a) === pathOf(b) && autoKey(a.auto) === autoKey(b.auto);
/** the saved character being worn, if what is worn is exactly one of them */
export const activeBuild = () => {
  const now = wornBuild();
  return save.builds.find((b) => sameBuild(b, now));
};

/** parts of it this player no longer has (after a reset, or progress taken from another device) */
export function missing(b: Build): ('gun' | 'sword' | 'job' | 'skin')[] {
  const out: ('gun' | 'sword' | 'job' | 'skin')[] = [];
  if (save.guns[b.gun] === undefined) out.push('gun');
  if (save.swords[b.sword] === undefined) out.push('sword');
  if (!save.jobs.includes(b.job)) out.push('job');
  if (!save.skins.includes(b.skin)) out.push('skin');
  return out;
}

/** put it on; what is missing stays as it was */
export function wear(b: Build) {
  const no = missing(b);
  for (const k of ['gun', 'sword', 'job', 'skin'] as const) if (!no.includes(k)) save.eq[k] = b[k];
  if (!no.includes('job') && b.path && hasPath(b.job, b.path)) save.adv[b.job].on = b.path;
  save.auto = copyAuto(b.auto);
  persist();
  return no;
}

// ---------------- suggestions ----------------
const best = <T>(list: T[], score: (t: T) => number) => list.reduce((p, q) => (score(q) > score(p) ? q : p));
/** damage a second against one big foe, measured in play: as bought, and awakened (its powers don't show in its figures) */
const POWER: Record<string, [number, number]> = {
  g_pistol: [21, 524], g_revolver: [29, 779], g_smg: [42, 388], g_shotgun: [80, 1024], g_sniper: [49, 456], g_minigun: [138, 780], g_railgun: [86, 738], g_derringer: [31, 807], g_lever: [26, 289], g_rifle: [53, 340], g_dbarrel: [141, 2463], g_laser: [46, 347], g_cannon: [78, 522], g_musket: [75, 521], g_launcher: [62, 926], g_mpistol: [33, 479], g_flare: [22, 621], g_nail: [51, 441], g_crossbow: [41, 456], g_harpoon: [62, 546], g_blunder: [76, 1737], g_tesla: [46, 756], g_drum: [154, 2396], g_dragon: [174, 946], g_nova: [63, 820], g_void: [130, 1289], g_slayer: [180, 612], g_leech: [166, 798], g_meteor: [143, 819], g_lord: [300, 1068], g_dusk: [839, 2025], g_rime: [268, 1053], g_origin: [354, 1077], g_hyeon: [666, 969], g_arcade: [272, 1061], g_heaven: [327, 1029], g_legacy: [256, 830], g_xmas: [290, 1045],
  s_dagger: [32, 679], s_longsword: [42, 487], s_rapier: [52, 688], s_katana: [57, 434], s_greatsword: [64, 462], s_scythe: [60, 526], s_saber: [33, 401], s_cleaver: [49, 413], s_katar: [48, 519], s_spear: [34, 386], s_nodachi: [41, 543], s_twinblade: [49, 492], s_whip: [33, 433], s_plasma: [94, 638], s_tanto: [36, 437], s_gladius: [48, 401], s_axe: [62, 477], s_halberd: [45, 446], s_hammer: [71, 486], s_flamberge: [67, 448], s_chainsword: [77, 681], s_glaive: [58, 554], s_void: [148, 862], s_star: [249, 995], s_mace: [204, 622], s_fang: [192, 641], s_thunder: [464, 912], s_lord: [350, 1025], s_dusk: [582, 1430], s_rime: [291, 1112], s_origin: [371, 1166], s_arcade: [385, 1267], s_heaven: [377, 1246], s_legacy: [330, 1150], s_xmas: [342, 1129],
};
const power = (id: string, lv: number) => {
  const [plain, awake] = POWER[id] ?? [40, 400];
  return lv >= AWAKEN_LV ? awake : plain * levelMul(lv);
};
// a gun that must be held against the foe's face is worth less than its best figure
const gunPower = (id: string) => power(id, save.guns[id]) * Math.min(1, Math.max(0.6, gunAt(gunById(id), save.guns[id]).range / 170));
const swordPower = (id: string) => power(id, save.swords[id]);
const JOB_ATTACK: Record<string, [number, number]> = { j_merc: [0, 1], j_hunter: [1, 0], j_ninja: [1, 0], j_berserker: [1, 0], j_alchemist: [1, 0], j_paladin: [1, 0], j_storm: [1, 0], j_necro: [0, 1], j_dragoon: [1, 0], j_chrono: [0, 1], j_blood: [0, 1], j_star: [0, 1], j_arcade: [1, 0], j_heaven: [1, 0], j_legacy: [1, 0], j_xmas: [1, 0] };
/** how well a job keeps its owner alive: plain, first way, second way */
const JOB_GUARD: Record<string, [number, number, number]> = { j_paladin: [7, 7.5, 10], j_blood: [8, 9, 8.5], j_necro: [4, 5, 6], j_berserker: [3, 3.5, 5], j_chrono: [5, 6, 5.5], j_hunter: [2, 2, 4], j_alchemist: [3, 3, 5], j_merc: [2.5, 2.5, 3], j_storm: [2.5, 2.5, 4], j_arcade: [5, 5.5, 7], j_heaven: [3.5, 4, 6], j_legacy: [5, 7, 5.5], j_xmas: [4.5, 6.5, 0] };

/** a character of one kind from what this player owns; the skin is left as it is */
export function suggest(kind: 'attack' | 'guard', from: Build): Build {
  const guns = Object.keys(save.guns), swords = Object.keys(save.swords);
  const ways = (id: string): (0 | Path)[] => {
    const own = ADVANCES[id] ? ([1, 2] as Path[]).filter((q) => hasPath(id, q)) : [];
    return own.length ? own : [0];
  };
  const jobs = save.jobs.flatMap((id) => ways(id).map((path) => ({ id, path })));
  const tier = (id: string) => RARITY_ORDER.indexOf(jobById(id).rarity);
  const b = copyBuild(from);
  if (kind === 'attack') {
    b.gun = best(guns, gunPower);
    b.sword = best(swords, swordPower);
    const j = best(jobs, (q) => tier(q.id) + (q.path ? 2.5 + 0.5 * (JOB_ATTACK[q.id]?.[q.path - 1] ?? 0) : 0));
    b.job = j.id;
    b.path = j.path;
    b.auto = { on: true, list: ['gd', 'ex', 'sd', 'fr', 'kd', 'cr', 'pc', 'kc', 'rc', 'sc', 'hp', 'rg'], rest: 'any' };
  } else {
    // drain and healing parries first, a wide parry window next; damage breaks the ties
    b.gun = best(guns, (id) => Math.sqrt(gunPower(id)) * (1 + 40 * (gunAt(gunById(id), save.guns[id]).drain ?? 0)));
    b.sword = best(swords, (id) => {
      const d = swordAt(swordById(id), save.swords[id]);
      return Math.cbrt(swordPower(id)) * (d.parry / 0.2) * (1 + 25 * (d.drain ?? 0)) * (1 + 0.08 * (d.mend ?? 0));
    });
    const j = best(jobs, (q) => (JOB_GUARD[q.id]?.[q.path] ?? 1) + tier(q.id) * 0.05);
    b.job = j.id;
    b.path = j.path;
    b.auto = { on: true, list: [...AUTO_PRESETS.find((p) => p.name === '생존 위주')!.list], rest: 'any' };
  }
  return b;
}
