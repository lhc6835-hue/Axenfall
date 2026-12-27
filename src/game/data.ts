import type { Awaken } from './awaken';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'transcendent' | 'relic' | 'limited' | 'admin';

export const RARITY: Record<Rarity, { name: string; color: string; weight: number; stock: [number, number] }> = {
  common: { name: '일반', color: '#c9cbd6', weight: 51, stock: [2, 3] },
  uncommon: { name: '고급', color: '#5fdc84', weight: 27, stock: [1, 2] },
  rare: { name: '희귀', color: '#4aa8ff', weight: 13, stock: [1, 2] },
  epic: { name: '영웅', color: '#b672ff', weight: 6, stock: [1, 1] },
  legendary: { name: '전설', color: '#ffb32e', weight: 2, stock: [1, 1] },
  mythic: { name: '신화', color: '#ff4a5e', weight: 0.75, stock: [1, 1] },
  transcendent: { name: '초월', color: '#7af6ff', weight: 0.25, stock: [1, 1] },
  // never sold: only the kings of the last world leave these behind
  relic: { name: '유물', color: '#ffe9b0', weight: 0, stock: [1, 1] },
  // the prizes of an event, won in its own world while it lasts
  limited: { name: '한정', color: '#ff8f8f', weight: 0, stock: [1, 1] },
  // handed out by name only (GIFTS in net/cloud.ts)
  admin: { name: '어드민', color: '#ffffff', weight: 0, stock: [1, 1] },
};
export const RARITY_ORDER: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'transcendent', 'relic', 'limited', 'admin'];
/** never on a shelf: relics are won, admin pieces are given */
export const UNSOLD = (r: Rarity) => r === 'relic' || r === 'limited' || r === 'admin';

/** what weapons made for the last world bring to it */
export interface Edge {
  /** damage multiplier against bosses */
  boss?: number;
  /** share of the damage dealt that comes back as health (the run caps it per second) */
  drain?: number;
  /** a relic: which king of the last world leaves it behind (0..3) */
  king?: number;
  /** a relic won by clearing one stage outright: that stage's play code */
  stage?: number;
  /** set on the awakened form of a weapon (awaken.ts) */
  awake?: Awaken;
  /** once the last world is open, the shop always has one of these in stock */
  supply?: boolean;
}

// ---------------- guns ----------------
export type GunKind =
  | 'pistol' | 'revolver' | 'smg' | 'shotgun' | 'sniper' | 'minigun' | 'railgun'
  | 'derringer' | 'lever' | 'rifle' | 'laser' | 'dbarrel' | 'cannon' | 'musket' | 'launcher';
/** how a gun looks: its own art, while `kind` picks the handling, reload and sound it shares */
export type GunLook =
  | GunKind
  | 'mpistol' | 'flare' | 'nailgun' | 'crossbow' | 'harpoon' | 'blunder' | 'tesla' | 'drum' | 'dragon' | 'nova' | 'void'
  | 'slayer' | 'leech' | 'meteor' | 'lord' | 'dusk' | 'rime' | 'origin' | 'hyeon' | 'gift' | 'arcade' | 'shard' | 'tome';

export interface GunDef extends Edge {
  id: string;
  kind: GunKind;
  look?: GunLook;
  /** hits arc on to nearby enemies (chain lightning, rebounding rounds) */
  bounce?: number;
  name: string;
  rarity: Rarity;
  price: number;
  desc: string;
  hold: string;
  dmg: number;
  /** shots per second */
  rate: number;
  mag: number;
  reload: number;
  range: number;
  spread: number;
  pellets: number;
  pierce: number;
  crit: number;
  knock: number;
  /** hit-stop on kill */
  stop: number;
  shake: number;
  tracer: number;
  starter?: boolean;
  /** rounds per trigger pull */
  burst?: number;
  /** explosion radius at the impact point */
  splash?: number;
  /** no magazine: overheats and vents instead */
  heat?: boolean;
}

export const GUNS: GunDef[] = [
  {
    id: 'g_pistol', kind: 'pistol', name: '정비공 권총', rarity: 'common', price: 0, starter: true,
    desc: '손에 익은 반자동 권총. 빈 탄창을 털어내고 슬라이드를 당겨 장전합니다.', hold: '한 손 · 슬라이드 장전',
    dmg: 8, rate: 3.2, mag: 12, reload: 1.05, range: 170, spread: 0.05, pellets: 1, pierce: 0, crit: 0.08, knock: 40, stop: 0.012, shake: 1.2, tracer: 0xffe9a8,
  },
  {
    id: 'g_revolver', kind: 'revolver', name: '황야의 리볼버', rarity: 'common', price: 380,
    desc: '여섯 발들이 리볼버. 실린더를 비우고 총을 두 바퀴 돌려 장전합니다. 치명타 확률이 높습니다.', hold: '한 손 · 총 돌리기 장전',
    dmg: 17, rate: 2.1, mag: 6, reload: 1.25, range: 195, spread: 0.02, pellets: 1, pierce: 1, crit: 0.2, knock: 70, stop: 0.03, shake: 2.2, tracer: 0xffd27a,
  },
  {
    id: 'g_smg', kind: 'smg', name: '벌집 SMG', rarity: 'uncommon', price: 1250,
    desc: '탄을 비처럼 흩뿌리는 기관단총. 옆으로 눕혀 긴 탄창을 교체합니다.', hold: '한 손 · 옆으로 눕혀 사격',
    dmg: 5.5, rate: 11, mag: 34, reload: 1.45, range: 150, spread: 0.16, pellets: 1, pierce: 0, crit: 0.05, knock: 22, stop: 0.008, shake: 0.7, tracer: 0xfff3c4,
  },
  {
    id: 'g_shotgun', kind: 'shotgun', name: '펌프 액션 샷건', rarity: 'rare', price: 3300,
    desc: '산탄 7발. 사격마다 펌프를 당기고, 장전은 한 발씩 밀어 넣습니다.', hold: '두 손 · 펌프 액션',
    dmg: 11.5, rate: 1.35, mag: 6, reload: 0.32, range: 120, spread: 0.36, pellets: 7, pierce: 1, crit: 0.06, knock: 140, stop: 0.04, shake: 4, tracer: 0xffc070,
  },
  {
    id: 'g_sniper', kind: 'sniper', name: '볼트액션 롱보어', rarity: 'epic', price: 7800,
    desc: '일직선의 적을 꿰뚫습니다. 사격마다 노리쇠를 젖혀 탄피를 배출합니다.', hold: '두 손 · 개머리판 견착',
    dmg: 62, rate: 0.95, mag: 5, reload: 2.0, range: 340, spread: 0, pellets: 1, pierce: 5, crit: 0.35, knock: 160, stop: 0.06, shake: 5, tracer: 0xffffff,
  },
  {
    id: 'g_minigun', kind: 'minigun', name: '회전포 MG-6', rarity: 'legendary', price: 17500,
    desc: '총열이 회전할수록 연사가 빨라집니다. 쏘는 동안에는 걸음이 느려집니다.', hold: '허리 견착 · 두 손잡이',
    dmg: 8.5, rate: 24, mag: 180, reload: 2.8, range: 175, spread: 0.18, pellets: 1, pierce: 0, crit: 0.06, knock: 26, stop: 0.006, shake: 0.9, tracer: 0xffe18a,
  },
  {
    id: 'g_railgun', kind: 'railgun', name: '아크 레일건', rarity: 'legendary', price: 26000,
    desc: '충전 후 모든 것을 관통하는 전자기 빔. 장전 시 배터리를 뽑아 열을 배출합니다.', hold: '두 손 · 충전 사격',
    dmg: 150, rate: 0.75, mag: 4, reload: 2.3, range: 420, spread: 0, pellets: 1, pierce: 999, crit: 0.2, knock: 220, stop: 0.08, shake: 7, tracer: 0x8ff3ff,
  },
  {
    id: 'g_derringer', kind: 'derringer', name: '포켓 데린저', rarity: 'common', price: 260,
    desc: '손바닥만 한 2연발. 총신을 젖혀 올리고 엄지로 두 발을 밀어 넣습니다.', hold: '한 손 · 손바닥에 숨기기',
    dmg: 15, rate: 3.6, mag: 2, reload: 0.7, range: 120, spread: 0.06, pellets: 1, pierce: 0, crit: 0.28, knock: 50, stop: 0.02, shake: 1.4, tracer: 0xffe0b0,
  },
  {
    id: 'g_lever', kind: 'lever', name: '레버액션 카빈', rarity: 'uncommon', price: 1400,
    desc: '사격마다 총을 한 바퀴 돌려 레버를 당깁니다. 장전은 옆구리로 한 발씩 합니다.', hold: '한 손 · 스핀콕',
    dmg: 24, rate: 1.6, mag: 8, reload: 0.26, range: 220, spread: 0.02, pellets: 1, pierce: 1, crit: 0.15, knock: 90, stop: 0.03, shake: 2.4, tracer: 0xffd890,
  },
  {
    id: 'g_rifle', kind: 'rifle', name: '3점사 소총', rarity: 'uncommon', price: 1650,
    desc: '방아쇠 한 번에 세 발. 탄창 교체 후 바닥을 쳐서 고정합니다.', hold: '두 손 · 견착 점사',
    dmg: 9.5, rate: 2.3, mag: 30, reload: 1.55, range: 210, spread: 0.05, pellets: 1, pierce: 0, crit: 0.08, knock: 35, stop: 0.012, shake: 1.2, tracer: 0xfff0b8, burst: 3,
  },
  {
    id: 'g_dbarrel', kind: 'dbarrel', name: '소드오프 쌍발', rarity: 'rare', price: 3100,
    desc: '짧게 자른 쌍발 산탄총. 총신을 꺾어 탄피를 튕겨내고 손목으로 닫습니다.', hold: '한 손 · 중절식',
    dmg: 13, rate: 2.2, mag: 2, reload: 0.95, range: 95, spread: 0.42, pellets: 8, pierce: 1, crit: 0.05, knock: 200, stop: 0.045, shake: 4.5, tracer: 0xffb860,
  },
  {
    id: 'g_laser', kind: 'laser', name: '광자 블래스터', rarity: 'rare', price: 3700,
    desc: '탄창이 없습니다. 연사하면 과열되어 냉각판을 열고 증기를 배출합니다.', hold: '한 손 · 과열 냉각',
    dmg: 9, rate: 7, mag: 24, reload: 1.3, range: 200, spread: 0.04, pellets: 1, pierce: 1, crit: 0.1, knock: 30, stop: 0.01, shake: 0.8, tracer: 0xff6ad8, heat: true,
  },
  {
    id: 'g_cannon', kind: 'cannon', name: '핸드 캐논 .50', rarity: 'epic', price: 8200,
    desc: '대구경 권총. 사격마다 총구가 크게 튀어 오릅니다.', hold: '한 손 · 대구경',
    dmg: 78, rate: 1.1, mag: 7, reload: 1.4, range: 240, spread: 0.01, pellets: 1, pierce: 2, crit: 0.3, knock: 260, stop: 0.07, shake: 6, tracer: 0xffe8a0,
  },
  {
    id: 'g_musket', kind: 'musket', name: '플린트락 머스킷', rarity: 'epic', price: 7400,
    desc: '부싯돌이 튀고 한 박자 뒤에 발사됩니다. 꽂을대로 화약을 다져 장전합니다.', hold: '두 손 · 꽂을대 장전',
    dmg: 150, rate: 0.6, mag: 1, reload: 2.1, range: 300, spread: 0, pellets: 1, pierce: 3, crit: 0.25, knock: 300, stop: 0.09, shake: 7, tracer: 0xfff4d8,
  },
  {
    id: 'g_launcher', kind: 'launcher', name: '회전식 유탄발사기', rarity: 'legendary', price: 21500,
    desc: '착탄 지점에서 폭발합니다. 사격마다 드럼 탄창이 한 칸씩 회전합니다.', hold: '두 손 · 허리 견착',
    dmg: 105, rate: 1.15, mag: 6, reload: 0.34, range: 210, spread: 0.02, pellets: 1, pierce: 0, crit: 0.05, knock: 120, stop: 0.07, shake: 6, tracer: 0xffa040, splash: 38,
  },
  // ---- second armoury ----
  {
    id: 'g_mpistol', kind: 'pistol', look: 'mpistol', name: '기관권총 M9', rarity: 'uncommon', price: 1100,
    desc: '연사로 개조한 권총. 긴 탄창을 꽂고 가볍게 흩뿌립니다.', hold: '한 손 · 연사',
    dmg: 5, rate: 9, mag: 24, reload: 1.15, range: 150, spread: 0.12, pellets: 1, pierce: 0, crit: 0.06, knock: 20, stop: 0.008, shake: 0.7, tracer: 0xfff0c0,
  },
  {
    id: 'g_flare', kind: 'derringer', look: 'flare', name: '신호탄총', rarity: 'uncommon', price: 1500,
    desc: '굵은 신호탄 한 발. 맞은 자리가 불꽃과 함께 터집니다. 총신을 꺾어 장전합니다.', hold: '한 손 · 중절식',
    dmg: 32, rate: 1.3, mag: 1, reload: 0.75, range: 170, spread: 0.03, pellets: 1, pierce: 0, crit: 0.1, knock: 90, stop: 0.03, shake: 2.4, tracer: 0xff6a3a, splash: 24,
  },
  {
    id: 'g_nail', kind: 'smg', look: 'nailgun', name: '공업용 네일건', rarity: 'rare', price: 2900,
    desc: '쇠못을 연발로 박아 넣습니다. 못은 적 두 마리를 꿰뚫습니다.', hold: '한 손 · 못 띠 교체',
    dmg: 9, rate: 7, mag: 40, reload: 1.6, range: 160, spread: 0.08, pellets: 1, pierce: 2, crit: 0.08, knock: 40, stop: 0.012, shake: 1, tracer: 0xd8dce8,
  },
  {
    id: 'g_crossbow', kind: 'sniper', look: 'crossbow', name: '연발 석궁', rarity: 'rare', price: 3500,
    desc: '사격마다 시위를 당겨 겁니다. 화살은 적 세 마리를 관통합니다.', hold: '두 손 · 시위 장전',
    dmg: 44, rate: 1.15, mag: 4, reload: 1.7, range: 260, spread: 0, pellets: 1, pierce: 3, crit: 0.25, knock: 120, stop: 0.04, shake: 2.6, tracer: 0xe8d8b0,
  },
  {
    id: 'g_harpoon', kind: 'musket', look: 'harpoon', name: '포경 작살총', rarity: 'epic', price: 7600,
    desc: '거대한 작살을 쏩니다. 맞은 적은 멀리 날아갑니다. 작살을 총구에 밀어 넣어 장전합니다.', hold: '두 손 · 작살 장전',
    dmg: 125, rate: 0.7, mag: 1, reload: 1.9, range: 260, spread: 0, pellets: 1, pierce: 2, crit: 0.2, knock: 520, stop: 0.08, shake: 6, tracer: 0xd8c8a0,
  },
  {
    id: 'g_blunder', kind: 'musket', look: 'blunder', name: '나팔총', rarity: 'epic', price: 6800,
    desc: '나팔처럼 벌어진 총구로 쇳조각을 한 움큼 뿌립니다. 가까울수록 무섭습니다.', hold: '두 손 · 꽂을대 장전',
    dmg: 17, rate: 0.85, mag: 1, reload: 1.4, range: 105, spread: 0.7, pellets: 11, pierce: 1, crit: 0.05, knock: 220, stop: 0.06, shake: 6, tracer: 0xffc070,
  },
  {
    id: 'g_tesla', kind: 'laser', look: 'tesla', name: '테슬라 코일건', rarity: 'legendary', price: 18500,
    desc: '번개를 쏩니다. 맞은 적에게서 근처의 적 셋에게 연쇄로 튑니다. 과열되면 코일을 식힙니다.', hold: '한 손 · 연쇄 번개',
    dmg: 11, rate: 5, mag: 22, reload: 1.4, range: 180, spread: 0.03, pellets: 1, pierce: 0, crit: 0.08, knock: 30, stop: 0.012, shake: 1, tracer: 0x9fe0ff, heat: true, bounce: 3,
  },
  {
    id: 'g_drum', kind: 'rifle', look: 'drum', name: '드럼 산탄총', rarity: 'legendary', price: 16000,
    desc: '둥근 드럼 탄창을 단 자동 산탄총. 산탄 6발을 쉬지 않고 퍼붓습니다.', hold: '두 손 · 드럼 교체',
    dmg: 9, rate: 3.4, mag: 20, reload: 1.9, range: 125, spread: 0.27, pellets: 6, pierce: 1, crit: 0.05, knock: 110, stop: 0.03, shake: 2.6, tracer: 0xffc888,
  },
  {
    id: 'g_dragon', kind: 'minigun', look: 'dragon', name: '용의 숨결', rarity: 'mythic', price: 46000,
    desc: '불을 머금은 회전포. 달군 탄이 적 둘을 꿰뚫습니다. 연료통을 갈아 끼웁니다.', hold: '허리 견착 · 두 손잡이',
    dmg: 10.5, rate: 24, mag: 200, reload: 2.6, range: 185, spread: 0.16, pellets: 1, pierce: 2, crit: 0.08, knock: 30, stop: 0.006, shake: 1, tracer: 0xff7a2a,
  },
  {
    id: 'g_nova', kind: 'railgun', look: 'nova', name: '성운포', rarity: 'mythic', price: 42000,
    desc: '작은 별을 충전해 쏩니다. 빔이 닿은 자리가 크게 폭발합니다.', hold: '두 손 · 충전 사격',
    dmg: 150, rate: 0.7, mag: 4, reload: 2.4, range: 360, spread: 0, pellets: 1, pierce: 0, crit: 0.2, knock: 260, stop: 0.09, shake: 7, tracer: 0xff9af0, splash: 60,
  },
  {
    id: 'g_void', kind: 'sniper', look: 'void', name: '차원 저격총', rarity: 'transcendent', price: 88000,
    desc: '공간째로 꿰뚫는 탄. 모든 것을 관통하고 맞힌 적에게서 두 번 더 튑니다.', hold: '두 손 · 노리쇠',
    dmg: 140, rate: 1.05, mag: 6, reload: 1.8, range: 420, spread: 0, pellets: 1, pierce: 999, crit: 0.4, knock: 200, stop: 0.07, shake: 5, tracer: 0xc89aff, bounce: 2,
  },
  // ---- made for the last world: sold in the shop
  {
    id: 'g_slayer', kind: 'sniper', look: 'slayer', name: '왕사냥꾼 대물총', rarity: 'epic', price: 9200, supply: true, boss: 3,
    desc: '오직 왕을 겨누고 만든 대물 저격총. 보스에게 세 배의 피해를 줍니다.', hold: '두 손 · 볼트 장전 · 왕 사냥',
    dmg: 84, rate: 0.95, mag: 5, reload: 2.0, range: 360, spread: 0, pellets: 1, pierce: 4, crit: 0.3, knock: 180, stop: 0.06, shake: 6, tracer: 0xffc84a,
  },
  {
    id: 'g_leech', kind: 'smg', look: 'leech', name: '수혈 기관단총', rarity: 'legendary', price: 21000, supply: true, boss: 1.6, drain: 0.02,
    desc: '맞힌 만큼 피를 되돌려 받는 기관단총. 탄창 대신 붉은 유리병을 끼웁니다.', hold: '한 손 · 혈액병 교체 · 흡혈',
    dmg: 12, rate: 12, mag: 40, reload: 1.35, range: 190, spread: 0.1, pellets: 1, pierce: 0, crit: 0.08, knock: 20, stop: 0.008, shake: 0.7, tracer: 0xff5a72,
  },
  {
    id: 'g_meteor', kind: 'launcher', look: 'meteor', name: '유성 발사기', rarity: 'mythic', price: 47000, supply: true, boss: 1.6,
    desc: '별똥별을 쏘는 유탄 발사기. 터진 자리로 작은 유성이 잇따라 떨어집니다.', hold: '두 손 · 회전 탄창 · 유성 낙하',
    dmg: 115, rate: 1.4, mag: 6, reload: 0.3, range: 230, spread: 0.02, pellets: 1, pierce: 0, crit: 0.12, knock: 150, stop: 0.07, shake: 6, tracer: 0xff8a3a, splash: 42,
  },
  // ---- relics: each king of the last world leaves its own
  {
    id: 'g_lord', kind: 'cannon', look: 'lord', name: '붉은 군주의 포문', rarity: 'relic', price: 120000, king: 0, boss: 1.5,
    desc: '군주의 갑주를 깎은 대구경 권총. 붉은 블록이 박히면 사방으로 갈라지며 터집니다.', hold: '한 손 · 십자 폭발',
    dmg: 92, rate: 1.7, mag: 8, reload: 1.3, range: 300, spread: 0.01, pellets: 1, pierce: 0, crit: 0.2, knock: 220, stop: 0.07, shake: 6, tracer: 0xff4a3a,
  },
  {
    id: 'g_dusk', kind: 'revolver', look: 'dusk', name: '황혼의 쌍월', rarity: 'relic', price: 120000, king: 1, boss: 1.5,
    desc: '초승달 탄환이 적과 적 사이를 튕깁니다. 혼자 남은 적에게는 되돌아와 다시 벱니다.', hold: '한 손 · 총 돌리기 장전 · 도탄 5회',
    dmg: 54, rate: 2.7, mag: 8, reload: 1.1, range: 300, spread: 0.02, pellets: 1, pierce: 0, crit: 0.25, knock: 60, stop: 0.03, shake: 2.4, tracer: 0xffa05a, bounce: 4,
  },
  {
    id: 'g_rime', kind: 'laser', look: 'rime', name: '빙결 광선포', rarity: 'relic', price: 120000, king: 2, boss: 1.5,
    desc: '끊기지 않는 냉기 광선. 닿은 적의 몸에서 세 갈래로 꺾여 뒤쪽까지 꿰뚫습니다.', hold: '한 손 · 과열 냉각 · 굴절 광선',
    dmg: 11.5, rate: 13, mag: 60, reload: 1.3, range: 320, spread: 0, pellets: 1, pierce: 1, crit: 0.12, knock: 14, stop: 0.01, shake: 0.5, tracer: 0xa8f0ff, heat: true,
  },
  {
    id: 'g_origin', kind: 'rifle', look: 'origin', name: '태초의 조각포', rarity: 'relic', price: 150000, king: 3, boss: 1.6,
    desc: '황금 조각을 쏩니다. 적의 몸에 네 조각이 맞물리면 한꺼번에 무너져 내립니다.', hold: '두 손 · 조각 맞물림',
    dmg: 38, rate: 4.6, mag: 28, reload: 1.45, range: 360, spread: 0.03, pellets: 1, pierce: 0, crit: 0.18, knock: 60, stop: 0.03, shake: 2.4, tracer: 0xffd86a,
  },
  // ---- World Arcade's own, won by clearing its last stage
  {
    id: 'g_arcade', kind: 'pistol', look: 'arcade', name: '하이스코어', rarity: 'relic', price: 150000, stage: 14, boss: 1.5,
    desc: '탄이 날아가지 않습니다. 조준한 적에게 표적이 뜨는 순간 바로 맞고, 이어서 맞힌 횟수가 쌓입니다.', hold: '한 손 · 즉시 명중 · 10번째마다 보너스 폭발',
    dmg: 57, rate: 4.4, mag: 30, reload: 1.2, range: 360, spread: 0, pellets: 1, pierce: 0, crit: 0.18, knock: 60, stop: 0.02, shake: 1.6, tracer: 0x5ae8ff,
  },
  // ---- World Heaven's and World Legacy's own
  {
    id: 'g_heaven', kind: 'pistol', look: 'shard', name: '부서진 빛', rarity: 'relic', price: 150000, stage: 24, boss: 1.8,
    desc: '하얀 결투장에서 부서진 총을 빛으로 이어 붙였습니다. 맞은 자리에 유리 조각이 남고, 여섯 번째마다 조각이 모두 적에게 모여듭니다.', hold: '한 손 · 빛의 창 · 여섯 번째마다 조각 집결',
    dmg: 47, rate: 3.8, mag: 24, reload: 1.15, range: 360, spread: 0.02, pellets: 1, pierce: 0, crit: 0.18, knock: 60, stop: 0.02, shake: 1.8, tracer: 0xffe8b0,
  },
  {
    id: 'g_legacy', kind: 'cannon', look: 'tome', name: '금서의 마도총', rarity: 'relic', price: 150000, stage: 34, boss: 1.5,
    desc: '펼쳐진 금서를 읽어 마법을 쏩니다. 불덩이, 얼음송곳, 번개, 바위가 차례로 나갑니다.', hold: '한 손 · 네 가지 마법이 차례로',
    dmg: 98, rate: 2.9, mag: 16, reload: 1.3, range: 360, spread: 0.02, pellets: 1, pierce: 0, crit: 0.18, knock: 70, stop: 0.02, shake: 2, tracer: 0xd8b0ff,
  },
  // ---- the Christmas event's own, given for clearing its world
  {
    id: 'g_xmas', kind: 'cannon', look: 'gift', name: '성야의 선물포', rarity: 'limited', price: 0, boss: 1.5,
    desc: '포장한 선물을 쏩니다. 적에게 닿으면 상자가 열리며 오색 별이 튀어나와 가까운 적을 찾아갑니다.', hold: '한 손 · 선물 폭발 · 별 다섯 개 추적',
    dmg: 88, rate: 2.1, mag: 10, reload: 1.3, range: 300, spread: 0.02, pellets: 1, pierce: 0, crit: 0.18, knock: 170, stop: 0.05, shake: 4.5, tracer: 0xff6a5a,
  },
  // ---- given by hand, one name at a time
  {
    id: 'g_hyeon', kind: 'smg', look: 'hyeon', name: '현성현성건', rarity: 'admin', price: 0, boss: 1.5,
    desc: '총도 얼굴, 총알도 얼굴. 한 번 쏘면 두 번 나갑니다.', hold: '두 번 부르기: 얼굴 탄이 한 번 더 나갑니다 · 살인미소: 같은 적을 8번 맞히면 웃어 줍니다. 일반 적은 한 방, 정예와 보스는 큰 피해 · 현성 둘: 퍼펙트로 패리하면 4초간 둘이 나와 함께 쏩니다. 탄 무한, 연사 +25%',
    dmg: 49, rate: 3, mag: 24, reload: 1.2, range: 340, spread: 0.03, pellets: 1, pierce: 1, crit: 0.15, knock: 60, stop: 0.03, shake: 1.8, tracer: 0xffd21e,
  },
];

// ---------------- swords ----------------
export type SwordKind =
  | 'dagger' | 'longsword' | 'rapier' | 'katana' | 'greatsword' | 'scythe'
  | 'saber' | 'cleaver' | 'katar' | 'spear' | 'nodachi' | 'twinblade' | 'whip' | 'plasma';
/** how a blade looks: its own art, while `kind` picks the combo, carry and parry handling it shares */
export type SwordLook =
  | SwordKind
  | 'tanto' | 'gladius' | 'axe' | 'halberd' | 'hammer' | 'flamberge' | 'chainsword' | 'glaive' | 'voidblade' | 'starblade'
  | 'mace' | 'fang' | 'thunder' | 'lordblade' | 'duskblade' | 'rimespear' | 'originblade' | 'carolblade' | 'arcadeblade' | 'wingblade' | 'heroblade';

export interface SwordDef extends Edge {
  /** extra stance a parry with this blade breaks off a risen king */
  poise?: number;
  /** health a parry gives back */
  mend?: number;
  id: string;
  kind: SwordKind;
  look?: SwordLook;
  /** each cut also lets loose something for this share of the blade's damage */
  wave?: number;
  /** what it lets loose: a delayed rift that splits the space ahead, or homing star shards */
  waveKind?: 'rift' | 'stars' | 'bolt' | 'blocks' | 'moons' | 'spikes' | 'line' | 'notes' | 'command' | 'wings' | 'hero';
  name: string;
  rarity: Rarity;
  price: number;
  desc: string;
  hold: string;
  dmg: number;
  reach: number;
  /** total swept arc (radians) */
  arc: number;
  windup: number;
  swing: number;
  hold_: number;
  recover: number;
  cooldown: number;
  /** parry window (s) */
  parry: number;
  knock: number;
  stop: number;
  color: number;
  starter?: boolean;
}

export const SWORDS: SwordDef[] = [
  {
    id: 's_dagger', kind: 'dagger', name: '녹슨 단검', rarity: 'common', price: 0, starter: true,
    desc: '역수로 쥐고 손안에서 돌립니다. 빠르지만 사거리가 짧습니다.', hold: '역수 · 손 안에서 돌리기',
    dmg: 11, reach: 21, arc: 2.0, windup: 0.025, swing: 0.07, hold_: 0.02, recover: 0.1, cooldown: 0.3, parry: 0.15, knock: 60, stop: 0.03, color: 0xd9dde8,
  },
  {
    id: 's_longsword', kind: 'longsword', name: '기사의 롱소드', rarity: 'common', price: 320,
    desc: '내려베기와 올려베기를 잇고 찌르기로 마무리합니다. 패리 판정은 표준입니다.', hold: '정수 · 좌우 연속 베기',
    dmg: 19, reach: 27, arc: 2.6, windup: 0.05, swing: 0.09, hold_: 0.03, recover: 0.18, cooldown: 0.42, parry: 0.17, knock: 110, stop: 0.045, color: 0xe8eef7,
  },
  {
    id: 's_rapier', kind: 'rapier', name: '은빛 레이피어', rarity: 'uncommon', price: 1100,
    desc: '길게 찌르는 세검. 패리 판정이 가장 넉넉합니다.', hold: '앙가르드 · 찌르기',
    dmg: 17, reach: 38, arc: 0.8, windup: 0.05, swing: 0.05, hold_: 0.05, recover: 0.13, cooldown: 0.3, parry: 0.24, knock: 80, stop: 0.04, color: 0xf2f4ff,
  },
  {
    id: 's_katana', kind: 'katana', name: '월광 카타나', rarity: 'rare', price: 2700,
    desc: '발도와 함께 크게 베어 올리고, 회전베기로 마무리합니다.', hold: '허리 칼집 · 발도술',
    dmg: 36, reach: 33, arc: 3.6, windup: 0.02, swing: 0.055, hold_: 0.14, recover: 0.3, cooldown: 0.62, parry: 0.19, knock: 130, stop: 0.065, color: 0xcfe8ff,
  },
  {
    id: 's_greatsword', kind: 'greatsword', name: '파성 대검', rarity: 'epic', price: 6900,
    desc: '어깨에 걸쳐 두었다가 내리찍습니다. 맞은 적은 멀리 날아갑니다.', hold: '어깨 걸침 · 양손 내려치기',
    dmg: 51, reach: 39, arc: 3.4, windup: 0.13, swing: 0.1, hold_: 0.05, recover: 0.32, cooldown: 0.78, parry: 0.22, knock: 300, stop: 0.09, color: 0xb9c3d6,
  },
  {
    id: 's_scythe', kind: 'scythe', name: '사신의 낫', rarity: 'legendary', price: 19500,
    desc: '몸을 감아 돌며 주변을 모두 벱니다. 어느 쪽에서 오는 공격이든 패리합니다.', hold: '등 뒤 · 회전 베기',
    dmg: 38, reach: 42, arc: Math.PI * 2, windup: 0.08, swing: 0.26, hold_: 0.02, recover: 0.25, cooldown: 0.74, parry: 0.24, knock: 160, stop: 0.06, color: 0xc49bff,
  },
  {
    id: 's_saber', kind: 'saber', name: '기병 세이버', rarity: 'common', price: 280,
    desc: '한 번 휘둘러 왕복으로 두 번 벱니다.', hold: '한 손 · 왕복 베기',
    dmg: 12, reach: 25, arc: 2.2, windup: 0.04, swing: 0.16, hold_: 0.02, recover: 0.16, cooldown: 0.46, parry: 0.16, knock: 70, stop: 0.035, color: 0xe4ecf6,
  },
  {
    id: 's_cleaver', kind: 'cleaver', name: '정육 클리버', rarity: 'common', price: 340,
    desc: '높이 들어 묵직하게 내리찍습니다. 치명타 확률이 높습니다.', hold: '한 손 · 내려찍기',
    dmg: 27, reach: 20, arc: 1.5, windup: 0.09, swing: 0.06, hold_: 0.06, recover: 0.2, cooldown: 0.52, parry: 0.14, knock: 160, stop: 0.07, color: 0xc8ccd6,
  },
  {
    id: 's_katar', kind: 'katar', name: '카타르', rarity: 'uncommon', price: 950,
    desc: '주먹에 끼우는 단검. 빠르게 세 번 찌릅니다.', hold: '주먹 · 연속 찌르기',
    dmg: 9, reach: 23, arc: 0.7, windup: 0.03, swing: 0.18, hold_: 0.02, recover: 0.1, cooldown: 0.36, parry: 0.2, knock: 45, stop: 0.025, color: 0xf0e0c0,
  },
  {
    id: 's_spear', kind: 'spear', name: '장창', rarity: 'uncommon', price: 1300,
    desc: '창을 한 바퀴 돌려 기세를 실은 뒤 길게 찌릅니다. 일직선의 적을 꿰뚫습니다.', hold: '두 손 · 회전 후 찌르기',
    dmg: 23, reach: 48, arc: 0.5, windup: 0.14, swing: 0.06, hold_: 0.06, recover: 0.2, cooldown: 0.62, parry: 0.2, knock: 140, stop: 0.05, color: 0xd8dce8,
  },
  {
    id: 's_nodachi', kind: 'nodachi', name: '노다치', rarity: 'rare', price: 3400,
    desc: '등에 멘 장도. 어깨 너머로 뽑아 넓게 휩씁니다.', hold: '등 · 어깨 너머 발도',
    dmg: 33, reach: 44, arc: 4.4, windup: 0.08, swing: 0.1, hold_: 0.08, recover: 0.32, cooldown: 0.78, parry: 0.2, knock: 180, stop: 0.07, color: 0xd6e8ff,
  },
  {
    id: 's_twinblade', kind: 'twinblade', name: '쌍날검', rarity: 'rare', price: 3800,
    desc: '양끝에 날이 달린 봉. 손안에서 회전시켜 앞을 갈아냅니다.', hold: '두 손 · 손안 회전',
    dmg: 16, reach: 22, arc: Math.PI * 2, windup: 0.04, swing: 0.3, hold_: 0.02, recover: 0.18, cooldown: 0.7, parry: 0.22, knock: 90, stop: 0.035, color: 0xffb070,
  },
  {
    id: 's_whip', kind: 'whip', name: '사복검', rarity: 'epic', price: 8800,
    desc: '마디로 갈라진 칼날이 채찍처럼 뻗었다가 다시 맞물립니다.', hold: '한 손 · 채찍 베기',
    dmg: 25, reach: 60, arc: 2.4, windup: 0.07, swing: 0.2, hold_: 0.05, recover: 0.26, cooldown: 0.7, parry: 0.18, knock: 120, stop: 0.055, color: 0x9ff0c8,
  },
  {
    id: 's_plasma', kind: 'plasma', name: '플라즈마 블레이드', rarity: 'legendary', price: 21500,
    desc: '평소엔 손잡이뿐. 벨 때만 빛의 날이 켜집니다.', hold: '허리 · 점화 베기',
    dmg: 42, reach: 34, arc: 3.2, windup: 0.03, swing: 0.07, hold_: 0.04, recover: 0.2, cooldown: 0.42, parry: 0.22, knock: 120, stop: 0.05, color: 0x7af6ff,
  },
  // ---- second armoury ----
  {
    id: 's_tanto', kind: 'dagger', look: 'tanto', name: '탄토', rarity: 'common', price: 300,
    desc: '짧고 곧은 단도. 단검처럼 손안에서 돌리며 빠르게 벱니다.', hold: '역수 · 손 안에서 돌리기',
    dmg: 13, reach: 22, arc: 2.0, windup: 0.025, swing: 0.07, hold_: 0.02, recover: 0.1, cooldown: 0.32, parry: 0.16, knock: 65, stop: 0.032, color: 0xe4e8f2,
  },
  {
    id: 's_gladius', kind: 'longsword', look: 'gladius', name: '글라디우스', rarity: 'common', price: 360,
    desc: '넓고 짧은 투사의 검. 롱소드보다 짧지만 묵직합니다.', hold: '정수 · 좌우 연속 베기',
    dmg: 22, reach: 24, arc: 2.5, windup: 0.05, swing: 0.085, hold_: 0.03, recover: 0.18, cooldown: 0.42, parry: 0.17, knock: 130, stop: 0.05, color: 0xdfe6f0,
  },
  {
    id: 's_axe', kind: 'cleaver', look: 'axe', name: '전투 도끼', rarity: 'uncommon', price: 1150,
    desc: '도끼날로 높이 들어 내리찍습니다. 치명타가 잘 나고 적을 크게 밀어냅니다.', hold: '한 손 · 내려찍기',
    dmg: 34, reach: 23, arc: 1.6, windup: 0.09, swing: 0.065, hold_: 0.06, recover: 0.2, cooldown: 0.56, parry: 0.15, knock: 220, stop: 0.075, color: 0xc8ccd8,
  },
  {
    id: 's_halberd', kind: 'spear', look: 'halberd', name: '미늘창', rarity: 'rare', price: 3200,
    desc: '도끼날과 창끝을 함께 단 장병기. 장창보다 무겁고 강합니다.', hold: '두 손 · 회전 후 찌르기',
    dmg: 30, reach: 50, arc: 0.6, windup: 0.15, swing: 0.065, hold_: 0.06, recover: 0.22, cooldown: 0.62, parry: 0.21, knock: 200, stop: 0.06, color: 0xd0d6e4,
  },
  {
    id: 's_hammer', kind: 'greatsword', look: 'hammer', name: '전쟁 망치', rarity: 'epic', price: 7200,
    desc: '쇠뭉치를 머리 위에서 내려칩니다. 맞은 적은 아주 멀리 날아갑니다.', hold: '어깨 걸침 · 양손 내려치기',
    dmg: 53, reach: 34, arc: 3.0, windup: 0.14, swing: 0.1, hold_: 0.06, recover: 0.34, cooldown: 0.82, parry: 0.22, knock: 460, stop: 0.11, color: 0xa8b0c4,
  },
  {
    id: 's_flamberge', kind: 'longsword', look: 'flamberge', name: '플랑베르주', rarity: 'epic', price: 8000,
    desc: '불꽃처럼 물결치는 칼날. 길고 날카로워 치명상을 남깁니다.', hold: '정수 · 좌우 연속 베기',
    dmg: 38, reach: 34, arc: 2.8, windup: 0.055, swing: 0.1, hold_: 0.03, recover: 0.2, cooldown: 0.5, parry: 0.18, knock: 140, stop: 0.06, color: 0xffb070,
  },
  {
    id: 's_chainsword', kind: 'saber', look: 'chainsword', name: '체인소드', rarity: 'legendary', price: 18000,
    desc: '톱니가 쉴 새 없이 돕니다. 한 번 휘두르면 왕복으로 갈아냅니다.', hold: '한 손 · 왕복 베기',
    dmg: 26, reach: 28, arc: 2.4, windup: 0.04, swing: 0.15, hold_: 0.02, recover: 0.16, cooldown: 0.42, parry: 0.17, knock: 80, stop: 0.04, color: 0xff6a4a,
  },
  {
    id: 's_glaive', kind: 'scythe', look: 'glaive', name: '달빛 글레이브', rarity: 'legendary', price: 20000,
    desc: '초승달 같은 날을 단 장병기. 몸을 감아 돌며 주변을 벱니다.', hold: '등 뒤 · 회전 베기',
    dmg: 42, reach: 44, arc: Math.PI * 2, windup: 0.08, swing: 0.25, hold_: 0.02, recover: 0.24, cooldown: 0.72, parry: 0.24, knock: 170, stop: 0.06, color: 0x9fd8ff,
  },
  {
    id: 's_void', kind: 'katana', look: 'voidblade', name: '공허의 검', rarity: 'mythic', price: 44000,
    desc: '벨 때마다 앞쪽 공간에 균열이 생겼다가 한 박자 뒤에 찢어지며 그 선 위의 적을 모두 벱니다.', hold: '허리 칼집 · 발도술',
    dmg: 52, reach: 35, arc: 3.6, windup: 0.02, swing: 0.055, hold_: 0.14, recover: 0.28, cooldown: 0.62, parry: 0.2, knock: 150, stop: 0.07, color: 0xb08aff, wave: 0.9, waveKind: 'rift',
  },
  {
    id: 's_star', kind: 'plasma', look: 'starblade', name: '별의 검', rarity: 'transcendent', price: 90000,
    desc: '별빛으로 된 칼날. 벨 때마다 별 조각 세 개가 흩어졌다가 각자 적을 쫓아갑니다.', hold: '허리 · 점화 베기',
    dmg: 60, reach: 38, arc: 3.2, windup: 0.03, swing: 0.07, hold_: 0.04, recover: 0.2, cooldown: 0.4, parry: 0.24, knock: 140, stop: 0.06, color: 0xfff0a8, wave: 0.45, waveKind: 'stars',
  },
  // ---- made for the last world: sold in the shop
  {
    id: 's_mace', kind: 'cleaver', look: 'mace', name: '파쇄 철퇴', rarity: 'epic', price: 9000, supply: true, boss: 1.8, poise: 1,
    desc: '모난 쇳덩이 철퇴. 패리할 때마다 왕의 자세를 한 칸 더 깎고, 보스를 더 세게 때립니다.', hold: '한 손 · 내려찍기 · 자세 파괴',
    dmg: 68, reach: 27, arc: 1.6, windup: 0.1, swing: 0.07, hold_: 0.05, recover: 0.22, cooldown: 0.62, parry: 0.2, knock: 260, stop: 0.08, color: 0xd8c49a,
  },
  {
    id: 's_fang', kind: 'rapier', look: 'fang', name: '흡혈귀의 레이피어', rarity: 'legendary', price: 22500, supply: true, boss: 1.6, drain: 0.03, mend: 5,
    desc: '찌른 만큼 피를 마시고, 패리할 때마다 상처가 아뭅니다. 패리 판정이 아주 넉넉합니다.', hold: '한 손 · 빠른 찌르기 · 흡혈',
    dmg: 38, reach: 42, arc: 0.8, windup: 0.045, swing: 0.05, hold_: 0.05, recover: 0.12, cooldown: 0.3, parry: 0.3, knock: 80, stop: 0.04, color: 0xff6a80,
  },
  {
    id: 's_thunder', kind: 'twinblade', look: 'thunder', name: '천둥 쌍날검', rarity: 'mythic', price: 48000, supply: true, boss: 1.6, wave: 0.7, waveKind: 'bolt',
    desc: '돌릴 때마다 벼락이 적 셋을 잇습니다. 적이 하나뿐이면 같은 곳에 거듭 떨어집니다.', hold: '두 손 · 회전 베기 · 연쇄 벼락',
    dmg: 44, reach: 27, arc: Math.PI * 2, windup: 0.04, swing: 0.26, hold_: 0.02, recover: 0.16, cooldown: 0.6, parry: 0.24, knock: 110, stop: 0.04, color: 0x8ab8ff,
  },
  // ---- relics: each king of the last world leaves its own
  {
    id: 's_lord', kind: 'greatsword', look: 'lordblade', name: '붉은 군주의 대검', rarity: 'relic', price: 120000, king: 0, boss: 1.5, poise: 1, mend: 3, wave: 0.8, waveKind: 'blocks',
    desc: '벨 때마다 붉은 블록 다섯이 앞으로 줄지어 솟구칩니다. 패리가 왕의 자세를 한 칸 더 깎습니다.', hold: '두 손 · 땅을 여는 일격 · 자세 파괴',
    dmg: 94, reach: 42, arc: 3.4, windup: 0.12, swing: 0.095, hold_: 0.05, recover: 0.28, cooldown: 0.72, parry: 0.26, knock: 320, stop: 0.09, color: 0xff5a48,
  },
  {
    id: 's_dusk', kind: 'katana', look: 'duskblade', name: '황혼 검객의 태도', rarity: 'relic', price: 120000, king: 1, boss: 1.5, mend: 3, wave: 0.8, waveKind: 'moons',
    desc: '벨 때마다 두 줄기 참격이 양옆에서 휘어 들어와 앞에서 엇갈립니다.', hold: '한 손 · 발도 · 엇갈린 참격',
    dmg: 80, reach: 37, arc: 3.6, windup: 0.02, swing: 0.055, hold_: 0.1, recover: 0.22, cooldown: 0.5, parry: 0.26, knock: 140, stop: 0.065, color: 0xffa860,
  },
  {
    id: 's_rime', kind: 'spear', look: 'rimespear', name: '빙결 왕관의 창', rarity: 'relic', price: 120000, king: 2, boss: 1.5, mend: 3, wave: 0.7, waveKind: 'spikes',
    desc: '찌른 자리에서 얼음 가시가 왕관처럼 부채꼴로 돋아납니다. 아주 멀리 닿습니다.', hold: '두 손 · 찌르기 · 얼음 가시',
    dmg: 64, reach: 56, arc: 0.5, windup: 0.1, swing: 0.06, hold_: 0.05, recover: 0.18, cooldown: 0.52, parry: 0.28, knock: 150, stop: 0.05, color: 0xb8f4ff,
  },
  {
    id: 's_origin', kind: 'longsword', look: 'originblade', name: '태초의 검', rarity: 'relic', price: 150000, king: 3, boss: 1.6, poise: 1, mend: 4, wave: 0.75, waveKind: 'line',
    desc: '벤 방향으로 빛의 칸이 열 개 채워지고, 줄이 완성되는 순간 그 줄의 모든 것이 지워집니다.', hold: '한 손 · 줄 지우기 · 자세 파괴',
    dmg: 62, reach: 36, arc: 2.6, windup: 0.04, swing: 0.08, hold_: 0.03, recover: 0.16, cooldown: 0.42, parry: 0.3, knock: 130, stop: 0.055, color: 0xffe08a,
  },
  {
    id: 's_arcade', kind: 'saber', look: 'arcadeblade', name: '커맨드 블레이드', rarity: 'relic', price: 150000, stage: 14, boss: 1.5, poise: 1, mend: 4, wave: 0.7, waveKind: 'command',
    desc: '벨 때마다 커맨드가 입력되고, 연속 베기의 마지막에 기술이 나갑니다. 파동, 승천, 선풍이 차례로 이어집니다.', hold: '한 손 · 커맨드 기술 세 가지 · 자세 파괴',
    dmg: 64, reach: 36, arc: 2.6, windup: 0.03, swing: 0.075, hold_: 0.03, recover: 0.15, cooldown: 0.38, parry: 0.3, knock: 130, stop: 0.05, color: 0x8af0ff,
  },
  {
    id: 's_heaven', kind: 'longsword', look: 'wingblade', name: '세라프의 날개검', rarity: 'relic', price: 150000, stage: 24, boss: 1.8, poise: 1, mend: 4, wave: 0.7, waveKind: 'wings',
    desc: '벨 때마다 거대한 날개가 앞을 휩씁니다. 연속 베기의 마지막에는 두 날개가 맞부딪쳐 사이에 있는 적을 짓누릅니다.', hold: '한 손 · 날개로 휩쓸기 · 자세 파괴',
    dmg: 64, reach: 37, arc: 2.6, windup: 0.035, swing: 0.08, hold_: 0.03, recover: 0.15, cooldown: 0.4, parry: 0.3, knock: 130, stop: 0.05, color: 0xd8e4ff,
  },
  {
    id: 's_legacy', kind: 'longsword', look: 'heroblade', name: '용사의 검', rarity: 'relic', price: 150000, stage: 34, boss: 1.5, poise: 1, mend: 4, wave: 0.8, waveKind: 'hero',
    desc: '전투 중 레벨이 오를수록 함께 자라는 검입니다. 목검으로 시작해 레벨 6에 강철 검, 12에 은빛 검, 20에 성검이 되고, 날아가는 검기도 강해집니다.', hold: '한 손 · 레벨에 따라 네 번 바뀌는 검 · 자세 파괴',
    dmg: 66, reach: 37, arc: 2.6, windup: 0.035, swing: 0.08, hold_: 0.03, recover: 0.15, cooldown: 0.4, parry: 0.3, knock: 130, stop: 0.05, color: 0xbfe4ff,
  },
  {
    id: 's_xmas', kind: 'longsword', look: 'carolblade', name: '캐럴 블레이드', rarity: 'limited', price: 0, boss: 1.5, poise: 1, mend: 4, wave: 0.7, waveKind: 'notes',
    desc: '벨 때마다 캐럴 한 음이 울려 소리의 물결이 앞으로 퍼집니다. 네 번째 음은 종소리가 되어 사방을 때립니다.', hold: '한 손 · 소리의 물결 · 네 번째는 종소리 · 자세 파괴',
    dmg: 68, reach: 37, arc: 2.6, windup: 0.04, swing: 0.08, hold_: 0.03, recover: 0.16, cooldown: 0.41, parry: 0.3, knock: 130, stop: 0.05, color: 0xffd8b0,
  },
];

// ---------------- skins ----------------
export type SkinKind = 'flat' | 'checker' | 'stripe' | 'neon' | 'jelly' | 'gold' | 'lava' | 'galaxy' | 'prism'
  /** pictures, drawn in skinArt.ts */
  | 'grass' | 'brick' | 'tetro' | 'circuit' | 'frost' | 'rain' | 'glass' | 'abyss' | 'storm' | 'blocks' | 'gift';
export interface SkinDef {
  id: string;
  name: string;
  rarity: Rarity;
  price: number;
  kind: SkinKind;
  a: number;
  b: number;
  desc: string;
  starter?: boolean;
}

export const SKINS: SkinDef[] = [
  { id: 'k_basic', name: '기본 큐브', rarity: 'common', price: 0, kind: 'flat', a: 0xeeeef4, b: 0xa9aabb, desc: '기본 흰색 큐브.', starter: true },
  { id: 'k_mint', name: '민트 큐브', rarity: 'common', price: 160, kind: 'flat', a: 0x8ff0c8, b: 0x3fae8c, desc: '산뜻한 민트색.' },
  { id: 'k_coral', name: '코랄 큐브', rarity: 'common', price: 160, kind: 'flat', a: 0xff9a86, b: 0xc8594e, desc: '따뜻한 산호색.' },
  { id: 'k_slate', name: '슬레이트', rarity: 'common', price: 220, kind: 'flat', a: 0x7d8aa8, b: 0x48526d, desc: '차분한 돌 색.' },
  { id: 'k_checker', name: '체커보드', rarity: 'uncommon', price: 650, kind: 'checker', a: 0xf3f3f3, b: 0x2c2c38, desc: '흑백 바둑판 무늬.' },
  { id: 'k_stripe', name: '경고 줄무늬', rarity: 'uncommon', price: 720, kind: 'stripe', a: 0xffd23a, b: 0x262230, desc: '노랑과 검정의 사선 경고 무늬.' },
  { id: 'k_grass', name: '잔디 블록', rarity: 'uncommon', price: 680, kind: 'grass', a: 0x6fd45a, b: 0x8a5a3a, desc: '흙덩이 위에 잔디가 자랐습니다.' },
  { id: 'k_brick', name: '붉은 벽돌', rarity: 'uncommon', price: 700, kind: 'brick', a: 0xd8604a, b: 0x5a3a3a, desc: '벽돌이 한 장씩 불빛에 비칩니다.' },
  { id: 'k_neon', name: '네온 프레임', rarity: 'rare', price: 1900, kind: 'neon', a: 0x3df2ff, b: 0x0d1424, desc: '빛나는 네온 테두리.' },
  { id: 'k_jelly', name: '젤리 큐브', rarity: 'rare', price: 2300, kind: 'jelly', a: 0xff6fb5, b: 0xa8327a, desc: '반투명하게 출렁이는 젤리 질감.' },
  { id: 'k_tetro', name: '맞물린 조각', rarity: 'rare', price: 2100, kind: 'tetro', a: 0x4ae0ff, b: 0xff5a9a, desc: '세 조각이 맞물린 채 박자마다 한 번씩 돌아갑니다.' },
  { id: 'k_circuit', name: '회로 기판', rarity: 'rare', price: 2400, kind: 'circuit', a: 0x5affa0, b: 0x0e4a38, desc: '신호가 배선을 타고 가운데 칩으로 달립니다.' },
  { id: 'k_gold', name: '황금 큐브', rarity: 'epic', price: 5600, kind: 'gold', a: 0xffd25a, b: 0xb07a1c, desc: '표면에 빛이 흐르는 순금.' },
  { id: 'k_lava', name: '용암 코어', rarity: 'epic', price: 6200, kind: 'lava', a: 0xff7a1a, b: 0x2a1410, desc: '갈라진 틈으로 용암이 흐릅니다.' },
  { id: 'k_frost', name: '눈꽃 결정', rarity: 'epic', price: 5800, kind: 'frost', a: 0xa8ecff, b: 0x2a6aa8, desc: '얼음 속 눈꽃이 안쪽부터 빛납니다.' },
  { id: 'k_rain', name: '초록 비', rarity: 'epic', price: 6400, kind: 'rain', a: 0x3aff7a, b: 0x04140c, desc: '초록빛 부호가 화면 속에 비처럼 쏟아집니다.' },
  { id: 'k_galaxy', name: '은하 큐브', rarity: 'legendary', price: 14500, kind: 'galaxy', a: 0x8a6bff, b: 0x120a2e, desc: '내부에서 별이 반짝입니다.' },
  { id: 'k_prism', name: '프리즘', rarity: 'legendary', price: 16500, kind: 'prism', a: 0xffffff, b: 0x888888, desc: '무지갯빛으로 변하며 잔상을 남깁니다.' },
  { id: 'k_glass', name: '스테인드글라스', rarity: 'legendary', price: 15500, kind: 'glass', a: 0xffb0d8, b: 0x3a2a5a, desc: '색유리에 차례로 볕이 듭니다. 움직이면 빛이 남습니다.' },
  { id: 'k_abyss', name: '심해 수조', rarity: 'legendary', price: 17000, kind: 'abyss', a: 0x3ac8f0, b: 0x0a2a6a, desc: '기울여도 수평을 지키는 물이 가득합니다. 공기방울이 오릅니다.' },
  { id: 'k_crimson', name: '진홍 왕관', rarity: 'mythic', price: 38000, kind: 'gold', a: 0xff4a5e, b: 0x7a1020, desc: '피처럼 붉은 금속에 빛이 흐릅니다.' },
  { id: 'k_storm', name: '뇌운', rarity: 'mythic', price: 40000, kind: 'storm', a: 0xb48aff, b: 0x3a2a68, desc: '먹구름을 가둔 큐브. 번개가 칠 때마다 주위가 밝아집니다.' },
  { id: 'k_aurora', name: '오로라', rarity: 'transcendent', price: 75000, kind: 'galaxy', a: 0x7af6ff, b: 0x0a2a3a, desc: '극지의 하늘을 담은 큐브. 빛의 띠가 흐릅니다.' },
  { id: 'k_blocks', name: '네 줄 지우기', rarity: 'transcendent', price: 80000, kind: 'blocks', a: 0xffe08a, b: 0x120e24, desc: '큐브 안에서 블록이 쌓이고, 네 줄이 차는 순간 한꺼번에 지워집니다.' },
  // the Christmas event's, for candy
  { id: 'k_xmas', name: '선물 상자', rarity: 'limited', price: 0, kind: 'gift', a: 0xe03a4a, b: 0xffd05a, desc: '포장이 열릴 때마다 별이 터져 나오고, 다음에는 다른 포장지로 갈아입습니다.' },
];

// ---------------- jobs ----------------
export interface SkillDef {
  name: string;
  /** one syllable for the HUD slot */
  icon: string;
  desc: string;
  cd: number;
}
export interface JobDef {
  id: string;
  name: string;
  rarity: Rarity;
  price: number;
  /** main and accent colours of its effects */
  a: number;
  b: number;
  desc: string;
  trait: { name: string; desc: string };
  skills: [SkillDef, SkillDef];
  starter?: boolean;
  /** which of its two ways it has advanced along (see advance.ts) */
  adv?: 1 | 2;
  /** won by clearing this stage */
  stage?: number;
}

export const JOBS: JobDef[] = [
  {
    id: 'j_merc', name: '용병', rarity: 'common', price: 0, starter: true, a: 0xff9a4a, b: 0xffe0a0, desc: '어떤 전장이든 익숙한 싸움꾼.',
    trait: { name: '전장의 호흡', desc: '적 10마리를 처치할 때마다 즉시 재장전하고 체력 4 회복' },
    skills: [
      { name: '파편 수류탄', icon: '탄', desc: '적이 몰린 곳에 수류탄을 던져 터뜨립니다', cd: 9 },
      { name: '전투 함성', icon: '함', desc: '주변을 밀쳐내고 6초간 연사 +35%, 이동 +20%', cd: 18 },
    ],
  },
  {
    id: 'j_hunter', name: '사냥꾼', rarity: 'common', price: 420, a: 0x8ad05a, b: 0xe8ffb0, desc: '덫과 화살로 큰 짐승을 쫓습니다.',
    trait: { name: '사냥 본능', desc: '정예와 보스에게 주는 피해 +25%' },
    skills: [
      { name: '강철 덫', icon: '덫', desc: '덫 3개를 깝니다. 밟은 적은 큰 피해를 입고 묶입니다', cd: 10 },
      { name: '화살비', icon: '우', desc: '적이 몰린 곳에 화살을 쏟아붓습니다', cd: 13 },
    ],
  },
  {
    id: 'j_ninja', name: '닌자', rarity: 'uncommon', price: 1500, a: 0xa884ff, b: 0xf0e8ff, desc: '그림자를 밟고 베어 넘깁니다.',
    trait: { name: '그림자 걸음', desc: '대시 쿨타임 -30%, 대시 직후 1초간 주는 피해 +50%' },
    skills: [
      { name: '수리검 난무', icon: '표', desc: '수리검 9개가 적을 꿰뚫고 손으로 돌아옵니다', cd: 7 },
      { name: '그림자 일섬', icon: '섬', desc: '적 사이를 연달아 가르고, 한 박자 뒤 모두 베입니다 (무적)', cd: 12 },
    ],
  },
  {
    id: 'j_berserker', name: '광전사', rarity: 'uncommon', price: 1700, a: 0xff4a3a, b: 0xffc08a, desc: '다칠수록 거세집니다.',
    trait: { name: '피의 갈증', desc: '잃은 체력에 비례해 주는 피해 최대 +60%' },
    skills: [
      { name: '회오리 베기', icon: '회', desc: '2.2초간 돌며 주변을 베고 탄환을 쳐냅니다', cd: 9 },
      { name: '대지 가르기', icon: '지', desc: '땅을 내리쳐 앞으로 솟는 바위로 적을 기절시킵니다', cd: 12 },
    ],
  },
  {
    id: 'j_alchemist', name: '연금술사', rarity: 'rare', price: 3900, a: 0x7aff6a, b: 0xffe46a, desc: '산성과 황금을 다룹니다.',
    trait: { name: '연쇄 반응', desc: '처치한 적이 20% 확률로 폭발합니다' },
    skills: [
      { name: '산성 플라스크', icon: '산', desc: '플라스크 3개를 던져 5초간 녹이는 웅덩이를 만듭니다', cd: 9 },
      { name: '황금 변환', icon: '금', desc: '주변 적을 2.5초간 황금 조각상으로 만들고 골드를 얻습니다', cd: 18 },
    ],
  },
  {
    id: 'j_paladin', name: '성기사', rarity: 'rare', price: 4200, a: 0xffe08a, b: 0xffffff, desc: '빛으로 지키고 심판합니다.',
    trait: { name: '신성한 가호', desc: '최대 체력 +30, 패리 성공 시 체력 4 회복' },
    skills: [
      { name: '심판의 빛', icon: '심', desc: '적 여섯에게 빛기둥이 내리꽂혀 기절시킵니다', cd: 10 },
      { name: '성역', icon: '성', desc: '6초간 성역을 폅니다. 안에서는 받는 피해 -50%, 체력 회복', cd: 20 },
    ],
  },
  {
    id: 'j_storm', name: '뇌전술사', rarity: 'epic', price: 8800, a: 0x6ac8ff, b: 0xf0faff, desc: '번개가 곁을 떠나지 않습니다.',
    trait: { name: '정전기', desc: '총과 검이 맞을 때 18% 확률로 적 3명에게 연쇄 번개' },
    skills: [
      { name: '천벌', icon: '뇌', desc: '벼락 7줄기가 적에게 연달아 떨어집니다', cd: 10 },
      { name: '뇌신 강림', icon: '신', desc: '5초간 가까운 적 3명을 계속 감전시키고 이동 +25%', cd: 20 },
    ],
  },
  {
    id: 'j_necro', name: '네크로맨서', rarity: 'epic', price: 9500, a: 0x5affa8, b: 0xd8ffe8, desc: '쓰러진 적의 영혼을 거둡니다.',
    trait: { name: '영혼 수확', desc: '처치하면 영혼을 거둡니다(최대 12). 영혼 하나당 주는 피해 +1.5%' },
    skills: [
      { name: '망자 소환', icon: '망', desc: '망자를 일으켜 12초간 싸우게 합니다. 영혼이 많을수록 더 많이 일어납니다', cd: 14 },
      { name: '영혼 폭풍', icon: '혼', desc: '거둔 영혼을 모두 풀어 적을 쫓아가 터뜨립니다', cd: 11 },
    ],
  },
  {
    id: 'j_dragoon', name: '용기사', rarity: 'legendary', price: 20000, a: 0xff7a2a, b: 0xffe080, desc: '용의 숨결과 날개를 빌린 창병.',
    trait: { name: '용의 비늘', desc: '받는 피해 -15%, 피격 시 화염이 터져 나옵니다' },
    skills: [
      { name: '화염 숨결', icon: '염', desc: '1.5초간 바라보는 쪽으로 불을 뿜습니다', cd: 10 },
      { name: '용강', icon: '용', desc: '날아올라 적 한가운데로 떨어지고 땅을 불태웁니다 (무적)', cd: 14 },
    ],
  },
  {
    id: 'j_chrono', name: '시간술사', rarity: 'legendary', price: 22000, a: 0x7ae8e0, b: 0xfff0b8, desc: '멈추고, 되감습니다.',
    trait: { name: '가속된 시간', desc: '패리하면 스킬 쿨타임 1초 감소, 퍼펙트는 2.5초' },
    skills: [
      { name: '시간 정지', icon: '정', desc: '3초간 적과 탄환을 멈추고, 풀릴 때 한꺼번에 터뜨립니다', cd: 22 },
      { name: '시간 역행', icon: '역', desc: '3초 전 위치와 체력으로 되돌아가며 지나온 길을 터뜨립니다', cd: 16 },
    ],
  },
  {
    id: 'j_blood', name: '혈월의 군주', rarity: 'mythic', price: 48000, a: 0xff2a4a, b: 0xffb0b8, desc: '붉은 달 아래에서 왕이 됩니다.',
    trait: { name: '흡혈', desc: '주는 피해의 3%만큼 체력 회복 (초당 최대 6)' },
    skills: [
      { name: '핏빛 창', icon: '창', desc: '바닥에서 창이 부채꼴로 솟아 적을 꿰어 묶습니다', cd: 9 },
      { name: '혈월', icon: '월', desc: '6초간 붉은 달이 떠 화면 안 모든 적의 피를 빨아들입니다', cd: 24 },
    ],
  },
  {
    id: 'j_star', name: '별의 인도자', rarity: 'transcendent', price: 95000, a: 0x9a8aff, b: 0x9af6ff, desc: '별을 부르고, 별을 삼킵니다.',
    trait: { name: '별의 축복', desc: '모든 피해 +15%, 스킬 쿨타임 -20%' },
    skills: [
      { name: '블랙홀', icon: '흑', desc: '적을 빨아들인 뒤 초신성으로 폭발합니다', cd: 15 },
      { name: '유성우', icon: '유', desc: '유성 16개가 적에게 쏟아집니다', cd: 20 },
    ],
  },
  {
    id: 'j_arcade', name: '오락실의 제왕', rarity: 'relic', price: 120000, stage: 14, a: 0x5ae8ff, b: 0xffe04a, desc: '동전 하나면 충분합니다.',
    trait: { name: '콘티뉴', desc: '판마다 한 번, 쓰러질 피해를 받으면 체력 40%로 되살아나며 주위를 날려 버립니다. 4초 안에 처치를 이어 갈 때마다 피해 +1% (최대 +20%)' },
    skills: [
      { name: '강철 공', icon: '공', desc: '묵직한 강철 공이 5초간 화면 안을 튕겨 다닙니다. 부딪칠 때마다 빨라지고, 끝나면 터집니다', cd: 11 },
      { name: '네온 미로', icon: '미', desc: '적이 가장 몰린 곳을 빛의 벽 세 겹으로 가두고 감전시킨 뒤, 벽이 좁혀 들며 터집니다', cd: 13 },
    ],
  },
  {
    id: 'j_heaven', name: '하늘의 전령', rarity: 'relic', price: 120000, stage: 24, a: 0x9ac8ff, b: 0xffe9a8, desc: '발끝이 닿은 곳마다 깃털이 남습니다.',
    trait: { name: '빛의 걸음', desc: '이동 속도 +10%. 대시한 자리에서 깃털 4개가 떠올라 가까운 적에게 날아가 꽂힙니다' },
    skills: [
      { name: '무지개다리', icon: '무', desc: '적이 몰린 곳까지 무지개를 놓아 닿은 적을 태우고, 일곱 빛깔이 차례로 흘러내려 터집니다', cd: 11 },
      { name: '승천', icon: '승', desc: '빛의 원 안에 있는 적을 모두 하늘로 띄웠다가 한꺼번에 내리꽂습니다', cd: 13 },
    ],
  },
  {
    id: 'j_legacy', name: '용사', rarity: 'relic', price: 120000, stage: 34, a: 0x5ab4ff, b: 0xffd86a, desc: '모험은 언제나 레벨 1에서 시작합니다.',
    trait: { name: '레벨 업', desc: '전투 중 레벨이 오를 때마다 충격파가 퍼지고 체력을 12 회복합니다. 레벨마다 피해 +1% (최대 +20%)' },
    skills: [
      { name: '전설의 검', icon: '검', desc: '적이 몰린 땅에서 거대한 검이 솟아 모두 기절시키고, 빛으로 부서지며 한 번 더 터집니다', cd: 11 },
      { name: '동료의 지원', icon: '동', desc: '전사가 휩쓸고, 마법사가 불과 얼음을 떨어뜨리고, 궁수가 화살 일곱 발을 쏩니다', cd: 13 },
    ],
  },
  {
    id: 'j_xmas', name: '성야의 배달부', rarity: 'limited', price: 0, a: 0xff6a5a, b: 0xfff0d8, desc: '오늘 밤 안에 모두에게 하나씩.',
    trait: { name: '깜짝 선물', desc: '모든 피해 +12%. 처치한 적이 12% 확률로 선물을 남깁니다. 주우면 체력 4 회복, 주위에 폭죽이 터집니다' },
    skills: [
      { name: '선물 보따리', icon: '선', desc: '적 무리 위로 선물 10개가 쏟아지고, 마지막에 거대한 선물이 떨어져 터집니다', cd: 11 },
      { name: '썰매 질주', icon: '썰', desc: '빛의 썰매를 타고 적을 뚫고 달려 양옆으로 날려 버립니다 (무적)', cd: 9 },
    ],
  },
];
export const jobById = (id: string) => JOBS.find((j) => j.id === id) ?? JOBS[0];

export const ENHANCE_MAX = 5;
export const ENHANCE_BONUS = 0.08;

// ---------------- in-run upgrades ----------------
export interface Mods {
  gunDmg: number;
  fireRate: number;
  reloadSpd: number;
  mag: number;
  pierce: number;
  crit: number;
  extra: number;
  ricochet: number;
  swordDmg: number;
  reach: number;
  swordCd: number;
  parryWin: number;
  parryWave: number;
  parryReload: number;
  speed: number;
  maxHp: number;
  regen: number;
  magnet: number;
  dashCd: number;
  goldMul: number;
  skillCd: number;
  skillDmg: number;
  /** the skill tree's own (tree.ts): share of a blow turned away, falls survived, health per perfect parry, upgrades to start with */
  armor: number;
  grit: number;
  balm: number;
  head: number;
}

export const baseMods = (): Mods => ({
  gunDmg: 1, fireRate: 1, reloadSpd: 1, mag: 1, pierce: 0, crit: 0, extra: 0, ricochet: 0,
  swordDmg: 1, reach: 1, swordCd: 1, parryWin: 0, parryWave: 0, parryReload: 0,
  speed: 1, maxHp: 100, regen: 0, magnet: 38, dashCd: 1, goldMul: 1, skillCd: 1, skillDmg: 1,
  armor: 0, grit: 0, balm: 0, head: 0,
});

export interface Upgrade {
  id: string;
  name: string;
  desc: string;
  max: number;
  tag: '총' | '검' | '몸' | '술';
  apply: (m: Mods) => void;
}

export const UPGRADES: Upgrade[] = [
  { id: 'gd', tag: '총', name: '강화 탄두', desc: '총 피해 +18%', max: 6, apply: (m) => (m.gunDmg += 0.18) },
  { id: 'fr', tag: '총', name: '가벼운 방아쇠', desc: '연사 속도 +14%', max: 5, apply: (m) => (m.fireRate += 0.14) },
  { id: 'rl', tag: '총', name: '빠른 손', desc: '재장전 속도 +18%', max: 4, apply: (m) => (m.reloadSpd += 0.18) },
  { id: 'mg', tag: '총', name: '확장 탄창', desc: '탄창 +30%', max: 4, apply: (m) => (m.mag += 0.3) },
  { id: 'pc', tag: '총', name: '철갑탄', desc: '관통 +1', max: 3, apply: (m) => (m.pierce += 1) },
  { id: 'cr', tag: '총', name: '급소 사격', desc: '치명타 확률 +8%', max: 4, apply: (m) => (m.crit += 0.08) },
  { id: 'ex', tag: '총', name: '쌍발 사격', desc: '한 번에 탄 +1발', max: 2, apply: (m) => (m.extra += 1) },
  { id: 'rc', tag: '총', name: '도탄', desc: '명중한 탄이 근처 적에게 도탄 +1', max: 3, apply: (m) => (m.ricochet += 1) },
  { id: 'sd', tag: '검', name: '숫돌', desc: '검 피해 +22%', max: 6, apply: (m) => (m.swordDmg += 0.22) },
  { id: 'sr', tag: '검', name: '긴 칼날', desc: '검 사거리 +12%', max: 4, apply: (m) => (m.reach += 0.12) },
  { id: 'sc', tag: '검', name: '검술 수련', desc: '검 쿨타임 -10%', max: 4, apply: (m) => (m.swordCd -= 0.1) },
  { id: 'pw', tag: '검', name: '간파', desc: '패리 판정 시간 +0.035초', max: 3, apply: (m) => (m.parryWin += 0.035) },
  { id: 'pv', tag: '검', name: '반격 파동', desc: '패리 성공 시 주변에 충격파', max: 3, apply: (m) => (m.parryWave += 1) },
  { id: 'pr', tag: '검', name: '패리 리로드', desc: '패리 성공 시 즉시 재장전 + 다음 3발 치명타', max: 1, apply: (m) => (m.parryReload = 1) },
  { id: 'mv', tag: '몸', name: '가벼운 발', desc: '이동 속도 +9%', max: 4, apply: (m) => (m.speed += 0.09) },
  { id: 'hp', tag: '몸', name: '단단한 몸', desc: '최대 체력 +25 (회복)', max: 5, apply: (m) => (m.maxHp += 25) },
  { id: 'rg', tag: '몸', name: '재생', desc: '초당 체력 +0.6 회복', max: 4, apply: (m) => (m.regen += 0.6) },
  { id: 'mn', tag: '몸', name: '자석', desc: '줍기 범위 +35%', max: 3, apply: (m) => (m.magnet *= 1.35) },
  { id: 'dc', tag: '몸', name: '순보', desc: '대시 쿨타임 -18%', max: 3, apply: (m) => (m.dashCd -= 0.18) },
  { id: 'gm', tag: '몸', name: '탐욕', desc: '골드 획득 +20%', max: 3, apply: (m) => (m.goldMul += 0.2) },
  { id: 'kd', tag: '술', name: '비전 강화', desc: '직업 스킬 피해 +20%', max: 5, apply: (m) => (m.skillDmg += 0.2) },
  { id: 'kc', tag: '술', name: '명상', desc: '직업 스킬 쿨타임 -10%', max: 4, apply: (m) => (m.skillCd -= 0.1) },
];

export const gunLook = (d: GunDef): GunLook => d.look ?? d.kind;
export const swordLook = (d: SwordDef): SwordLook => d.look ?? d.kind;

export const gunById = (id: string) => GUNS.find((g) => g.id === id) ?? GUNS[0];
export const swordById = (id: string) => SWORDS.find((s) => s.id === id) ?? SWORDS[0];
export const skinById = (id: string) => SKINS.find((s) => s.id === id) ?? SKINS[0];
