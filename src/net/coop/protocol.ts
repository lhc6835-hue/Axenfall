// Wire format for co-op (two to four players). Shared by the server (Durable Object), the in-browser practice
// room and the client. Times are server wall-clock milliseconds (Date.now on the server).
import type { No } from '../talk';
import type { EType } from '../../game/enemies';
import type { Zone } from '../../game/zones';

export const TICK_HZ = 30;
/** a snapshot goes out every Nth tick (15 per second); clients render a little in the past, as far as their line needs */
export const SNAP_EVERY = 2;
export const MAX_PLAYERS = 4;
/** each seat's own colour: name, bar, map dot, edge badge */
export const SEAT_COLORS = [0x6ac8ff, 0xffb35a, 0x7af0a0, 0xd8a0ff];
/** both ends of the line have to speak the same version */
export const PROTO = 20;
/** what a player without an account is called */
export const GUEST_NAME = '플레이어';
/** where each seat starts, around the middle of the arena */
export const SPOTS: [number, number][] = [[-24, 0], [24, 0], [0, 26], [0, -26]];
/** a dropped player keeps their seat this long before the room gives up on them */
export const RECONNECT_MS = 45_000;

export const ETYPES: EType[] = [
  'grunt', 'runner', 'archer', 'dasher', 'brute', 'caster', 'warden', 'overlord', 'dummy',
  'lancer', 'shield', 'sniper', 'mortar', 'splitter', 'shard', 'sawyer', 'golem', 'duelist',
  'blinker', 'orbiter', 'prism', 'frost', 'crystal', 'crown', 'origin',
  'snow', 'cookie', 'cane', 'box', 'bell', 'bulb', 'sled', 'bigbox', 'bigbell', 'xtree',
  'mino', 'bar', 'fall', 'wall', 'crate', 'crane', 'press', 'tetra',
  'pip', 'elbow', 'racer', 'lamp', 'post', 'vault', 'lock', 'laby',
  'marble', 'flipper', 'popper', 'spring', 'dicer', 'coiner', 'chrome', 'jackpot',
  'mote', 'plume', 'halo', 'hymn', 'ray', 'keystone', 'porta', 'aureola',
  'glim', 'dewdrop', 'briar', 'gemini', 'dial', 'topiary', 'flora', 'selene',
  'taper', 'chime', 'quaver', 'psalter', 'lens', 'pipe', 'prisma', 'cantor', 'foil', 'sabre', 'crest', 'pennon', 'herald', 'rival', 'seraph', 'zero',
  'slime', 'goblin', 'slinger', 'boar', 'rider', 'orc', 'grab', 'hero',
  'pike', 'thief', 'barrel', 'hexer', 'shroom', 'ent', 'uga', 'warg',
  'bulwark', 'axer', 'bolter', 'founder', 'direwolf', 'flail', 'durgan', 'krom',
  'bones', 'imp', 'garg', 'dread', 'witch', 'mimic', 'gate', 'mortis', 'izak', 'valzer',
  'husk', 'lurker', 'spitter', 'fused', 'tendril', 'brood', 'goliath', 'matron',
  'gulper', 'pincer', 'elver', 'urchin', 'medusa', 'gill', 'karka', 'moray',
  'sleeve', 'sprayer', 'lancet', 'glower', 'hound', 'ridger', 'serum', 'omega',
  'rodder', 'slagger', 'mitote', 'bud', 'tosser', 'artery', 'leadman', 'corium', 'manus', 'kardia',
];
export const ESTATES = ['chase', 'windup', 'strike', 'recover', 'stun', 'air'] as const;

export interface Loadout {
  gun: string;
  gunLvl: number;
  sword: string;
  swordLvl: number;
  skin: string;
  job: string;
  name: string;
}

/**
 * Enemy snapshot tuple:
 * [id, type, x*10, y*10, state, t*1000, atk*1000, face*1000, hp, max, flags(1 elite, 2 saw out, phase in bits 2-3, a king's stance from bit 4 up), z,
 *  spawnT*100, jumps, pattern, sub*100, tx, ty, guardCd*100, marks?]  (the last six only for bosses)
 * jumps counts the times it went somewhere without crossing the space between, so nobody draws it sliding there.
 */
export type ESnap = number[];

export interface PSnap {
  s: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** gun aim, sword aim */
  a: number;
  w: number;
  hp: number;
  mx: number;
  /** downed, revive progress 0..1, connected */
  dn: 0 | 1;
  rv: number;
  on: 0 | 1;
  /** the last of this player's blows (see CMsg n) these numbers include */
  n: number;
}

export interface Snap {
  k: 'snap';
  t: number;
  /** match time (s) */
  mt: number;
  e: ESnap[];
  p: PSnap[];
  lv: number;
  xp: number;
  xn: number;
  /** boss id or 0 */
  b: number;
  /** which bosses have fallen */
  bd: boolean[];
  /** the hall of machines, where there is one (game/halls.ts), or how far up the castle they are (game/climb.ts) */
  h?: number[];
}

export type Ev =
  | { k: 'blow'; t: number; id: number; to: number; dmg: number; hx: number; hy: number }
  | { k: 'shot'; t: number; sid: number; x: number; y: number; vx: number; vy: number; dmg: number; r: number; c: number; kind?: 'crescent' | 'blade'; o: number }
  | { k: 'lob'; t: number; sid: number; sx: number; sy: number; tx: number; ty: number; dur: number; c: number; o: number }
  | { k: 'saw'; t: number; sid: number; x: number; y: number; vx: number; vy: number; dmg: number; c: number; o: number }
  | { k: 'wave'; t: number; x: number; y: number; r0: number; v: number; max: number; dmg: number; c: number }
  | { k: 'zone'; t: number; z: Omit<Zone, 't' | 'hit' | 'cd'> }
  | { k: 'gone'; t: number; sid: number }
  | { k: 'refl'; t: number; sid: number; by: number; pf: boolean }
  | { k: 'kill'; t: number; id: number; by: number; x: number; y: number; g: number }
  | { k: 'parry'; t: number; id: number; by: number; pf: boolean }
  | { k: 'atk'; t: number; s: number; a: number }
  | { k: 'skill'; t: number; s: number; i: number; a: number; x?: number; y?: number }
  | { k: 'lvl'; t: number; lv: number }
  | { k: 'banner'; t: number; text: string; sub: string; color: string; boss?: EType }
  | { k: 'down'; t: number; s: number }
  | { k: 'rev'; t: number; s: number }
  | { k: 'over'; t: number; won: boolean; mt: number; kills: number };

/** client → server */
export type CMsg =
  | { k: 'st'; x: number; y: number; vx: number; vy: number; a: number; w: number; hp: number; mx: number }
  | { k: 'atk'; a: number }
  | { k: 'skill'; i: number; a: number; x?: number; y?: number }
  /** n numbers a player's blows, upwards */
  | { k: 'hit'; n: number; id: number; d: number; kx: number; ky: number; st?: number; /** a cut its coat remembers */ b?: 1 }
  | { k: 'parry'; n: number; id: number; pf: boolean; d: number; a: number; /** extra stance this blade breaks off a king */ x?: number }
  | { k: 'refl'; sid: number; pf: boolean }
  | { k: 'shit'; sid: number }
  | { k: 'down' }
  | { k: 'ping'; c: number }
  | { k: 'again' }
  /** the host: go with whoever is here */
  | { k: 'start' }
  /** a word to the others in the room */
  | { k: 'say'; x: string }
  | { k: 'leave' };

/** room → client, besides snapshots and event batches */
export type SMsg =
  | Snap
  | { k: 'ev'; e: Ev[] }
  | { k: 'welcome'; seat: number; token: string; room: string; colo: string; world: number; roster: (Loadout | null)[]; phase: Phase; mt: number }
  | { k: 'roster'; roster: (Loadout | null)[]; online: boolean[] }
  | { k: 'phase'; phase: Phase; again?: boolean[]; reason?: string }
  | { k: 'pong'; c: number; s: number }
  /** seat s said x; chno: yours was not passed on */
  | { k: 'said'; s: number; x: string }
  | { k: 'chno'; y: No }
  | { k: 'error'; msg: string };

export type Phase = 'waiting' | 'play' | 'over';

export const r1 = (v: number) => Math.round(v * 10) / 10;
