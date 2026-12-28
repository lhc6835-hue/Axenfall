// World Heaven, stage 1: the gate of heaven, and how every boss of this world fights. What its foes and bosses do, their warnings on the floor, and what each
// screen shows and plays for them. heavensArt.ts is how they look, graces.ts holds the games they start.
// The bosses here fight unlike those before them. They cannot be pushed about and never back away: a coat of light turns
// most blows while they act, and only once their games are played out does it burst and leave them open. Whoever hacks at
// the coat gets every one of those cuts back.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import type { Run } from './run';
import { poiseOf } from './kings';
import { BALANCE, CLOUDS, CUT_LEAD, DART, EXACT, FLOAT, HARP, LANCE, MEETING, ORBIT, PILLARS, RETORT, SCAR, SHADE, SHOVE, SPEAR_LEAD, THREAD } from './graces';
import { floraStrike, gardenFloor, gardenShow, gardenUpdate, isGarden, leafWind, seleneStrike } from './garden';
import { armWind, armsShow, duelFloor, duelUpdate, isDuel } from './duel';
import { isDuelist } from './last';
import { cantorStrike, choirFloor, choirShow, choirUpdate, isChoir, prismaStrike, songWind } from './choir';
import { kingly, watch, type Seen } from './yule';
import { ugaStrike, wargStrike } from './woods';
import { durganStrike, kromStrike } from './forts';
import { izakStrike, mortisStrike, valzerStrike } from './keep';
import { folkFloor, folkShow, folkUpdate, folkWind, grabStrike, heroStrike, isFolk } from './legacy';
import { goliathStrike, matronStrike } from './ruins';
import { karkaStrike, morayStrike } from './tunnels';
import { omegaStrike, serumStrike } from './wards';
import { coriumStrike, kardiaStrike, manusStrike } from './reactors';
import type { Zone } from './zones';

type Foe = 'mote' | 'plume' | 'halo' | 'hymn' | 'ray' | 'keystone';
type Boss = 'porta' | 'aureola' | 'flora' | 'selene' | 'prisma' | 'cantor' | 'grab' | 'hero' | 'uga' | 'warg' | 'durgan' | 'krom' | 'mortis' | 'izak' | 'valzer' | 'goliath' | 'matron' | 'karka' | 'moray' | 'serum' | 'omega' | 'corium' | 'manus' | 'kardia';
const FOES: EType[] = ['mote', 'plume', 'halo', 'hymn', 'ray', 'keystone'];
export const HEAVEN_BOSSES: EType[] = ['porta', 'aureola', 'flora', 'selene', 'prisma', 'cantor', 'grab', 'hero', 'uga', 'warg', 'durgan', 'krom', 'mortis', 'izak', 'valzer', 'goliath', 'matron', 'karka', 'moray', 'serum', 'omega', 'corium', 'manus', 'kardia'];
export const isHeaven = (t: EType) => FOES.includes(t) || isGarden(t) || isChoir(t) || isFolk(t) || (isDuel(t) && !isDuelist(t)) || HEAVEN_BOSSES.includes(t);
/** bosses that nothing moves */
export const isAnchored = (t: EType) => HEAVEN_BOSSES.includes(t);
/** what a blow is worth while the coat of light holds */
export const COAT = 0.2;
/** as many cuts as it takes in before it hands them back */
export const FULL = 6, OWED = 3;

export const TINT: Record<Foe, number> = { mote: 0xfff0a8, plume: 0xf4f8ff, halo: 0x8affc8, hymn: 0xffa8d8, ray: 0xffc85a, keystone: 0xc8d4ff };
export const HUE: Record<Boss, number> = { porta: 0xffd070, aureola: 0xffe8b0, flora: 0xff9ac8, selene: 0xa8c8ff, prisma: 0xbfefff, cantor: 0xffd890, grab: 0xb8e84a, hero: 0xffd860, uga: 0xc48aff, warg: 0xffb840, durgan: 0xffa04a, krom: 0xff6a5a, mortis: 0xb07aff, izak: 0x5af0c8, valzer: 0xff5a7a, goliath: 0xff9a7a, matron: 0xc8f07a, karka: 0xff8a6a, moray: 0x7af0ff, serum: 0x7affd8, omega: 0xc07aff, corium: 0xffa040, manus: 0xffb8a4, kardia: 0xff5a6a };
const LIGHTS = [0xffd870, 0xffffff, 0x8ad8ff, 0xffa8c0];

// ---------------- the lesser foes ----------------
/** the mote's ring round its prey, and how fast it dives through the middle */
const RING = 46, DIVE = 250, DIVE_T = 0.4;
/** the feather falls in swings: how long each takes, how far to the side and ahead */
export const SWINGS = 3, SWING_T = 0.36;
const SIDE = 30, AHEAD = 31;
/** the ring that mends: how far it reaches, how much it gives back */
export const MEND = 92;
const REST: Record<Foe, [number, number]> = { mote: [0.9, 1.6], plume: [1.2, 1.9], halo: [2.4, 3.2], hymn: [2, 2.8], ray: [1.5, 2.3], keystone: [1.9, 2.7] };
const KEEP: Record<Foe, number> = { mote: 0, plume: 74, halo: 128, hymn: 122, ray: 104, keystone: 66 };
const foeWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;
/** where a feather is, `t` seconds into its fall; face is 1 or -1: the side it swings to first */
export const fallAt = (e: Enemy, x: number, y: number, t: number): [number, number] => {
  const q = clamp(t / SWING_T, 0, SWINGS), i = Math.min(SWINGS - 1, Math.floor(q)), f = q - i, s = (Math.sin(e.face) >= 0 ? 1 : -1) * (i & 1 ? -1 : 1);
  // from the middle to one side, then right across, and across again
  const v = i ? -s * SIDE + s * 2 * SIDE * ease.inOutSine(f) : s * SIDE * ease.outSine(f), u = (i + ease.inOutSine(f)) * AHEAD - Math.sin(f * Math.PI) * 7;
  return [x + Math.cos(e.atk) * u - Math.sin(e.atk) * v, y + Math.sin(e.atk) * u + Math.cos(e.atk) * v];
};

/** while a great one puts a cube to the test, the lesser ones stand back and look on; `long`, until its coat has closed again */
export function standBack(e: Enemy, run: Run, dt: number, d: number, toP: number, long: boolean) {
  if (!run.enemies.some((o) => o.boss && !o.dead && o.anchored && (o.state !== 'recover' || long))) return false;
  const sp = e.spec.spd * (e.elite ? 0.92 : 1), v = d < 128 ? -1 : d > 165 ? 0.8 : 0, s = (e.id & 1 ? 1 : -1) * 0.35;
  e.x += (Math.cos(toP) * v - Math.sin(toP) * s) * sp * dt;
  e.y += (Math.sin(toP) * v + Math.cos(toP) * s) * sp * dt;
  e.cd = Math.max(e.cd, rand(0.5, 1.2));
  return true;
}

function foeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  const touch = (R: number) => {
    if (e.struck || Math.hypot(p.x - e.x, p.y - e.y) > e.r + R) return;
    e.struck = true;
    run.meleeStrike(e, e.dmg, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, t !== 'mote' && t !== 'plume')) break;
      if (t === 'mote') {
        // in close, it circles its prey instead of pressing on it
        const near = d < RING + 16, way = e.id & 1 ? 1 : -1, beat = 0.55 + 0.75 * Math.max(0, Math.sin(e.bob * 0.7 + e.id));
        const u = near ? clamp((d - RING) / 12, -1, 1) * 0.8 : 1, v = near ? way * 1.15 : Math.sin(e.bob * 0.3 + e.id) * 0.5;
        e.x += (Math.cos(toP) * u - Math.sin(toP) * v) * sp * beat * dt;
        e.y += (Math.sin(toP) * u + Math.cos(toP) * v) * sp * beat * dt;
        if (e.cd > 0 || d > RING + 20) break;
      } else {
        const mv = d > keep + 14 ? 1 : d < keep - 18 ? -0.8 : 0;
        if (t === 'ray' && d < 190) {
          // it slides until its prey lies on its row or in its column
          const ax = p.x - e.x, ay = p.y - e.y, col = Math.abs(ax) < Math.abs(ay), s = clamp((col ? ax : ay) / 9, -1, 1) * 1.35;
          if (col) { e.x += s * sp * dt; e.y += Math.sign(ay) * mv * sp * 0.6 * dt; } else { e.y += s * sp * dt; e.x += Math.sign(ax) * mv * sp * 0.6 * dt; }
          if (e.cd > 0 || Math.min(Math.abs(ax), Math.abs(ay)) > 9) break;
        } else {
          const s = Math.sin(e.bob * 0.13 + e.id * 1.7) * (t === 'halo' ? 0.8 : 0.5);
          e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * dt;
          e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * dt;
          if (e.cd > 0 || d > (t === 'halo' ? 260 : e.spec.range)) break;
        }
        // nobody near it is hurt: it waits
        if (t === 'halo' && !run.enemies.some((o) => o !== e && !o.dead && !o.boss && o.hp < o.max * 0.85 && Math.hypot(o.x - e.x, o.y - e.y) < MEND)) { e.cd = 0.4; break; }
      }
      if (t !== 'halo' && run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      const w = foeWind(e), x = Math.round(e.x), y = Math.round(e.y);
      if (t === 'plume') e.face = e.id & 1 ? 1 : -1;
      else if (t === 'ray') {
        // along its row or column; a great one, both ways at once
        e.atk = (Math.round(toP / (TAU / 4)) * TAU) / 4;
        run.zone({ k: LANCE, x, y, a: e.atk, n: e.elite ? 4 : 1, v: 210, w, d: 0.05, dmg: e.dmg, c: TINT.ray });
      } else if (t === 'hymn') {
        // three notes are hung up round its prey, and leave one after another
        const n = e.elite ? 5 : 3, a0 = toP + Math.PI;
        for (let i = 0; i < n; i++) {
          const a = a0 + (i - (n - 1) / 2) * (e.elite ? 0.8 : 0.95);
          run.zone({ k: DART, x: Math.round(p.x + Math.cos(a) * 66), y: Math.round(p.y + Math.sin(a) * 56), a: 0, n: i, v: 185, w: w + 0.35 + i * 0.32, d: 1.9, dmg: e.dmg, c: TINT.hymn });
        }
      } else if (t === 'keystone') run.zone({ k: PILLARS, x, y, a: toP, n: e.elite ? 7 : 5, v: 0.42, w, d: (e.elite ? 7 : 5) * 0.42, dmg: e.dmg, c: TINT.keystone });
      break;
    }
    case 'windup':
      if (t === 'mote') e.atk = toP;
      if (t === 'plume' && e.t < foeWind(e) * 0.6) e.atk = toP;
      if (e.t < foeWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      if (t === 'halo') for (const o of run.enemies) if (o !== e && !o.dead && !o.boss && Math.hypot(o.x - e.x, o.y - e.y) < MEND) o.hp = Math.min(o.max, o.hp + o.max * (e.elite ? 0.6 : 0.4));
      break;
    case 'strike':
      if (t === 'mote') {
        // straight through the middle and out the other side
        e.x += Math.cos(e.atk) * DIVE * dt;
        e.y += Math.sin(e.atk) * DIVE * dt;
        touch(8);
        if (e.state === 'strike' && e.t > DIVE_T) e.toRecover(0.3);
      } else if (t === 'plume') {
        const i = Math.floor(e.t / SWING_T);
        if (i > e.sub && i < SWINGS) { e.sub = i; e.struck = false; }
        [e.x, e.y] = fallAt(e, e.homeX, e.homeY, e.t);
        touch(8);
        if (e.state === 'strike' && e.t > SWINGS * SWING_T) e.toRecover(0.6);
      } else if (e.t > (t === 'keystone' ? 1.2 : 0.35)) e.toRecover(0.6);
      break;
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses: 0 as they come, 1 once they have woken ----------------
/** (come back in a last stage, it starts out awake) */
const ph = (e: Enemy) => (e.phase || e.risen ? 1 : 0);
/** what it may begin next: most know five games, those of the castle fewer, and its lord more with every act */
const FIVE = [0, 1, 2, 3, 4], FOUR = [0, 1, 2, 3], ACTS = [[0, 1, 2], [3, 4, 3, 4, 0, 1, 2], [6, 7, 6, 7, 0, 1, 2, 3, 4]];
/** the heart: caged, woven a body, and light */
const HEART = [[0, 1, 2], [3, 4, 3, 4, 0, 1, 2], [6, 7, 6, 7, 3, 4, 1]];
const movesOf = (e: Enemy) => e.type === 'valzer' ? ACTS[e.phase] : e.type === 'kardia' ? HEART[e.phase] : e.type === 'mortis' || e.type === 'izak' ? FOUR : FIVE;
/** the sixth of their moves: what has been spent on the coat comes back */
export const GIVE = 5;
const WINDUP = 0.7, REACH_FOR = 64;
/** how long it stands open once its games are over */
const OPEN = [3.2, 3.5];
/** cuts its coat has taken in so far */
export const owed = (e: Enemy) => Math.min(FULL, e.marks[0] ?? 0);

/** how far the next blow is wound up, 0..1 */
export function heavenWind(e: Enemy) {
  return e.state === 'windup' ? clamp(e.t / (e.boss ? WINDUP : isGarden(e.type) ? leafWind(e) : isChoir(e.type) ? songWind(e) : isDuel(e.type) ? armWind(e) : isFolk(e.type) ? folkWind(e) : foeWind(e)), 0, 1) : 0;
}

export function heavenUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (!e.boss) return isGarden(e.type) ? gardenUpdate(e, run, dt, d, toP) : isChoir(e.type) ? choirUpdate(e, run, dt, d, toP) : isDuel(e.type) ? duelUpdate(e, run, dt, d, toP) : isFolk(e.type) ? folkUpdate(e, run, dt, d, toP) : foeUpdate(e, run, dt, d, toP);
  const t = e.type as Boss, q = ph(e);
  if (e.poise <= 0) e.poise = poiseOf(q);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      // it comes on, slowly near and swiftly from afar, and never gives ground
      if (d > REACH_FOR - 14) { const v = (d > 130 ? 190 : d > REACH_FOR ? 84 : 30) * dt; e.x += Math.cos(toP) * v; e.y += Math.sin(toP) * v; }
      if (e.cd > 0 || d > 118) break;
      const back = owed(e) >= OWED;
      e.startWindup(back ? GIVE : e.pickPattern(movesOf(e)), toP, run);
      break;
    }
    case 'windup':
      e.face = toP;
      e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8);
      if (e.t < WINDUP) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = true;
      break;
    case 'strike':
      e.face = toP;
      if (e.pattern === GIVE) giveBack(e, run, q);
      else if (t === 'porta') gateStrike(e, run, q);
      else if (t === 'aureola') haloStrike(e, run, q);
      else if (t === 'grab') grabStrike(e, run, q, dt);
      else if (t === 'hero') heroStrike(e, run, q, dt);
      else if (t === 'uga') ugaStrike(e, run, q, dt);
      else if (t === 'warg') wargStrike(e, run, q, dt);
      else if (t === 'durgan') durganStrike(e, run, q, dt);
      else if (t === 'krom') kromStrike(e, run, q, dt);
      else if (t === 'mortis') mortisStrike(e, run, q, dt);
      else if (t === 'izak') izakStrike(e, run, q, dt);
      else if (t === 'valzer') valzerStrike(e, run, q, dt);
      else if (t === 'goliath') goliathStrike(e, run, q, dt);
      else if (t === 'matron') matronStrike(e, run, q, dt);
      else if (t === 'karka') karkaStrike(e, run, q, dt);
      else if (t === 'moray') morayStrike(e, run, q, dt);
      else if (t === 'serum') serumStrike(e, run, q, dt);
      else if (t === 'omega') omegaStrike(e, run, q, dt);
      else if (t === 'corium') coriumStrike(e, run, q, dt);
      else if (t === 'manus') manusStrike(e, run, q, dt);
      else if (t === 'kardia') kardiaStrike(e, run, q, dt);
      else ({ flora: floraStrike, selene: seleneStrike, prisma: prismaStrike, cantor: cantorStrike })[t](e, run, q);
      break;
    case 'recover':
      if (e.t < e.sub) break;
      // the coat closes again, and whoever clings to it is shaken off
      run.zone({ k: SHOVE, x: Math.round(e.x), y: Math.round(e.y), a: 0, n: 0, v: 92, w: 0, d: 0.3, dmg: 0, c: HUE[t] });
      e.state = 'chase';
      e.t = 0;
      e.chain = 0;
      e.cd = q ? rand(0.5, 0.75) : rand(0.8, 1.1);
  }
}

/** a game is over: once awake it goes straight on to a second before it is spent */
export function spent(e: Enemy, q: number) {
  if (q && e.chain < (e.type === 'valzer' || e.type === 'kardia' ? e.phase : 1) && e.pattern !== GIVE) {
    e.chain++;
    e.state = 'chase';
    e.t = 0;
    e.cd = 0.35;
    return;
  }
  e.toRecover(OPEN[q]);
}
/** alone, it need not wait for a game that has ended early (a room cannot tell: every screen plays its own) */
const ended = (e: Enemy, run: Run, k: number) => e.t > 0.5 && !run.coop && Array.isArray(run.zones) && !run.zones.some((z) => z.k === k);

function giveBack(e: Enemy, run: Run, q: number) {
  const n = e.sub ? Math.floor(e.sub) : owed(e), v = [0.6, 0.52][q];
  if (!e.sub) {
    e.sub = Math.max(1, n);
    e.marks = [];
    run.zone({ k: RETORT, x: Math.round(e.x), y: Math.round(e.y), a: 0, n: Math.max(1, n), v, w: 0.25, d: n * v, dmg: e.dmg * 0.6, c: HUE[e.type as Boss] });
  }
  if (e.t > 0.25 + n * v + 0.7) spent(e, q);
}

/** play one game, always about the place where it stands itself */
export function play(e: Enemy, run: Run, q: number, z: Pick<Zone, 'k' | 'w' | 'd'> & Partial<Zone>, k = 0.8, tail = 0.35) {
  if (!e.sub) {
    e.sub = 1;
    e.tx = z.w + z.d + tail;
    run.zone({ x: Math.round(e.x), y: Math.round(e.y), a: 0, n: 0, v: 0, c: HUE[e.type as Boss], dmg: e.dmg * k, ...z });
  }
  if (e.t > e.tx || ended(e, run, z.k)) spent(e, q);
}
const side = () => (Math.random() < 0.5 ? 1 : -1);

function gateStrike(e: Enemy, run: Run, q: number) {
  switch (e.pattern) {
    // lightning never strikes the same place twice
    case 0: { const n = [3, 4][q], v = [2.15, 1.8][q]; return play(e, run, q, { k: SCAR, n, v, w: 0.6, d: n * v }, 0.85); }
    // the ground is taken away: only clouds are left, and they do not bear a cube for long
    case 1: return play(e, run, q, { k: CLOUDS, v: [0.85, 0.62][q], w: 1.1, d: [6, 7][q] }, 0.7);
    // so many feathers, and not one more
    case 2: return play(e, run, q, { k: EXACT, n: [3, 5][q], v: [2.6, 3.5][q], w: 0.9, d: [6, 6.6][q] }, 0.85);
    // a thread is tied between it and the cube
    case 3: { const n = [6, 8][q], v = [1.1, 0.98][q]; return play(e, run, q, { k: THREAD, a: q ? 1 : -1, n, v, w: 0.8, d: 0.5 + (n - 1) * v + CUT_LEAD + 0.25 }, 0.65); }
    // the sun goes round, and the shadow is what bleeds
    default: { const n = [5, 7][q], v = [1.15, 0.96][q]; return play(e, run, q, { k: SHADE, a: rand(0, TAU), n, v: v * side(), w: 0.8, d: 0.35 + (n - 1) * v + SPEAR_LEAD + 0.2 }, 0.65); }
  }
}

function haloStrike(e: Enemy, run: Run, q: number) {
  switch (e.pattern) {
    // the cube is carried round it: only in and out are left
    case 0: { const n = [7, 8][q], s = [0.88, 0.74][q]; return play(e, run, q, { k: ORBIT, a: side(), n: n + q * 10, v: [0.92, 1.05][q], w: 0.9, d: 1.5 + (n - 1) * s + q * 1.1 }, 0.65); }
    // two lights meet somewhere: there and nowhere else
    case 1: { const n = [3, 4][q], v = [2.35, 1.95][q]; return play(e, run, q, { k: MEETING, n: 3 + q, v, w: 0.7, d: n * v + 0.05 }, 0.8); }
    // strings that answer whoever crosses them
    case 2: { const n = [5, 7][q], v = [1.4, 1.2][q]; return play(e, run, q, { k: HARP, a: [0, 0.35, -0.35, TAU / 4][Math.floor(rand(0, 4))], n: q, v, w: 0.8, d: n * v }, 0.7); }
    // neither too much light nor too little
    case 3: return play(e, run, q, { k: BALANCE, a: q ? 1 : -1, n: 5, v: [0.52, 0.66][q], w: 0.9, d: [7.2, 8.4][q] }, 0.65);
    // weight is taken from the cube
    default: { const n = [3, 4][q], v = [2.5, 2.15][q]; return play(e, run, q, { k: FLOAT, n, v, w: 0.7, d: n * v }, 0.8); }
  }
}

// ---------------- warnings on the floor ----------------
const t0 = (e: Enemy) => e.type === 'grab';
export function heavenFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0, k = heavenWind(e), hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
  if (e.boss) {
    if (t0(e)) folkFloor(g, e, time);
    if (e.state !== 'windup') return;
    const c = e.pattern === GIVE ? 0xff6a7a : HUE[e.type as Boss], R = e.r + 12 + (1 - k) * 20;
    g.ring(e.x, e.y, R, 2, blink ? 0xffffff : c, 0.85);
    g.disc(e.x, e.y, e.r + 14, c, 0.06 + k * 0.14, true);
    return;
  }
  if (isFolk(e.type)) return folkFloor(g, e, time);
  if (isGarden(e.type)) return gardenFloor(g, e, time);
  if (isChoir(e.type)) return choirFloor(g, e, time);
  if (isDuel(e.type)) return duelFloor(g, e, time);
  if (e.type === 'halo' && (e.state === 'windup' || (e.state === 'strike' && e.t < 0.25))) {
    g.disc(e.x, e.y, MEND, TINT.halo, 0.05 + k * 0.07, true);
    g.ring(e.x, e.y, MEND * (e.state === 'strike' ? 1 : k), 1, TINT.halo, 0.7);
    return;
  }
  if (e.state !== 'windup') return;
  if (e.type === 'mote') {
    const L = DIVE * DIVE_T, ca = Math.cos(e.atk), sa = Math.sin(e.atk);
    g.quad(e.x, e.y, e.atk, 0, -5, L, 10, 0xff3040, 0.1 + k * 0.18, 1, true);
    for (const o of [-5, 5]) g.line(e.x - sa * o, e.y + ca * o, e.x + ca * L - sa * o, e.y + sa * L + ca * o, hot, 0.7);
  } else if (e.type === 'plume') {
    const n = 21;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = fallAt(e, e.x, e.y, (i / n) * SWINGS * SWING_T), [bx, by] = fallAt(e, e.x, e.y, ((i + 1) / n) * SWINGS * SWING_T);
      g.beam(ax, ay, bx, by, 9, 0xff3040, 0.12 + k * 0.2);
      g.line(ax, ay, bx, by, hot, 0.8);
    }
  }
}

// ---------------- seen and heard ----------------
const WAKE: Record<Boss, [string, string, string]> = {
  porta: ['문이 열립니다', '이제 시험이 두 번씩 이어집니다', '#ffe9b0'],
  aureola: ['후광이 타오릅니다', '이제 시험이 두 번씩 이어집니다', '#fff4d8'],
  flora: ['꽃이 붉게 물듭니다', '이제 시험이 두 번씩 이어집니다', '#ffd0e4'],
  selene: ['달이 붉게 물듭니다', '이제 시험이 두 번씩 이어집니다', '#d8e4ff'],
  prisma: ['빛이 타오릅니다', '이제 시험이 두 번씩 이어집니다', '#e4f8ff'],
  cantor: ['오르간이 울부짖습니다', '이제 시험이 두 번씩 이어집니다', '#ffe8c0'],
  grab: ['두목이 화났습니다', '이제 공격이 두 번씩 이어집니다', '#e4ffa0'],
  hero: ['용사가 진심이 되었습니다', '이제 공격이 두 번씩 이어집니다', '#fff0b8'],
  uga: ['숲의 저주가 깨어납니다', '이제 공격이 두 번씩 이어집니다', '#ecd8ff'],
  warg: ['왕이 자리에서 일어섰습니다', '이제 공격이 두 번씩 이어집니다', '#ffe8b0'],
  durgan: ['용광로가 끓어오릅니다', '이제 공격이 두 번씩 이어집니다', '#ffdcb0'],
  krom: ['대족장이 도끼를 고쳐 쥡니다', '이제 공격이 두 번씩 이어집니다', '#ffd0c8'],
  mortis: ['기사단장이 투구를 고쳐 씁니다', '이제 공격이 두 번씩 이어집니다', '#e4d4ff'],
  izak: ['금서가 스스로 펼쳐집니다', '이제 공격이 두 번씩 이어집니다', '#c8ffee'],
  valzer: ['', '', '#ffd4dc'],
  corium: ['갈라진 틈이 하얗게 달아오릅니다', '이제 공격이 더 빠르게 이어집니다', '#ffe0b0'],
  manus: ['손등이 갈라집니다', '이제 공격이 더 빠르게 이어집니다', '#ffdcd0'],
  kardia: ['', '', '#ffd0d4'],
  goliath: ['꿰맨 자리가 벌어집니다', '이제 공격이 더 빠르게 이어집니다', '#ffd8cc'],
  matron: ['모체가 붉게 달아오릅니다', '이제 공격이 더 빠르게 이어집니다', '#ecffc0'],
  karka: ['열차에 불이 켜집니다', '이제 공격이 더 빠르게 이어집니다', '#ffd8c8'],
  moray: ['물속이 번쩍입니다', '이제 공격이 더 빠르게 이어집니다', '#c8fbff'],
  serum: ['수술이 끝나지 않습니다', '이제 공격이 더 빠르게 이어집니다', '#c8fff0'],
  omega: ['격리가 풀립니다', '이제 공격이 더 빠르게 이어집니다', '#ecd0ff'],
};
/** what each game asks of you, said the first time it comes */
const GIVEN = '벤 만큼 돌아옵니다. 받아치세요';
const ASK: Record<Boss, string[]> = {
  porta: ['벼락이 친 자리로 들어가세요', '구름이 꺼지기 전에 옮겨 가세요', '적힌 수만큼만 깃털을 받으세요', '실이 칼날에 닿지 않게 하세요', '그림자가 맞지 않게 하세요', GIVEN],
  aureola: ['열린 칸에 맞춰 안팎으로 움직이세요', '두 빛이 겹치는 곳에 서세요', '타는 칸을 피하고, 건드린 줄에서 떨어지세요', '빛과 그늘을 번갈아 밟으세요', '미리 멈춰서 고리에 내려앉으세요', GIVEN],
  flora: ['마지막 꽃잎이 말한 쪽에 서세요', '떨어지는 별을 봉오리로 유인하세요', '길 건너편, 꽃과 마주 보는 자리에 서세요', '금빛으로 익었을 때만 베세요', '흙을 밟아 꽃을 피우세요. 두 번 밟으면 시듭니다', GIVEN],
  selene: ['그림에서 빠진 별의 자리에 서세요', '방향이 뒤집힙니다. 반대로 움직이세요', '별은 등 뒤에서만 움직입니다', '달무리 안에 별을 들이지 마세요', '밝아지는 쪽으로 가서 숨은 별을 찾으세요', GIVEN],
  prisma: ['빛줄기를 몸으로 가로막으세요', '섬광이 터질 때 등을 돌리세요', '빛은 내 몸에서 꺾입니다. 봉인을 맞히세요', '촛불이 꺼지기 전에 돌아가며 살리세요', '빛나는 선을 따라 걸으세요', GIVEN],
  cantor: ['음표가 오는 줄에 맞춰 서세요', '박자마다 한 칸만 움직입니다', '세 건반이 함께 울리게 밟으세요', '사슬에 달린 향로로 깨뜨리세요', '걸으면 숨이 찹니다. 멈춰서 쉬세요', GIVEN],
  grab: ['식칼이 땅에 박히면 곧 뽑아 올립니다. 두 번 막으세요', '날아온 부하가 한 번 더 덤빕니다', '보라색은 대시로 피하고, 이어지는 내려치기를 막으세요', '식칼이 등 뒤로 돌아옵니다', '뒤집히며 굴러오는 땅을 베세요', GIVEN],
  hero: ['방패가 튕길 때마다 다시 날아옵니다', '연속 찌르기 뒤에 깊은 한 번이 옵니다', '보라색 방패는 대시로 지나고, 돌아서며 베는 검을 막으세요', '용사의 동료들이 차례로 덤빕니다', '벼락이 땅을 타고 달려옵니다', GIVEN],
  uga: ['덩굴 채찍이 양옆에서 번갈아 날아옵니다', '보라색 물결은 대시로 지나가세요', '까마귀 떼가 휘어 날아옵니다. 닿을 때 베세요', '박힌 바늘은 다시 뽑혀 돌아옵니다', '물린 뒤에는 보라색 똬리에서 대시로 빠져나오세요', GIVEN],
  warg: ['보물 자루가 점점 넓게 돕니다. 올 때마다 베세요', '떨어진 몽둥이는 내 쪽으로 한 번 더 쓰러집니다', '돌 조각이 부채꼴로 날아옵니다', '나무는 멀리 한 번, 가까이 한 번 휩쓸고 갑니다', '보라색 망토는 대시로 피하고, 이어지는 몽둥이를 막으세요', GIVEN],
  durgan: ['망치가 지나간 자리에 쇳물이 남아 탑니다', '망치 자국은 잠시 뒤 한 번 더 터집니다', '증기가 터지면 물러났다가, 뛰어드는 망치를 막으세요', '떨어진 모루가 내 쪽으로 날아옵니다', '큰 망치를 막은 뒤 흩어지는 쇳물을 피하세요', GIVEN],
  krom: ['도끼가 양옆으로 휩쓴 뒤 똑바로 내려옵니다', '던진 도끼를 막고, 달려드는 길에서 비켜서세요', '도끼 바람이 날아옵니다. 닿을 때 베세요', '도끼 자루를 잡고 한 바퀴 돕니다. 지나갈 때 막으세요', '도끼를 끌며 달려와 올려 칩니다. 흙덩이도 조심하세요', GIVEN],
  mortis: ['그림자가 같은 자리에서 한 번 더 벱니다', '유령마가 휘어 달려옵니다. 지나갈 때 막으세요', '창을 찌른 뒤 옆으로 크게 후려칩니다', '모여드는 불길은 대시로 지나고, 이어지는 회전 베기를 막으세요', '', GIVEN],
  izak: ['붓이 지나가는 순간에 베세요. 마지막은 큰 마침표입니다', '먹물 손이 내려친 뒤 바닥을 훑습니다. 옆으로 피하세요', '떨어진 책이 양옆으로 펼쳐집니다. 펼쳐지는 쪽에서 비켜서세요', '책장이 차례로 쓰러집니다. 내 차례에 막으세요', '', GIVEN],
  valzer: ['불의 장막은 대시로 지나세요. 마왕이 곧 뚫고 나옵니다', '멈춰 있던 불씨가 셋씩 날아듭니다. 닿을 때 베세요', '불길 검을 피한 뒤, 옆으로 번지는 불길도 대시로 지나세요', '검은 태양이 끌어당깁니다. 가르는 검을 막고 바로 벗어나세요', '위압에 발이 무거워집니다. 천천히 오는 검을 끝까지 보고 막으세요', GIVEN, '다음에 타오를 바닥이 보입니다. 타지 않는 쪽으로 옮기세요', '불용이 크게 돌아 날아듭니다. 닿을 때 베세요'],
  goliath: ['주먹이 떨어질 때 맞받아 베세요', '바닥을 쓸며 옵니다. 팔이 닿을 때 베세요', '날아오는 차를 베어 가르세요', '보랏빛 손은 막을 수 없습니다. 대시로 피하세요', '갈비뼈가 닫힐 때 베거나 빠져나가세요', GIVEN],
  matron: ['낫은 닫혔다가 다시 벌어집니다. 두 번 베세요', '쓰러진 촉수를 베면 모체가 아파합니다', '산성이 쫓아옵니다. 멈추지 말고 도망치세요', '발밑이 흔들리면 곧 솟구칩니다', '찔러 오는 쪽을 보고 베세요', GIVEN],
  karka: ['집게가 닫힐 때 베고, 뒤에 남는 거품도 조심하세요', '열차를 벗고 찌릅니다. 다 막으면 열차가 떨어집니다', '다리가 내려오는 곳을 보고 하나씩 베세요', '선로를 타고 혹이 갔다가 되돌아옵니다', '문이 번갈아 열립니다. 팔이 나올 때 베세요', GIVEN],
  moray: ['턱 안에 턱이 하나 더 있습니다. 두 번 베세요', '머리가 떨어진 뒤 몸통도 내려칩니다', '보랏빛 전류는 막을 수 없습니다. 구슬 사이로 빠지세요', '앞에서 문 뒤 꼬리가 등 뒤에서 옵니다', '날아오는 가시를 베어 되돌려 주세요', GIVEN],
  serum: ['긴 팔이 옆에서부터 차례로 내려옵니다', '갈고리가 등 뒤에서 끌려옵니다. 뒤를 향해 베세요', '바늘을 막은 뒤 보랏빛 실에서 벗어나세요', '지나간 칼이 등 뒤에서 돌아옵니다', '다리에 갇히면 몸통이 떨어집니다. 끝까지 막으세요', GIVEN],
  corium: ['제어봉을 좌우로 휘두른 뒤 장대처럼 짚고 뛰어오릅니다', '노심 덮개를 세워 쓰러뜨립니다', '배로 미끄러져 지나간 뒤 다시 돌아옵니다', '보랏빛 증기는 줄기 사이에 서서 피하세요', '녹아서 따라온 뒤 온몸으로 솟습니다', GIVEN],
  manus: ['손가락을 튕겨 공기를 날립니다', '주먹으로 달려든 뒤 밑에서 올려 칩니다', '손날로 내려친 뒤 손바닥이 옆으로 쓰러집니다', '움켜쥐기 전에 대시로 벗어나세요', '손가락을 튕기면 가리킨 곳이 차례로 터집니다', GIVEN],
  kardia: ['혈관이 두 줄기씩 바닥을 뚫고 나옵니다', '뛸 때마다 퍼지는 고리를 베세요', '핏줄기가 한쪽에서 반대쪽으로 쓸고 갑니다', '주먹 뒤에 물어뜯는 갈비뼈는 대시로 피하세요', '갈비뼈 낫을 세 번 휘두르고 한 번 내려칩니다', GIVEN, '몇 번이고 가르고 지나간 뒤 폭발합니다', '가슴이 열리면 빛줄기가 쓸고 갑니다'],
  omega: ['둘로 갈라졌다가 맞부딪칩니다', '팔이 망치, 칼날, 창으로 바뀝니다', '꼬리가 꽂힌 뒤 몸이 끌려옵니다', '가시가 안쪽과 바깥쪽에서 번갈아 솟습니다', '빨아들인 뒤 뭅니다. 보라색이라 대시로 피하세요', GIVEN],
};
const told = new WeakMap<Enemy, Set<number>>();
const taught = new WeakSet<Enemy>();

/** called every step for every foe of this stage, on every screen */
export function heavenShow(run: Run, e: Enemy) {
  watch(e, (q, fresh, at) => (e.boss ? bossShow(run, e, q, fresh, at) : isGarden(e.type) ? gardenShow(run, e, at) : isChoir(e.type) ? choirShow(run, e, at) : isDuel(e.type) ? armsShow(run, e, at) : isFolk(e.type) ? folkShow(run, e, at) : foeShow(run, e, at)));
}

function foeShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = TINT[t];
  if (e.state === 'windup' && t === 'hymn' && at(0)) return sfx.cue('foe_hymn');
  if (e.state !== 'strike') return;
  if (t === 'mote') {
    if (at(0)) sfx.cue('foe_mote');
    if (Math.random() < 0.8) fx.spawn(PK.Spark, e.x, e.y, 0, 0, rand(0.15, 0.3), Math.random() < 0.5 ? 0xffffff : c, { s: 2 });
  } else if (t === 'plume') {
    for (let i = 0; i < SWINGS; i++) if (at(i * SWING_T)) sfx.cue('foe_plume', 0.9, 0.95 + i * 0.08);
    if (Math.random() < 0.4) fx.spawn(PK.Star, e.x + rand(-4, 4), e.y + rand(-4, 4), rand(-8, 8), rand(2, 14), rand(0.3, 0.6), 0xffffff, { s: 1 });
  } else if (t === 'halo') {
    if (!at(0)) return;
    sfx.cue('foe_halo');
    fx.light(e.x, e.y, MEND, c, 0.7, 0.3);
    fx.ring(e.x, e.y, 10, MEND, 0.35, c, 2);
    for (const o of run.enemies) {
      if (o === e || o.dead || o.boss || Math.hypot(o.x - e.x, o.y - e.y) > MEND) continue;
      fx.tracer(e.x, e.y, o.x, o.y, c, 2, 0.2);
      for (let i = 0; i < 4; i++) fx.spawn(PK.Star, o.x + rand(-o.r, o.r), o.y + rand(-o.r, o.r), 0, -26, 0.5, c, { s: 2 });
    }
  } else if (at(0)) fx.light(e.x, e.y, 44, c, 0.8, 0.18);
}

function bossShow(run: Run, e: Enemy, q: Seen, fresh: boolean, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Boss, hue = HUE[t], sub = Math.floor(e.sub), more = e.state === 'strike' && sub > q.sub;
  // (the last lord's scenes are staged in castle.ts)
  if (t === 'valzer' || t === 'kardia' ? e.scene() : kingly(run, e, q, fresh, at, hue, LIGHTS, WAKE[t])) return;
  if (e.state === 'recover' && at(0)) {
    // the coat bursts: now is the time
    sfx.cue('gr_open');
    run.hitstop(0.08, true);
    run.shake(6, true);
    fx.shards(e.x, e.y, 22, hue, 0xffffff, 1.9);
    for (let i = 0; i < 2; i++) fx.ring(e.x, e.y, e.r, e.r + 40 + i * 22, 0.35 + i * 0.1, i ? hue : 0xffffff, 4 - i);
    fx.light(e.x, e.y, 110, hue, 1.1, 0.35);
    fx.pop(e.x, e.y - e.r - 18, taught.has(e) ? '무방비!' : '갑옷이 깨졌습니다! 지금 치세요', '#ffe46a', 1.5, true);
    taught.add(e);
    return;
  }
  if (e.state === 'windup') {
    if (!at(0)) return;
    sfx.cue(`warn_${t}`, 0.9, 1 + e.pattern * 0.04);
    let s = told.get(e);
    if (!s) told.set(e, (s = new Set()));
    if (!s.has(e.pattern)) {
      s.add(e.pattern);
      fx.pop(run.player.x, run.player.y - 30, ASK[t][e.pattern], '#ffffff', 1.25, true);
    }
    return;
  }
  if (!more) return;
  fx.light(e.x, e.y, 80, hue, 0.9, 0.18);
  fx.ring(e.x, e.y, e.r, e.r + 24, 0.25, hue, 3);
  sfx.cue(`shot_${t}`, 0.9);
}
