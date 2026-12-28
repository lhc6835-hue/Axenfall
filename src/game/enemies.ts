import { drawBoss, rhomb, sector } from './boss';
import { BULBS, XMAS, dress, hoop, mint, stick } from './costume';
import { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { depth } from './ruins';
import { submerged } from './tunnels';
import { apart, climbed } from './wards';
import { adrift, molten } from './reactors';
import { girth as heartGirth, kardiaScene } from './kardia';
import type { Run } from './run';
import { PK } from './fx';
import { Fuel } from './fire';
import { BIRTH, drawOrigin, FALL, originFloor, originScene, originUpdate, radiusOf, windOf } from './origin';
import { AWAKE, kingFloor, kingScene, kingUpdate, kingWind, PARRY_GUARD, poiseOf } from './kings';
import { risenBack } from './risenArt';
import { isYule, YULE_BOSSES, yuleFloor, yuleUpdate, yuleWind } from './yule';
import { drawYule } from './yuleArt';
import { ARCADE_BOSSES, arcadeFloor, arcadeUpdate, arcadeWind, isArcade } from './arcade';
import { drawArcade } from './arcadeArt';
import { MAZE_BOSSES, isMazer, mazeFloor, mazeUpdate, mazeWind } from './mazers';
import { drawMazer } from './mazersArt';
import { DUELISTS, isDuelist, isLast } from './last';
import { BOMB } from './machines';
import { QUARTER } from './riddles';
import { MARCH } from './tricks';
import { sizeOf, zeroFloor, zeroScene, zeroUpdate } from './zero';
import { girth, valzerScene } from './valzer';
import { drawZero } from './zeroArt';
import { PIN_BOSSES, isPinball, pinFloor, pinUpdate, pinWind } from './pinballers';
import { drawPinball } from './pinballArt';
import { COAT, FULL, HEAVEN_BOSSES, heavenFloor, heavenUpdate, heavenWind, isAnchored, isHeaven } from './heavens';
import { isGarden } from './garden';
import { drawGarden } from './gardenArt';
import { isChoir } from './choir';
import { LAND, PAST, WARD, duelFloor, duelScene, duelUpdate, isDuel, windOf as duelWind } from './duel';
import { drawPeople, isPeople } from './heavenFolk';
import { drawChoir } from './choirArt';
import { drawHeaven } from './heavensArt';
import { isFolk } from './legacy';
import { drawFolk } from './folkArt';

export type EType =
  | 'grunt' | 'runner' | 'archer' | 'dasher' | 'brute' | 'caster' | 'warden' | 'overlord' | 'dummy'
  | 'lancer' | 'shield' | 'sniper' | 'mortar' | 'splitter' | 'shard' | 'sawyer' | 'golem' | 'duelist'
  | 'blinker' | 'orbiter' | 'prism' | 'frost' | 'crystal' | 'crown'
  | 'origin' | 'zero'
  | 'snow' | 'cookie' | 'cane' | 'box' | 'bell' | 'bulb' | 'sled' | 'bigbox' | 'bigbell' | 'xtree'
  | 'mino' | 'bar' | 'fall' | 'wall' | 'crate' | 'crane' | 'press' | 'tetra'
  | 'pip' | 'elbow' | 'racer' | 'lamp' | 'post' | 'vault' | 'lock' | 'laby'
  | 'marble' | 'flipper' | 'popper' | 'spring' | 'dicer' | 'coiner' | 'chrome' | 'jackpot'
  | 'mote' | 'plume' | 'halo' | 'hymn' | 'ray' | 'keystone' | 'porta' | 'aureola'
  | 'glim' | 'dewdrop' | 'briar' | 'gemini' | 'dial' | 'topiary' | 'flora' | 'selene'
  | 'taper' | 'chime' | 'quaver' | 'psalter' | 'lens' | 'pipe' | 'prisma' | 'cantor'
  | 'foil' | 'sabre' | 'crest' | 'pennon' | 'herald' | 'rival' | 'seraph'
  | 'slime' | 'goblin' | 'slinger' | 'boar' | 'rider' | 'orc' | 'grab' | 'hero'
  | 'pike' | 'thief' | 'barrel' | 'hexer' | 'shroom' | 'ent' | 'uga' | 'warg'
  | 'bulwark' | 'axer' | 'bolter' | 'founder' | 'direwolf' | 'flail' | 'durgan' | 'krom'
  | 'bones' | 'imp' | 'garg' | 'dread' | 'witch' | 'mimic' | 'gate' | 'mortis' | 'izak' | 'valzer'
  | 'husk' | 'lurker' | 'spitter' | 'fused' | 'tendril' | 'brood' | 'goliath' | 'matron'
  | 'gulper' | 'pincer' | 'elver' | 'urchin' | 'medusa' | 'gill' | 'karka' | 'moray'
  | 'sleeve' | 'sprayer' | 'lancet' | 'glower' | 'hound' | 'ridger' | 'serum' | 'omega'
  | 'rodder' | 'slagger' | 'mitote' | 'bud' | 'tosser' | 'artery' | 'leadman' | 'corium' | 'manus' | 'kardia';
type EState = 'chase' | 'windup' | 'strike' | 'recover' | 'stun' | 'air';

interface Spec {
  r: number;
  hp: number;
  spd: number;
  dmg: number;
  range: number;
  windup: number;
  color: number;
  xp: number;
  gold: number;
  mass: number;
}

export const SPECS: Record<EType, Spec> = {
  grunt: { r: 5, hp: 14, spd: 40, dmg: 9, range: 13, windup: 0.5, color: 0xff5468, xp: 1, gold: 0.25, mass: 1 },
  runner: { r: 4, hp: 7, spd: 76, dmg: 6, range: 11, windup: 0.34, color: 0xffa040, xp: 1, gold: 0.2, mass: 0.7 },
  archer: { r: 5, hp: 12, spd: 34, dmg: 8, range: 115, windup: 0.6, color: 0xb36cff, xp: 2, gold: 0.35, mass: 1 },
  dasher: { r: 5, hp: 20, spd: 36, dmg: 12, range: 115, windup: 0.62, color: 0x3fe0c8, xp: 2, gold: 0.35, mass: 1.2 },
  brute: { r: 10, hp: 100, spd: 23, dmg: 22, range: 26, windup: 0.85, color: 0x9a7058, xp: 6, gold: 1.2, mass: 4 },
  caster: { r: 6, hp: 32, spd: 26, dmg: 8, range: 140, windup: 0.85, color: 0xffe04a, xp: 4, gold: 0.8, mass: 1.4 },
  warden: { r: 16, hp: 2200, spd: 30, dmg: 24, range: 40, windup: 0.8, color: 0x6aa8ff, xp: 60, gold: 160, mass: 30 },
  overlord: { r: 19, hp: 5600, spd: 34, dmg: 28, range: 44, windup: 0.7, color: 0xff4a6a, xp: 120, gold: 400, mass: 40 },
  dummy: { r: 6, hp: 120, spd: 0, dmg: 0, range: 0, windup: 1, color: 0xc8a870, xp: 0, gold: 0, mass: 99 },
  // ---- world 2 ----
  lancer: { r: 5, hp: 22, spd: 38, dmg: 12, range: 58, windup: 0.72, color: 0xff9a4a, xp: 2, gold: 0.35, mass: 1.1 },
  shield: { r: 7, hp: 40, spd: 30, dmg: 13, range: 90, windup: 0.7, color: 0x8aa0c0, xp: 3, gold: 0.5, mass: 2.5 },
  sniper: { r: 5, hp: 16, spd: 30, dmg: 14, range: 210, windup: 1.15, color: 0x5affa0, xp: 3, gold: 0.5, mass: 1 },
  mortar: { r: 6, hp: 26, spd: 24, dmg: 10, range: 180, windup: 0.8, color: 0xd0703a, xp: 3, gold: 0.55, mass: 1.6 },
  splitter: { r: 6, hp: 20, spd: 38, dmg: 9, range: 13, windup: 0.5, color: 0xff5ad0, xp: 1, gold: 0.3, mass: 1.2 },
  sawyer: { r: 6, hp: 24, spd: 30, dmg: 10, range: 150, windup: 0.7, color: 0xffb43a, xp: 3, gold: 0.5, mass: 1.3 },
  shard: { r: 3.5, hp: 6, spd: 70, dmg: 6, range: 10, windup: 0.32, color: 0xff8ae0, xp: 1, gold: 0.1, mass: 0.6 },
  golem: { r: 18, hp: 3400, spd: 22, dmg: 26, range: 60, windup: 0.9, color: 0xff7a2a, xp: 80, gold: 220, mass: 40 },
  duelist: { r: 12, hp: 7200, spd: 56, dmg: 24, range: 40, windup: 0.5, color: 0xb08aff, xp: 150, gold: 520, mass: 30 },
  // ---- world 3 ----
  blinker: { r: 5, hp: 30, spd: 34, dmg: 14, range: 120, windup: 0.75, color: 0x7af0ff, xp: 3, gold: 0.5, mass: 1 },
  orbiter: { r: 6, hp: 34, spd: 28, dmg: 10, range: 160, windup: 0.6, color: 0xa8c8ff, xp: 3, gold: 0.55, mass: 1.4 },
  prism: { r: 6, hp: 28, spd: 26, dmg: 9, range: 190, windup: 1.0, color: 0xd8a8ff, xp: 3, gold: 0.55, mass: 1.3 },
  frost: { r: 9, hp: 90, spd: 22, dmg: 14, range: 70, windup: 0.9, color: 0x9adfff, xp: 5, gold: 1, mass: 3.5 },
  crystal: { r: 17, hp: 4600, spd: 28, dmg: 28, range: 50, windup: 0.8, color: 0x8af0ff, xp: 100, gold: 300, mass: 40 },
  crown: { r: 16, hp: 9600, spd: 32, dmg: 30, range: 44, windup: 0.6, color: 0xe0e8ff, xp: 180, gold: 700, mass: 40 },
  // ---- world 4 ----
  origin: { r: 30, hp: 15000, spd: 30, dmg: 62, range: 60, windup: 0.6, color: 0xf0b848, xp: 0, gold: 1000, mass: 90 },
  // ---- the Christmas world (yule.ts) ----
  snow: { r: 5.5, hp: 16, spd: 46, dmg: 9, range: 74, windup: 0.55, color: 0xcfe6fa, xp: 1, gold: 0.25, mass: 1 },
  cookie: { r: 9, hp: 88, spd: 27, dmg: 16, range: 22, windup: 0.72, color: 0xc8843c, xp: 5, gold: 1, mass: 3.6 },
  cane: { r: 6, hp: 28, spd: 32, dmg: 10, range: 150, windup: 0.6, color: 0xff5a64, xp: 3, gold: 0.5, mass: 1.2 },
  box: { r: 6.5, hp: 34, spd: 30, dmg: 13, range: 100, windup: 0.55, color: 0xe84a5a, xp: 3, gold: 0.55, mass: 1.6 },
  bell: { r: 6.5, hp: 34, spd: 28, dmg: 11, range: 88, windup: 0.8, color: 0xffc83c, xp: 3, gold: 0.55, mass: 1.6 },
  bulb: { r: 5.5, hp: 24, spd: 30, dmg: 8, range: 185, windup: 0.85, color: 0x6ae08a, xp: 3, gold: 0.5, mass: 1 },
  sled: { r: 8, hp: 64, spd: 38, dmg: 17, range: 165, windup: 0.78, color: 0xe03040, xp: 5, gold: 0.9, mass: 3 },
  bigbox: { r: 21, hp: 55000, spd: 32, dmg: 70, range: 60, windup: 0.6, color: 0xff6a5a, xp: 120, gold: 420, mass: 40 },
  bigbell: { r: 20, hp: 80000, spd: 34, dmg: 80, range: 60, windup: 0.6, color: 0xffc83c, xp: 180, gold: 640, mass: 40 },
  xtree: { r: 24, hp: 130000, spd: 28, dmg: 78, range: 60, windup: 0.6, color: 0x5ae07a, xp: 0, gold: 1100, mass: 60 },
  // ---- World Arcade, the block factory (arcade.ts) ----
  mino: { r: 6, hp: 15, spd: 44, dmg: 9, range: 50, windup: 0.5, color: 0x5a8cff, xp: 1, gold: 0.25, mass: 1 },
  bar: { r: 7, hp: 28, spd: 46, dmg: 13, range: 150, windup: 0.72, color: 0x3ad8f4, xp: 3, gold: 0.45, mass: 1.3 },
  fall: { r: 8, hp: 34, spd: 32, dmg: 13, range: 104, windup: 0.42, color: 0xffd23a, xp: 3, gold: 0.5, mass: 1.6 },
  wall: { r: 8, hp: 36, spd: 27, dmg: 11, range: 170, windup: 0.85, color: 0xc06aff, xp: 3, gold: 0.55, mass: 1.6 },
  crate: { r: 11, hp: 104, spd: 25, dmg: 17, range: 28, windup: 0.8, color: 0xff9a3a, xp: 5, gold: 1, mass: 4 },
  crane: { r: 7, hp: 28, spd: 28, dmg: 11, range: 185, windup: 0.9, color: 0x38c08a, xp: 3, gold: 0.55, mass: 1.2 },
  press: { r: 20, hp: 4800, spd: 30, dmg: 28, range: 50, windup: 0.6, color: 0xffb03a, xp: 100, gold: 300, mass: 40 },
  tetra: { r: 18, hp: 9800, spd: 36, dmg: 30, range: 50, windup: 0.6, color: 0x5ae0ff, xp: 180, gold: 700, mass: 40 },
  // ---- World Arcade, the neon maze (mazers.ts) ----
  pip: { r: 6, hp: 17, spd: 50, dmg: 10, range: 46, windup: 0.42, color: 0xffe24a, xp: 1, gold: 0.25, mass: 1 },
  elbow: { r: 7, hp: 32, spd: 48, dmg: 11, range: 120, windup: 0.72, color: 0xff7a5c, xp: 3, gold: 0.45, mass: 1.3 },
  racer: { r: 7, hp: 30, spd: 52, dmg: 9, range: 120, windup: 0.46, color: 0x6ae0ff, xp: 3, gold: 0.5, mass: 1.1 },
  lamp: { r: 7, hp: 32, spd: 30, dmg: 8, range: 150, windup: 1, color: 0xffa84a, xp: 3, gold: 0.55, mass: 1.4 },
  post: { r: 7, hp: 42, spd: 30, dmg: 9, range: 120, windup: 0.9, color: 0xc8a8ff, xp: 3, gold: 0.55, mass: 1.8 },
  vault: { r: 12, hp: 125, spd: 27, dmg: 15, range: 40, windup: 0.85, color: 0xa6ff6a, xp: 5, gold: 1, mass: 4 },
  lock: { r: 21, hp: 5200, spd: 34, dmg: 30, range: 50, windup: 0.6, color: 0xd2ff52, xp: 110, gold: 330, mass: 40 },
  laby: { r: 21, hp: 10400, spd: 36, dmg: 32, range: 50, windup: 0.6, color: 0xff62c8, xp: 190, gold: 760, mass: 40 },
  // ---- World Arcade, the pinball palace (pinballers.ts) ----
  marble: { r: 7, hp: 22, spd: 52, dmg: 8, range: 100, windup: 0.55, color: 0xd4dcf0, xp: 1, gold: 0.28, mass: 1.1 },
  flipper: { r: 8, hp: 40, spd: 46, dmg: 11, range: 40, windup: 0.62, color: 0xff6a5a, xp: 3, gold: 0.5, mass: 1.5 },
  popper: { r: 11, hp: 110, spd: 32, dmg: 14, range: 34, windup: 0.8, color: 0xffc84a, xp: 5, gold: 0.95, mass: 3.6 },
  spring: { r: 8, hp: 36, spd: 44, dmg: 8, range: 88, windup: 0.7, color: 0x6af0b0, xp: 3, gold: 0.5, mass: 1.3 },
  dicer: { r: 9, hp: 46, spd: 38, dmg: 12, range: 92, windup: 0.75, color: 0xfff0dc, xp: 3, gold: 0.6, mass: 1.8 },
  coiner: { r: 8, hp: 40, spd: 28, dmg: 6, range: 140, windup: 0.6, color: 0xffb03a, xp: 3, gold: 0.65, mass: 1.8 },
  zero: { r: 30, hp: 9000, spd: 34, dmg: 40, range: 60, windup: 0.6, color: 0x4ae4ff, xp: 300, gold: 900, mass: 80 },
  chrome: { r: 21, hp: 5500, spd: 36, dmg: 32, range: 50, windup: 0.6, color: 0xff5a74, xp: 120, gold: 360, mass: 40 },
  // ---- World Heaven, its gate (heavens.ts) ----
  mote: { r: 6, hp: 26, spd: 74, dmg: 9, range: 66, windup: 0.46, color: 0xfff0a8, xp: 1, gold: 0.3, mass: 0.9 },
  plume: { r: 7, hp: 42, spd: 50, dmg: 12, range: 96, windup: 0.62, color: 0xf4f8ff, xp: 3, gold: 0.55, mass: 1 },
  halo: { r: 8, hp: 48, spd: 34, dmg: 0, range: 260, windup: 0.9, color: 0x8affc8, xp: 4, gold: 0.8, mass: 1.4 },
  hymn: { r: 7, hp: 40, spd: 34, dmg: 10, range: 165, windup: 0.6, color: 0xffa8d8, xp: 3, gold: 0.65, mass: 1.3 },
  ray: { r: 7, hp: 44, spd: 48, dmg: 13, range: 190, windup: 0.8, color: 0xffc85a, xp: 3, gold: 0.65, mass: 1.4 },
  keystone: { r: 12, hp: 150, spd: 27, dmg: 15, range: 118, windup: 0.8, color: 0xc8d4ff, xp: 6, gold: 1.1, mass: 5 },
  porta: { r: 27, hp: 6000, spd: 40, dmg: 34, range: 60, windup: 0.7, color: 0xffd070, xp: 140, gold: 460, mass: 1e6 },
  aureola: { r: 28, hp: 12000, spd: 40, dmg: 36, range: 60, windup: 0.7, color: 0xffe8b0, xp: 240, gold: 980, mass: 1e6 },
  // ---- World Heaven, its garden (garden.ts) ----
  glim: { r: 7, hp: 30, spd: 78, dmg: 10, range: 74, windup: 0.5, color: 0xffa8d0, xp: 1, gold: 0.3, mass: 0.9 },
  dewdrop: { r: 7, hp: 44, spd: 40, dmg: 11, range: 170, windup: 0.6, color: 0x7ae0ff, xp: 3, gold: 0.65, mass: 1.1 },
  briar: { r: 8, hp: 52, spd: 38, dmg: 13, range: 150, windup: 0.8, color: 0x5ce0a0, xp: 3, gold: 0.65, mass: 1.4 },
  gemini: { r: 8, hp: 46, spd: 40, dmg: 12, range: 180, windup: 0.75, color: 0xffd870, xp: 3, gold: 0.65, mass: 1.2 },
  dial: { r: 9, hp: 70, spd: 46, dmg: 14, range: 76, windup: 0.75, color: 0xb8a0ff, xp: 4, gold: 0.75, mass: 2 },
  topiary: { r: 12, hp: 165, spd: 27, dmg: 16, range: 125, windup: 0.85, color: 0x4ad0a0, xp: 6, gold: 1.1, mass: 5 },
  flora: { r: 27, hp: 7000, spd: 40, dmg: 36, range: 60, windup: 0.7, color: 0xff9ac8, xp: 150, gold: 520, mass: 1e6 },
  selene: { r: 28, hp: 13000, spd: 40, dmg: 38, range: 60, windup: 0.7, color: 0xa8c8ff, xp: 260, gold: 1100, mass: 1e6 },
  // ---- World Heaven, its choir (choir.ts) ----
  taper: { r: 7, hp: 33, spd: 80, dmg: 11, range: 76, windup: 0.5, color: 0xffc878, xp: 1, gold: 0.3, mass: 0.9 },
  chime: { r: 8, hp: 56, spd: 44, dmg: 12, range: 120, windup: 0.7, color: 0xffd870, xp: 3, gold: 0.65, mass: 1.5 },
  quaver: { r: 7, hp: 48, spd: 42, dmg: 12, range: 175, windup: 0.7, color: 0xa8b4ff, xp: 3, gold: 0.65, mass: 1.1 },
  psalter: { r: 9, hp: 62, spd: 38, dmg: 15, range: 165, windup: 0.75, color: 0xff9ab0, xp: 4, gold: 0.75, mass: 1.7 },
  lens: { r: 8, hp: 52, spd: 40, dmg: 14, range: 185, windup: 0.8, color: 0x8ae8ff, xp: 4, gold: 0.75, mass: 1.3 },
  pipe: { r: 12, hp: 185, spd: 26, dmg: 17, range: 118, windup: 0.9, color: 0xffe0a0, xp: 6, gold: 1.1, mass: 5 },
  prisma: { r: 27, hp: 8000, spd: 40, dmg: 38, range: 60, windup: 0.7, color: 0xbfefff, xp: 160, gold: 580, mass: 1e6 },
  cantor: { r: 29, hp: 14000, spd: 40, dmg: 40, range: 60, windup: 0.7, color: 0xffd890, xp: 280, gold: 1220, mass: 1e6 },
  // ---- World Heaven, its duelling ground (duel.ts) ----
  foil: { r: 8, hp: 38, spd: 84, dmg: 18, range: 78, windup: 0.42, color: 0x9ce4ff, xp: 2, gold: 0.4, mass: 1 },
  sabre: { r: 9, hp: 62, spd: 62, dmg: 19, range: 52, windup: 0.55, color: 0xffa0b8, xp: 3, gold: 0.65, mass: 1.5 },
  crest: { r: 12, hp: 150, spd: 32, dmg: 17, range: 170, windup: 0.5, color: 0x7aa8ff, xp: 5, gold: 1, mass: 4 },
  pennon: { r: 10, hp: 80, spd: 36, dmg: 0, range: 230, windup: 0.9, color: 0xffd070, xp: 5, gold: 1, mass: 2 },
  herald: { r: 9, hp: 9000, spd: 40, dmg: 40, range: 60, windup: 0.6, color: 0xe8f0ff, xp: 170, gold: 480, mass: 1e6 },
  rival: { r: 9, hp: 12000, spd: 40, dmg: 40, range: 60, windup: 0.6, color: 0xe8f0ff, xp: 230, gold: 780, mass: 1e6 },
  seraph: { r: 9, hp: 20000, spd: 40, dmg: 42, range: 60, windup: 0.6, color: 0xf4f8ff, xp: 400, gold: 1800, mass: 1e6 },
  jackpot: { r: 21, hp: 11000, spd: 36, dmg: 34, range: 50, windup: 0.6, color: 0xffc840, xp: 200, gold: 820, mass: 40 },
  // ---- world legacy ----
  slime: { r: 7, hp: 30, spd: 40, dmg: 10, range: 52, windup: 0.6, color: 0x5ac8ff, xp: 1, gold: 0.25, mass: 1 },
  goblin: { r: 6, hp: 38, spd: 62, dmg: 11, range: 28, windup: 0.5, color: 0xa8d84a, xp: 2, gold: 0.35, mass: 1.1 },
  slinger: { r: 6, hp: 34, spd: 40, dmg: 9, range: 150, windup: 0.85, color: 0xc0dc58, xp: 2, gold: 0.4, mass: 1 },
  boar: { r: 10, hp: 90, spd: 40, dmg: 13, range: 120, windup: 0.8, color: 0xb06a44, xp: 4, gold: 0.8, mass: 3 },
  rider: { r: 10, hp: 85, spd: 62, dmg: 12, range: 118, windup: 0.75, color: 0x8a94b0, xp: 4, gold: 0.8, mass: 2 },
  orc: { r: 11, hp: 170, spd: 34, dmg: 21, range: 42, windup: 0.8, color: 0x5aa05c, xp: 6, gold: 1.1, mass: 4.5 },
  grab: { r: 22, hp: 7000, spd: 40, dmg: 30, range: 60, windup: 0.7, color: 0xa8d84a, xp: 140, gold: 500, mass: 1e6 },
  hero: { r: 15, hp: 12000, spd: 40, dmg: 34, range: 60, windup: 0.7, color: 0xffd860, xp: 260, gold: 1000, mass: 1e6 },
  pike: { r: 7, hp: 52, spd: 52, dmg: 13, range: 60, windup: 0.65, color: 0xb4e04a, xp: 2, gold: 0.4, mass: 1.2 },
  thief: { r: 6, hp: 44, spd: 74, dmg: 11, range: 96, windup: 0.6, color: 0xc48aff, xp: 2, gold: 0.6, mass: 1 },
  barrel: { r: 9, hp: 95, spd: 40, dmg: 12, range: 125, windup: 0.8, color: 0xe0a050, xp: 4, gold: 0.8, mass: 2.6 },
  hexer: { r: 6, hp: 48, spd: 38, dmg: 10, range: 165, windup: 0.95, color: 0x7aff9a, xp: 3, gold: 0.6, mass: 1 },
  shroom: { r: 8, hp: 60, spd: 40, dmg: 13, range: 32, windup: 0.75, color: 0xff7a6a, xp: 2, gold: 0.4, mass: 1.2 },
  ent: { r: 12, hp: 210, spd: 28, dmg: 17, range: 78, windup: 0.95, color: 0xc8a060, xp: 6, gold: 1.2, mass: 5 },
  uga: { r: 19, hp: 9000, spd: 40, dmg: 32, range: 60, windup: 0.7, color: 0xc48aff, xp: 160, gold: 600, mass: 1e6 },
  warg: { r: 25, hp: 14000, spd: 40, dmg: 36, range: 60, windup: 0.7, color: 0xffb840, xp: 280, gold: 1100, mass: 1e6 },
  bulwark: { r: 9, hp: 110, spd: 40, dmg: 12, range: 58, windup: 0.75, color: 0x7ab0e8, xp: 3, gold: 0.6, mass: 2.6 },
  axer: { r: 9, hp: 84, spd: 52, dmg: 13, range: 78, windup: 0.8, color: 0xff6a5a, xp: 3, gold: 0.6, mass: 1.6 },
  bolter: { r: 8, hp: 62, spd: 40, dmg: 11, range: 175, windup: 0.95, color: 0xffd060, xp: 3, gold: 0.6, mass: 1.3 },
  founder: { r: 8, hp: 78, spd: 36, dmg: 12, range: 165, windup: 0.9, color: 0xff9a3a, xp: 4, gold: 0.8, mass: 1.8 },
  direwolf: { r: 9, hp: 74, spd: 74, dmg: 12, range: 96, windup: 0.7, color: 0xa8b4d0, xp: 3, gold: 0.6, mass: 1.6 },
  flail: { r: 13, hp: 235, spd: 30, dmg: 16, range: 88, windup: 1, color: 0xc89ae8, xp: 6, gold: 1.4, mass: 5 },
  durgan: { r: 21, hp: 10000, spd: 40, dmg: 34, range: 60, windup: 0.7, color: 0xffa04a, xp: 180, gold: 700, mass: 1e6 },
  krom: { r: 26, hp: 15000, spd: 40, dmg: 38, range: 60, windup: 0.7, color: 0xff6a5a, xp: 300, gold: 1300, mass: 1e6 },
  bones: { r: 8, hp: 66, spd: 54, dmg: 13, range: 50, windup: 0.65, color: 0xe8dcc8, xp: 2, gold: 0.4, mass: 1.2 },
  imp: { r: 7, hp: 54, spd: 62, dmg: 12, range: 150, windup: 0.8, color: 0xff7a5a, xp: 3, gold: 0.5, mass: 1 },
  garg: { r: 10, hp: 130, spd: 40, dmg: 16, range: 150, windup: 0.8, color: 0x9ab0d8, xp: 4, gold: 0.8, mass: 3 },
  dread: { r: 11, hp: 190, spd: 44, dmg: 16, range: 66, windup: 0.8, color: 0x9a7ae0, xp: 5, gold: 1.1, mass: 4 },
  witch: { r: 8, hp: 72, spd: 38, dmg: 12, range: 165, windup: 0.95, color: 0xa8f05a, xp: 4, gold: 0.8, mass: 1.2 },
  mimic: { r: 9, hp: 105, spd: 50, dmg: 15, range: 96, windup: 0.6, color: 0xffc850, xp: 5, gold: 2.2, mass: 1.8 },
  gate: { r: 21, hp: 820, spd: 0, dmg: 0, range: 0, windup: 1, color: 0xc070ff, xp: 100, gold: 5, mass: 1e6 },
  mortis: { r: 21, hp: 10000, spd: 40, dmg: 34, range: 60, windup: 0.7, color: 0xb07aff, xp: 200, gold: 800, mass: 1e6 },
  izak: { r: 20, hp: 12000, spd: 40, dmg: 36, range: 60, windup: 0.7, color: 0x5af0c8, xp: 260, gold: 1000, mass: 1e6 },
  valzer: { r: 22, hp: 15000, spd: 40, dmg: 40, range: 60, windup: 0.7, color: 0xff5a7a, xp: 400, gold: 1800, mass: 1e6 },
  husk: { r: 9, hp: 92, spd: 56, dmg: 17, range: 52, windup: 0.7, color: 0xff8a6a, xp: 2, gold: 0.5, mass: 1.6 },
  lurker: { r: 9, hp: 78, spd: 66, dmg: 17, range: 150, windup: 0.75, color: 0xd86aff, xp: 3, gold: 0.7, mass: 1.4 },
  spitter: { r: 8, hp: 74, spd: 42, dmg: 15, range: 160, windup: 0.95, color: 0xb8f04a, xp: 3, gold: 0.7, mass: 1.3 },
  fused: { r: 10, hp: 165, spd: 48, dmg: 18, range: 50, windup: 0.75, color: 0x6ad8ff, xp: 4, gold: 0.9, mass: 3 },
  tendril: { r: 9, hp: 125, spd: 44, dmg: 18, range: 80, windup: 0.95, color: 0xff6ab0, xp: 4, gold: 0.9, mass: 3.4 },
  brood: { r: 9, hp: 100, spd: 38, dmg: 16, range: 165, windup: 0.9, color: 0xffb0e0, xp: 4, gold: 0.9, mass: 1.8 },
  goliath: { r: 26, hp: 12000, spd: 40, dmg: 38, range: 60, windup: 0.7, color: 0xff9a7a, xp: 240, gold: 900, mass: 1e6 },
  matron: { r: 28, hp: 16000, spd: 40, dmg: 40, range: 60, windup: 0.7, color: 0xc8f07a, xp: 360, gold: 1500, mass: 1e6 },
  gulper: { r: 10, hp: 98, spd: 58, dmg: 14, range: 70, windup: 0.8, color: 0xffb04a, xp: 2, gold: 0.5, mass: 1.6 },
  pincer: { r: 10, hp: 116, spd: 60, dmg: 15, range: 54, windup: 0.62, color: 0xff6a5a, xp: 3, gold: 0.6, mass: 1.8 },
  elver: { r: 9, hp: 88, spd: 64, dmg: 14, range: 140, windup: 0.85, color: 0x8af05a, xp: 3, gold: 0.7, mass: 1.4 },
  urchin: { r: 10, hp: 130, spd: 34, dmg: 10.5, range: 150, windup: 0.95, color: 0xb07aff, xp: 4, gold: 0.8, mass: 2.4 },
  medusa: { r: 11, hp: 108, spd: 46, dmg: 15, range: 46, windup: 0.8, color: 0x6ad8ff, xp: 4, gold: 0.8, mass: 1.2 },
  gill: { r: 9, hp: 86, spd: 46, dmg: 10.5, range: 175, windup: 0.8, color: 0xff8ac8, xp: 3, gold: 0.7, mass: 1.3 },
  karka: { r: 28, hp: 13000, spd: 40, dmg: 40, range: 60, windup: 0.7, color: 0xff8a6a, xp: 260, gold: 950, mass: 1e6 },
  moray: { r: 27, hp: 17000, spd: 40, dmg: 42, range: 60, windup: 0.7, color: 0x7af0ff, xp: 380, gold: 1600, mass: 1e6 },
  sleeve: { r: 9, hp: 88, spd: 64, dmg: 12.5, range: 50, windup: 0.8, color: 0xffd8a0, xp: 2, gold: 0.5, mass: 1.3 },
  sprayer: { r: 10, hp: 104, spd: 52, dmg: 11.5, range: 82, windup: 0.9, color: 0xffd040, xp: 3, gold: 0.6, mass: 1.8 },
  lancet: { r: 9, hp: 78, spd: 66, dmg: 10.5, range: 96, windup: 0.78, color: 0x5af0d8, xp: 3, gold: 0.7, mass: 1.2 },
  glower: { r: 10, hp: 82, spd: 44, dmg: 10.5, range: 190, windup: 1.1, color: 0x7aff9a, xp: 3, gold: 0.7, mass: 1.4 },
  hound: { r: 11, hp: 90, spd: 82, dmg: 9.5, range: 116, windup: 0.75, color: 0xff8a6a, xp: 3, gold: 0.7, mass: 1.5 },
  ridger: { r: 13, hp: 160, spd: 38, dmg: 13.5, range: 130, windup: 1, color: 0xc8a0ff, xp: 5, gold: 0.9, mass: 3 },
  serum: { r: 26, hp: 15000, spd: 42, dmg: 42, range: 60, windup: 0.7, color: 0x7affd8, xp: 300, gold: 1100, mass: 1e6 },
  rodder: { r: 9, hp: 92, spd: 66, dmg: 12.5, range: 50, windup: 0.78, color: 0x7ae0ff, xp: 2, gold: 0.5, mass: 1.3 },
  slagger: { r: 11, hp: 112, spd: 50, dmg: 13, range: 100, windup: 0.8, color: 0xff9a3a, xp: 3, gold: 0.6, mass: 2 },
  mitote: { r: 10, hp: 84, spd: 62, dmg: 12, range: 80, windup: 0.85, color: 0x9af07a, xp: 2, gold: 0.5, mass: 1.4 },
  bud: { r: 6, hp: 30, spd: 84, dmg: 8, range: 38, windup: 0.55, color: 0xc8ff8a, xp: 1, gold: 0.2, mass: 0.7 },
  tosser: { r: 11, hp: 96, spd: 48, dmg: 12, range: 150, windup: 0.95, color: 0xffd84a, xp: 3, gold: 0.7, mass: 1.6 },
  artery: { r: 10, hp: 104, spd: 46, dmg: 12.5, range: 64, windup: 0.85, color: 0xff5a6a, xp: 3, gold: 0.7, mass: 2.4 },
  leadman: { r: 14, hp: 180, spd: 38, dmg: 14, range: 84, windup: 1, color: 0xa8b8e0, xp: 5, gold: 0.9, mass: 3.4 },
  corium: { r: 28, hp: 15000, spd: 42, dmg: 42, range: 60, windup: 0.7, color: 0xffa040, xp: 300, gold: 1100, mass: 1e6 },
  manus: { r: 30, hp: 17000, spd: 46, dmg: 42, range: 60, windup: 0.7, color: 0xffb8a4, xp: 340, gold: 1300, mass: 1e6 },
  kardia: { r: 24, hp: 20000, spd: 38, dmg: 44, range: 60, windup: 0.7, color: 0xff5a6a, xp: 460, gold: 2000, mass: 1e6 },
  omega: { r: 30, hp: 19000, spd: 40, dmg: 44, range: 60, windup: 0.7, color: 0xc07aff, xp: 420, gold: 1800, mass: 1e6 },
};

const BOSSES: EType[] = ['warden', 'overlord', 'golem', 'duelist', 'crystal', 'crown', 'origin', 'zero', ...YULE_BOSSES, ...ARCADE_BOSSES, ...MAZE_BOSSES, ...PIN_BOSSES, ...HEAVEN_BOSSES, ...DUELISTS];
/** bosses that keep their stance through a parry, until it is broken */
const STANCED: EType[] = [...YULE_BOSSES, ...ARCADE_BOSSES, ...MAZE_BOSSES, ...PIN_BOSSES, ...HEAVEN_BOSSES];
/** blows grow with the foes' toughness but level off, so that late ones hurt without felling a fresh cube at once */
const blowScale = (s: number) => 1 + ((s - 1) * 0.35) / (1 + (s - 1) * 0.035);
/** how much more the risen can take */
const RISEN_HP = 2;
/** blows that follow the first one, for the risen */
const CHAIN: Partial<Record<EType, number>> = { grunt: 1, runner: 1, splitter: 1, shard: 1, lancer: 1, dasher: 1, shield: 1, brute: 1, sniper: 1, prism: 1 };
const RANGED: EType[] = ['archer', 'caster', 'sniper', 'mortar', 'sawyer', 'orbiter', 'prism'];
const JABBER: EType[] = ['grunt', 'runner', 'splitter', 'shard'];

/** the frost crystal's blink-slam: how much of a step the landing spot glows for, and how wide it hits */
export const SLAM_AT = 0.76, SLAM_R = 26;

/** the duelist's guard lasts this long before it answers with a cut */
export const GUARD_T = 1.9;

/** beside a machine that has come back, now and then, works the one that stood before it in its own hall */
function partner(e: Enemy, run: Run, dt: number) {
  if (!PARTNERED.includes(e.type)) return;
  e.aid -= dt;
  if (e.aid > 0 || e.state !== 'chase') return;
  e.aid = e.phase ? 5 : 7.5;
  const p = run.player, x = Math.round(p.x), y = Math.round(p.y), a = Math.atan2(p.y - e.y, p.x - e.x);
  if (e.type === 'tetra') for (let i = 0; i < 2 + e.phase; i++) run.zone({ k: BOMB, x: x + (i ? Math.round(rand(-60, 60)) : 0), y: y + (i ? Math.round(rand(-44, 44)) : 0), a: i & 1 ? TAU / 8 : 0, n: 0, v: 60, w: 1.1 + i * 0.35, d: 0, dmg: e.dmg * 0.5, c: 0 });
  else if (e.type === 'laby') for (let i = 0; i < 2 + e.phase; i++) run.zone({ k: QUARTER, x, y, a: 0, n: i % 2, v: 78, w: 0.95 + i * 0.6, d: 0.2, dmg: e.dmg * 0.5, c: 0xff6a8a });
  else for (let i = 0; i < 1 + e.phase; i++) run.zone({ k: MARCH, x: Math.round(e.x), y: Math.round(e.y), a: a + (e.phase ? (i ? 0.35 : -0.35) : 0), n: 8, v: 24, w: 0.6, d: 2.6, dmg: e.dmg * 0.5, c: 0xffc040 });
}
const PARTNERED: EType[] = ['tetra', 'laby', 'jackpot'];
/** one of the three kings of the classic world's last stage */
const isKing = (e: Enemy) => e.risen && e.boss && !PARTNERED.includes(e.type);

let NEXT_ID = 1;

export class Enemy {
  id = NEXT_ID++;
  type: EType;
  spec: Spec;
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  kx = 0;
  ky = 0;
  r: number;
  hp: number;
  max: number;
  dmg: number;
  state: EState = 'chase';
  t = 0;
  cd: number;
  stun = 0;
  flash = 0;
  /** how hard it still quivers from a skill's blow, in pixels; it keeps quivering while time is stopped */
  jolt = 0;
  /** when a skill last struck it */
  struckAt = -9;
  dead = false;
  elite = false;
  boss = false;
  atk = 0; // attack angle
  struck = false;
  face = 0;
  z = 0;
  tx = 0;
  ty = 0;
  pattern = 0;
  sub = 0;
  spin = rand(0, TAU);
  bob = rand(0, TAU);
  spawnT = 0.35;
  /** co-op: how often it has gone somewhere in no time (blinks), see protocol.ts */
  jumps = 0;
  /** boss target marks (x,y pairs) */
  marks: number[] = [];
  /** shield / guard reaction cooldown */
  guardCd = 0;
  lastPat = -1;
  /** the last boss: how many times it has changed */
  phase = 0;
  /** the last world's version: stronger, and dressed for it */
  risen: boolean;
  /** a risen king's stance: parries left until it breaks */
  poise = 0;
  /** blows still to come in this chain, for the risen lesser foes */
  chain = 0;
  /** the sawyer's blade is out on the wing */
  sawOut = 0;
  /** a machine come back: until its old partner steps in again */
  aid = 5;
  /** tutorial controls: never attacks / never moves / fixed rest between attacks / slower windup */
  passive = false;
  still = false;
  cdFix = 0;
  wuMul = 1;
  /** dummies in the lobby keep a fixed home */
  homeX = 0;
  homeY = 0;

  constructor(type: EType, x: number, y: number, scale: number, elite = false, risen = false) {
    this.type = type;
    this.spec = SPECS[type];
    this.x = x;
    this.y = y;
    this.homeX = x;
    this.homeY = y;
    this.elite = elite;
    this.risen = risen && !isLast(type) && !isDuelist(type) && type !== 'dummy';
    this.boss = BOSSES.includes(type);
    this.r = this.spec.r * (elite ? 1.35 : 1) * (!this.risen ? 1 : this.boss ? 1.28 : 1.12);
    this.max = this.hp = this.spec.hp * scale * (elite ? 4 : 1) * (this.risen ? RISEN_HP : 1);
    this.dmg = this.spec.dmg * blowScale(scale) * (elite ? 1.3 : 1);
    this.cd = rand(0.5, 1.5);
    if (this.boss) this.cd = 1.5;
    if (this.risen) {
      if (this.boss) this.poise = poiseOf(0);
      else this.wuMul = 0.8;
    }
    else if (this.stanced) this.poise = poiseOf(0);
    if (isLast(type)) {
      // it arrives by being born
      this.state = 'recover';
      this.pattern = BIRTH;
      this.spawnT = 0;
    } else if (isDuelist(type)) {
      // he comes down out of the sky
      this.state = 'recover';
      this.pattern = LAND;
      this.spawnT = 0;
    }
  }

  /** a boss that keeps its feet through a parry until its stance is broken, and wakes at half its strength */
  get stanced() {
    return this.boss && (this.risen || STANCED.includes(this.type));
  }

  /** the scene being played by the last boss, or by a king as it wakes; else 0 */
  scene() {
    if (this.pattern === LAND && this.boss && this.state === 'recover') return LAND;
    if (this.risen || (this.stanced && !isLast(this.type))) return this.boss && this.state === 'recover' && this.pattern === AWAKE ? AWAKE : 0;
    return isLast(this.type) && this.state === 'recover' && this.pattern >= BIRTH && this.pattern <= FALL ? this.pattern : 0;
  }
  /** nothing can harm it now, and nothing should aim at it */
  /** down a hole: nothing finds him there, but a knock on the head still counts */
  get hidden() { return (this.type === 'matron' && depth(this) > 0.6) || (this.type === 'moray' && submerged(this) > 0.6) || climbed(this) > 0.6 || molten(this) > 0.6; }
  untouchable() {
    return this.scene() > 0;
  }
  /** nothing pushes it off its place */
  get anchored() {
    return isAnchored(this.type) || isDuelist(this.type);
  }
  /** up on its legs over everybody, or under water: one may stand where it stands */
  get strides() { return this.state === 'strike' && ((this.type === 'karka' && this.pattern === 2) || (this.type === 'moray' && this.pattern === 1) || apart(this) || adrift(this)); }
  /** it has spent itself, or its stance is broken: now blows count for more */
  get opened() {
    if (isDuelist(this.type)) return this.state === 'recover' && !this.scene();
    return this.stanced && (this.state === 'stun' || (this.anchored && this.state === 'recover' && !this.scene()));
  }
  /** a coat of light that turns most of every blow, until it stands open; cuts spent on it are remembered (heavens.ts) */
  get coated() {
    return this.anchored && this.state !== 'recover' && this.state !== 'stun';
  }
  /** what is left of a blow, `cut` if it was a blade's */
  coat(dmg: number, cut: boolean) {
    if (!this.coated) return dmg;
    if (cut) this.owe();
    return dmg * COAT;
  }
  owe() {
    if (this.coated && this.stanced && this.pattern !== 5) this.marks = [Math.min(FULL, (this.marks[0] ?? 0) + 1)];
  }
  /** life it cannot be taken below in one go: each of its changes has to be seen */
  least() {
    if (this.stanced && !isLast(this.type)) return this.phase ? -Infinity : this.max * 0.5;
    return !isLast(this.type) ? -Infinity : this.phase === 0 ? this.max * 0.67 : this.phase === 1 ? this.max * 0.34 : 1;
  }
  lose(d: number) {
    this.hp = Math.max(this.hp - d, Math.min(this.hp, this.least()));
  }

  /** a co-op puppet: the room moves it; only its idle animation runs here */
  puppetTick(dt: number) {
    this.flash = Math.max(0, this.flash - dt);
    this.jolt = Math.max(0, this.jolt - dt * 26);
    this.spin += dt * (this.state === 'windup' ? 9 : 1.5);
    this.bob += dt * 6;
    this.guardCd -= dt;
    if (this.type === 'origin') this.r = radiusOf(this.phase);
    else if (this.type === 'zero') this.r = sizeOf(this.phase);
    else if (this.type === 'valzer') this.r = girth(this.phase);
    else if (this.type === 'kardia') this.r = heartGirth(this.phase);
  }

  get telegraph() {
    return this.state === 'windup';
  }

  /** a shield bearer turns gunfire that comes from the front */
  blocks(fromAng: number) {
    if (this.type === 'crest') return this.state === 'strike' && this.t < WARD && Math.abs(angleTo(this.atk, fromAng)) < 1.15;
    if (this.type !== 'shield' || this.state === 'stun') return false;
    const face = this.state === 'windup' || this.state === 'strike' ? this.atk : this.face;
    return Math.abs(angleTo(face, fromAng)) < 1.15;
  }

  /** the duelist's guard stance: bullets are cut down, a blade breaks it */
  guarding() {
    return this.type === 'duelist' && this.state === 'strike' && this.pattern === 2 && this.t < (this.risen ? PARRY_GUARD : GUARD_T);
  }

  update(run: Run, dt: number) {
    const s = this.spec;
    const p = run.player;
    this.flash = Math.max(0, this.flash - dt);
    this.jolt = Math.max(0, this.jolt - dt * 26);
    this.spin += dt * (this.state === 'windup' ? 9 : 1.5);
    this.bob += dt * 6;
    if (this.spawnT > 0) this.spawnT -= dt;
    // knockback decays
    const kd = Math.exp(-dt * (8 / Math.sqrt(s.mass)));
    this.x += this.kx * dt;
    this.y += this.ky * dt;
    this.kx *= kd;
    this.ky *= kd;
    if (this.anchored) this.kx = this.ky = 0;
    if (this.passive) {
      // a practice target: it just stands and takes it
      this.face = Math.atan2(p.y - this.y, p.x - this.x);
      return;
    }
    if (this.type === 'dummy') {
      this.x += (this.homeX - this.x) * Math.min(1, dt * 3);
      this.y += (this.homeY - this.y) * Math.min(1, dt * 3);
      if (this.hp < this.max) this.hp = Math.min(this.max, this.hp + dt * 60);
      return;
    }
    const dx = p.x - this.x, dy = p.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const toP = Math.atan2(dy, dx);
    this.t += dt;
    this.guardCd -= dt;

    if (this.type === 'origin' ? originScene(this, run) : this.type === 'zero' ? zeroScene(this, run) : this.type === 'valzer' ? valzerScene(this, run) : this.type === 'kardia' ? kardiaScene(this, run) : isDuelist(this.type) && this.boss && duelScene(this, run)) return;
    // as it wakes, the game it was playing is over
    const was = this.phase;
    if (this.stanced && !isLast(this.type) && kingScene(this)) { if (this.phase !== was) run.clearSky(); return; }
    // a boss left far behind hurries after
    if (this.boss && d > 240 && this.stun <= 0) {
      this.x += Math.cos(toP) * 90 * dt;
      this.y += Math.sin(toP) * 90 * dt;
    }
    if (this.stun > 0) {
      this.stun -= dt;
      this.state = 'stun';
      if (this.stun <= 0) {
        this.state = 'chase';
        this.t = 0;
        this.cd = rand(0.6, 1.2);
      }
      return;
    }
    if (this.type === 'origin') return originUpdate(this, run, dt, d, toP);
    if (this.type === 'zero') return zeroUpdate(this, run, dt, d, toP);
    if (isDuelist(this.type)) return duelUpdate(this, run, dt, d, toP);
    if (this.risen && this.boss) partner(this, run, dt);
    if (isYule(this.type)) return yuleUpdate(this, run, dt, d, toP);
    if (isArcade(this.type)) return arcadeUpdate(this, run, dt, d, toP);
    if (isMazer(this.type)) return mazeUpdate(this, run, dt, d, toP);
    if (isPinball(this.type)) return pinUpdate(this, run, dt, d, toP);
    if (isHeaven(this.type)) return heavenUpdate(this, run, dt, d, toP);
    if (isKing(this)) return kingUpdate(this, run, dt, d, toP);
    if (this.type === 'golem') return this.golemUpdate(run, dt, d, toP);
    if (this.type === 'crystal') return this.crystalUpdate(run, dt, d, toP);
    if (this.type === 'crown') return this.crownUpdate(run, dt, d, toP);
    if (this.type === 'blinker') return this.blinkerUpdate(run, dt, d, toP);
    if (this.type === 'frost') return this.frostUpdate(run, dt, d, toP);
    if (this.type === 'duelist') return this.duelistUpdate(run, dt, d, toP);
    if (this.boss) return this.bossUpdate(run, dt, d, toP);

    const sp = s.spd * (this.elite ? 0.9 : 1) * (this.risen ? 1.22 : 1);
    const ranged = RANGED.includes(this.type);
    const jab = JABBER.includes(this.type);
    const charger = this.type === 'dasher' || this.type === 'shield';
    switch (this.state) {
      case 'chase': {
        this.cd -= dt;
        let mv = 1;
        if (ranged) {
          // hold a comfortable distance and strafe
          const keep = this.type === 'archer' ? 105 : this.type === 'sniper' ? 165 : this.type === 'mortar' ? 140 : this.type === 'sawyer' ? 115 : this.type === 'orbiter' ? 120 : this.type === 'prism' ? 150 : 125;
          mv = d > keep + 15 ? 1 : d < keep - 15 ? -0.8 : 0;
          const strafe = Math.sin(this.bob * 0.15 + this.id) * 0.6;
          this.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
          this.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
        } else if (!this.still) {
          this.x += Math.cos(toP) * sp * dt;
          this.y += Math.sin(toP) * sp * dt;
        }
        if (this.still && ranged) {
          // stay put (undo the strafe)
          this.x = this.homeX;
          this.y = this.homeY;
        }
        this.face = toP;
        const inRange = charger ? d < s.range && d > 28 : this.type === 'lancer' ? d < s.range : ranged ? d < s.range + 40 : d < s.range + 4;
        // wait your turn: only a few enemies may attack at once, and ranged ones hold fire while the sky is busy
        const crowded = run.attackers() >= run.attackCap() || (ranged && run.hostileShots() >= run.shotCap() - 2);
        if (this.sawOut > 0) {
          this.sawOut -= dt;
          if (this.cd <= 0) this.cd = 0.3;
        }
        if (inRange && this.cd <= 0 && crowded) this.cd = rand(0.3, 0.7);
        else if (inRange && this.cd <= 0) {
          this.state = 'windup';
          this.t = 0;
          this.atk = toP;
          this.tx = p.x;
          this.ty = p.y;
          this.chain = this.risen ? CHAIN[this.type] ?? 0 : 0;
        }
        break;
      }
      case 'windup': {
        // melee units keep tracking a little; the dasher locks in late
        const wu0 = s.windup * (this.elite ? 0.9 : 1) * this.wuMul;
        const track = charger
          ? this.t < wu0 * 0.6 ? 1 : 0
          : this.type === 'lancer'
            ? this.t < wu0 * 0.65 ? 1 : 0
            : this.type === 'sniper' || this.type === 'prism'
              ? this.t < wu0 * 0.75 ? 1.4 : 0
              : ranged ? 1 : 0.35;
        this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 6 * track);
        if (jab || this.type === 'lancer') {
          // small step back before the jab
          this.x -= Math.cos(this.atk) * 12 * dt;
          this.y -= Math.sin(this.atk) * 12 * dt;
        }
        const wu = s.windup * (this.elite ? 0.9 : 1) * this.wuMul;
        if (this.t >= wu) {
          this.state = 'strike';
          this.t = 0;
          this.struck = false;
          this.release(run);
        }
        break;
      }
      case 'strike': {
        if (jab) {
          const sp2 = this.type === 'runner' || this.type === 'shard' ? 190 : 150;
          if (this.t < 0.12) {
            this.x += Math.cos(this.atk) * sp2 * dt;
            this.y += Math.sin(this.atk) * sp2 * dt;
          }
          if (!this.struck && this.t >= 0.06) {
            this.struck = true;
            const hx = this.x + Math.cos(this.atk) * (this.r + 4), hy = this.y + Math.sin(this.atk) * (this.r + 4);
            run.fx.crescent(this.x, this.y, this.r + 6, this.atk - 0.9, this.atk + 0.9, 2, 0xff6a6a, 0.12);
            if (Math.hypot(p.x - hx, p.y - hy) < s.range * 0.75 + 6) run.meleeStrike(this, this.dmg, hx, hy);
          }
          if (this.t > 0.22) this.toRecover(0.35);
        } else if (this.type === 'lancer') {
          // a long, straight thrust: the body lunges and the spear reaches far past it
          if (this.t < 0.1) {
            this.x += Math.cos(this.atk) * 260 * dt;
            this.y += Math.sin(this.atk) * 260 * dt;
          }
          if (!this.struck && this.t >= 0.08) {
            this.struck = true;
            const ca = Math.cos(this.atk), sa = Math.sin(this.atk);
            const rx = p.x - this.x, ry = p.y - this.y;
            const u = rx * ca + ry * sa, v = -rx * sa + ry * ca;
            const tipX = this.x + ca * 40, tipY = this.y + sa * 40;
            run.fx.tracer(this.x, this.y, tipX, tipY, 0xffd0a0, 2, 0.12);
            run.fx.sparks(tipX, tipY, this.atk, 0.3, 4, 120, 0xffb070, 0xffffff, 0.15);
            if (u > -4 && u < 42 && Math.abs(v) < 8) run.meleeStrike(this, this.dmg, this.x + ca * Math.max(6, u), this.y + sa * Math.max(6, u));
          }
          if (this.state === 'strike' && this.t > 0.3) this.toRecover(0.5);
        } else if (this.type === 'dasher' || this.type === 'shield') {
          const shield = this.type === 'shield';
          const dur = shield ? 0.34 : 0.42;
          const v = shield ? 230 : 300;
          this.x += Math.cos(this.atk) * v * dt;
          this.y += Math.sin(this.atk) * v * dt;
          if (Math.random() < 0.6) run.fx.spawn(PK.Ember, this.x, this.y, rand(-10, 10), rand(-10, 10), 0.3, s.color, { c2: 0xffffff });
          if (!this.struck && d < this.r + 9) {
            this.struck = true;
            run.meleeStrike(this, this.dmg, this.x + Math.cos(this.atk) * this.r, this.y + Math.sin(this.atk) * this.r);
            if (this.state === 'strike') this.toRecover(0.6);
          }
          if (this.t > dur) this.toRecover(0.7);
        } else if (this.type === 'brute') {
          if (this.t > 0.35) this.toRecover(0.7);
        } else if (this.type === 'orbiter') {
          // its satellites peel off one after another, each aimed afresh
          const n = this.satellites();
          if (this.sub < n && this.t >= this.sub * 0.14) {
            const a = Math.atan2(p.y - this.y, p.x - this.x) + rand(-0.08, 0.08);
            const oa = this.spin * 1.2 + (this.sub * TAU) / n;
            const ox = this.x + Math.cos(oa) * (this.r + 5), oy = this.y + Math.sin(oa) * (this.r + 5);
            run.enemyShot(ox, oy, Math.cos(a) * 118, Math.sin(a) * 118, this.dmg, 2.5, s.color);
            run.fx.flare(ox, oy, 4, 0xe0f0ff, 0.06);
            if (this.sub === 0) sfx.cue('foe_orbiter');
            this.sub++;
          }
          if (this.sub >= n && this.t > n * 0.14 + 0.1) this.toRecover(0.5);
        } else if (this.type === 'prism') {
          // a beam: a tight stream of fast shards along the line it locked
          const n = this.elite ? 9 : 7;
          if (this.sub < n && this.t >= this.sub * 0.045) {
            const mx = this.x + Math.cos(this.atk) * 7, my = this.y + Math.sin(this.atk) * 7;
            run.enemyShot(mx, my, Math.cos(this.atk) * 245, Math.sin(this.atk) * 245, this.dmg * 0.6, 2, 0xf0d8ff);
            if (this.sub === 0) {
              run.fx.flare(mx, my, 6, 0xffffff, 0.08);
              run.fx.light(mx, my, 30, s.color, 0.8, 0.12);
              sfx.cue('foe_prism');
            }
            this.sub++;
          }
          if (this.sub >= n && this.t > n * 0.045 + 0.15) this.toRecover(0.6);
        } else {
          if (this.t > 0.3) this.toRecover(0.2);
        }
        break;
      }
      case 'recover':
        if (this.again(run, toP)) break;
        if (this.t >= this.sub) {
          this.state = 'chase';
          this.t = 0;
          this.cd =
            this.cdFix ? this.cdFix
            : this.type === 'archer' ? rand(3.2, 4.6)
            : this.type === 'caster' ? rand(4.5, 6)
            : this.type === 'sniper' ? rand(4, 5.5)
            : this.type === 'mortar' ? rand(4.5, 6.2)
            : this.type === 'sawyer' ? rand(1.6, 2.4)
            : this.type === 'lancer' ? rand(1.4, 2.2)
            : this.type === 'orbiter' ? rand(2.6, 3.6)
            : this.type === 'prism' ? rand(3.4, 4.6)
            : rand(1.0, 1.8);
          if (this.risen) this.cd *= 0.6;
        }
        break;
      default:
        break;
    }
  }

  /** the risen do not stop at one blow: another follows at once, on a shorter windup */
  private again(run: Run, toP: number) {
    if (this.chain <= 0 || this.t < 0.1 || this.stun > 0) return false;
    this.chain--;
    this.state = 'windup';
    this.t = this.spec.windup * this.wuMul * 0.4;
    this.atk = toP;
    this.tx = run.player.x;
    this.ty = run.player.y;
    return true;
  }

  /** how many the orbiter carries */
  private satellites() {
    return (this.elite ? 5 : 3) + (this.risen ? 2 : 0);
  }

  toRecover(t: number) {
    this.state = 'recover';
    this.t = 0;
    this.sub = t;
  }

  /** the moment an attack leaves */
  release(run: Run) {
    const s = this.spec;
    switch (this.type) {
      case 'archer': {
        const sp = 125;
        for (const o of this.risen ? [0, -0.2, 0.2] : [0]) run.enemyShot(this.x, this.y, Math.cos(this.atk + o) * sp * (this.risen ? 1.2 : 1), Math.sin(this.atk + o) * sp * (this.risen ? 1.2 : 1), this.dmg * (o ? 0.6 : 1), 2.5, s.color);
        sfx.cue('foe_archer');
        break;
      }
      case 'caster': {
        const n = this.risen ? (this.elite ? 12 : 8) : this.elite ? 5 : 3;
        for (let i = 0; i < n; i++) {
          // the risen one sends them out all round
          const a = this.risen ? this.atk + (i / n) * TAU : this.atk + (i / (n - 1) - 0.5) * 1.1;
          run.enemyShot(this.x, this.y, Math.cos(a) * 95, Math.sin(a) * 95, this.dmg, 2.5, s.color);
        }
        sfx.cue('foe_caster');
        break;
      }
      case 'brute': {
        const cx = this.x + Math.cos(this.atk) * 14, cy = this.y + Math.sin(this.atk) * 14;
        run.fx.ring(cx, cy, 4, 30, 0.35, 0xffb080, 3, 0.7);
        run.fx.dust(cx, cy, 14);
        run.fx.shards(cx, cy, 6, 0x6a5a50, 0x3a3030, 0.8);
        run.shake(4);
        sfx.cue('foe_brute');
        const p = run.player;
        if (Math.hypot(p.x - cx, p.y - cy) < 26 + 5) run.meleeStrike(this, this.dmg, cx, cy);
        if (this.risen) run.wave(cx, cy, 16, 105, 84, this.dmg * 0.5, 0xffc080);
        break;
      }
      case 'sniper': {
        const mx = this.x + Math.cos(this.atk) * 9, my = this.y + Math.sin(this.atk) * 9;
        run.enemyShot(mx, my, Math.cos(this.atk) * 280, Math.sin(this.atk) * 280, this.dmg, 2, s.color);
        run.fx.flare(mx, my, 5, 0xc0ffe0, 0.06);
        run.fx.light(mx, my, 30, s.color, 0.8, 0.1);
        sfx.cue('foe_sniper');
        break;
      }
      case 'sawyer': {
        // a spinning saw that flies out, slows, and comes back to the hand that threw it
        for (const o of this.risen ? [-0.28, 0.28] : [0]) run.sawShot(this, this.atk + o);
        this.sawOut = 3.5;
        sfx.cue('foe_saw');
        break;
      }
      case 'mortar': {
        const p = run.player;
        const tx = p.x + p.vx * 0.35 + rand(-6, 6), ty = p.y + p.vy * 0.35 + rand(-6, 6);
        run.lobShot(this.x, this.y - 5, tx, ty, this.dmg, 1.0, s.color, this.elite ? 8 : 6);
        if (this.risen) for (const q of [0, 1]) run.lobShot(this.x, this.y - 5, tx + rand(-48, 48), ty + rand(-40, 40), this.dmg * 0.8, 1.2 + q * 0.2, s.color, 5);
        run.fx.smoke(this.x, this.y - 6, 3, 0x4a3a34, 3, 0.6);
        sfx.cue('foe_mortar');
        break;
      }
      case 'orbiter':
      case 'prism':
        this.sub = 0;
        break;
      case 'lancer':
        sfx.cue('foe_lancer');
        break;
      case 'dasher':
      case 'shield':
        sfx.cue(this.type === 'shield' ? 'foe_shield' : 'foe_dasher');
        break;
      default:
        break;
    }
  }

  // ---------------- world 2 bosses ----------------
  pickPattern(pats: number[]) {
    let k = pats[Math.floor(Math.random() * pats.length)];
    if (k === this.lastPat) k = pats[Math.floor(Math.random() * pats.length)];
    this.lastPat = k;
    return k;
  }

  startWindup(k: number, toP: number, run: Run) {
    this.pattern = k;
    this.state = 'windup';
    this.t = 0;
    this.sub = 0;
    this.atk = toP;
    this.tx = run.player.x;
    this.ty = run.player.y;
  }

  private bossRecover(enraged: boolean, slow: [number, number], fast: [number, number]) {
    if (this.t >= this.sub) {
      this.state = 'chase';
      this.t = 0;
      this.cd = enraged ? rand(...fast) : rand(...slow);
    }
  }

  /** golem: ground-pound shockwaves, a huge arm sweep, molten mortar volleys */
  golemUpdate(run: Run, dt: number, d: number, toP: number) {
    const p = run.player;
    const s = this.spec;
    const enraged = this.hp < this.max * 0.5;
    this.face = toP;
    switch (this.state) {
      case 'chase': {
        this.cd -= dt;
        this.x += Math.cos(toP) * s.spd * dt;
        this.y += Math.sin(toP) * s.spd * dt;
        if (this.cd <= 0) {
          let k = this.pickPattern([0, 1, 2]);
          if (k === 1 && d > 80) k = Math.random() < 0.5 ? 0 : 2;
          this.startWindup(k, toP, run);
          if (k === 1) sfx.cue('warn_golem');
        }
        break;
      }
      case 'windup': {
        const wu = [0.8, 0.95, 0.7][this.pattern];
        if (this.pattern === 1 && this.t < wu * 0.6) this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 5);
        if (this.pattern === 0) this.z = Math.sin(clamp(this.t / wu, 0, 1) * Math.PI * 0.5) * 10;
        if (this.t >= wu) {
          this.state = 'strike';
          this.t = 0;
          this.sub = 0;
          this.struck = false;
        }
        break;
      }
      case 'strike': {
        if (this.pattern === 0) {
          const waves = enraged ? 3 : 2;
          const gap = 0.55;
          if (this.t >= this.sub * gap && this.sub < waves) {
            this.z = 0;
            run.fx.ring(this.x, this.y, 6, 40, 0.3, 0xffc090, 3, 0.6);
            run.fx.dust(this.x, this.y + 6, 18);
            run.fx.shards(this.x, this.y, 10, 0x5a4038, 0x2a1c18, 1.1);
            run.fx.light(this.x, this.y, 80, 0xff7a2a, 1, 0.25);
            for (let i = 0; i < 22; i++) {
              const a = (i / 22) * TAU;
              run.fx.flame(this.x + Math.cos(a) * 14, this.y + 8 + Math.sin(a) * 9, Math.cos(a) * 110, Math.sin(a) * 75, rand(0.3, 0.55), rand(4, 6), Fuel.Fire, { floor: true, drag: 3.5 });
            }
            run.shake(7, true);
            sfx.cue('slam_golem');
            run.wave(this.x, this.y, this.r, 95 + this.sub * 10, 210, this.dmg * 0.7, 0xff8a3a);
            if (d < this.r + 14) run.meleeStrike(this, this.dmg, this.x + Math.cos(toP) * this.r, this.y + Math.sin(toP) * this.r);
            if (this.state !== 'strike') break;
            this.sub++;
          }
          if (this.sub >= waves && this.t > (waves - 1) * gap + 0.45) this.toRecover(1.1);
        } else if (this.pattern === 1) {
          if (!this.struck && this.t >= 0.06) {
            this.struck = true;
            run.fx.crescent(this.x, this.y, 60, this.atk - 1.8, this.atk + 1.8, 5, 0xffb070, 0.22);
            run.fx.crescent(this.x, this.y, 48, this.atk - 1.6, this.atk + 1.6, 3, 0xffffff, 0.12);
            run.fx.sparks(this.x + Math.cos(this.atk) * 50, this.y + Math.sin(this.atk) * 50, this.atk, 1.2, 10, 160, 0xffa050, 0xffffff, 0.25);
            run.shake(5, true);
            sfx.cue('cut_golem');
            if (d < 66 && Math.abs(angleTo(this.atk, toP)) < 1.85) run.meleeStrike(this, this.dmg, p.x, p.y);
          }
          if (this.state === 'strike' && this.t > 0.4) this.toRecover(1.0);
        } else {
          const n = enraged ? 8 : 5;
          if (this.t >= this.sub * 0.14 && this.sub < n) {
            let tx = p.x + p.vx * 0.4, ty = p.y + p.vy * 0.4;
            if (this.sub > 0) {
              const a = rand(0, TAU), R = rand(22, 62);
              tx = p.x + Math.cos(a) * R;
              ty = p.y + Math.sin(a) * R;
            }
            run.lobShot(this.x, this.y - this.r, tx, ty, this.dmg * 0.55, 1.05, 0xff8a3a, 6);
            run.fx.spawn(PK.Ember, this.x, this.y - this.r, rand(-20, 20), rand(-60, -30), 0.5, 0xff8a2a, { c2: 0xffe080 });
            sfx.cue('shot_golem');
            this.sub++;
          }
          if (this.sub >= n && this.t > n * 0.14 + 0.3) this.toRecover(0.9);
        }
        break;
      }
      case 'recover':
        this.z = 0;
        this.bossRecover(enraged, [1.2, 1.9], [0.7, 1.2]);
        break;
      default:
        break;
    }
  }

  /** time of slash i in the duelist's combo */
  comboAt(i: number) {
    const enraged = this.hp < this.max * 0.5;
    return 0.2 + i * (enraged ? 0.36 : 0.44);
  }
  comboHits() {
    return this.hp < this.max * 0.5 ? 4 : 3;
  }

  /** duelist: a rhythm of cuts to parry, flying crescents, a guard that answers bullets, a ring of falling blades */
  duelistUpdate(run: Run, dt: number, d: number, toP: number) {
    const p = run.player;
    const s = this.spec;
    const enraged = this.hp < this.max * 0.5;
    switch (this.state) {
      case 'chase': {
        this.cd -= dt;
        this.face = toP;
        const mv = d > 62 ? 1 : d < 36 ? -0.6 : 0;
        const strafe = Math.sin(this.bob * 0.2) * 0.7;
        this.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * s.spd * dt;
        this.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * s.spd * dt;
        if (this.cd <= 0) {
          const k = this.pickPattern(enraged ? [0, 0, 1, 2, 3] : [0, 0, 1, 2]);
          this.startWindup(k, toP, run);
          if (k === 3) {
            this.marks = [];
            const n = 8;
            const off = rand(0, TAU);
            for (let i = 0; i < n; i++) {
              const a = off + (i / n) * TAU;
              this.marks.push(p.x + Math.cos(a) * 78, p.y + Math.sin(a) * 78);
            }
            sfx.cue('warn_duelist');
          }
        }
        break;
      }
      case 'windup': {
        const wu = [0.45, 0.6, 0.3, 0.95][this.pattern];
        this.face = toP;
        if (this.pattern === 0 && d > 34) {
          // closes the distance in a blink
          this.x += Math.cos(toP) * 240 * dt;
          this.y += Math.sin(toP) * 240 * dt;
          if (Math.random() < 0.5) run.fx.spawn(PK.Mote, this.x, this.y, 0, 0, 0.25, 0xb08aff, { c2: 0xffffff });
        }
        if (this.pattern !== 3) this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 8);
        if (this.t >= wu) {
          this.state = 'strike';
          this.t = 0;
          this.sub = 0;
          this.struck = false;
        }
        break;
      }
      case 'strike': {
        if (this.pattern === 0) {
          const hits = this.comboHits();
          const ts = this.comboAt(this.sub);
          if (this.sub < hits && this.t < ts - 0.12) {
            this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 10);
            if (d > 30) {
              this.x += Math.cos(toP) * 110 * dt;
              this.y += Math.sin(toP) * 110 * dt;
            }
          }
          if (this.sub < hits && this.t >= ts) {
            this.x += Math.cos(this.atk) * 6;
            this.y += Math.sin(this.atk) * 6;
            const side = this.sub % 2 ? -1 : 1;
            run.fx.crescent(this.x, this.y, 26, this.atk - 1.25 * side, this.atk + 1.25 * side, 3, 0xe0d4ff, 0.14);
            sfx.cue('cut_duelist');
            this.sub++;
            if (d < 40 && Math.abs(angleTo(this.atk, toP)) < 1.35) run.meleeStrike(this, this.dmg * 0.8, p.x, p.y);
            if (this.state !== 'strike') break;
          }
          if (this.sub >= hits && this.t > this.comboAt(hits - 1) + 0.3) this.toRecover(0.75);
        } else if (this.pattern === 1) {
          if (this.t >= this.sub * 0.26 && this.sub < 3) {
            const a = toP + (this.sub - 1) * 0.28;
            run.enemyShot(this.x, this.y, Math.cos(a) * 135, Math.sin(a) * 135, this.dmg * 0.7, 5, 0xd8c8ff, 'crescent');
            run.fx.crescent(this.x, this.y, 16, a - 1.4, a + 1.4, 2, 0xffffff, 0.1);
            sfx.cue('cut_duelist', 1, 1.1);
            this.sub++;
          }
          if (this.sub >= 3 && this.t > 0.85) this.toRecover(0.8);
        } else if (this.pattern === 2) {
          this.face = toP;
          this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 4);
          if (this.t >= GUARD_T && !this.struck) {
            // the guard answers with a cut
            this.struck = true;
            this.x += Math.cos(toP) * Math.min(18, Math.max(0, d - 20));
            this.y += Math.sin(toP) * Math.min(18, Math.max(0, d - 20));
            run.fx.crescent(this.x, this.y, 30, this.atk - 1.4, this.atk + 1.4, 4, 0xffffff, 0.16);
            sfx.cue('cut_duelist', 1.1, 0.9);
            if (d < 46) run.meleeStrike(this, this.dmg, p.x, p.y);
            if (this.state === 'strike') this.toRecover(0.7);
          }
        } else {
          if (this.sub === 0) {
            this.sub = 1;
            for (let i = 0; i < this.marks.length; i += 2) {
              const mx = this.marks[i], my = this.marks[i + 1];
              const a = Math.atan2(this.ty - my, this.tx - mx);
              run.enemyShot(mx, my, Math.cos(a) * 155, Math.sin(a) * 155, this.dmg * 0.55, 3, 0xe8dcff, 'blade');
              run.fx.flare(mx, my, 5, 0xe8dcff, 0.08);
            }
            this.marks = [];
            sfx.cue('shot_duelist');
          }
          if (this.t > 0.9) this.toRecover(1.0);
        }
        break;
      }
      case 'recover':
        this.bossRecover(enraged, [0.9, 1.5], [0.5, 0.9]);
        break;
      default:
        break;
    }
  }

  // ---------------- world 3 ----------------
  /** whether this enemy may start an attack now (the shared attack budget) */
  private mayAttack(run: Run) {
    return run.attackers() < run.attackCap();
  }

  /** blinker: picks a spot just past the player, fades out, reappears there and cuts at once */
  blinkerUpdate(run: Run, dt: number, d: number, toP: number) {
    const p = run.player;
    const s = this.spec;
    switch (this.state) {
      case 'chase': {
        this.cd -= dt;
        this.face = toP;
        const mv = d > 70 ? 1 : d < 50 ? -0.5 : 0;
        const strafe = Math.sin(this.bob * 0.18 + this.id) * 0.5;
        if (!this.still) {
          this.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * s.spd * (this.risen ? 1.3 : 1) * dt;
          this.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * s.spd * (this.risen ? 1.3 : 1) * dt;
        }
        if (d < s.range && this.cd <= 0) {
          if (!this.mayAttack(run)) {
            this.cd = rand(0.3, 0.7);
            break;
          }
          // the landing spot: beyond the player, a little to one side
          const a = toP + rand(-1, 1);
          this.tx = p.x + Math.cos(a) * 22;
          this.ty = p.y + Math.sin(a) * 22;
          this.chain = this.risen ? 1 : 0;
          this.state = 'windup';
          this.t = 0;
          this.atk = toP;
        }
        break;
      }
      case 'windup': {
        const wu = s.windup * (this.elite ? 0.9 : 1) * this.wuMul;
        if (this.t >= wu) {
          run.fx.sparks(this.x, this.y, 0, Math.PI, 6, 90, s.color, 0xffffff, 0.2);
          this.x = this.tx;
          this.y = this.ty;
          this.atk = Math.atan2(p.y - this.y, p.x - this.x);
          this.face = this.atk;
          run.fx.ring(this.x, this.y, 2, 14, 0.18, 0xe0ffff, 2);
          run.fx.flare(this.x, this.y, 6, 0xe0ffff, 0.08);
          sfx.cue('foe_blink');
          this.state = 'strike';
          this.t = 0;
          this.struck = false;
        }
        break;
      }
      case 'strike': {
        // a beat to read it, then the cut
        if (this.t < 0.12) this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 10);
        if (!this.struck && this.t >= 0.16) {
          this.struck = true;
          run.fx.crescent(this.x, this.y, this.r + 9, this.atk - 1.1, this.atk + 1.1, 2, 0xbff8ff, 0.12);
          sfx.cue('foe_blink_cut');
          if (d < 27 && Math.abs(angleTo(this.atk, toP)) < 1.3) run.meleeStrike(this, this.dmg, this.x + Math.cos(this.atk) * (this.r + 4), this.y + Math.sin(this.atk) * (this.r + 4));
        }
        if (this.state === 'strike' && this.t > 0.32) {
          if (this.chain > 0) {
            // gone again, straight to the other side
            this.chain--;
            const a = toP + rand(-0.8, 0.8);
            this.tx = p.x + Math.cos(a) * 22;
            this.ty = p.y + Math.sin(a) * 22;
            this.state = 'windup';
            this.t = s.windup * this.wuMul * 0.35;
          } else this.toRecover(0.55);
        }
        break;
      }
      case 'recover':
        if (this.t >= this.sub) {
          this.state = 'chase';
          this.t = 0;
          this.cd = this.cdFix || rand(2.2, 3.2) * (this.risen ? 0.6 : 1);
        }
        break;
      default:
        break;
    }
  }

  /** frost: a slow, heavy octagon that sends a ring of frost rolling out along the floor */
  frostUpdate(run: Run, dt: number, d: number, toP: number) {
    const s = this.spec;
    switch (this.state) {
      case 'chase': {
        this.cd -= dt;
        this.face = toP;
        if (!this.still) {
          this.x += Math.cos(toP) * s.spd * (this.risen ? 1.3 : 1) * dt;
          this.y += Math.sin(toP) * s.spd * (this.risen ? 1.3 : 1) * dt;
        }
        if (d < s.range && this.cd <= 0) {
          if (!this.mayAttack(run)) {
            this.cd = rand(0.3, 0.7);
            break;
          }
          this.state = 'windup';
          this.t = 0;
          this.atk = toP;
        }
        break;
      }
      case 'windup': {
        if (this.t >= s.windup * this.wuMul) {
          run.fx.ring(this.x, this.y, 4, 26, 0.3, 0xe0f8ff, 3, 0.6);
          run.fx.shards(this.x, this.y, 8, 0xbfefff, 0x4a7a9a, 0.9);
          run.fx.light(this.x, this.y, 60, s.color, 0.9, 0.2);
          run.shake(4);
          sfx.cue('foe_frost');
          run.wave(this.x, this.y, this.r, 105, this.elite ? 120 : 96, this.dmg, 0x9adfff);
          if (this.risen) for (let i = 0; i < 8; i++) run.enemyShot(this.x, this.y, Math.cos(this.atk + (i * TAU) / 8) * 90, Math.sin(this.atk + (i * TAU) / 8) * 90, this.dmg * 0.5, 2.5, 0xd8f4ff);
          this.state = 'strike';
          this.t = 0;
        }
        break;
      }
      case 'strike':
        if (this.t > 0.3) this.toRecover(0.8);
        break;
      case 'recover':
        if (this.t >= this.sub) {
          this.state = 'chase';
          this.t = 0;
          this.cd = this.cdFix || rand(2.8, 3.8) * (this.risen ? 0.65 : 1);
        }
        break;
      default:
        break;
    }
  }

  /** step length of the crystal's blink-slam and the crown's mirror cuts */
  blinkStep() {
    if (this.type === 'crystal') return this.hp < this.max * 0.5 ? 1 : 1.12;
    return this.hp < this.max * 0.5 ? 0.5 : 0.62;
  }
  blinkHits() {
    return this.hp < this.max * 0.5 ? 4 : 3;
  }

  /** crystal: fans of ice blades, a chain of blink-slams, rotating prism beams, falling crystals */
  crystalUpdate(run: Run, dt: number, d: number, toP: number) {
    const p = run.player;
    const s = this.spec;
    const enraged = this.hp < this.max * 0.5;
    switch (this.state) {
      case 'chase': {
        this.cd -= dt;
        this.face = toP;
        const mv = d > 80 ? 1 : d < 55 ? -0.5 : 0;
        const strafe = Math.sin(this.bob * 0.12) * 0.6;
        this.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * s.spd * dt;
        this.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * s.spd * dt;
        if (this.cd <= 0) {
          const k = this.pickPattern(enraged ? [0, 1, 2, 3] : [0, 1, 2]);
          this.startWindup(k, toP, run);
          this.marks = [];
          if (k === 2) this.tx = Math.random() < 0.5 ? 1 : -1; // which way the beams turn
          if (k === 3) {
            for (let i = 0; i < 6; i++) {
              const a = rand(0, TAU), R = i === 0 ? 0 : rand(18, 54);
              this.marks.push(p.x + Math.cos(a) * R, p.y + Math.sin(a) * R);
            }
          }
          if (k === 1 || k === 2) sfx.cue('warn_crystal');
        }
        break;
      }
      case 'windup': {
        const wu = [0.7, 0.45, 0.9, 0.8][this.pattern];
        this.face = toP;
        if (this.pattern === 0) this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 5);
        if (this.t >= wu) {
          this.state = 'strike';
          this.t = 0;
          this.sub = 0;
          this.struck = false;
          if (this.pattern === 1) this.marks = [p.x, p.y];
        }
        break;
      }
      case 'strike': {
        if (this.pattern === 0) {
          const fans = enraged ? 4 : 3;
          if (this.sub < fans && this.t >= this.sub * 0.32) {
            const n = 7;
            const off = this.sub % 2 ? 0.5 : 0;
            const a0 = Math.atan2(p.y - this.y, p.x - this.x);
            for (let i = 0; i < n; i++) {
              const a = a0 + ((i + off) / (n - 1) - 0.5) * 1.05;
              run.enemyShot(this.x, this.y, Math.cos(a) * 120, Math.sin(a) * 120, this.dmg * 0.5, 3, 0xbff6ff, 'blade');
            }
            run.fx.ring(this.x, this.y, this.r, this.r + 10, 0.2, s.color, 2);
            sfx.cue('shot_crystal');
            this.sub++;
          }
          if (this.sub >= fans && this.t > fans * 0.32 + 0.2) this.toRecover(0.9);
        } else if (this.pattern === 1) {
          // vanish, the next landing spot glows on the floor long enough to walk out of, reappear on it with a slam
          const step = this.blinkStep();
          const k = this.t - this.sub * step;
          if (!this.struck && k >= step * SLAM_AT) {
            this.struck = true;
            run.fx.sparks(this.x, this.y, 0, Math.PI, 10, 120, s.color, 0xffffff, 0.25);
            this.x = this.marks[0] ?? p.x;
            this.y = this.marks[1] ?? p.y;
            this.z = 0;
            run.fx.ring(this.x, this.y, 6, 40, 0.3, 0xe0ffff, 3, 0.6);
            run.fx.shards(this.x, this.y, 12, 0xbfefff, 0x3a6a8a, 1.1);
            run.fx.light(this.x, this.y, 80, s.color, 1, 0.22);
            run.shake(7, true);
            run.hitstop(0.04, true);
            sfx.cue('slam_crystal');
            run.wave(this.x, this.y, this.r, 115, 48, this.dmg * 0.3, 0x9af0ff);
            if (Math.hypot(p.x - this.x, p.y - this.y) < SLAM_R) run.meleeStrike(this, this.dmg * 0.6, this.x, this.y);
            if (this.state !== 'strike') break;
          }
          if (k >= step) {
            this.sub++;
            this.struck = false;
            if (this.sub >= this.blinkHits()) {
              this.marks = [];
              this.toRecover(1.3);
              break;
            }
            this.marks = [p.x, p.y];
          }
        } else if (this.pattern === 2) {
          // prism beams: arms of shards that sweep around
          const arms = enraged ? 6 : 4;
          const dur = 1.8;
          const turn = (enraged ? 0.85 : 0.6) * (this.tx >= 0 ? 1 : -1);
          if (this.t < dur && this.t >= this.sub * 0.09) {
            for (let i = 0; i < arms; i++) {
              const a = this.atk + (i * TAU) / arms + this.t * turn;
              run.enemyShot(this.x + Math.cos(a) * this.r, this.y + Math.sin(a) * this.r, Math.cos(a) * 150, Math.sin(a) * 150, this.dmg * 0.4, 2.5, 0xd8f8ff, undefined, true);
            }
            if (this.sub % 4 === 0) sfx.cue('foe_prism', 1.1, 0.8);
            this.sub++;
          }
          if (this.t > dur + 0.2) this.toRecover(1.0);
        } else {
          if (this.sub === 0) {
            this.sub = 1;
            for (let i = 0; i < this.marks.length; i += 2)
              run.lobShot(this.x, this.y - this.r, this.marks[i], this.marks[i + 1], this.dmg * 0.55, 0.85 + i * 0.03, 0x8af0ff, 4);
            run.fx.flare(this.x, this.y - this.r, 8, 0xe0ffff, 0.1);
            sfx.cue('shot_crystal', 1, 0.8);
          }
          if (this.t > 1.3) {
            this.marks = [];
            this.toRecover(0.9);
          }
        }
        break;
      }
      case 'recover':
        this.z = 0;
        this.bossRecover(enraged, [1.1, 1.7], [0.6, 1.1]);
        break;
      default:
        break;
    }
  }

  /** crown: thrown satellites, frost novas, mirror cuts from every side, a falling ring of stars */
  crownUpdate(run: Run, dt: number, d: number, toP: number) {
    const p = run.player;
    const s = this.spec;
    const enraged = this.hp < this.max * 0.5;
    switch (this.state) {
      case 'chase': {
        this.cd -= dt;
        this.face = toP;
        const mv = d > 75 ? 1 : d < 45 ? -0.6 : 0;
        const strafe = Math.sin(this.bob * 0.16) * 0.7;
        this.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * s.spd * dt;
        this.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * s.spd * dt;
        if (this.cd <= 0) {
          const k = this.pickPattern(enraged ? [0, 1, 2, 2, 3] : [0, 1, 2, 3]);
          this.startWindup(k, toP, run);
          this.marks = [];
          if (k === 3) {
            const n = enraged ? 12 : 10;
            const off = rand(0, TAU);
            for (let i = 0; i < n; i++) {
              const a = off + (i / n) * TAU;
              this.marks.push(p.x + Math.cos(a) * 82, p.y + Math.sin(a) * 82);
            }
          }
          if (k === 2 || k === 3) sfx.cue('warn_crown');
        }
        break;
      }
      case 'windup': {
        const wu = [0.6, 0.8, 0.4, 1.0][this.pattern];
        this.face = toP;
        if (this.pattern === 0) this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 6);
        if (this.t >= wu) {
          this.state = 'strike';
          this.t = 0;
          this.sub = 0;
          this.struck = false;
          if (this.pattern === 2) {
            const a = rand(0, TAU);
            this.marks = [p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30];
          }
        }
        break;
      }
      case 'strike': {
        if (this.pattern === 0) {
          if (this.sub === 0) {
            this.sub = 1;
            const spread = enraged ? [-0.9, -0.45, 0, 0.45, 0.9] : [-0.5, 0, 0.5];
            for (const o of spread) run.sawShot(this, this.atk + o);
            run.fx.ring(this.x, this.y, this.r, this.r + 12, 0.2, s.color, 2);
            sfx.cue('foe_saw', 1.3, 0.8);
          }
          if (this.t > 1.6) this.toRecover(0.6);
        } else if (this.pattern === 1) {
          const waves = enraged ? 4 : 3;
          if (this.sub < waves && this.t >= this.sub * 0.5) {
            run.fx.ring(this.x, this.y, 6, 40, 0.3, 0xe8f0ff, 3, 0.6);
            run.fx.light(this.x, this.y, 80, 0xb0d8ff, 1, 0.22);
            run.shake(5, true);
            sfx.cue('slam_crown');
            run.wave(this.x, this.y, this.r, 120, 150, this.dmg * 0.6, 0xc8e0ff);
            const n = enraged ? 16 : 12;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * TAU + this.sub * 0.2;
              run.enemyShot(this.x, this.y, Math.cos(a) * 75, Math.sin(a) * 75, this.dmg * 0.4, 2.5, 0xe0e8ff, undefined, true);
            }
            this.sub++;
          }
          if (this.sub >= waves && this.t > waves * 0.5 + 0.3) this.toRecover(1.0);
        } else if (this.pattern === 2) {
          // mirror cuts: blink to a spot beside the player, then cut toward them
          const step = this.blinkStep();
          const k = this.t - this.sub * step;
          if (this.marks.length && k >= step * 0.36) {
            run.fx.sparks(this.x, this.y, 0, Math.PI, 6, 90, s.color, 0xffffff, 0.2);
            this.x = this.marks[0];
            this.y = this.marks[1];
            this.marks = [];
            this.atk = Math.atan2(p.y - this.y, p.x - this.x);
            run.fx.flare(this.x, this.y, 7, 0xffffff, 0.08);
            sfx.cue('blink_crown');
          }
          if (!this.marks.length && k < step * 0.36 + 0.2) this.atk += angleTo(this.atk, toP) * Math.min(1, dt * 8);
          if (!this.struck && !this.marks.length && k >= step * 0.36 + 0.24) {
            this.struck = true;
            const side = this.sub % 2 ? -1 : 1;
            run.fx.crescent(this.x, this.y, 30, this.atk - 1.3 * side, this.atk + 1.3 * side, 4, 0xffffff, 0.15);
            sfx.cue('cut_crown');
            if (d < 42 && Math.abs(angleTo(this.atk, toP)) < 1.35) run.meleeStrike(this, this.dmg * 0.85, p.x, p.y);
            if (this.state !== 'strike') break;
          }
          if (k >= step) {
            this.sub++;
            this.struck = false;
            if (this.sub >= this.blinkHits()) {
              this.toRecover(0.9);
              break;
            }
            const a = rand(0, TAU);
            this.marks = [p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30];
          }
        } else {
          if (this.sub === 0) {
            this.sub = 1;
            for (let i = 0; i < this.marks.length; i += 2) {
              const mx = this.marks[i], my = this.marks[i + 1];
              const a = Math.atan2(this.ty - my, this.tx - mx);
              run.enemyShot(mx, my, Math.cos(a) * 150, Math.sin(a) * 150, this.dmg * 0.5, 3, 0xf0f4ff, 'blade', true);
              run.fx.flare(mx, my, 5, 0xe8f0ff, 0.08);
            }
            run.lobShot(this.x, this.y - this.r, this.tx, this.ty, this.dmg * 0.6, 0.9, 0xc8e0ff, 6);
            this.marks = [];
            sfx.cue('shot_crown');
          }
          if (this.t > 1.0) this.toRecover(1.0);
        }
        break;
      }
      case 'recover':
        this.bossRecover(enraged, [0.9, 1.5], [0.5, 0.9]);
        break;
      default:
        break;
    }
  }

  // ---------------- bosses ----------------
  bossUpdate(run: Run, dt: number, d: number, toP: number) {
    const p = run.player;
    const s = this.spec;
    const final = this.type === 'overlord';
    const enraged = this.hp < this.max * 0.5;
    switch (this.state) {
      case 'chase': {
        this.cd -= dt;
        this.x += Math.cos(toP) * s.spd * dt;
        this.y += Math.sin(toP) * s.spd * dt;
        if (this.cd <= 0) {
          const pats = final ? [0, 1, 2, 3] : [0, 1, 2];
          this.pattern = pats[Math.floor(Math.random() * pats.length)];
          if (d > 170 && this.pattern === 2) this.pattern = 1;
          this.state = 'windup';
          this.t = 0;
          this.sub = 0;
          this.atk = toP;
          this.tx = p.x;
          this.ty = p.y;
          if (this.pattern === 1) sfx.cue(this.type === 'overlord' ? 'warn_overlord' : 'warn_warden');
        }
        break;
      }
      case 'windup': {
        const wu = this.pattern === 0 ? 0.7 : this.pattern === 1 ? 0.85 : this.pattern === 2 ? 0.45 : 0.6;
        if (this.pattern === 1) this.atk += angleTo(this.atk, toP) * Math.min(1, dt * (this.t < wu * 0.7 ? 5 : 0));
        if (this.t >= wu) {
          this.state = this.pattern === 2 ? 'air' : 'strike';
          this.t = 0;
          this.sub = 0;
          this.struck = false;
          if (this.pattern === 1) sfx.cue('dash_warden');
        }
        break;
      }
      case 'strike': {
        if (this.pattern === 0) {
          // bullet rings, each one offset
          const waves = enraged ? 3 : 2;
          if (this.t >= this.sub * 0.32 && this.sub < waves) {
            const n = final ? 12 : 10;
            for (let i = 0; i < n; i++) {
              const a = (i / n) * TAU + this.sub * 0.21;
              run.enemyShot(this.x, this.y, Math.cos(a) * 80, Math.sin(a) * 80, this.dmg * 0.5, 3, s.color);
            }
            run.fx.ring(this.x, this.y, this.r, this.r + 14, 0.25, s.color, 2);
            sfx.cue(this.type === 'overlord' ? 'shot_overlord' : 'shot_warden');
            this.sub++;
          }
          if (this.sub >= waves && this.t > waves * 0.32 + 0.2) this.toRecover(0.9);
        } else if (this.pattern === 1) {
          this.x += Math.cos(this.atk) * 360 * dt;
          this.y += Math.sin(this.atk) * 360 * dt;
          run.fx.dust(this.x, this.y + this.r * 0.6, 1);
          if (!this.struck && d < this.r + 9) {
            this.struck = true;
            run.meleeStrike(this, this.dmg, this.x + Math.cos(this.atk) * this.r, this.y + Math.sin(this.atk) * this.r);
            if (this.state === 'strike') this.toRecover(0.8);
          }
          if (this.t > 0.6) this.toRecover(0.9);
        } else if (this.pattern === 3) {
          // spiral stream
          if (this.t >= this.sub * 0.12 && this.t < 2.2) {
            for (let k = 0; k < 2; k++) {
              const a = this.sub * 0.33 + (k * TAU) / 2;
              run.enemyShot(this.x, this.y, Math.cos(a) * 85, Math.sin(a) * 85, this.dmg * 0.45, 2.5, 0xff8aa0);
            }
            if (this.sub % 3 === 0) sfx.cue(this.type === 'overlord' ? 'shot_overlord' : 'shot_warden', 0.9, 1.15);
            this.sub++;
          }
          if (this.t > 2.4) this.toRecover(1);
        }
        break;
      }
      case 'air': {
        // leap: rise while homing to the player, hang, then crash
        const up = 0.55, hang = 0.3, fall = 0.12;
        if (this.t < up) {
          this.z = ease.outCubic(this.t / up) * 70;
          this.x += (p.x - this.x) * Math.min(1, dt * 5);
          this.y += (p.y - this.y) * Math.min(1, dt * 5);
          this.tx = this.x;
          this.ty = this.y;
        } else if (this.t < up + hang) {
          this.z = 70;
        } else if (this.t < up + hang + fall) {
          this.z = 70 * (1 - ease.inQuad((this.t - up - hang) / fall));
        } else if (!this.struck) {
          this.z = 0;
          this.struck = true;
          run.fx.ring(this.x, this.y, 6, 52, 0.4, 0xffd0a0, 3, 0.6);
          run.fx.dust(this.x, this.y, 24);
          run.fx.shards(this.x, this.y, 12, 0x5a5068, 0x2a2438, 1.2);
          run.shake(9, true);
          run.hitstop(0.05, true);
          sfx.cue(this.type === 'overlord' ? 'slam_overlord' : 'slam_warden');
          if (Math.hypot(p.x - this.x, p.y - this.y) < 46) run.meleeStrike(this, this.dmg, this.x, this.y);
          if (this.state === 'air') this.toRecover(1.0);
        }
        break;
      }
      case 'recover':
        if (this.t >= this.sub) {
          this.state = 'chase';
          this.t = 0;
          this.cd = enraged ? rand(0.6, 1.1) : rand(1.1, 1.8);
        }
        break;
      default:
        break;
    }
  }

  // ---------------- draw ----------------
  drawFloor(g: Gfx, time: number) {
    // shadow + floor telegraphs
    if (this.type === 'seraph' ? (this.scene() === BIRTH && this.t < 2.6) || (this.scene() === FALL && this.t > PAST) : this.scene() === LAND ? this.t < 1 : this.scene() === BIRTH && this.t < (this.type === 'kardia' ? 9 : 4.4)) return;
    if ((this.type === 'zero' && this.scene() === FALL) || this.hidden) return;
    const sh = this.boss ? 0.4 : 0.3;
    if (!(this.boss && isDuelist(this.type))) g.ellipse(this.x, this.y + this.r * 0.7, this.r * (this.z > 0 ? 1 - this.z / 140 : 1), this.r * 0.35, 0x000000, sh, true);
    if (this.type === 'origin') return originFloor(g, this, time);
    if (this.type === 'zero') return zeroFloor(g, this, time);
    if (isDuelist(this.type)) return duelFloor(g, this, time);
    if (isYule(this.type)) return yuleFloor(g, this, time);
    if (isArcade(this.type)) return arcadeFloor(g, this, time);
    if (isMazer(this.type)) return mazeFloor(g, this, time);
    if (isPinball(this.type)) return pinFloor(g, this, time);
    if (isHeaven(this.type)) return heavenFloor(g, this, time);
    if (isKing(this)) return kingFloor(g, this, time);
    const blink = Math.sin(time * 40) > 0;
    // the duelist's next cut is shown just before it lands
    if (this.type === 'duelist' && this.state === 'strike' && this.pattern === 0) {
      const rem = this.comboAt(this.sub) - this.t;
      if (this.sub < this.comboHits() && rem < 0.24 && rem > 0) sector(g, this.x, this.y, 40, this.atk, 1.35, 1 - rem / 0.24, blink);
    }
    if (this.type === 'duelist' && this.state === 'strike' && this.pattern === 2 && this.t > GUARD_T - 0.4)
      g.ring(this.x, this.y, 46, 1, blink ? 0xffffff : 0xa070ff, 0.9);
    // world 3: landing spots that show while the attack is already running
    if (this.state === 'strike' && (this.type === 'crystal' || this.type === 'crown') && this.pattern === (this.type === 'crystal' ? 1 : 2) && this.marks.length >= 2) {
      const step = this.blinkStep();
      const ph = clamp((this.t - this.sub * step) / (step * (this.type === 'crystal' ? SLAM_AT : 0.36)), 0, 1);
      const mx = this.marks[0], my = this.marks[1];
      const R = this.type === 'crystal' ? SLAM_R : 12;
      g.disc(mx, my, R, this.type === 'crystal' ? 0x40c8ff : 0xb0c0ff, 0.08 + ph * 0.18, true);
      g.ring(mx, my, R * (1 - ph) + 3, 1, 0xe0ffff, 0.9);
      g.ring(mx, my, R, 1, blink && ph > 0.6 ? 0xffffff : 0x4a8ab0, 1);
    }
    if (this.type === 'blinker' && this.state === 'windup') {
      const k3 = clamp(this.t / (this.spec.windup * this.wuMul), 0, 1);
      const R = 9;
      g.poly([this.tx, this.ty - R, this.tx + R * 0.7, this.ty, this.tx, this.ty + R, this.tx - R * 0.7, this.ty], 0x40c8ff, 0.1 + k3 * 0.2);
      g.ring(this.tx, this.ty, R * (1.6 - k3) + 2, 1, blink && k3 > 0.6 ? 0xffffff : 0x7af0ff, 0.8);
      g.line(this.x, this.y, this.tx, this.ty, 0x3a8ab0, 0.25 + k3 * 0.25);
    }
    if (this.state !== 'windup' && !(this.state === 'air')) return;
    const k = clamp(this.t / (this.spec.windup * this.wuMul), 0, 1);
    if (this.type === 'prism') {
      const L = 210;
      const ex = this.x + Math.cos(this.atk) * L, ey = this.y + Math.sin(this.atk) * L;
      g.line(this.x, this.y, ex, ey, blink && k > 0.7 ? 0xffffff : 0x8a5ac0, 0.25 + k * 0.6);
      g.glowLine(this.x, this.y, ex, ey, 2, 0xd8a8ff, 0.08 + 0.18 * k);
      return;
    }
    if (this.type === 'frost') {
      const R = this.elite ? 120 : 96;
      g.disc(this.x, this.y, this.r + 8 + k * 10, 0x40b0ff, 0.06 + k * 0.12, true);
      g.ring(this.x, this.y, this.r + 4 + k * (R - this.r), 1, blink && k > 0.6 ? 0xe0ffff : 0x3a7aa0, 0.7);
      return;
    }
    if (this.type === 'crystal') {
      const wu = [0.7, 0.45, 0.9, 0.8][this.pattern];
      const k2 = clamp(this.t / wu, 0, 1);
      if (this.pattern === 0) sector(g, this.x, this.y, 70, this.atk, 0.55, k2, blink);
      else if (this.pattern === 2) {
        const arms = this.hp < this.max * 0.5 ? 6 : 4;
        for (let i = 0; i < arms; i++) {
          const a = this.atk + (i * TAU) / arms;
          g.line(this.x, this.y, this.x + Math.cos(a) * 120, this.y + Math.sin(a) * 120, blink && k2 > 0.6 ? 0xffffff : 0x3a8ab0, 0.3 + k2 * 0.5);
        }
      } else if (this.pattern === 3) {
        for (let i = 0; i < this.marks.length; i += 2) {
          g.disc(this.marks[i], this.marks[i + 1], 9, 0x40c8ff, 0.06 + k2 * 0.12, true);
          g.ring(this.marks[i], this.marks[i + 1], 9, 1, blink && k2 > 0.6 ? 0xe0ffff : 0x3a7aa0, 0.9);
        }
      } else g.ring(this.x, this.y, this.r + 6 + k2 * 10, 1, blink ? 0xe0ffff : 0x3a7aa0, 0.8);
      return;
    }
    if (this.type === 'crown') {
      const wu = [0.6, 0.8, 0.4, 1.0][this.pattern];
      const k2 = clamp(this.t / wu, 0, 1);
      if (this.pattern === 0) {
        const spread = this.hp < this.max * 0.5 ? [-0.9, -0.45, 0, 0.45, 0.9] : [-0.5, 0, 0.5];
        for (const o of spread) {
          const a = this.atk + o;
          g.line(this.x, this.y, this.x + Math.cos(a) * 90, this.y + Math.sin(a) * 90, blink && k2 > 0.6 ? 0xffffff : 0x6a7ab0, 0.25 + k2 * 0.5);
        }
      } else if (this.pattern === 1) {
        g.ring(this.x, this.y, this.r + 8 + k2 * 24, 1, blink ? 0xe8f0ff : 0x5a6aa0, 0.8);
        g.disc(this.x, this.y, this.r + 10, 0x8aa8ff, 0.06 + k2 * 0.12, true);
      } else if (this.pattern === 3) {
        g.ring(this.tx, this.ty, 10 + (1 - k2) * 20, 1, blink ? 0xffffff : 0x8a9ad0, 0.9);
        for (let i = 0; i < this.marks.length; i += 2) {
          const mx = this.marks[i], my = this.marks[i + 1];
          g.line(mx, my, mx + (this.tx - mx) * k2, my + (this.ty - my) * k2, 0x6a7ab0, 0.35 + k2 * 0.4);
        }
      }
      return;
    }
    if (this.type === 'golem') {
      const wu = [0.8, 0.95, 0.7][this.pattern];
      const k2 = clamp(this.t / wu, 0, 1);
      if (this.pattern === 1) sector(g, this.x, this.y, 64, this.atk, 1.85, k2, blink);
      else if (this.pattern === 0) {
        g.ring(this.x, this.y, this.r + 12 + k2 * 20, 1, blink ? 0xffe8c0 : 0xff8a50, 1);
        g.ring(this.x, this.y, this.r + 14 + k2 * 20, 1, 0x100406, 0.7);
        g.disc(this.x, this.y, this.r + 14, 0xff5020, 0.14 + k2 * 0.16, true);
      }
      return;
    }
    if (this.type === 'duelist') {
      if (this.pattern === 3) {
        const k2 = clamp(this.t / 0.95, 0, 1);
        g.ring(this.tx, this.ty, 10 + (1 - k2) * 20, 1, blink ? 0xffffff : 0xa070ff, 0.9);
        for (let i = 0; i < this.marks.length; i += 2) {
          const mx = this.marks[i], my = this.marks[i + 1];
          g.line(mx, my, mx + (this.tx - mx) * k2, my + (this.ty - my) * k2, 0x7a5ad0, 0.35 + k2 * 0.4);
        }
      }
      return;
    }
    if (this.type === 'lancer') {
      const L = 62;
      const ex = this.x + Math.cos(this.atk) * L, ey = this.y + Math.sin(this.atk) * L;
      g.glowLine(this.x, this.y, ex, ey, 3, 0xff6020, 0.12 + 0.2 * k);
      g.line(this.x, this.y, ex, ey, blink && k > 0.6 ? 0xffe8c8 : 0xe06a34, 0.6 + k * 0.4);
      return;
    }
    if (this.type === 'brute') {
      const cx = this.x + Math.cos(this.atk) * 14, cy = this.y + Math.sin(this.atk) * 14;
      g.disc(cx, cy, 26, 0xff3040, 0.12 + k * 0.15, true);
      g.ring(cx, cy, 26 * k, 1, 0xff6070, 0.9);
      g.ring(cx, cy, 26, 1, blink ? 0xff8090 : 0xa02030, 1);
    } else if (this.type === 'dasher' || this.type === 'shield' || (this.boss && this.pattern === 1 && this.state === 'windup')) {
      const L = this.boss ? 220 : this.type === 'shield' ? 90 : 130;
      const ex = this.x + Math.cos(this.atk) * L, ey = this.y + Math.sin(this.atk) * L;
      g.line(this.x, this.y, ex, ey, blink ? 0xff5060 : 0x902030, 0.5 + k * 0.5);
      g.glowLine(this.x, this.y, ex, ey, 4, 0xff3040, 0.15 * k);
    } else if (this.boss && this.state === 'air') {
      const k2 = clamp(this.t / 0.85, 0, 1);
      g.disc(this.tx, this.ty, 46, 0xff3040, 0.1 + 0.15 * k2, true);
      g.ring(this.tx, this.ty, 46 * k2, 1, 0xff7080, 1);
      g.ring(this.tx, this.ty, 46, 1, blink ? 0xff8090 : 0xa02030, 1);
    }
  }

  draw(g: Gfx, time: number) {
    if (this.type === 'zero') return drawZero(g, this, time);
    if (this.type === 'origin') return drawOrigin(g, this, windOf(this), time, 0x0c0a14);
    const s = this.spec;
    const wind = this.state === 'windup';
    const king = isKing(this);
    const yule = isYule(this.type), arcade = isArcade(this.type), mazer = isMazer(this.type), pin = isPinball(this.type), heaven = isHeaven(this.type);
    const k = king ? kingWind(this) : yule ? yuleWind(this) : arcade ? arcadeWind(this) : mazer ? mazeWind(this) : pin ? pinWind(this) : heaven ? heavenWind(this) : isDuelist(this.type) ? duelWind(this) : wind ? clamp(this.t / (s.windup * this.wuMul), 0, 1) : 0;
    let c = s.color;
    if (this.state === 'stun') c = mix(c, 0x6a6a7a, 0.5);
    const flash = this.flash > 0;
    const shake = this.scene() === AWAKE && this.t < 0.95 ? (Math.random() - 0.5) * 5 : wind ? (Math.random() - 0.5) * k * 2 : 0;
    const jx = this.jolt > 0 ? (Math.random() - 0.5) * this.jolt * 1.5 : 0, jy = this.jolt > 0 ? (Math.random() - 0.5) * this.jolt * 0.8 : 0;
    const x = this.x + shake + jx, y = this.y + jy - this.z - (this.state === 'chase' ? Math.abs(Math.sin(this.bob)) * 1 : 0);
    const r = this.r * (this.spawnT > 0 ? 1 - this.spawnT / 0.35 : 1);
    if (r <= 0.5) return;
    const body = flash ? 0xffffff : wind && Math.sin(time * 30) > 0.3 ? mix(c, 0xffffff, 0.45) : c;
    const dark = flash ? 0xffffff : mix(c, 0x000000, 0.5);
    const lite = flash ? 0xffffff : mix(c, 0xffffff, 0.4);
    // in heaven nothing is drawn round in black: the rim is the thing's own colour, a little deeper
    const outline = this.elite && !this.boss ? 0xffd24a : heaven ? mix(c, 0x2c2c80, 0.5) : this.elite ? 0xffd24a : 0x0c0a14;
    const f = this.face;
    // a printed colour goes white, bright or dull together with the body
    const tone = (q: number) => (flash ? 0xffffff : this.state === 'stun' ? mix(q, 0x6a6a7a, 0.5) : body !== c ? mix(q, 0xffffff, 0.45) : q);
    if (this.risen && !this.boss) risenBack(g, this, x, y, r, k, time);
    if (this.boss) drawBoss(g, this, { x, y, r, k, time, outline });
    else if (yule) drawYule(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else if (arcade) drawArcade(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else if (mazer) drawMazer(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else if (pin) drawPinball(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else if (isPeople(this.type)) drawPeople(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else if (isGarden(this.type)) drawGarden(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else if (isFolk(this.type)) drawFolk(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else if (isChoir(this.type)) drawChoir(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else if (heaven) drawHeaven(g, this, x, y, r, k, time, { flash, stun: this.state === 'stun', outline });
    else switch (this.type) {
      case 'grunt': {
        const a = this.state === 'windup' || this.state === 'strike' ? this.atk : f;
        tri(g, x, y, r + 1.5, a, outline);
        tri(g, x, y, r, a, body);
        tri(g, x, y, r * 0.5, a, lite);
        break;
      }
      case 'runner': {
        diamond(g, x, y, r + 1.5, outline);
        diamond(g, x, y, r, body);
        diamond(g, x, y, r * 0.5, lite);
        break;
      }
      case 'archer': {
        g.disc(x, y, r + 1.2, outline);
        g.disc(x, y, r, lite);
        g.disc(x, y, r - 1.3, body);
        g.quad(x, y, 0, -1, -1, 2, 2, dark);
        // bow
        const a = wind ? this.atk : f;
        if (XMAS) hoop(g, x, y, r + 3, 1.4, a - 0.9, a + 0.9, tone);
        else g.arc(x, y, r + 3, 1.2, a - 0.9, a + 0.9, 0xd8c8a8);
        if (wind) {
          const px = x + Math.cos(a) * (r + 2), py = y + Math.sin(a) * (r + 2);
          g.disc(px, py, 1 + k * 2, 0xffffff);
          g.glow(px, py, 8 + k * 8, c, 0.5 * k);
        }
        break;
      }
      case 'dasher': {
        const a = wind || this.state === 'strike' ? this.atk : f;
        const pts = arrow(x, y, r + 1.5, a);
        g.poly(pts, outline);
        g.poly(arrow(x, y, r, a), body);
        g.poly(arrow(x + Math.cos(a), y + Math.sin(a), r * 0.42, a), lite);
        if (this.state === 'strike') g.glow(x, y, 14, c, 0.5);
        break;
      }
      case 'brute': {
        hex(g, x, y, r + 1.5, outline, this.spin * 0.1);
        // plate in plate, all turning together
        hex(g, x, y, r, lite, this.spin * 0.1);
        hex(g, x, y, r - 1.8, body, this.spin * 0.1);
        hex(g, x, y, r * 0.5, dark, this.spin * 0.1);
        hex(g, x, y, r * 0.24, lite, this.spin * 0.1);
        break;
      }
      case 'caster': {
        star(g, x, y, r + 1.8, outline, this.spin);
        star(g, x, y, r, body, this.spin);
        g.disc(x, y, r * 0.35, flash ? 0xffffff : 0xfff6c0);
        g.glow(x, y, 12 + k * 10, c, 0.25 + k * 0.4);
        break;
      }
      case 'lancer': {
        const a = wind || this.state === 'strike' ? this.atk : f;
        const pull = wind ? -k * 5 : this.state === 'strike' ? 8 : 0;
        const ca = Math.cos(a), sa = Math.sin(a);
        const bx = x + ca * (pull - 6), by = y + sa * (pull - 6);
        const tx2 = x + ca * (pull + 16), ty2 = y + sa * (pull + 16);
        if (XMAS) stick(g, bx, by, tx2, ty2, 1.4, tone);
        else g.beam(bx, by, tx2, ty2, 1.2, 0x6a4a30);
        g.tri(tx2 + ca * 5, ty2 + sa * 5, tx2 - sa * 2.2, ty2 + ca * 2.2, tx2 + sa * 2.2, ty2 - ca * 2.2, flash ? 0xffffff : 0xe8e0d0);
        g.quad(x, y, a, -r - 1.2, -r - 1.2, (r + 1.2) * 2, (r + 1.2) * 2, outline);
        g.quad(x, y, a, -r, -r, r * 2, r * 2, lite);
        g.quad(x, y, a, -r + 1.3, -r + 1.3, r * 2 - 2.6, r * 2 - 2.6, body);
        g.quad(x, y, a, -1.5, -1.5, 3, 3, dark);
        if (wind) g.glow(tx2, ty2, 6 + k * 6, 0xff8a3a, 0.3 + k * 0.4);
        break;
      }
      case 'shield': {
        const a = wind || this.state === 'strike' ? this.atk : f;
        hex(g, x, y, r + 1.5, outline, a);
        hex(g, x, y, r, lite, a);
        hex(g, x, y, r - 1.5, body, a);
        hex(g, x, y, r * 0.36, dark, a);
        const sc = flash ? 0xffffff : this.state === 'stun' ? 0x6a6a7a : 0xd8e4f4;
        g.arc(x, y, r + 3, 4, a - 1.05, a + 1.05, outline);
        if (XMAS) hoop(g, x, y, r + 3, 3, a - 1, a + 1, tone);
        else g.arc(x, y, r + 3, 3, a - 1, a + 1, sc);
        if (this.guardCd > 0.05) g.glow(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3), 10, 0xcfe0ff, this.guardCd * 3);
        if (this.state === 'strike') g.glow(x, y, 14, 0xa0c0ff, 0.5);
        break;
      }
      case 'sniper': {
        const a = wind ? this.atk : f;
        const ca = Math.cos(a), sa = Math.sin(a);
        if (XMAS) stick(g, x, y, x + ca * 11, y + sa * 11, 1.2, tone);
        else g.beam(x, y, x + ca * 11, y + sa * 11, 1, 0x2a3a34);
        tri(g, x, y, r + 1.5, a, outline);
        tri(g, x, y, r, a, body);
        g.disc(x, y, 1.4, flash ? 0xffffff : 0xeafff4);
        if (wind) {
          const wu = s.windup * (this.elite ? 0.9 : 1);
          const locked = this.t >= wu * 0.75;
          const L = 260;
          const mx = x + ca * 11, my = y + sa * 11;
          const col = locked ? (Math.sin(time * 50) > 0 ? 0xffffff : 0xff5070) : s.color;
          g.line(mx, my, mx + ca * L, my + sa * L, col, locked ? 0.85 : 0.3 + k * 0.3);
          if (locked) g.glowLine(mx, my, mx + ca * L, my + sa * L, 2, 0xff4060, 0.25);
          g.glow(mx, my, 6, col, 0.6);
        }
        break;
      }
      case 'mortar': {
        const a = Math.atan2(this.ty - this.y, this.tx - this.x);
        const tilt = Math.cos(a) * 0.5;
        g.quad(x, y, 0, -r - 1.5, -r * 0.7 - 1.5, r * 2 + 3, r * 1.4 + 3, outline);
        g.quad(x, y, 0, -r, -r * 0.7, r * 2, r * 1.4, lite);
        g.quad(x, y, 0, -r + 1, -r * 0.7 + 1, r * 2 - 2, r * 1.4 - 2, body);
        const tube = -Math.PI / 2 + tilt;
        const tx2 = x + Math.cos(tube) * (r + 4), ty2 = y - 2 + Math.sin(tube) * (r + 4);
        g.beam(x, y - 2, tx2, ty2, 2.4, 0x3a2a24);
        g.beam(x, y - 2, tx2, ty2, 1.4, dark);
        if (wind) g.glow(tx2, ty2, 5 + k * 8, 0xff8a3a, 0.3 + k * 0.5);
        break;
      }
      case 'sawyer': {
        // a squat pentagon that carries its saw at its side until it throws it
        const a = wind ? this.atk : f;
        ngon(g, x, y, r + 1.5, 5, -Math.PI / 2, outline);
        ngon(g, x, y, r, 5, -Math.PI / 2, body);
        ngon(g, x, y, r * 0.5, 5, -Math.PI / 2, lite);
        if (this.sawOut <= 0) {
          // wound back over the shoulder during the windup
          const ha = a + (wind ? -2.2 * k : -1.2) * (Math.cos(a) >= 0 ? 1 : -1);
          const sx = x + Math.cos(ha) * (r + 3), sy = y + Math.sin(ha) * (r + 3);
          drawSaw(g, sx, sy, 3.6, this.spin * (wind ? 3 : 0.6), flash ? 0xffffff : 0xd8dce4, c);
          if (wind) g.glow(sx, sy, 8, c, 0.3 + k * 0.4);
        }
        break;
      }
      case 'splitter': {
        const w = Math.sin(this.bob * 0.8) * 1;
        g.disc(x - 2, y, r * 0.8 + 1.2, outline);
        g.disc(x + 2, y, r * 0.8 + 1.2, outline);
        g.disc(x - 2, y + w * 0.3, r * 0.8, body);
        g.disc(x + 2, y - w * 0.3, r * 0.8, body);
        g.line(x, y - r * 0.7, x, y + r * 0.7, dark);
        // a square seed in each half
        g.quad(x - 3, y + w * 0.3, 0, -1, -1, 2, 2, lite);
        g.quad(x + 3, y - w * 0.3, 0, -1, -1, 2, 2, lite);
        break;
      }
      case 'shard': {
        diamond(g, x, y, r + 1.2, outline);
        diamond(g, x, y, r, body);
        g.px(x, y, lite);
        break;
      }
      case 'blinker': {
        // a thin crystal; it thins out to nothing while it blinks
        let rr = r;
        if (wind) rr = r * (1 - k * 0.75);
        const a = this.state === 'strike' || wind ? this.atk : f;
        if (rr > 0.6) {
          g.poly(rhomb(x, y, rr * 1.6 + 1.2, rr * 0.75 + 1.2, rr * 1.1 + 1.2, a), outline);
          g.poly(rhomb(x, y, rr * 1.6, rr * 0.75, rr * 1.1, a), body);
          g.poly(rhomb(x, y, rr * 0.7, rr * 0.3, rr * 0.45, a), flash ? 0xffffff : 0xe8ffff);
        }
        if (this.state === 'strike' && this.t < 0.16) g.glow(x, y, 12, 0xe0ffff, 0.6);
        g.glow(x, y, r * 2, c, 0.15);
        break;
      }
      case 'orbiter': {
        const rot = this.spin * 0.3;
        ngon(g, x, y, r + 1.4, 6, rot, outline);
        ngon(g, x, y, r, 6, rot, lite);
        ngon(g, x, y, r - 1.3, 6, rot, body);
        ngon(g, x, y, r * 0.45, 6, -rot, dark);
        // satellites: they leave one by one when it fires and grow back while it rests
        const n = this.satellites();
        let shown = n;
        if (this.state === 'strike') shown = Math.max(0, n - Math.floor(this.t / 0.14) - 1);
        const grow = this.state === 'recover' ? clamp(this.t / Math.max(0.1, this.sub), 0, 1) : 1;
        for (let i = 0; i < shown; i++) {
          const oa = this.spin * 1.2 + (i * TAU) / n;
          const ox = x + Math.cos(oa) * (r + 5), oy = y + Math.sin(oa) * (r + 5);
          const sz = 1.6 * (this.state === 'recover' ? grow : 1) + (wind ? k * 0.6 : 0);
          if (sz < 0.4) continue;
          g.rect(ox - sz - 0.6, oy - sz - 0.6, sz * 2 + 1.2, sz * 2 + 1.2, outline);
          g.rect(ox - sz, oy - sz, sz * 2, sz * 2, wind ? mix(XMAS ? tone(BULBS[i % 4]) : lite, 0xffffff, k) : XMAS ? tone(BULBS[i % 4]) : lite);
        }
        break;
      }
      case 'prism': {
        const a = wind || this.state === 'strike' ? this.atk : f;
        tri(g, x, y, r + 1.6, a, outline);
        tri(g, x, y, r, a, body);
        tri(g, x, y, r * 0.5, a, flash ? 0xffffff : 0xfff0ff);
        if (wind) g.glow(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 6 + k * 6, 0xf0d8ff, 0.3 + k * 0.5);
        break;
      }
      case 'frost': {
        const rot = this.spin * 0.05;
        const swell = wind ? k * 1.5 : 0;
        ngon(g, x, y, r + 1.8 + swell, 8, rot, outline);
        ngon(g, x, y, r + swell, 8, rot, body);
        ngon(g, x, y, r * 0.72, 8, rot + Math.PI / 8, dark);
        star(g, x, y, r * 0.55, flash ? 0xffffff : 0xe8fbff, rot * 2);
        g.glow(x, y, r * 1.6, c, 0.12 + swell * 0.15);
        break;
      }
      case 'dummy': {
        g.rect(x - 1, y + 2, 2, 6, 0x6a4a30);
        g.disc(x, y, r + 1, outline);
        g.disc(x, y, r, flash ? 0xffffff : 0xc8a870);
        g.ring(x, y, r * 0.55, 1, 0xa83a3a);
        g.disc(x, y, 1.2, 0xa83a3a);
        break;
      }
    }
    if (XMAS && !this.boss && !yule && !flash) dress(g, this.type, x, y, r, { body: this.type === 'dummy' ? 0xc8a870 : body, lite, dark, a: wind || (this.state === 'strike' && this.type !== 'sniper') ? this.atk : f, spin: this.spin, tone });
    // the duelist flags each cut of its combo
    if (this.type === 'duelist' && !this.risen && this.state === 'strike' && this.pattern === 0) {
      const rem = this.comboAt(this.sub) - this.t;
      if (this.sub < this.comboHits() && rem < 0.22 && rem > 0) {
        const col = rem < 0.1 ? 0xffffff : 0xff4050;
        g.rect(x - 0.5, y - r - 10, 1.5, 3, col);
        g.rect(x - 0.5, y - r - 6, 1.5, 1, col);
        g.glow(x, y - r - 8, 7, 0xff3040, 0.6);
      }
    }
    // telegraph "!" above the head
    if (wind && !this.boss && this.type !== 'dummy') {
      const ey = y - r - 7 - (1 - k) * 2;
      const col = k > 0.7 ? 0xffffff : 0xff4050;
      g.rect(x - 0.5, ey, 1.5, 3, col);
      g.rect(x - 0.5, ey + 4, 1.5, 1, col);
      g.glow(x, ey + 2, 6, 0xff3040, 0.4 + k * 0.4);
    }
    if (this.state === 'stun') {
      for (let i = 0; i < 3; i++) {
        const a = time * 5 + (i * TAU) / 3;
        g.px(x + Math.cos(a) * (r + 2), y - r - 3 + Math.sin(a) * 1.5, 0xffe46a);
      }
    }
    if ((this.elite || this.type === 'brute' || this.type === 'cookie' || this.type === 'sled' || this.type === 'crate') && this.hp < this.max && !this.boss) {
      const tall = this.type === 'ent' ? r * 3.6 : r;
      const w = r * 2 + 2;
      g.rect(x - w / 2, y - tall - 4, w, 1, 0x200a10);
      g.rect(x - w / 2, y - tall - 4, w * (this.hp / this.max), 1, 0xff4a5a);
    }
  }
}

function angleTo(a: number, b: number) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

/** a spinning saw: toothed disc with a hub */
export function drawSaw(g: Gfx, x: number, y: number, r: number, rot: number, c: number, hub: number) {
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = rot + (i * TAU) / n;
    g.tri(
      x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2),
      x + Math.cos(a + 0.55) * r, y + Math.sin(a + 0.55) * r,
      x + Math.cos(a - 0.2) * r * 0.8, y + Math.sin(a - 0.2) * r * 0.8,
      c,
    );
  }
  g.disc(x, y, r + 0.6, 0x0c0a14);
  g.disc(x, y, r, c);
  if (XMAS && c === 0xd8dce4) mint(g, x, y, r, rot, c);
  g.disc(x, y, r * 0.45, hub);
  g.disc(x, y, r * 0.18, 0x0c0a14);
}

function ngon(g: Gfx, x: number, y: number, r: number, n: number, rot: number, c: number, a = 1) {
  const pts: number[] = [];
  for (let i = 0; i < n; i++) pts.push(x + Math.cos(rot + (i * TAU) / n) * r, y + Math.sin(rot + (i * TAU) / n) * r);
  g.poly(pts, c, a);
}

function tri(g: Gfx, x: number, y: number, r: number, a: number, c: number) {
  const p = (k: number) => [x + Math.cos(a + (k * TAU) / 3) * r, y + Math.sin(a + (k * TAU) / 3) * r];
  const [ax, ay] = p(0), [bx, by] = p(1), [cx, cy] = p(2);
  g.tri(ax, ay, bx, by, cx, cy, c);
}
function diamond(g: Gfx, x: number, y: number, r: number, c: number) {
  g.poly([x, y - r * 1.2, x + r, y, x, y + r * 1.2, x - r, y], c);
}
function hex(g: Gfx, x: number, y: number, r: number, c: number, rot: number) {
  const pts: number[] = [];
  for (let i = 0; i < 6; i++) pts.push(x + Math.cos(rot + (i * TAU) / 6) * r, y + Math.sin(rot + (i * TAU) / 6) * r);
  g.poly(pts, c);
}
function star(g: Gfx, x: number, y: number, r: number, c: number, rot: number) {
  for (let i = 0; i < 5; i++) {
    const a = rot + (i * TAU) / 5;
    const b0 = a - TAU / 10, b1 = a + TAU / 10;
    g.tri(x, y, x + Math.cos(b0) * r * 0.5, y + Math.sin(b0) * r * 0.5, x + Math.cos(a) * r, y + Math.sin(a) * r, c);
    g.tri(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b1) * r * 0.5, y + Math.sin(b1) * r * 0.5, c);
  }
}
function arrow(x: number, y: number, r: number, a: number) {
  const cs = Math.cos(a), sn = Math.sin(a);
  const P = (u: number, v: number) => [x + u * cs - v * sn, y + u * sn + v * cs];
  return [...P(r * 1.4, 0), ...P(-r, r), ...P(-r * 0.4, 0), ...P(-r, -r)];
}
