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

const BOSS = 1.4, RELIC = 1.7;

export const AWAKEN_GUNS: Record<string, G> = {
  g_pistol: {
    name: '태엽 장인의 권총', power: '튕기는 톱니', desc: '탄환 대신 톱니를 쏩니다. 적을 뚫고 화면 끝에서 세 번 튕겨 돌아옵니다.',
    ramp: [0x3a1e14, 0xa85a2c, 0xf0a050, 0xffe6b4], c: 0xffa648, gun: { dmg: 24, rate: 3.6, mag: 16, tracer: 0xffb860, boss: BOSS },
  },
  g_revolver: {
    name: '석양의 무법자', power: '하이 눈', desc: '마지막 한 발은 보이는 적 여섯을 겨눈 뒤 한꺼번에 꿰뚫습니다. 혼자 남은 적은 여섯 발을 다 맞습니다.',
    ramp: [0x2c1018, 0x9a2c24, 0xf0703a, 0xffe0a0], c: 0xff7a3a, gun: { dmg: 52, rate: 2.4, reload: 1.05, tracer: 0xff9a4a, boss: BOSS },
  },
  g_derringer: {
    name: '도박사의 두 발', power: '운명의 카드', desc: '쏠 때마다 카드를 뽑습니다. 스페이드는 관통, 다이아는 폭발, 클로버는 세 갈래, 하트는 체력 회복.',
    ramp: [0x1c1a30, 0x5a5490, 0xd8d4f0, 0xffffff], c: 0xff5a78, gun: { dmg: 64, rate: 4, reload: 0.55, tracer: 0xffe0ea, boss: BOSS },
  },
  g_smg: {
    name: '여왕벌', power: '벌떼', desc: '다섯 발을 맞힐 때마다 벌이 깨어납니다. 벌은 알아서 적을 쫓아가 네 번 쏩니다.',
    ramp: [0x2a1c08, 0x7a5410, 0xf4bc2c, 0xfff2a8], c: 0xffc83a, gun: { dmg: 13, mag: 42, tracer: 0xffd860, boss: BOSS },
  },
  g_lever: {
    name: '마하 카빈', power: '음속탄', desc: '총알이 소리보다 빠릅니다. 지나간 길 양옆으로 충격파가 퍼져 스치기만 해도 다칩니다.',
    ramp: [0x10222e, 0x2c6a86, 0x7ad0ea, 0xf0fcff], c: 0x8ae4ff, gun: { dmg: 68, rate: 1.8, pierce: 4, tracer: 0xc8f4ff, boss: BOSS },
  },
  g_rifle: {
    name: '삼각 봉쇄소총', power: '삼각 봉쇄', desc: '세 발이 한 번에 삼각형의 꼭짓점이 됩니다. 삼각형이 닫히며 안에 있는 적을 끌어모아 벱니다.',
    ramp: [0x0c2820, 0x1e7a5c, 0x5ae4a8, 0xe0fff0], c: 0x5affb4, gun: { dmg: 17, mag: 36, tracer: 0x9affd0, boss: BOSS },
  },
  g_mpistol: {
    name: '쌍둥이 기관권총', power: '도플갱어', desc: '총이 하나 더 떠오릅니다. 내가 쏠 때마다 다른 적을 노려 같이 쏘고, 보스가 있으면 둘이 함께 노립니다.',
    ramp: [0x141430, 0x44409a, 0x9a8cff, 0xf0ecff], c: 0xa090ff, gun: { dmg: 18, rate: 9.5, mag: 32, range: 190, tracer: 0xc8c0ff, boss: BOSS },
  },
  g_flare: {
    name: '공습 신호탄', power: '융단 폭격', desc: '신호탄이 터진 자리로 폭격기가 지나가며 폭탄 다섯 발을 떨어뜨립니다.',
    ramp: [0x301010, 0xa82a1a, 0xff7038, 0xffe08a], c: 0xff5a3a, gun: { dmg: 92, rate: 1.5, splash: 30, tracer: 0xff6a3a, boss: BOSS },
  },
  g_shotgun: {
    name: '만유인력 산탄총', power: '되돌아오는 산탄', desc: '산탄이 허공에 멈췄다가 총으로 되돌아옵니다. 갈 때 한 번, 올 때 한 번 적을 꿰뚫습니다.',
    ramp: [0x180e34, 0x5230a8, 0xa88aff, 0xf4ecff], c: 0x9a6aff, gun: { dmg: 25, pellets: 8, rate: 1.45, reload: 0.28, range: 185, tracer: 0xb89aff, boss: 1.8 },
  },
  g_sniper: {
    name: '궤도 저격총', power: '위성 조사', desc: '쏜 자리를 따라 하늘에서 광선이 내려와, 먼 곳부터 내 앞까지 태우며 훑습니다.',
    ramp: [0x0c1c30, 0x2a5a80, 0x8ad0f0, 0xffffff], c: 0x5ad4ff, gun: { dmg: 126, rate: 1.05, reload: 1.7, tracer: 0xaeeaff, boss: BOSS },
  },
  g_dbarrel: {
    name: '얼음과 불의 쌍발', power: '빙화', desc: '첫 발은 적을 얼리고, 둘째 발은 얼어붙은 적을 불길로 깨뜨려 주변까지 터뜨립니다.',
    ramp: [0x10283c, 0x3a7aa0, 0xa8e0f4, 0xffffff], c: 0x7ad8ff, gun: { dmg: 32, reload: 0.5, spread: 0.3, pierce: 3, range: 185, tracer: 0xffa060, boss: 2 },
  },
  g_laser: {
    name: '임계 광자포', power: '임계 방출', desc: '과열되는 순간 쌓인 열을 굵은 광선으로 한꺼번에 뿜습니다. 광선은 조준을 따라 움직입니다.',
    ramp: [0x24103c, 0x8a3aa0, 0xff8ae0, 0xffffff], c: 0xff6ad8, gun: { dmg: 21, rate: 8, tracer: 0xff9ae8, boss: BOSS },
  },
  g_cannon: {
    name: '구르는 공성포', power: '포환', desc: '탄환 대신 쇠공이 굴러갑니다. 적을 칠 때마다 커지고, 다 구르면 커진 만큼 크게 터집니다.',
    ramp: [0x1c1c26, 0x5a5a6e, 0xc0a878, 0xfff0c8], c: 0xffb050, gun: { dmg: 145, rate: 1.15, tracer: 0xffd08a, boss: BOSS },
  },
  g_musket: {
    name: '유령 연대의 머스킷', power: '일제 사격', desc: '쏠 때마다 옛 연대의 유령 여섯이 뒤에 늘어서서 함께 사격합니다.',
    ramp: [0x10302e, 0x2e706a, 0x8ae0cc, 0xf0fff8], c: 0x5af0d8, gun: { dmg: 182, reload: 1.9, tracer: 0xc8fff0, boss: BOSS },
  },
  g_nail: {
    name: '회로 못총', power: '합선', desc: '못 아홉 발마다 못 박힌 적들이 회로로 이어지고, 전류가 두 번 흘러 선에 닿은 적까지 태웁니다.',
    ramp: [0x0c2c1c, 0x1e6a40, 0xe09a4a, 0xf0ffe8], c: 0x4aff9a, gun: { dmg: 20, rate: 8, reload: 1.4, tracer: 0xa8ffc8, boss: BOSS },
  },
  g_crossbow: {
    name: '가시숲 석궁', power: '가시덩굴', desc: '화살이 박힌 자리에서 가시덩굴이 자라나 적을 묶고 세 번 조입니다.',
    ramp: [0x14240c, 0x3a6a24, 0x9ad85a, 0xf4ffd8], c: 0x8aff5a, gun: { dmg: 80, rate: 1.6, mag: 6, reload: 1.5, tracer: 0xd0ff9a, boss: BOSS },
  },
  g_harpoon: {
    name: '해일의 작살포', power: '해일', desc: '작살 뒤로 바다가 밀려옵니다. 넓은 파도가 적을 한꺼번에 쓸어 갑니다.',
    ramp: [0x0a1c3c, 0x1c5a9a, 0x5ac0f0, 0xf0fcff], c: 0x3aa8f0, gun: { dmg: 195, reload: 1.7, tracer: 0xa0e4ff, boss: BOSS },
  },
  g_blunder: {
    name: '종말의 나팔총', power: '종말의 나팔', desc: '총성이 세 번의 나팔 소리가 되어 부채꼴로 퍼져 나가며 앞의 적을 모두 때리고 밀어냅니다.',
    ramp: [0x2c1408, 0x8a4a12, 0xf0b43a, 0xfff4c8], c: 0xffb83a, gun: { dmg: 36, reload: 1.1, range: 185, tracer: 0xffd070, boss: 2 },
  },
  g_slayer: {
    name: '신을 겨눈 대물총', power: '왕관 사냥', desc: '맞힐 때마다 적 머리 위에 왕관의 뿔이 하나씩 서고, 네 번째에 왕관이 부서지며 큰 피해를 줍니다.',
    ramp: [0x240c14, 0x8a2430, 0xf0c04a, 0xfff8d8], c: 0xffc84a, gun: { dmg: 104, rate: 1.05, reload: 1.7, boss: 3, tracer: 0xffd86a },
  },
  g_minigun: {
    name: '강철 폭풍', power: '탄피 회오리', desc: '탄피가 떨어지지 않고 내 주위를 맴돌며 적을 긁습니다. 서른 개가 모이면 사방으로 한꺼번에 터져 나갑니다.',
    ramp: [0x2a1c10, 0x8a5a20, 0xf0bc50, 0xfff4c0], c: 0xffc04a, gun: { dmg: 19, mag: 220, reload: 2.4, tracer: 0xffe08a, boss: BOSS },
  },
  g_railgun: {
    name: '심야 급행 레일건', power: '유령 열차', desc: '빔이 지나간 자리에 선로가 깔리고, 네 칸짜리 열차가 달려와 적을 치고 지나갑니다.',
    ramp: [0x101c2c, 0x2c5478, 0x7ac4e8, 0xf4fdff], c: 0x6ad8ff, gun: { dmg: 290, rate: 0.95, mag: 5, reload: 2, tracer: 0xa8f0ff, boss: BOSS },
  },
  g_launcher: {
    name: '불꽃놀이 발사기', power: '오색 불꽃', desc: '유탄이 터진 자리에서 폭죽 다섯 발이 솟아 저마다 다른 색 꽃으로 터집니다.',
    ramp: [0x2a1238, 0x8a2c6a, 0xff8a5a, 0xfff0b0], c: 0xff7a9a, gun: { dmg: 130, rate: 1.35, mag: 8, reload: 0.28, tracer: 0xffc85a, boss: BOSS },
  },
  g_tesla: {
    name: '뇌운 코일건', power: '먹구름', desc: '번개를 열 번 맞히면 먹구름이 생깁니다. 구름은 적을 따라다니며 계속 벼락을 내립니다.',
    ramp: [0x141c34, 0x3c5480, 0x9ac4e8, 0xffffff], c: 0x7ac8ff, gun: { dmg: 21.5, rate: 6, mag: 28, reload: 1.1, tracer: 0xb8e8ff, boss: BOSS },
  },
  g_drum: {
    name: '지뢰 살포기', power: '지뢰밭', desc: '두 발마다 지뢰 두 개를 뿌립니다. 밟은 적은 크게 다칩니다.',
    ramp: [0x1c2010, 0x5a6628, 0xc8d060, 0xfcffd0], c: 0xd0e04a, gun: { dmg: 27, rate: 3.6, mag: 24, reload: 1.6, range: 185, tracer: 0xe8f08a, boss: 1.8 },
  },
  g_dragon: {
    name: '용왕의 숨결', power: '화룡 강림', desc: '마흔네 발마다 총구에서 불의 용이 튀어나와 적 사이를 헤엄치며 물어뜯습니다.',
    ramp: [0x340c0a, 0xb0341a, 0xffa03a, 0xfff0b8], c: 0xff7a2a, gun: { dmg: 22, mag: 240, reload: 2.3, tracer: 0xffa04a, boss: BOSS },
  },
  g_nova: {
    name: '행성계 성운포', power: '태양과 세 행성', desc: '폭발한 자리에 작은 태양이 남고 행성 셋이 돌며 적을 칩니다. 끝에는 전부 태양으로 떨어져 초신성이 됩니다.',
    ramp: [0x240c34, 0x7a3aa0, 0xff9ae8, 0xffffff], c: 0xff9af0, gun: { dmg: 275, rate: 0.9, mag: 5, reload: 2, tracer: 0xffb8f4, boss: BOSS },
  },
  g_void: {
    name: '차원문 저격총', power: '차원문', desc: '탄환이 문으로 들어가 적을 둘러싼 세 개의 문에서 다시 쏟아져 나옵니다.',
    ramp: [0x140a28, 0x5a32a0, 0xc09aff, 0xffffff], c: 0xa86aff, gun: { dmg: 250, rate: 1.25, mag: 7, reload: 1.5, tracer: 0xdcc0ff, boss: BOSS },
  },
  g_leech: {
    name: '심장 박동 기관단총', power: '혈관 연결', desc: '여덟 발을 맞힐 때마다 적과 내가 혈관으로 이어집니다. 셋까지 이어지고, 맥박마다 피를 빨아 옵니다.',
    ramp: [0x2c0810, 0x8a1a30, 0xff5a72, 0xffe0e4], c: 0xff3a54, gun: { dmg: 18, mag: 48, reload: 1.15, tracer: 0xff7a8a, boss: 1.8, drain: 0.025 },
  },
  g_meteor: {
    name: '산을 부르는 유성포', power: '거대 운석', desc: '세 번째 포탄마다 하늘에서 바위산이 떨어집니다.',
    ramp: [0x241416, 0x6a3a34, 0xe08a5a, 0xffe8c0], c: 0xff8a3a, gun: { dmg: 158, rate: 1.55, tracer: 0xffa85a, boss: 1.8 },
  },
  g_lord: {
    name: '붉은 성채의 주포', power: '붉은 바둑판', desc: '세 발째마다 맞은 자리에 바둑판이 깔립니다. 검은 칸이 먼저, 붉은 칸이 뒤이어 솟구칩니다.',
    ramp: [0x2a060c, 0x9a1c20, 0xff5a40, 0xffe0a0], c: 0xff5a3a, gun: { dmg: 120, mag: 9, reload: 1.15, boss: RELIC },
  },
  g_dusk: {
    name: '개기월식', power: '두 달의 만남', desc: '금빛 달과 보랏빛 달을 함께 쏩니다. 튕기던 두 달이 한자리에서 만나면 월식이 일어나 터집니다.',
    ramp: [0x1a0c30, 0x5a3498, 0xff9a4a, 0xfff0d0], c: 0xff9a4a, gun: { dmg: 30, mag: 10, reload: 0.95, boss: RELIC },
  },
  g_rime: {
    name: '절대영도', power: '눈꽃 개화', desc: '광선이 냉기를 쌓습니다. 가득 차면 적의 몸에서 거대한 눈꽃이 피어나고, 깨지며 한 번 더 벱니다.',
    ramp: [0x0c2444, 0x3a86c0, 0x9aeaff, 0xffffff], c: 0x8af0ff, gun: { dmg: 17, mag: 72, reload: 1.1, boss: RELIC },
  },
  g_arcade: {
    name: '올 클리어', power: '보너스 스테이지', desc: '18발마다 빛줄기가 화면을 훑으며 적 열둘에게 표적을 걸고, 한꺼번에 쏘아 맞힙니다.',
    ramp: [0x1c0c48, 0x6a3ad8, 0x5ae8ff, 0xffffff], c: 0x5ae8ff, gun: { dmg: 69, rate: 5, mag: 40, reload: 1.05, boss: RELIC },
  },
  g_heaven: {
    name: '완전한 빛', power: '하얀 포성', desc: '26번 맞힐 때마다 유리 조각이 모여 거대한 총이 되고, 적이 몰린 쪽으로 화면을 가로지르는 빛을 쏩니다.',
    ramp: [0x2a3a86, 0xe0a848, 0xfff2cc, 0xffffff], c: 0xffd070, gun: { dmg: 76, rate: 4.3, mag: 32, reload: 1, boss: RELIC },
  },
  g_legacy: {
    name: '금지된 마지막 장', power: '찢겨 나간 책장', desc: '마법을 22번 쓸 때마다 책장이 한꺼번에 찢겨 나가 전장에 흩날리고, 떨어진 자리마다 적힌 마법이 터집니다.',
    ramp: [0x240a3a, 0x7a2a8a, 0xff9ac0, 0xfff0e0], c: 0xd86aff, gun: { dmg: 100, rate: 3.3, mag: 22, reload: 1.1, boss: RELIC },
  },
  g_xmas: {
    name: '썰매를 부르는 선물포', power: '한밤의 썰매', desc: '선물이 다섯 번 터질 때마다 빛의 썰매가 하늘을 가로지르며 적들 위로 선물을 쏟아붓습니다.',
    ramp: [0x0c2a1c, 0x2a8a4a, 0xffc85a, 0xfff8e8], c: 0xffd05a, gun: { dmg: 118, rate: 2.5, mag: 14, tracer: 0xffd890, boss: RELIC },
  },
  g_origin: {
    name: '천지창조', power: '네 줄 지우기', desc: '조각이 두 번 무너질 때마다 하늘에서 우물이 내려옵니다. 긴 조각이 꽂히면 네 줄이 한꺼번에 지워집니다.',
    ramp: [0x1a1424, 0x9a6c20, 0xffd060, 0xffffff], c: 0xffd86a, gun: { dmg: 48, mag: 36, reload: 1.25, boss: RELIC },
  },
};

export const AWAKEN_SWORDS: Record<string, S> = {
  s_dagger: {
    name: '녹슬지 않는 단검', power: '단검 세례', desc: '벨 때마다 등 뒤에 단검 네 자루가 떠올라 차례로 날아가 꽂힙니다.',
    ramp: [0x10302c, 0x3a8a7a, 0xa8f0dc, 0xffffff], c: 0x7af0d0, sword: { dmg: 40, reach: 24, parry: 0.18, color: 0xa8f0dc, boss: BOSS },
  },
  s_longsword: {
    name: '왕의 롱소드', power: '하늘의 검', desc: '벨 때마다 하늘에서 검이 떨어져 꽂힙니다. 마지막 찌르기에는 거대한 검이 떨어집니다.',
    ramp: [0x1a2048, 0x4a5cb0, 0xb8c8ff, 0xffffff], c: 0x9ab4ff, sword: { dmg: 56, reach: 30, parry: 0.2, color: 0xc8d4ff, boss: BOSS },
  },
  s_saber: {
    name: '기병대장의 세이버', power: '기마 돌격', desc: '벤 방향으로 창날 세 개가 나란히 돌격하며 적을 밀어냅니다.',
    ramp: [0x101c3c, 0x2a58b0, 0x6ab0ff, 0xf0f8ff], c: 0x5aa4ff, sword: { dmg: 42, reach: 28, parry: 0.19, color: 0x8ac4ff, boss: BOSS },
  },
  s_cleaver: {
    name: '도살자의 클리버', power: '토막', desc: '가까운 적에게 자르는 선을 긋고 큰 칼로 내리칩니다. 체력이 4분의 1도 안 남은 적은 바로 쓰러집니다.',
    ramp: [0x240a10, 0x7a1a26, 0xd85a5a, 0xffe0d8], c: 0xff4a52, sword: { dmg: 52, reach: 23, parry: 0.17, color: 0xffa8a0, boss: BOSS },
  },
  s_tanto: {
    name: '그림자 탄토', power: '그림자 찌르기', desc: '벨 때마다 그림자 분신 둘이 적의 등 뒤에 나타나 꿰뚫고 지나갑니다.',
    ramp: [0x120818, 0x4a1e6a, 0xa85ae0, 0xf4e0ff], c: 0xb45aff, sword: { dmg: 36, reach: 25, parry: 0.19, color: 0xd0a0ff, boss: BOSS },
  },
  s_gladius: {
    name: '백인대장의 검', power: '방패벽', desc: '벤 자리에 방패 다섯 장이 솟아 적을 밀치고, 서 있는 동안 날아오는 탄환을 튕겨 냅니다.',
    ramp: [0x381408, 0x9a3a1c, 0xe8b04a, 0xfff0c0], c: 0xffb84a, sword: { dmg: 54, reach: 27, parry: 0.2, color: 0xffe0a0, boss: BOSS },
  },
  s_rapier: {
    name: '장미의 레이피어', power: '장미꽃', desc: '찌른 자리에 장미가 피어나 꽃잎이 소용돌이치며 여러 번 벱니다.',
    ramp: [0x300a1e, 0x9a1e50, 0xff7aa4, 0xffeaf2], c: 0xff5a90, sword: { dmg: 36, reach: 41, parry: 0.27, color: 0xffc0d4, boss: BOSS },
  },
  s_katar: {
    name: '맹수의 카타르', power: '할퀴기', desc: '찌를 때마다 앞쪽의 공간이 거대한 발톱 세 줄로 찢어집니다.',
    ramp: [0x281408, 0x8a4a14, 0xf0a03a, 0xfff0c8], c: 0xff9a2a, sword: { dmg: 20, reach: 26, parry: 0.23, color: 0xffd08a, boss: BOSS },
  },
  s_spear: {
    name: '꿰뚫는 용창', power: '투창', desc: '찌르기와 함께 빛의 창이 날아가 줄지어 선 적을 모두 꿰뚫고, 되돌아오며 한 번 더 꿰뚫습니다.',
    ramp: [0x0a2a1a, 0x1e7a44, 0x7af08a, 0xf0ffe8], c: 0x6aff8a, sword: { dmg: 56, reach: 52, parry: 0.23, color: 0xb0ffc0, boss: BOSS },
  },
  s_axe: {
    name: '돌아오는 도끼', power: '회귀', desc: '내리찍을 때마다 도끼의 혼이 빙글빙글 날아갔다가 휘어져 손으로 돌아옵니다.',
    ramp: [0x141c2c, 0x44607a, 0xa8d0e0, 0xffffff], c: 0x8ad0f0, sword: { dmg: 58, reach: 26, parry: 0.18, color: 0xc0e8f8, boss: BOSS },
  },
  s_katana: {
    name: '그믐달 카타나', power: '잔월', desc: '벤 자리가 그믐달처럼 허공에 남았다가 한 박자 뒤에 다시 베입니다. 마지막 베기는 달을 셋으로 가릅니다.',
    ramp: [0x10162e, 0x3a4a8a, 0xb0c4ff, 0xffffff], c: 0x9ab8ff, sword: { dmg: 64, reach: 36, parry: 0.21, color: 0xd8e4ff, boss: BOSS },
  },
  s_greatsword: {
    name: '거신의 대검', power: '거신의 일격', desc: '휘두른 뒤 거인의 대검이 같은 궤적을 따라 훨씬 넓게 휩씁니다.',
    ramp: [0x2a1810, 0x7a4a30, 0xe0b088, 0xfff4e4], c: 0xffa860, sword: { dmg: 86, reach: 42, parry: 0.23, color: 0xf0d0b0, boss: BOSS },
  },
  s_nodachi: {
    name: '태풍의 노다치', power: '용오름', desc: '벨 때마다 용오름이 일어나 적을 쫓아가 빨아들이며 계속 벱니다.',
    ramp: [0x0e2834, 0x2e6e88, 0x8ae0f0, 0xffffff], c: 0x7ae0ff, sword: { dmg: 50, reach: 48, parry: 0.21, color: 0xc0f0ff, boss: BOSS },
  },
  s_twinblade: {
    name: '쌍성검', power: '공전', desc: '두 칼날이 갈라져 나와 내 주위를 돌며 넓게 퍼졌다가 돌아옵니다.',
    ramp: [0x2a1420, 0x8a4430, 0xffb070, 0xfff6e0], c: 0xff9a5a, sword: { dmg: 27, reach: 25, parry: 0.23, color: 0xffd0a0, boss: BOSS },
  },
  s_whip: {
    name: '천 갈래 사복검', power: '꿰어 조이기', desc: '칼끝이 혼자 달려 나가 적 여섯을 차례로 꿰고, 줄을 당겨 한데 조이며 벱니다.',
    ramp: [0x0c2a24, 0x1e7a5e, 0x7af0b8, 0xf4fff8], c: 0x5af0b0, sword: { dmg: 57, reach: 64, parry: 0.2, color: 0xb0ffd8, boss: BOSS },
  },
  s_halberd: {
    name: '근위대장의 미늘창', power: '사방 봉쇄', desc: '근위대의 미늘창 네 자루가 사방에서 찔러 들어와 적을 그 자리에 묶습니다.',
    ramp: [0x141a34, 0x40508a, 0xb8c4f0, 0xffffff], c: 0x7a9aff, sword: { dmg: 60, reach: 54, parry: 0.23, color: 0xd0dcff, boss: BOSS },
  },
  s_hammer: {
    name: '대지를 깨우는 망치', power: '지진', desc: '내려친 자리부터 바닥이 고리 모양으로 차례차례 튀어 올라 적을 날려 버립니다.',
    ramp: [0x161c30, 0x46587e, 0xa0b8e0, 0xffffff], c: 0x8ab8ff, sword: { dmg: 98, reach: 37, parry: 0.23, color: 0xc0d0f0, boss: BOSS },
  },
  s_flamberge: {
    name: '불사조 플랑베르주', power: '불사조', desc: '벨 때마다 불새가 날아올라 적을 꿰뚫고, 스친 적은 계속 불탑니다. 마지막 베기의 새는 더 큽니다.',
    ramp: [0x3a0c08, 0xc83a14, 0xffa03a, 0xfff0b0], c: 0xff7a2a, sword: { dmg: 58, reach: 37, parry: 0.2, color: 0xffc070, boss: BOSS },
  },
  s_mace: {
    name: '왕좌를 부순 철퇴', power: '압쇄', desc: '내려친 적을 양쪽에서 돌벽이 덮쳐 으깹니다. 패리할 때마다 왕의 자세를 한 칸 더 깎습니다.',
    ramp: [0x241c14, 0x7a6038, 0xe8c878, 0xfffbe0], c: 0xffd070, sword: { dmg: 106, reach: 30, parry: 0.21, color: 0xf0dca8, boss: 1.8 },
  },
  s_scythe: {
    name: '명계의 낫', power: '영혼 참수', desc: '벤 자리 근처의 영혼이 몸에서 뽑혀 나오고, 낫이 영혼을 벱니다. 남은 적이 적을수록 더 깊게 벱니다.',
    ramp: [0x180e30, 0x4c3a90, 0xb8a4ff, 0xf8f4ff], c: 0x9a7aff, sword: { dmg: 80, reach: 46, parry: 0.26, color: 0xd0c0ff, boss: BOSS },
  },
  s_plasma: {
    name: '격자 플라즈마', power: '빛의 격자', desc: '벨 때마다 앞쪽에 광선 격자가 지나가며 안에 든 것을 바둑판처럼 썹니다.',
    ramp: [0x0c2438, 0x2a7a9a, 0x7af6ff, 0xffffff], c: 0x5ae8ff, sword: { dmg: 70, reach: 38, parry: 0.24, color: 0x9affff, boss: BOSS },
  },
  s_chainsword: {
    name: '폭주 체인소드', power: '구르는 톱날', desc: '톱날이 칼에서 튀어나와 바닥을 가르며 굴러갑니다. 적을 만나면 그 자리에 붙어 계속 갈아 냅니다.',
    ramp: [0x240e0c, 0x7a2c1c, 0xe89a6a, 0xfff0dc], c: 0xff6a3a, sword: { dmg: 50, reach: 31, parry: 0.19, color: 0xffa080, boss: BOSS },
  },
  s_glaive: {
    name: '만월의 글레이브', power: '달의 위상', desc: '벨 때마다 머리 위의 달이 차오르고 밀물이 퍼집니다. 네 번째에 보름달이 떨어집니다.',
    ramp: [0x101e38, 0x3a6090, 0xa8d8ff, 0xffffff], c: 0x9ad0ff, sword: { dmg: 100, reach: 48, parry: 0.26, color: 0xc8ecff, boss: BOSS },
  },
  s_void: {
    name: '공간을 끊는 검', power: '공간 절단', desc: '벤 선을 따라 화면이 통째로 어긋납니다. 선 위에 있던 적은 함께 잘립니다.',
    ramp: [0x100820, 0x4c2a8a, 0xb08aff, 0xf4ecff], c: 0xa86aff, sword: { dmg: 162, reach: 39, parry: 0.22, color: 0xc8a8ff, wave: 0, boss: BOSS },
  },
  s_star: {
    name: '은하수의 검', power: '오망성', desc: '적 위에 별을 한붓그리기로 그리며 다섯 번 베고, 다 그리면 별이 터집니다.',
    ramp: [0x3a2408, 0xb07a20, 0xffe08a, 0xffffff], c: 0xffd86a, sword: { dmg: 84, reach: 42, parry: 0.26, color: 0xfff4c0, wave: 0, boss: BOSS },
  },
  s_fang: {
    name: '밤의 귀족 레이피어', power: '박쥐 떼', desc: '찌를 때마다 박쥐 다섯 마리가 날아가 적을 물고, 돌아오며 한 번 더 뭅니다. 문 만큼 피를 되찾습니다.',
    ramp: [0x1c0a18, 0x6a1a38, 0xe85a7a, 0xffe4ea], c: 0xff3a5a, sword: { dmg: 44, reach: 45, parry: 0.32, color: 0xff9aac, boss: 1.8, drain: 0.035 },
  },
  s_thunder: {
    name: '뇌옥의 쌍날검', power: '벼락 감옥', desc: '벼락 여덟 줄기가 창살처럼 내리꽂혀 적을 가두고, 가운데에 큰 벼락이 떨어집니다.',
    ramp: [0x101a3c, 0x3454a8, 0x8ab8ff, 0xffffff], c: 0x7aa8ff, sword: { dmg: 42, reach: 31, parry: 0.26, color: 0xb0d0ff, boss: 1.8 },
  },
  s_lord: {
    name: '무너지는 옥좌', power: '쓰러지는 탑', desc: '벨 때마다 붉은 탑이 솟았다가 벤 쪽으로 쓰러져 길게 내리찍습니다. 마무리 일격의 탑은 더 큽니다.',
    ramp: [0x2a060c, 0x9a1c20, 0xff5a40, 0xffe0a0], c: 0xff5a3a, sword: { dmg: 118, reach: 46, parry: 0.28, color: 0xff7a5a, wave: 0, boss: RELIC },
  },
  s_dusk: {
    name: '밤을 걸어 둔 태도', power: '걸린 달', desc: '벤 자리마다 초승달이 허공에 걸립니다. 다섯 번째 달이 걸리면 모두 한 적에게 날아듭니다.',
    ramp: [0x1a0c30, 0x5a3498, 0xff9a4a, 0xfff0d0], c: 0xffa860, sword: { dmg: 88, reach: 40, parry: 0.28, color: 0xffb878, boss: RELIC },
  },
  s_rime: {
    name: '극광의 창', power: '오로라 바퀴', desc: '찌른 끝에서 다섯 갈래 오로라가 피어나 바퀴처럼 돌며 주위를 훑습니다.',
    ramp: [0x0c2444, 0x2a9a98, 0x8affd8, 0xffffff], c: 0x6affd8, sword: { dmg: 78, reach: 60, parry: 0.3, color: 0xc0fff0, boss: RELIC },
  },
  s_arcade: {
    name: '최후의 커맨드', power: '초필살기', desc: '커맨드 기술을 세 번 쓰면 게이지가 가득 차 초필살기가 나갑니다. 적이 몰린 곳을 아홉 번 연달아 치고 K.O.로 마무리합니다.',
    ramp: [0x240a4a, 0x7a2ad0, 0xff6ae0, 0xffffff], c: 0xff6ae0, sword: { dmg: 80, reach: 40, parry: 0.32, color: 0xffc0f4, boss: RELIC },
  },
  s_heaven: {
    name: '여섯 날개의 검', power: '날갯짓', desc: '일곱 번 벨 때마다 등 뒤에 여섯 날개가 펼쳐져 주위의 적과 탄환을 한 번에 쓸어 냅니다. 흩어진 깃털은 적을 찾아가 꽂힙니다.',
    ramp: [0x2a2a70, 0xd89a40, 0xfff0c0, 0xffffff], c: 0xffe0a0, sword: { dmg: 80, reach: 41, parry: 0.32, color: 0xfff0d0, boss: RELIC },
  },
  s_legacy: {
    name: '마왕을 벤 검', power: '두 검의 교차', desc: '연속 베기를 세 번 마무리할 때마다 하늘에서 성검과 마검이 떨어져 적이 몰린 곳에서 교차합니다.',
    ramp: [0x2a0a3a, 0xb02a5a, 0xffc070, 0xffffff], c: 0xff9a6a, sword: { dmg: 82, reach: 41, parry: 0.32, color: 0xffd8c0, boss: RELIC },
  },
  s_xmas: {
    name: '자정을 울리는 검', power: '자정', desc: '벨 때마다 발밑의 시계에 두 시간씩 불이 켜집니다. 열두 시가 되면 자정의 종이 세 번 울려 퍼지고, 닿은 적은 멈춥니다.',
    ramp: [0x3a0a12, 0xb8283a, 0xffc070, 0xffffff], c: 0xffc85a, sword: { dmg: 98, reach: 41, parry: 0.32, color: 0xffe8c0, boss: RELIC },
  },
  s_origin: {
    name: '종언의 검', power: '세 왕의 문양', desc: '벨 때마다 붉은 블록, 황혼의 십자 베기, 서리 별을 차례로 부릅니다. 네 번째에 셋이 합쳐져 터집니다.',
    ramp: [0x1a1424, 0x9a6c20, 0xffd060, 0xffffff], c: 0xffd86a, sword: { dmg: 74, reach: 40, parry: 0.32, color: 0xfff0b0, boss: RELIC },
  },
};

export const awakenOf = (id: string): (Awaken & { gun?: Partial<GunDef>; sword?: Partial<SwordDef> }) | undefined => AWAKEN_GUNS[id] ?? AWAKEN_SWORDS[id];
/** those awakened by hand: the event's own wake as gifts */
export const AWAKEN_COUNT = [...Object.keys(AWAKEN_GUNS), ...Object.keys(AWAKEN_SWORDS)].filter((id) => !id.endsWith('_xmas')).length;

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

const COST: Record<Rarity, number> = { common: 9000, uncommon: 12000, rare: 16000, epic: 22000, legendary: 28000, mythic: 38000, transcendent: 50000, relic: 60000, limited: 0, admin: 0 };
export const awakenCost = (r: Rarity) => COST[r];
