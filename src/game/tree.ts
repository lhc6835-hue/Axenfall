// The skill tree: permanent growth bought with gold. Four branches of five skills; each opens once enough has been
// put into what it grows out of. What it gives is folded into a run's mods at the start, solo and in co-op alike.
import type { Mods } from './data';

export type Branch = 'body' | 'gun' | 'sword' | 'job';
/** place in the branch: root, left, right, crown, top */
export type Spot = 0 | 1 | 2 | 3 | 4;
export interface TreeNode {
  id: string;
  branch: Branch;
  spot: Spot;
  icon: string;
  name: string;
  max: number;
  /** price of the first level; every further level costs this much more */
  cost: number;
  /** what it does at a level */
  text: (lv: number) => string;
  apply: (m: Mods, lv: number) => void;
}

const COST = [150, 300, 300, 600, 12000];
const pct = (v: number) => `${Math.round(v * 100)}%`;
const node = (branch: Branch, spot: Spot, id: string, icon: string, name: string, max: number, text: TreeNode['text'], apply: TreeNode['apply']): TreeNode => ({ id, branch, spot, icon, name, max, cost: COST[spot], text, apply });

export const BRANCHES: { id: Branch; name: string }[] = [{ id: 'body', name: '몸' }, { id: 'gun', name: '총' }, { id: 'sword', name: '검' }, { id: 'job', name: '스킬·성장' }];

export const TREE: TreeNode[] = [
  node('body', 0, 't_hp', 'heart', '체력', 10, (l) => `최대 체력 +${6 * l}`, (m, l) => (m.maxHp += 6 * l)),
  node('body', 1, 't_rg', 't_regen', '재생', 6, (l) => `초당 체력 +${(0.15 * l).toFixed(2)} 회복`, (m, l) => (m.regen += 0.15 * l)),
  node('body', 2, 't_gd', 't_guard', '방어', 5, (l) => `받는 피해 -${pct(0.02 * l)}`, (m, l) => (m.armor += 0.02 * l)),
  node('body', 3, 't_mv', 't_speed', '이동 속도', 5, (l) => `이동 속도 +${pct(0.02 * l)}`, (m, l) => (m.speed += 0.02 * l)),
  node('body', 4, 't_grit', 't_grit', '불굴', 1, () => '한 판에 한 번, 쓰러질 피해를 버티고 체력 30%로 일어섭니다', (m) => (m.grit = 1)),
  node('gun', 0, 't_gun', 'gun', '총 피해', 10, (l) => `총 피해 +${pct(0.02 * l)}`, (m, l) => (m.gunDmg += 0.02 * l)),
  node('gun', 1, 't_fr', 't_rate', '연사', 5, (l) => `연사 속도 +${pct(0.02 * l)}`, (m, l) => (m.fireRate += 0.02 * l)),
  node('gun', 2, 't_rl', 't_reload', '장전', 5, (l) => `재장전 속도 +${pct(0.04 * l)}`, (m, l) => (m.reloadSpd += 0.04 * l)),
  node('gun', 3, 't_cr', 't_crit', '치명타', 5, (l) => `총 치명타 확률 +${pct(0.02 * l)}`, (m, l) => (m.crit += 0.02 * l)),
  node('gun', 4, 't_pc', 't_pierce', '꿰뚫기', 1, () => '모든 총알이 적을 하나 더 꿰뚫습니다', (m) => (m.pierce += 1)),
  node('sword', 0, 't_sd', 'sword', '검 피해', 10, (l) => `검 피해 +${pct(0.02 * l)}`, (m, l) => (m.swordDmg += 0.02 * l)),
  node('sword', 1, 't_sc', 't_clock', '검 속도', 5, (l) => `검 쿨타임 -${pct(0.02 * l)}`, (m, l) => (m.swordCd -= 0.02 * l)),
  node('sword', 2, 't_sr', 't_reach', '사거리', 5, (l) => `검 사거리 +${pct(0.02 * l)}`, (m, l) => (m.reach += 0.02 * l)),
  node('sword', 3, 't_pw', 't_parry', '패리 시간', 5, (l) => `패리 판정 시간 +${(0.006 * l).toFixed(3)}초`, (m, l) => (m.parryWin += 0.006 * l)),
  node('sword', 4, 't_balm', 't_star', '완벽한 숨', 1, () => 'PERFECT로 패리하면 체력을 4 회복합니다', (m) => (m.balm = 4)),
  node('job', 0, 't_kd', 't_spark', '스킬 피해', 10, (l) => `직업 스킬 피해 +${pct(0.02 * l)}`, (m, l) => (m.skillDmg += 0.02 * l)),
  node('job', 1, 't_kc', 't_glass', '쿨타임', 5, (l) => `직업 스킬 쿨타임 -${pct(0.02 * l)}`, (m, l) => (m.skillCd -= 0.02 * l)),
  node('job', 2, 't_gm', 't_coins', '골드', 5, (l) => `줍는 골드 +${pct(0.04 * l)}`, (m, l) => (m.goldMul += 0.04 * l)),
  node('job', 3, 't_dc', 't_dash', '대시', 5, (l) => `대시 쿨타임 -${pct(0.03 * l)}`, (m, l) => (m.dashCd -= 0.03 * l)),
  node('job', 4, 't_head', 't_flag', '먼저 한 걸음', 1, () => '전투를 시작하자마자 업그레이드를 하나 고릅니다', (m) => (m.head = 1)),
];

export type Grown = Record<string, number>;
/** the level of a skill, whatever a save may hold */
export const levelIn = (t: Grown | undefined, n: TreeNode) => Math.max(0, Math.min(n.max, Math.floor(t?.[n.id] ?? 0) || 0));

/** why a skill can't be learned yet, or '' */
export function lockOf(t: Grown | undefined, n: TreeNode): string {
  const at = (s: Spot) => TREE.find((o) => o.branch === n.branch && o.spot === s)!;
  if (n.spot === 1 || n.spot === 2) return levelIn(t, at(0)) >= 3 ? '' : `${at(0).name} 3단계부터`;
  if (n.spot === 3) return levelIn(t, at(1)) + levelIn(t, at(2)) >= 5 ? '' : `${at(1).name}·${at(2).name} 합쳐서 5단계부터`;
  if (n.spot === 4) return levelIn(t, at(3)) >= at(3).max ? '' : `${at(3).name} ${at(3).max}단계부터`;
  return '';
}

/** price of the next level */
export const treeCost = (n: TreeNode, lv: number) => n.cost * (lv + 1);
/** all the gold that has gone into the tree */
export const treeSpent = (t: Grown | undefined) => TREE.reduce((sum, n) => sum + (n.cost * levelIn(t, n) * (levelIn(t, n) + 1)) / 2, 0);

export function growInto(t: Grown | undefined, m: Mods) {
  for (const n of TREE) {
    const l = levelIn(t, n);
    if (l) n.apply(m, l);
  }
}
