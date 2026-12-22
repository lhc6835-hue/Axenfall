// Awakening: what a weapon at full enhancement can still become. It keeps its handling and gains a name, a
// look and a way of fighting nothing else has. A weapon's level simply goes one past the last enhancement.
import { ENHANCE_BONUS, ENHANCE_MAX, type GunDef, type Rarity, type SwordDef } from './data';

export const AWAKEN_LV = ENHANCE_MAX + 1;

export interface Awaken {
  name: string;
  /** the new power: its name and what it does */
  power: string;
  desc: string;
  /** the metal it turns into, dark to bright */
  ramp: [number, number, number, number];
  /** the light it gives off */
  c: number;
}
type G = Awaken & { gun: Partial<GunDef> };
type S = Awaken & { sword: Partial<SwordDef> };

const BOSS = 1.4;

export const AWAKEN_GUNS: Record<string, G> = {
  g_pistol: {
    name: '태엽 장인의 권총', power: '튕기는 톱니', desc: '탄환 대신 톱니를 쏜다. 적을 뚫고 화면 끝에서 세 번 튕겨 돌아온다.',
    ramp: [0x3a1e14, 0xa85a2c, 0xf0a050, 0xffe6b4], c: 0xffa648, gun: { dmg: 24, rate: 3.6, mag: 16, tracer: 0xffb860, boss: BOSS },
  },
  g_revolver: {
    name: '석양의 무법자', power: '하이 눈', desc: '마지막 한 발은 보이는 적 여섯을 겨눈 뒤 한꺼번에 꿰뚫는다. 혼자 남은 적은 여섯 발을 다 맞는다.',
    ramp: [0x2c1018, 0x9a2c24, 0xf0703a, 0xffe0a0], c: 0xff7a3a, gun: { dmg: 52, rate: 2.4, reload: 1.05, tracer: 0xff9a4a, boss: BOSS },
  },
  g_derringer: {
    name: '도박사의 두 발', power: '운명의 카드', desc: '쏠 때마다 카드를 뽑는다. 스페이드는 관통, 다이아는 폭발, 클로버는 세 갈래, 하트는 체력 회복.',
    ramp: [0x1c1a30, 0x5a5490, 0xd8d4f0, 0xffffff], c: 0xff5a78, gun: { dmg: 64, rate: 4, reload: 0.55, tracer: 0xffe0ea, boss: BOSS },
  },
  g_smg: {
    name: '여왕벌', power: '벌떼', desc: '다섯 발을 맞힐 때마다 벌이 깨어난다. 벌은 알아서 적을 쫓아가 네 번 쏜다.',
    ramp: [0x2a1c08, 0x7a5410, 0xf4bc2c, 0xfff2a8], c: 0xffc83a, gun: { dmg: 13, mag: 42, tracer: 0xffd860, boss: BOSS },
  },
  g_lever: {
    name: '마하 카빈', power: '음속탄', desc: '총알이 소리보다 빠르다. 지나간 길 양옆으로 충격파가 퍼져 스치기만 해도 다친다.',
    ramp: [0x10222e, 0x2c6a86, 0x7ad0ea, 0xf0fcff], c: 0x8ae4ff, gun: { dmg: 68, rate: 1.8, pierce: 4, tracer: 0xc8f4ff, boss: BOSS },
  },
  g_rifle: {
    name: '삼각 봉쇄소총', power: '삼각 봉쇄', desc: '세 발이 한 번에 삼각형의 꼭짓점이 된다. 삼각형이 닫히며 안에 있는 적을 끌어모아 벤다.',
    ramp: [0x0c2820, 0x1e7a5c, 0x5ae4a8, 0xe0fff0], c: 0x5affb4, gun: { dmg: 17, mag: 36, tracer: 0x9affd0, boss: BOSS },
  },
  g_mpistol: {
    name: '쌍둥이 기관권총', power: '도플갱어', desc: '총이 하나 더 떠오른다. 내가 쏠 때마다 다른 적을 노려 같이 쏘고, 보스가 있으면 둘이 함께 노린다.',
    ramp: [0x141430, 0x44409a, 0x9a8cff, 0xf0ecff], c: 0xa090ff, gun: { dmg: 18, rate: 9.5, mag: 32, tracer: 0xc8c0ff, boss: BOSS },
  },
  g_flare: {
    name: '공습 신호탄', power: '융단 폭격', desc: '신호탄이 터진 자리로 폭격기가 지나가며 폭탄 다섯 발을 떨어뜨린다.',
    ramp: [0x301010, 0xa82a1a, 0xff7038, 0xffe08a], c: 0xff5a3a, gun: { dmg: 80, rate: 1.5, splash: 30, tracer: 0xff6a3a, boss: BOSS },
  },
};

export const AWAKEN_SWORDS: Record<string, S> = {
  s_dagger: {
    name: '녹슬지 않는 단검', power: '단검 세례', desc: '벨 때마다 등 뒤에 단검 네 자루가 떠올라 차례로 날아가 꽂힌다.',
    ramp: [0x10302c, 0x3a8a7a, 0xa8f0dc, 0xffffff], c: 0x7af0d0, sword: { dmg: 40, reach: 24, parry: 0.18, color: 0xa8f0dc, boss: BOSS },
  },
  s_longsword: {
    name: '왕의 롱소드', power: '하늘의 검', desc: '벨 때마다 하늘에서 검이 떨어져 꽂힌다. 마지막 찌르기에는 거대한 검이 떨어진다.',
    ramp: [0x1a2048, 0x4a5cb0, 0xb8c8ff, 0xffffff], c: 0x9ab4ff, sword: { dmg: 46, reach: 30, parry: 0.2, color: 0xc8d4ff, boss: BOSS },
  },
  s_saber: {
    name: '기병대장의 세이버', power: '기마 돌격', desc: '벤 방향으로 창날 세 개가 나란히 돌격하며 적을 밀어낸다.',
    ramp: [0x101c3c, 0x2a58b0, 0x6ab0ff, 0xf0f8ff], c: 0x5aa4ff, sword: { dmg: 42, reach: 28, parry: 0.19, color: 0x8ac4ff, boss: BOSS },
  },
  s_cleaver: {
    name: '도살자의 클리버', power: '토막', desc: '가까운 적에게 자르는 선을 긋고 큰 칼로 내리친다. 체력이 4분의 1도 안 남은 적은 바로 쓰러진다.',
    ramp: [0x240a10, 0x7a1a26, 0xd85a5a, 0xffe0d8], c: 0xff4a52, sword: { dmg: 52, reach: 23, parry: 0.17, color: 0xffa8a0, boss: BOSS },
  },
  s_tanto: {
    name: '그림자 탄토', power: '그림자 찌르기', desc: '벨 때마다 그림자 분신 둘이 적의 등 뒤에 나타나 꿰뚫고 지나간다.',
    ramp: [0x120818, 0x4a1e6a, 0xa85ae0, 0xf4e0ff], c: 0xb45aff, sword: { dmg: 36, reach: 25, parry: 0.19, color: 0xd0a0ff, boss: BOSS },
  },
  s_gladius: {
    name: '백인대장의 검', power: '방패벽', desc: '벤 자리에 방패 다섯 장이 솟아 적을 밀치고, 서 있는 동안 날아오는 탄환을 튕겨 낸다.',
    ramp: [0x381408, 0x9a3a1c, 0xe8b04a, 0xfff0c0], c: 0xffb84a, sword: { dmg: 44, reach: 27, parry: 0.2, color: 0xffe0a0, boss: BOSS },
  },
  s_rapier: {
    name: '장미의 레이피어', power: '장미꽃', desc: '찌른 자리에 장미가 피어나 꽃잎이 소용돌이치며 여러 번 벤다.',
    ramp: [0x300a1e, 0x9a1e50, 0xff7aa4, 0xffeaf2], c: 0xff5a90, sword: { dmg: 36, reach: 41, parry: 0.27, color: 0xffc0d4, boss: BOSS },
  },
  s_katar: {
    name: '맹수의 카타르', power: '할퀴기', desc: '찌를 때마다 앞쪽의 공간이 거대한 발톱 세 줄로 찢어진다.',
    ramp: [0x281408, 0x8a4a14, 0xf0a03a, 0xfff0c8], c: 0xff9a2a, sword: { dmg: 20, reach: 26, parry: 0.23, color: 0xffd08a, boss: BOSS },
  },
  s_spear: {
    name: '꿰뚫는 용창', power: '투창', desc: '찌르기와 함께 빛의 창이 날아가 줄지어 선 적을 모두 꿰뚫고, 되돌아오며 한 번 더 꿰뚫는다.',
    ramp: [0x0a2a1a, 0x1e7a44, 0x7af08a, 0xf0ffe8], c: 0x6aff8a, sword: { dmg: 46, reach: 52, parry: 0.23, color: 0xb0ffc0, boss: BOSS },
  },
  s_axe: {
    name: '돌아오는 도끼', power: '회귀', desc: '내리찍을 때마다 도끼의 혼이 빙글빙글 날아갔다가 휘어져 손으로 돌아온다.',
    ramp: [0x141c2c, 0x44607a, 0xa8d0e0, 0xffffff], c: 0x8ad0f0, sword: { dmg: 72, reach: 26, parry: 0.18, color: 0xc0e8f8, boss: BOSS },
  },
};

export const awakenOf = (id: string): (Awaken & { gun?: Partial<GunDef>; sword?: Partial<SwordDef> }) | undefined => AWAKEN_GUNS[id] ?? AWAKEN_SWORDS[id];
export const AWAKEN_COUNT = Object.keys(AWAKEN_GUNS).length + Object.keys(AWAKEN_SWORDS).length;

/** the weapon as it is at this level: awakened ones are a different weapon in the same hand */
export function gunAt(def: GunDef, lvl: number): GunDef {
  const a = lvl >= AWAKEN_LV && !def.awake ? AWAKEN_GUNS[def.id] : undefined;
  return a ? { ...def, ...a.gun, name: a.name, desc: a.desc, awake: a } : def;
}
export function swordAt(def: SwordDef, lvl: number): SwordDef {
  const a = lvl >= AWAKEN_LV && !def.awake ? AWAKEN_SWORDS[def.id] : undefined;
  return a ? { ...def, ...a.sword, name: a.name, desc: a.desc, awake: a } : def;
}
/** damage multiplier of a level; awakening changes the weapon itself, not this */
export const levelMul = (lvl: number) => 1 + Math.min(lvl, ENHANCE_MAX) * ENHANCE_BONUS;

const COST: Partial<Record<Rarity, number>> = { common: 9000, uncommon: 12000 };
export const awakenCost = (r: Rarity) => COST[r] ?? 20000;
