// The stages (called worlds in the code; realms.ts groups them into the worlds players see): each one has its own floor (floor/), enemy mix, bosses and music. The last boss in the list is the final one.
import { isLast } from './last';
import type { EType } from './enemies';
import type { Track } from '../engine/audio';
import { EVENT_WORLD, TIERS, isEventCode, tierOfCode } from './event';

export interface BossDef {
  /** match time (s) at which it may appear; it waits for the one before it to fall */
  at: number;
  type: EType;
  name: string;
  color: string;
  bar: string;
  hp: number;
  music: Track;
  /** a fixed blow strength instead of the usual one that grows with time */
  dmg?: number;
}
/** spawn weight by time: type, start time, base weight, growth per 100s */
type PoolRow = [EType, number, number, number];

export interface WorldDef {
  id: number;
  name: string;
  sub: string;
  /** enemy hp multiplier on top of the time scaling */
  hp: number;
  /** gold multiplier for drops and the bonus at the end: the harder a stage is, the more it pays (measured, see README) */
  gold: number;
  bosses: BossDef[];
  battle: Track;
  /** surviving the clock is not enough here: the final boss has to fall */
  toTheEnd?: boolean;
  /** no clock: a hall of machines, played in whatever order (halls.ts) */
  halls?: boolean;
  /** no clock either: floors that open once their gates and their master have fallen (climb.ts) */
  climb?: boolean;
  /** the event's world only: which of its difficulties this is */
  tier?: number;
  /** foes come at you this many more at a time than elsewhere, with elites close behind each other */
  busy?: number;
  /** whoever fights here keeps turning into something else (mutate.ts) */
  mutant?: boolean;
  /** quiet seconds between a boss falling and the next one */
  rest?: number;
  /** when the ring of foes closes in */
  swarms: number[];
  /** who comes, by how many bosses have fallen (the last mix stays) */
  pools: PoolRow[][];
  elites: (t: number, fallen: number) => EType[];
  swarm: [EType, EType][];
}

export const WORLDS: WorldDef[] = [
  {
    id: 1,
    name: '자정 회랑',
    sub: '보랏빛 석판 위의 첫 출격',
    hp: 1,
    gold: 1,
    bosses: [
      { at: 240, type: 'warden', name: '감시자 큐브', color: '#8adfff', bar: '#6aa8ff', hp: 4400, music: 'boss1', dmg: 44 },
      { at: 480, type: 'overlord', name: '붉은 군주', color: '#ff8aa0', bar: '#ff4a6a', hp: 11200, music: 'boss2', dmg: 60 },
    ],
    battle: 'battle',
    swarms: [180, 400],
    pools: [[
      ['grunt', 0, 10, 0],
      ['runner', 20, 6, 0],
      ['archer', 50, 2, 0.5],
      ['dasher', 90, 2, 0.5],
      ['brute', 130, 0.8, 0.33],
      ['caster', 200, 0.8, 0.33],
    ]],
    elites: (t) => (t > 200 ? ['brute', 'dasher', 'caster', 'archer'] : t > 100 ? ['dasher', 'archer', 'grunt'] : ['grunt', 'runner']),
    swarm: [['grunt', 'runner']],
  },
  {
    id: 2,
    name: '용광로 심층',
    sub: '쇳물이 흐르는 주조소 밑바닥',
    hp: 1.45,
    gold: 1.8,
    bosses: [
      { at: 240, type: 'golem', name: '용광로 골렘', color: '#ffb070', bar: '#ff7a2a', hp: 7000, music: 'boss3', dmg: 52 },
      { at: 480, type: 'duelist', name: '황혼 검객', color: '#d8c8ff', bar: '#a88aff', hp: 16000, music: 'boss4', dmg: 68 },
    ],
    battle: 'battle2',
    swarms: [180, 400],
    pools: [[
      ['splitter', 0, 8, 0],
      ['runner', 0, 4, 0],
      ['lancer', 25, 5, 0.6],
      ['shield', 60, 2.5, 0.6],
      ['sawyer', 35, 3, 0.4],
      ['mortar', 65, 1.6, 0.5],
      ['sniper', 100, 1.2, 0.4],
      ['brute', 200, 0.7, 0.3],
    ]],
    elites: (t) => (t > 200 ? ['shield', 'lancer', 'mortar', 'sniper', 'sawyer', 'brute'] : t > 90 ? ['lancer', 'shield', 'sawyer'] : ['splitter', 'lancer']),
    swarm: [['splitter', 'lancer']],
  },
  {
    id: 3,
    name: '서리 첨탑',
    sub: '빛이 얼어붙은 수정 탑 꼭대기',
    hp: 2.0,
    gold: 2.6,
    bosses: [
      { at: 240, type: 'crystal', name: '서리 수정', color: '#bff8ff', bar: '#5ad8ff', hp: 14000, music: 'boss5', dmg: 60 },
      { at: 480, type: 'crown', name: '빙결의 왕관', color: '#e8ecff', bar: '#9aa8ff', hp: 28000, music: 'boss6', dmg: 78 },
    ],
    battle: 'battle3',
    swarms: [180, 400],
    pools: [[
      ['shard', 0, 8, 0],
      ['runner', 0, 3, 0],
      ['blinker', 20, 4, 0.6],
      ['orbiter', 45, 2.6, 0.5],
      ['prism', 80, 1.6, 0.45],
      ['frost', 120, 1.2, 0.4],
      ['lancer', 150, 2, 0.4],
      ['brute', 230, 0.6, 0.3],
    ]],
    elites: (t) => (t > 200 ? ['frost', 'blinker', 'orbiter', 'prism', 'lancer'] : t > 90 ? ['blinker', 'orbiter', 'frost'] : ['shard', 'blinker']),
    swarm: [['shard', 'blinker']],
  },
  {
    id: 4,
    name: '종언의 옥좌',
    sub: '세 왕 너머, 마지막 전장',
    hp: 2.3,
    gold: 3.5,
    // the final boss of each world stands guard once more; what they leave behind wakes the last one
    bosses: [
      { at: 120, type: 'overlord', name: '붉은 군주 · 재림', color: '#ff8aa0', bar: '#ff4a6a', hp: 42000, music: 'boss2', dmg: 70 },
      { at: 240, type: 'duelist', name: '황혼 검객 · 재림', color: '#d8c8ff', bar: '#a88aff', hp: 60000, music: 'boss4', dmg: 80 },
      { at: 360, type: 'crown', name: '빙결의 왕관 · 재림', color: '#e8ecff', bar: '#9aa8ff', hp: 88000, music: 'boss6', dmg: 90 },
      { at: 480, type: 'origin', name: '태초의 큐브', color: '#ffe09a', bar: '#f0b848', hp: 125000, music: 'boss7', dmg: 62 },
    ],
    battle: 'battle4',
    toTheEnd: true,
    rest: 14,
    swarms: [80, 200, 320, 440],
    // the foes of each world come before its king, then all of them together
    pools: [
      [['grunt', 0, 8, 0], ['runner', 0, 5, 0], ['archer', 15, 3, 0], ['dasher', 35, 3, 0], ['brute', 60, 1, 0], ['caster', 75, 1.6, 0]],
      [['splitter', 0, 7, 0], ['lancer', 0, 5, 0], ['shield', 0, 3, 0], ['sawyer', 0, 3, 0], ['mortar', 150, 2, 0], ['sniper', 180, 1.5, 0]],
      [['shard', 0, 7, 0], ['blinker', 0, 5, 0], ['orbiter', 0, 3, 0], ['prism', 270, 2, 0], ['frost', 290, 2, 0], ['lancer', 0, 2, 0]],
      [['grunt', 0, 4, 0], ['shard', 0, 4, 0], ['dasher', 0, 3, 0], ['lancer', 0, 4, 0], ['blinker', 0, 4, 0], ['shield', 0, 2, 0], ['caster', 0, 1.4, 0], ['sawyer', 0, 2, 0], ['orbiter', 0, 2, 0], ['prism', 0, 1.6, 0], ['frost', 0, 1.4, 0], ['brute', 0, 1, 0]],
    ],
    elites: (_t, n) => ([['brute', 'dasher', 'caster'], ['shield', 'lancer', 'sawyer'], ['frost', 'blinker', 'orbiter']] as EType[][])[n] ?? ['frost', 'shield', 'brute', 'lancer', 'blinker'],
    swarm: [['grunt', 'runner'], ['splitter', 'lancer'], ['shard', 'blinker'], ['shard', 'dasher']],
  },
];

/** World Arcade, stage 1 */
WORLDS.push({
  id: 11,
  name: '블록 공장',
  sub: '조각이 쉬지 않고 쏟아지는 네온 공장',
  hp: 2.1,
  gold: 2.6,
  bosses: [
    { at: 240, type: 'press', name: '블록 프레스', color: '#ffd8a0', bar: '#ffb03a', hp: 15000, music: 'boss_press', dmg: 60 },
    { at: 480, type: 'tetra', name: '테트라', color: '#b0f0ff', bar: '#3ad8f4', hp: 30000, music: 'boss_tetra', dmg: 74 },
  ],
  battle: 'battle_blocks',
  swarms: [170, 390],
  pools: [[
    ['mino', 0, 10, 0],
    ['bar', 20, 3.4, 0.6],
    ['fall', 45, 2.3, 0.45],
    ['wall', 80, 1.8, 0.45],
    ['crate', 120, 1.2, 0.4],
    ['crane', 160, 1.5, 0.4],
  ]],
  elites: (t) => (t > 200 ? ['crate', 'wall', 'fall', 'bar', 'crane'] : t > 90 ? ['bar', 'fall', 'crate'] : ['mino', 'bar']),
  swarm: [['mino', 'bar'], ['mino', 'fall']],
});

/** World Arcade, stage 2 */
WORLDS.push({
  id: 12,
  name: '네온 미로',
  sub: '빛의 벽이 끝없이 이어지는 미로',
  hp: 2.35,
  gold: 3,
  bosses: [
    { at: 240, type: 'lock', name: '삼중 빗장', color: '#ecffb0', bar: '#d2ff52', hp: 18000, music: 'boss_lock', dmg: 64 },
    { at: 480, type: 'laby', name: '라비린스', color: '#ffc0ea', bar: '#ff62c8', hp: 35000, music: 'boss_laby', dmg: 78 },
  ],
  battle: 'battle_maze',
  swarms: [165, 385],
  pools: [[
    ['pip', 0, 10, 0],
    ['elbow', 20, 3.2, 0.6],
    ['racer', 45, 2, 0.45],
    ['lamp', 80, 1.2, 0.35],
    ['vault', 120, 1.2, 0.4],
    ['post', 160, 1.1, 0.35],
  ]],
  elites: (t) => (t > 200 ? ['vault', 'lamp', 'racer', 'elbow', 'post'] : t > 90 ? ['elbow', 'racer', 'vault'] : ['pip', 'elbow']),
  swarm: [['pip', 'elbow'], ['pip', 'racer']],
});

/** World Arcade, stage 3 */
WORLDS.push({
  id: 13,
  name: '핀볼 궁전',
  sub: '종과 전구가 쉬지 않는 황금빛 놀이판',
  hp: 2.7,
  gold: 3.3,
  bosses: [
    { at: 240, type: 'chrome', name: '크롬', color: '#ffc0cc', bar: '#ff5a74', hp: 20500, music: 'boss_chrome', dmg: 66 },
    { at: 480, type: 'jackpot', name: '잭팟', color: '#ffe490', bar: '#ffc840', hp: 39000, music: 'boss_jackpot', dmg: 80 },
  ],
  battle: 'battle_palace',
  swarms: [165, 385],
  pools: [[
    ['marble', 0, 10, 0],
    ['spring', 20, 2, 0.5],
    ['flipper', 45, 2.4, 0.5],
    ['coiner', 80, 0.7, 0.2],
    ['popper', 115, 1.4, 0.45],
    ['dicer', 150, 2, 0.5],
  ]],
  elites: (t) => (t > 200 ? ['popper', 'dicer', 'coiner', 'spring', 'flipper'] : t > 90 ? ['spring', 'flipper', 'popper'] : ['marble', 'spring']),
  swarm: [['marble', 'spring'], ['marble', 'flipper']],
});

/** World Heaven, stage 1: terraces over the evening clouds. Its two bosses hold their ground (see heavens.ts) */
WORLDS.push({
  id: 21,
  name: '하늘의 문',
  sub: '노을 구름 위의 대리석 길',
  hp: 3.5,
  gold: 5.5,
  bosses: [
    { at: 240, type: 'porta', name: '포르타', color: '#ffe9b0', bar: '#ffd070', hp: 64000, music: 'boss_porta', dmg: 68 },
    { at: 480, type: 'aureola', name: '아우레올라', color: '#fff4d8', bar: '#ffe0a0', hp: 112000, music: 'boss_aureola', dmg: 76 },
  ],
  battle: 'battle_heaven',
  swarms: [165, 385],
  pools: [[
    ['mote', 0, 10, 0],
    ['plume', 18, 2.2, 0.5],
    ['ray', 45, 2.2, 0.5],
    ['halo', 75, 0.9, 0.12],
    ['hymn', 110, 1.6, 0.4],
    ['keystone', 145, 1.5, 0.45],
  ]],
  elites: (t) => (t > 200 ? ['keystone', 'ray', 'hymn', 'plume', 'halo'] : t > 90 ? ['plume', 'ray', 'halo'] : ['mote', 'plume']),
  swarm: [['mote', 'plume'], ['mote', 'ray']],
});

/** World Heaven, stage 2: the garden of stars (garden.ts) */
WORLDS.push({
  id: 22,
  name: '별의 정원',
  sub: '별이 꽃처럼 피는 밤의 정원',
  hp: 3.8,
  gold: 6.2,
  bosses: [
    { at: 240, type: 'flora', name: '플로라', color: '#ffd0e4', bar: '#ff9ac8', hp: 70000, music: 'boss_flora', dmg: 70 },
    { at: 480, type: 'selene', name: '셀레네', color: '#d8e4ff', bar: '#a8c8ff', hp: 122000, music: 'boss_selene', dmg: 78 },
  ],
  battle: 'battle_garden',
  swarms: [165, 385],
  pools: [[
    ['glim', 0, 10, 0],
    ['dewdrop', 18, 2.2, 0.5],
    ['gemini', 45, 1.9, 0.45],
    ['dial', 75, 1.8, 0.45],
    ['briar', 110, 1.7, 0.4],
    ['topiary', 145, 1.5, 0.45],
  ]],
  elites: (t) => (t > 200 ? ['topiary', 'gemini', 'briar', 'dial', 'dewdrop'] : t > 90 ? ['dewdrop', 'gemini', 'dial'] : ['glim', 'dewdrop']),
  swarm: [['glim', 'dewdrop'], ['glim', 'dial']],
});

/** World Heaven, stage 3: the choir of light (choir.ts) */
WORLDS.push({
  id: 23,
  name: '빛의 성가대',
  sub: '빛이 노래하는 하늘의 대성당',
  hp: 4.2,
  gold: 7,
  bosses: [
    { at: 240, type: 'prisma', name: '프리즈마', color: '#e4f8ff', bar: '#8adcff', hp: 80000, music: 'boss_prisma', dmg: 74 },
    { at: 480, type: 'cantor', name: '칸토르', color: '#ffe8c0', bar: '#ffc870', hp: 138000, music: 'boss_cantor', dmg: 82 },
  ],
  battle: 'battle_choir',
  swarms: [160, 380],
  pools: [[
    ['taper', 0, 10, 0],
    ['chime', 18, 2.2, 0.5],
    ['quaver', 42, 1.9, 0.45],
    ['psalter', 72, 1.8, 0.45],
    ['lens', 105, 1.7, 0.4],
    ['pipe', 140, 1.5, 0.45],
  ]],
  elites: (t) => (t > 200 ? ['pipe', 'psalter', 'lens', 'quaver', 'chime'] : t > 90 ? ['chime', 'quaver', 'psalter'] : ['taper', 'chime']),
  swarm: [['taper', 'chime'], ['taper', 'quaver']],
});

/** World Heaven, stage 4: two visits from a swordsman in white, and then the duel (whiteDuel.ts) */
WORLDS.push({
  id: 24,
  name: '하얀 결투장',
  sub: '구름 위, 검 하나로 마주 서는 곳',
  hp: 4.7,
  gold: 10,
  toTheEnd: true,
  rest: 24,
  bosses: [
    { at: 150, type: 'herald', name: '하얀 방문자', color: '#e8f0ff', bar: '#b8ccff', hp: 76000, music: 'boss_rival', dmg: 100 },
    { at: 300, type: 'rival', name: '하얀 검객', color: '#e8f0ff', bar: '#90b0ff', hp: 125000, music: 'boss_rival', dmg: 104 },
    { at: 450, type: 'seraph', name: '세라프', color: '#ffffff', bar: '#dfe9ff', hp: 155000, music: 'boss_seraph', dmg: 102 },
  ],
  battle: 'battle_duel',
  swarms: [110, 250, 400],
  pools: [[
    ['foil', 0, 10, 0],
    ['sabre', 10, 5, 1.2],
    ['crest', 32, 2, 0.6],
    ['pennon', 70, 1.1, 0.2],
    ['plume', 95, 1.4, 0.4],
  ], [
    ['foil', 0, 8, 0],
    ['sabre', 0, 5, 0.4],
    ['crest', 0, 2.2, 0.2],
    ['pennon', 0, 1.2, 0.1],
    ['gemini', 0, 1.6, 0.3],
    ['lens', 0, 1.4, 0.3],
  ], [
    ['foil', 0, 7, 0],
    ['sabre', 0, 6, 0.3],
    ['crest', 0, 2.6, 0.2],
    ['pennon', 0, 1.4, 0.1],
    ['dial', 0, 1.6, 0.2],
    ['quaver', 0, 1.6, 0.2],
    ['pipe', 0, 1, 0.2],
  ]],
  elites: (t) => (t > 240 ? ['sabre', 'crest', 'pipe', 'dial', 'foil'] : t > 90 ? ['sabre', 'crest', 'foil'] : ['foil', 'sabre']),
  swarm: [['foil', 'sabre'], ['sabre', 'foil'], ['foil', 'crest']],
});

/** World Legacy, stage 1: the open country (legacy.ts). Two who fight on foot, by the rules of heavens.ts */
WORLDS.push({
  id: 31,
  name: '시작의 들판',
  sub: '모든 모험이 시작되는 햇살 가득한 초원',
  hp: 2.2,
  gold: 2.9,
  bosses: [
    { at: 240, type: 'grab', name: '두목 그랍', color: '#d8f090', bar: '#a8e04a', hp: 60000, music: 'boss_grab', dmg: 58 },
    { at: 480, type: 'hero', name: '용사 카일', color: '#fff0c0', bar: '#ffd050', hp: 116000, music: 'boss_hero', dmg: 66 },
  ],
  battle: 'battle_meadow',
  swarms: [165, 385],
  pools: [[
    ['slime', 0, 9, 0],
    ['goblin', 0, 5, 1],
    ['slinger', 40, 2.2, 0.4],
    ['boar', 70, 2, 0.4],
    ['orc', 110, 1.5, 0.45],
    ['rider', 145, 1.8, 0.45],
  ]],
  elites: (t) => (t > 200 ? ['orc', 'rider', 'boar', 'slinger', 'goblin'] : t > 90 ? ['boar', 'goblin', 'slinger'] : ['goblin', 'slime']),
  swarm: [['slime', 'goblin'], ['goblin', 'rider']],
});

/** World Legacy, stage 2: the goblin wood (woods.ts). The great shaman first, then the king of them all */
WORLDS.push({
  id: 32,
  name: '고블린 숲',
  sub: '햇살이 비쳐 드는 깊은 숲, 고블린들의 마을',
  hp: 2.6,
  gold: 3.5,
  bosses: [
    { at: 240, type: 'uga', name: '대주술사 우가', color: '#ecd8ff', bar: '#c48aff', hp: 74000, music: 'boss_uga', dmg: 62 },
    { at: 480, type: 'warg', name: '고블린 왕 바르그', color: '#ffe8b0', bar: '#ffb840', hp: 140000, music: 'boss_warg', dmg: 70 },
  ],
  battle: 'battle_woods',
  swarms: [165, 385],
  pools: [[
    ['goblin', 0, 6, 0],
    ['shroom', 0, 5, 1],
    ['pike', 0, 4, 1],
    ['thief', 45, 2.4, 0.5],
    ['hexer', 70, 1.8, 0.4],
    ['barrel', 100, 1.8, 0.4],
    ['ent', 140, 1.4, 0.4],
  ]],
  elites: (t) => (t > 200 ? ['ent', 'barrel', 'thief', 'hexer', 'pike'] : t > 90 ? ['pike', 'thief', 'shroom'] : ['pike', 'goblin']),
  swarm: [['goblin', 'pike'], ['pike', 'thief']],
});

/** World Legacy, stage 3: the orc fortress (forts.ts). The smith who feeds its forges first, then the chief of the whole horde */
WORLDS.push({
  id: 33,
  name: '오크 요새',
  sub: '쇳물이 흐르는 성채, 오크들의 앞마당',
  hp: 2.9,
  gold: 4,
  bosses: [
    { at: 240, type: 'durgan', name: '무쇠 대장장이 두르간', color: '#ffdcb0', bar: '#ffa04a', hp: 100000, music: 'boss_durgan', dmg: 64 },
    { at: 480, type: 'krom', name: '오크 대족장 크로움', color: '#ffd0c8', bar: '#ff6a5a', hp: 160000, music: 'boss_krom', dmg: 72 },
  ],
  battle: 'battle_fort',
  swarms: [165, 385],
  pools: [[
    ['orc', 0, 5, 1],
    ['axer', 0, 5, 1.2],
    ['bulwark', 0, 4, 1],
    ['direwolf', 40, 2.6, 0.7],
    ['bolter', 65, 2, 0.5],
    ['founder', 100, 1.8, 0.5],
    ['flail', 140, 1.4, 0.4],
  ]],
  elites: (t) => (t > 200 ? ['flail', 'founder', 'bolter', 'direwolf', 'bulwark'] : t > 90 ? ['bulwark', 'axer', 'direwolf'] : ['axer', 'orc']),
  swarm: [['orc', 'axer'], ['axer', 'direwolf']],
});

/** World Legacy, stage 4: the demon lord's castle, climbed floor by floor (`at` only sets the level for boss practice) */
WORLDS.push({
  id: 34,
  name: '마왕성',
  sub: '달빛조차 숨을 죽인 밤, 마왕의 옥좌로',
  hp: 3.2,
  gold: 5.5,
  bosses: [
    { at: 160, type: 'mortis', name: '검은 기사단장 모르티스', color: '#e4d4ff', bar: '#b07aff', hp: 92000, music: 'boss_mortis', dmg: 74 },
    { at: 320, type: 'izak', name: '금서의 마도사 이자크', color: '#c8ffee', bar: '#5af0c8', hp: 135000, music: 'boss_izak', dmg: 80 },
    { at: 480, type: 'valzer', name: '마왕 발제르', color: '#ffd4dc', bar: '#ff5a7a', hp: 230000, music: 'boss_valzer', dmg: 78 },
  ],
  battle: 'battle_castle',
  toTheEnd: true,
  climb: true,
  swarms: [],
  // who comes, and when, is up to the floor (climb.ts)
  pools: [[['bones', 0, 1, 0]]],
  elites: () => ['dread'],
  swarm: [['bones', 'imp']],
});

/** World Arcade, stage 4: a hall with the three machines in it, and the counter they all ran on (`at` only sets the level for boss practice) */
WORLDS.push({
  id: 14,
  name: '게임 오버',
  sub: '모든 기계가 이어진 마지막 화면',
  hp: 3.1,
  gold: 4.2,
  bosses: [
    { at: 120, type: 'tetra', name: '테트라 EX', color: '#dcc8ff', bar: '#9a6aff', hp: 54000, music: 'boss_tetra', dmg: 74 },
    { at: 240, type: 'laby', name: '라비린스 EX', color: '#c0ffe6', bar: '#3ad8a0', hp: 84000, music: 'boss_laby', dmg: 82 },
    { at: 360, type: 'jackpot', name: '잭팟 EX', color: '#ffe490', bar: '#ffa83a', hp: 116000, music: 'boss_jackpot', dmg: 90 },
    { at: 480, type: 'zero', name: '카운트 제로', color: '#c8f4ff', bar: '#4ae4ff', hp: 180000, music: 'boss_zero', dmg: 66 },
  ],
  battle: 'battle_over',
  toTheEnd: true,
  halls: true,
  swarms: [],
  // who comes, and when, is up to the machines
  pools: [[['mino', 0, 1, 0]]],
  elites: () => ['mino'],
  swarm: [['mino', 'pip']],
});

/** open only during the Christmas event, and no step on the way to the last world */
export const YULE: WorldDef = {
  id: EVENT_WORLD,
  name: '성탄 전야',
  sub: '눈 덮인 장난감 마을의 밤',
  hp: 4.2,
  gold: 3,
  bosses: [
    { at: 150, type: 'bigbox', name: '열리지 않은 선물', color: '#ffb0a4', bar: '#ff6a5a', hp: 66000, music: 'boss_box', dmg: 70 },
    { at: 300, type: 'bigbell', name: '자정의 종', color: '#ffe0a0', bar: '#ffc83c', hp: 100000, music: 'boss_bell', dmg: 80 },
    { at: 450, type: 'xtree', name: '성탄의 거목', color: '#b0ffc0', bar: '#4ad870', hp: 165000, music: 'boss_tree', dmg: 78 },
  ],
  battle: 'battle_carol',
  busy: 2,
  rest: 12,
  swarms: [100, 250, 400],
  pools: [
    [['snow', 0, 9, 0], ['box', 0, 4, 0], ['cane', 20, 3, 0], ['cookie', 50, 1.6, 0], ['bulb', 80, 2, 0]],
    [['snow', 0, 6, 0], ['box', 0, 4, 0], ['cane', 0, 2.5, 0], ['bell', 0, 3, 0], ['cookie', 0, 1.6, 0], ['bulb', 0, 2, 0], ['sled', 210, 2, 0]],
    [['snow', 0, 5, 0], ['box', 0, 4, 0], ['cane', 0, 2.5, 0], ['bell', 0, 2.5, 0], ['cookie', 0, 2, 0], ['bulb', 0, 2.5, 0], ['sled', 0, 3, 0]],
  ],
  elites: (_t, n) => ([['snow', 'box', 'cookie'], ['cane', 'bell', 'box', 'cookie']] as EType[][])[n] ?? ['sled', 'cookie', 'bulb', 'bell', 'cane'],
  swarm: [['snow', 'box'], ['snow', 'bell'], ['box', 'sled']],
};

/** the event's world at each of its difficulties; the numbers above are the hardest one's */
const YULES = TIERS.map((t, i): WorldDef => ({
  ...YULE,
  name: `${YULE.name} · ${t.name}`,
  tier: i,
  hp: YULE.hp * t.foe,
  gold: t.mul,
  busy: i ? YULE.busy : 1,
  bosses: YULE.bosses.map((b) => ({ ...b, hp: Math.round(b.hp * t.boss), dmg: Math.round(b.dmg! * t.blow) })),
}));
export const worldById = (id: number) => (isEventCode(id) ? YULES[tierOfCode(id)] : WORLDS.find((w) => w.id === id) ?? WORLDS[0]);
/** the last of the classic stages: `Save.cleared` counts up to it */
export const LAST_WORLD = 4;

// ---------------- shared by the solo run and the co-op room ----------------
export const bossInfo = (W: WorldDef, type: EType) => W.bosses.find((b) => b.type === type) ?? W.bosses[W.bosses.length - 1];
/** whether it comes back lit up and meaner: in a hall of machines only their masters do */
export const raised = (W: WorldDef, type: EType) => !!W.toTheEnd && W.id < 21 && (!W.halls || W.bosses.some((b) => b.type === type));
export const fallen = (done: boolean[]) => done.filter(Boolean).length;
const upTo = <T>(list: T[], n: number) => list[Math.min(n, list.length - 1)];

/** one of the lesser foes, by the clock and by how many bosses have fallen */
export function pickFoe(W: WorldDef, t: number, n: number): EType {
  const w = upTo(W.pools, n).map(([k, at, base, grow]) => [k, t >= at ? base + (grow * t) / 100 : 0] as const);
  let x = Math.random() * w.reduce((a, [, v]) => a + v, 0);
  for (const [k, v] of w) {
    x -= v;
    if (v > 0 && x <= 0) return k;
  }
  return w[0][0];
}
export const swarmOf = (W: WorldDef, n: number) => upTo(W.swarm, n);
/** how many lesser foes may be about at once: in the last world they are fewer and meaner, so blows can still be read;
 *  and next to nobody comes between a cube and the games of the bosses that play them */
const PLAYERS: EType[] = [...YULE.bosses.map((b) => b.type)];
/** a duel is between the two of them: nobody else is let in */
export const oneOnOne = (W: WorldDef, boss: EType | undefined) => W.id === 24 && !!boss;
export const crowdCap = (W: WorldDef, t: number, boss: EType | undefined) => (oneOnOne(W, boss) ? -1 : boss && W.id > 20 ? 6 : boss && PLAYERS.includes(boss) ? 11 : W.busy ? (boss ? 22 : 26 + t * 0.06) : !W.toTheEnd ? 22 + t * 0.11 : boss ? 24 : 24 + t * 0.045);
/** how much the stream of lesser foes thins out while a boss stands */
export const thin = (W: WorldDef, boss: EType | undefined) => (!boss ? 1 : isLast(boss) || PLAYERS.includes(boss) ? 0.16 : 0.35);

/** World Apocalypse, stage 1: the fallen city (ruins.ts). Whoever fights here keeps turning into something else (mutate.ts) */
WORLDS.push({
  id: 41,
  name: '무너진 도심',
  sub: '갈라진 거리, 몇 초마다 몸이 변하는 곳',
  hp: 3.9,
  gold: 6,
  bosses: [
    { at: 240, type: 'goliath', name: '누더기 골리앗', color: '#ffd8cc', bar: '#ff9a7a', hp: 98000, music: 'boss_goliath', dmg: 76 },
    { at: 480, type: 'matron', name: '모체', color: '#ecffc0', bar: '#c8f07a', hp: 176000, music: 'boss_matron', dmg: 86 },
  ],
  battle: 'battle_ruins',
  mutant: true,
  swarms: [165, 385],
  pools: [[
    ['husk', 0, 9, 1],
    ['lurker', 18, 2.7, 0.7],
    ['spitter', 45, 2.3, 0.6],
    ['fused', 75, 2.3, 0.7],
    ['tendril', 105, 2, 0.6],
    ['brood', 140, 1.6, 0.5],
  ]],
  elites: (t) => (t > 200 ? ['tendril', 'fused', 'lurker', 'spitter', 'brood'] : t > 90 ? ['lurker', 'fused', 'spitter'] : ['husk', 'lurker']),
  swarm: [['husk', 'lurker'], ['husk', 'fused']],
});

WORLDS.push({
  id: 42,
  name: '잠긴 지하철',
  sub: '물에 잠긴 승강장, 깊은 곳에서 자란 것들',
  hp: 4.15,
  gold: 6.8,
  bosses: [
    { at: 240, type: 'karka', name: '열차 소라게 카르카', color: '#ffd8c8', bar: '#ff8a6a', hp: 108000, music: 'boss_karka', dmg: 80 },
    { at: 480, type: 'moray', name: '심연의 곰치 네레그', color: '#c8fbff', bar: '#7af0ff', hp: 192000, music: 'boss_moray', dmg: 90 },
  ],
  battle: 'battle_tunnels',
  mutant: true,
  swarms: [165, 385],
  pools: [[
    ['gulper', 0, 9, 1],
    ['pincer', 18, 2.8, 0.7],
    ['gill', 45, 2.2, 0.6],
    ['elver', 75, 2.2, 0.7],
    ['medusa', 105, 2, 0.6],
    ['urchin', 140, 1.7, 0.5],
  ]],
  elites: (t) => (t > 200 ? ['elver', 'medusa', 'pincer', 'gill', 'urchin'] : t > 90 ? ['pincer', 'elver', 'gill'] : ['gulper', 'pincer']),
  swarm: [['gulper', 'pincer'], ['gulper', 'elver']],
});

WORLDS.push({
  id: 43,
  name: '격리 구역',
  sub: '봉인된 연구소, 수조에서 깨어난 것들',
  hp: 4.3,
  gold: 7.8,
  bosses: [
    { at: 240, type: 'serum', name: '집도의 세룸', color: '#c8fff0', bar: '#5af0d0', hp: 116000, music: 'boss_serum', dmg: 83 },
    { at: 480, type: 'omega', name: '실험체 오메가', color: '#ecd0ff', bar: '#c07aff', hp: 208000, music: 'boss_omega', dmg: 93 },
  ],
  battle: 'battle_ward',
  mutant: true,
  swarms: [165, 385],
  pools: [[
    ['sleeve', 0, 9, 1],
    ['hound', 20, 2.2, 0.6],
    ['sprayer', 45, 2.4, 0.7],
    ['lancet', 75, 2.2, 0.7],
    ['glower', 105, 1.5, 0.45],
    ['ridger', 140, 1.6, 0.5],
  ]],
  elites: (t) => (t > 200 ? ['ridger', 'lancet', 'hound', 'glower', 'sprayer'] : t > 90 ? ['sprayer', 'hound', 'lancet'] : ['sleeve', 'hound']),
  swarm: [['sleeve', 'hound'], ['sleeve', 'lancet']],
});

/** World Apocalypse, stage 4: no clock, only a core that heats up (core.ts); `at` sets the level for boss practice */
WORLDS.push({
  id: 44,
  name: '원자로 심장',
  sub: '멈춘 원자로 밑에서 무언가가 뛰고 있습니다',
  hp: 4.6,
  gold: 9,
  bosses: [
    { at: 160, type: 'corium', name: '노심 파수꾼 코륨', color: '#ffe0b0', bar: '#ffa040', hp: 128000, music: 'boss_corium', dmg: 86 },
    { at: 320, type: 'manus', name: '거대한 손 마누스', color: '#ffdcd0', bar: '#ff9a8a', hp: 180000, music: 'boss_manus', dmg: 90 },
    { at: 480, type: 'kardia', name: '심장 카르디아', color: '#ffd0d4', bar: '#ff5a6a', hp: 310000, music: 'boss_kardia', dmg: 88 },
  ],
  battle: 'battle_core',
  mutant: true,
  toTheEnd: true,
  climb: true,
  swarms: [],
  // who comes, and when, is up to the core
  pools: [[['rodder', 0, 1, 0]]],
  elites: () => ['leadman'],
  swarm: [['rodder', 'mitote']],
});
