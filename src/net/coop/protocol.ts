// Wire format for 2-player co-op. Shared by the server (Durable Object), the in-browser practice
// room and the client. Times are server wall-clock milliseconds (Date.now on the server).
import type { EType } from '../../game/enemies';
import type { Zone } from '../../game/zones';

export const TICK_HZ = 30;
/** a snapshot goes out every Nth tick (15 per second); clients render ~110ms in the past */
export const SNAP_EVERY = 2;
export const INTERP_MS = 110;
export const MAX_PLAYERS = 2;
/** a dropped player keeps their seat this long before the room gives up on them */
export const RECONNECT_MS = 45_000;

export const ETYPES: EType[] = [
  'grunt', 'runner', 'archer', 'dasher', 'brute', 'caster', 'warden', 'overlord', 'dummy',
  'lancer', 'shield', 'sniper', 'mortar', 'splitter', 'shard', 'sawyer', 'golem', 'duelist',
  'blinker', 'orbiter', 'prism', 'frost', 'crystal', 'crown', 'origin',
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
 *  spawnT*100, pattern, sub*100, tx, ty, guardCd*100, marks?]  (the last six only for bosses)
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
  | { k: 'skill'; t: number; s: number; i: number; a: number }
  | { k: 'lvl'; t: number; lv: number }
  | { k: 'banner'; t: number; text: string; sub: string; color: string; boss?: EType }
  | { k: 'down'; t: number; s: number }
  | { k: 'rev'; t: number; s: number }
  | { k: 'over'; t: number; won: boolean; mt: number; kills: number };

/** client → server */
export type CMsg =
  | { k: 'st'; x: number; y: number; vx: number; vy: number; a: number; w: number; hp: number; mx: number }
  | { k: 'atk'; a: number }
  | { k: 'skill'; i: number; a: number }
  | { k: 'hit'; id: number; d: number; kx: number; ky: number; st?: number }
  | { k: 'parry'; id: number; pf: boolean; d: number; a: number; /** extra stance this blade breaks off a king */ x?: number }
  | { k: 'refl'; sid: number; pf: boolean }
  | { k: 'shit'; sid: number }
  | { k: 'down' }
  | { k: 'ping'; c: number }
  | { k: 'again' }
  | { k: 'leave' };

/** room → client, besides snapshots and event batches */
export type SMsg =
  | Snap
  | { k: 'ev'; e: Ev[] }
  | { k: 'welcome'; seat: number; token: string; room: string; colo: string; world: number; roster: (Loadout | null)[]; phase: Phase; mt: number }
  | { k: 'roster'; roster: (Loadout | null)[]; online: boolean[] }
  | { k: 'phase'; phase: Phase; again?: boolean[]; reason?: string }
  | { k: 'pong'; c: number; s: number }
  | { k: 'error'; msg: string };

export type Phase = 'waiting' | 'play' | 'over';

export const r1 = (v: number) => Math.round(v * 10) / 10;
