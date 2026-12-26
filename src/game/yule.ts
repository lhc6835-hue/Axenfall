// The foes and the three bosses of the Christmas world: what they do, their warnings on the floor, and what each
// screen shows and plays for them, read off their own clocks so that co-op looks the same. yuleArt.ts is how they look.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Cue } from '../engine/sounds';
import { ALARM, BLINK, CANDLE, DRIFT, FOLD, FUSE, HOT, HOUR, MEET, ODD, PENDULUM, PUSH, TAPE, TOLLS, TOLL_AT, UNTIE, blinkTime } from './carols';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { AWAKE, AWAKE_T, poiseOf } from './kings';
import type { Run } from './run';
import type { Zone } from './zones';

type Foe = 'snow' | 'cookie' | 'cane' | 'box' | 'bell' | 'bulb' | 'sled';
type Boss = 'bigbox' | 'bigbell' | 'xtree';
const FOES: EType[] = ['snow', 'cookie', 'cane', 'box', 'bell', 'bulb', 'sled'];
export const YULE_BOSSES: EType[] = ['bigbox', 'bigbell', 'xtree'];
export const isYule = (t: EType) => FOES.includes(t) || YULE_BOSSES.includes(t);
/** the colours of the lights on the string */
export const LIGHTS = [0xff4a4a, 0xffd04a, 0x5ae07a, 0x5ab8ff, 0xff8ad8];

// ---------------- the lesser foes ----------------
const ROLL = 0.5, HOP = 0.46, CHARGE = 0.5, TOLL = 0.42, STRING = 0.075;
/** how far each likes to stand off; 0 comes right up */
const KEEP: Record<Foe, number> = { snow: 0, cookie: 0, cane: 112, box: 0, bell: 82, bulb: 150, sled: 0 };
const REST: Record<Foe, [number, number]> = { snow: [0.9, 1.6], cookie: [1, 1.7], cane: [1.4, 2.1], box: [0.9, 1.5], bell: [2, 2.9], bulb: [2.4, 3.3], sled: [1.6, 2.4] };
const strung = (e: Enemy) => (e.elite ? 9 : 6);
export const foeWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

function foeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, keep = KEEP[t];
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      e.sawOut = Math.max(0, e.sawOut - dt);
      const sp = e.spec.spd * (e.elite ? 0.92 : 1), mv = !keep ? 1 : d > keep + 14 ? 1 : d < keep - 16 ? -0.8 : 0, strafe = keep ? Math.sin(e.bob * 0.15 + e.id) * 0.65 : 0;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0 || d > e.spec.range + (keep ? 40 : 0)) break;
      if (run.attackers() >= run.attackCap() || (keep && run.hostileShots() >= run.shotCap() - 2) || (t === 'cane' && e.sawOut > 0)) {
        e.cd = rand(0.25, 0.6);
        break;
      }
      e.state = 'windup';
      e.t = 0;
      e.atk = toP;
      e.chain = t === 'sled' ? (e.elite ? 2 : 1) : t === 'snow' && e.elite ? 2 : 0;
      aimHop(e, run, d, toP);
      break;
    }
    case 'windup': {
      const wu = foeWind(e), lock = t === 'snow' || t === 'sled' ? 0.62 : t === 'bulb' ? 0.8 : 1;
      if (e.t < wu * lock) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * (t === 'cookie' ? 3 : 7));
      if (t === 'snow' || t === 'sled') {
        e.x -= Math.cos(e.atk) * 14 * dt;
        e.y -= Math.sin(e.atk) * 14 * dt;
      }
      if (e.t < wu) break;
      e.state = t === 'box' ? 'air' : 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      break;
    }
    case 'air': {
      const f = clamp(e.t / HOP, 0, 1);
      e.x = e.homeX + (e.tx - e.homeX) * f;
      e.y = e.homeY + (e.ty - e.homeY) * f;
      e.z = Math.sin(f * Math.PI) * 34;
      if (f < 1) break;
      e.z = 0;
      const n = e.elite ? 10 : 6, off = rand(0, TAU);
      for (let i = 0; i < n; i++) shot(run, e.x, e.y, off + (i / n) * TAU, 78, e.dmg * 0.55, 2.5, LIGHTS[i % 5]);
      if (Math.hypot(p.x - e.x, p.y - e.y) < e.r + 13) run.meleeStrike(e, e.dmg, e.x, e.y);
      if (e.state === 'air') e.toRecover(0.55);
      break;
    }
    case 'strike': {
      if (t === 'snow' || t === 'sled') {
        const v = t === 'snow' ? 205 : 300, dur = t === 'snow' ? ROLL : CHARGE;
        e.x += Math.cos(e.atk) * v * dt;
        e.y += Math.sin(e.atk) * v * dt;
        if (!e.struck && d < e.r + 9) {
          e.struck = true;
          run.meleeStrike(e, e.dmg, e.x + Math.cos(e.atk) * e.r, e.y + Math.sin(e.atk) * e.r);
        }
        if (e.state !== 'strike' || e.t < dur) break;
        if (e.chain-- > 0) {
          // it wheels round and comes again
          e.state = 'windup';
          e.t = foeWind(e) * 0.3;
          e.atk = toP;
        } else e.toRecover(0.6);
      } else if (t === 'cookie') {
        if (!e.struck) {
          e.struck = true;
          const cx = e.x + Math.cos(e.atk) * 13, cy = e.y + Math.sin(e.atk) * 13, n = e.elite ? 12 : 8;
          if (Math.hypot(p.x - cx, p.y - cy) < COOKIE + 5) run.meleeStrike(e, e.dmg, cx, cy);
          for (let i = 0; i < n; i++) shot(run, cx, cy, e.atk + ((i + 0.5) / n) * TAU, 84, e.dmg * 0.45, 2.2, 0xd89850);
        }
        if (e.state === 'strike' && e.t > 0.3) e.toRecover(0.6);
      } else if (t === 'cane') {
        if (!e.struck) {
          e.struck = true;
          for (const o of e.elite ? [-0.36, 0, 0.36] : [0]) run.sawShot(e, e.atk + o);
          e.sawOut = 2.6;
        }
        if (e.t > 0.3) e.toRecover(0.3);
      } else if (t === 'bell') {
        const n = e.elite ? 3 : 2;
        if (e.sub < n && e.t >= e.sub * TOLL) {
          e.sub++;
          run.wave(e.x, e.y, e.r + 2, 96, e.elite ? 120 : 96, e.dmg * 0.8, 0xffd878);
        }
        if (e.sub >= n && e.t > n * TOLL) e.toRecover(0.5);
      } else {
        const n = strung(e);
        while (e.sub < n && e.t >= e.sub * STRING) {
          const a = e.atk + (e.sub / (n - 1) - 0.5) * 0.9 * (e.id & 1 ? 1 : -1);
          shot(run, e.x + Math.cos(a) * 6, e.y + Math.sin(a) * 6, a, 138, e.dmg, 2.5, LIGHTS[e.sub % 5]);
          e.sub++;
        }
        if (e.sub >= n && e.t > n * STRING + 0.15) e.toRecover(0.5);
      }
      break;
    }
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]);
      break;
    default:
      break;
  }
}
const COOKIE = 25;
const shot = (run: Run, x: number, y: number, a: number, v: number, dmg: number, r: number, c: number) => run.enemyShot(x, y, Math.cos(a) * v, Math.sin(a) * v, dmg, r, c);
/** where a present will come down: on the cube, as far as it can jump */
function aimHop(e: Enemy, run: Run, d: number, toP: number) {
  const reach = Math.min(d + 6, 104), lead = 0.3;
  e.tx = Math.round(e.x + Math.cos(toP) * reach + run.player.vx * lead);
  e.ty = Math.round(e.y + Math.sin(toP) * reach + run.player.vy * lead);
}

// ---------------- the bosses: every one of their attacks is a game from carols.ts ----------------
/** (come back in a last stage, it starts out awake) */
const ph = (e: Enemy) => (e.phase || e.risen ? 1 : 0);
const WINDUP = 0.6;
/** how far the next blow is wound up, 0..1 */
export function yuleWind(e: Enemy) {
  return e.state === 'windup' ? clamp(e.t / (e.boss ? WINDUP : foeWind(e)), 0, 1) : 0;
}

export function yuleUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (!e.boss) return foeUpdate(e, run, dt, d, toP);
  const t = e.type as Boss, q = ph(e);
  if (e.poise <= 0) e.poise = poiseOf(q);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const near = t === 'xtree' ? 64 : 52, mv = d > near + 28 ? 1 : d < near ? -0.6 : 0, strafe = Math.sin(e.bob * 0.16) * 0.6, sp = e.spec.spd * (q ? 1.35 : 1);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0) break;
      e.startWindup(e.pickPattern([0, 1, 2, 3, 4]), toP, run);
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
      if (t === 'bigbox') boxStrike(e, run, dt, d, toP, q);
      else if (t === 'bigbell') bellStrike(e, run, dt, d, toP, q);
      else treeStrike(e, run, dt, d, toP, q);
      break;
    case 'recover':
      // spent: it drifts up to its prey and stays open to the blade
      if (d > 46) { const v = Math.min(170, (d - 40) * 5) * dt; e.x += Math.cos(toP) * v; e.y += Math.sin(toP) * v; }
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = q ? rand(0.3, 0.55) : rand(0.6, 0.9);
      break;
    default:
      break;
  }
}

/** alone, it need not wait for a game that has ended early (a room cannot tell: every screen plays its own) */
const ended = (e: Enemy, run: Run, k: number) => e.t > 0.5 && !run.coop && Array.isArray(run.zones) && !run.zones.some((z) => z.k === k);
/** it slides over to a place and stays there */
function stand(e: Enemy, x: number, y: number, dt: number, v = 230) {
  const dx = x - e.x, dy = y - e.y, l = Math.hypot(dx, dy), s = Math.min(l, Math.min(v, l * 9) * dt);
  if (l < 0.5) return;
  e.x += (dx / l) * s;
  e.y += (dy / l) * s;
}
/** to one side of where a game is played, still in sight */
function beside(e: Enemy, R: number, dt: number) {
  stand(e, e.tx + (e.x < e.tx ? -R : R), e.ty - 8, dt);
}
/** keep this far from the cube */
function hold(e: Enemy, d: number, toP: number, R: number, dt: number) {
  if (Math.abs(d - R) < 8) return;
  const s = Math.sign(d - R) * 90 * dt;
  e.x += Math.cos(toP) * s;
  e.y += Math.sin(toP) * s;
}
type Lay = (z: Partial<Zone> & Pick<Zone, 'k' | 'w' | 'd' | 'dmg'>) => void;
/** a game is set where its prey stands, unless it says otherwise */
const setter = (e: Enemy, run: Run, c: number): Lay => (z) => {
  const o = { x: Math.round(run.player.x), y: Math.round(run.player.y), a: 0, n: 0, v: 0, c, ...z };
  e.sub++;
  e.tx = o.x;
  e.ty = o.y;
  run.zone(o);
};

function boxStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const set = setter(e, run, 0xff4a5a);
  switch (e.pattern) {
    case 0: {
      // a ribbon round the cube: to be walked off the way it was wound
      const T = [3.9, 5.2][q];
      if (!e.sub) set({ k: UNTIE, a: Math.random() < 0.5 ? 1 : -1, n: q, v: [9, 11.5][q], w: 0.6, d: T, dmg: e.dmg * 0.85 });
      hold(e, d, toP, 74, dt);
      if (e.t > T + 0.9 || ended(e, run, UNTIE)) e.toRecover(1.3);
      return;
    }
    case 1: {
      // a ticking gift: it runs from its own present
      const v = [4.4, 4][q], T = (v + 0.9) * (1 + q);
      if (!e.sub) set({ k: HOT, n: q, v, w: 0.5, d: T, dmg: e.dmg * 0.9 });
      if (d < 150) {
        const a = toP + Math.PI + Math.sin(e.bob * 0.13) * 0.9, s = [50, 60][q] * dt;
        e.x += Math.cos(a) * s;
        e.y += Math.sin(a) * s;
      }
      if (e.t > T + 0.7 || ended(e, run, HOT)) e.toRecover(1.6);
      return;
    }
    case 2: {
      const p = run.player, T = [4.6, 6][q], w = 0.8;
      if (!e.sub) {
        const i = Math.floor(rand(0, 4)), a = (i * TAU) / 4, L = q ? 58 : 72;
        set({ k: PUSH, a, n: q ? (Math.random() < 0.5 ? 1 : -1) : 0, v: L, x: Math.round(p.x + Math.cos(a) * 34), y: Math.round(p.y + Math.sin(a) * 34), w, d: T, dmg: e.dmg });
        e.homeX = p.x - Math.cos(a) * 70;
        e.homeY = p.y - Math.sin(a) * 70;
      }
      stand(e, e.homeX, e.homeY, dt, 170);
      if (e.t > T + w + 0.3 || ended(e, run, PUSH)) e.toRecover(1.4);
      return;
    }
    case 3: {
      const n = [3, 5][q], v = [1.7, 1.45][q], w = 0.7;
      if (!e.sub) set({ k: FOLD, n, v, w, d: n * v + 0.35, dmg: e.dmg * 0.75, c: 0xc8344a });
      beside(e, 146, dt);
      if (e.t > w + n * v + 0.6) e.toRecover(1.3);
      return;
    }
    default: {
      const n = 1 + q, T = [2.6, 2.4][q], step = T + 1.1;
      if (e.sub < n && e.t >= e.sub * step) set({ k: TAPE, n: [5, 6][q], w: 0.5, d: T, dmg: e.dmg * 0.8, c: 0xe8c890 });
      hold(e, d, toP, 60, dt);
      if (e.t > n * step || (e.sub >= n && e.t > (n - 1) * step + 0.6 && ended(e, run, TAPE))) e.toRecover(1.2);
    }
  }
}

function bellStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const set = setter(e, run, 0xffc860), p = run.player;
  switch (e.pattern) {
    case 0: {
      const n = [3, 4][q], v = [2.1, 1.65][q], w = 1;
      if (!e.sub) set({ k: HOUR, n, v, w, d: n * v + 0.3, dmg: e.dmg * 0.75 });
      beside(e, 118, dt);
      if (e.t > w + n * v + 0.4) e.toRecover(1.3);
      return;
    }
    case 1: {
      // it hangs over the field and swings its own weight; once awake, a second one crosses the first
      const n = [6, 7][q], v = [1.2, 1.1][q], w = 0.8;
      if (!e.sub) set({ k: PENDULUM, x: Math.round(p.x), y: Math.round(p.y - 92), a: TAU / 4, n, v, w, d: n * v, dmg: e.dmg * 0.6 });
      else if (q && e.sub === 1 && e.t > v * 1.5) {
        const s = e.x < p.x ? 1 : -1, x = e.tx, y = e.ty;
        set({ k: PENDULUM, x: Math.round(p.x + s * 124), y: Math.round(p.y), a: s > 0 ? Math.PI : 0, n: n - 3, v: v * 1.5, w: 0.8, d: (n - 3) * v * 1.5, dmg: e.dmg * 0.6 });
        e.tx = x;
        e.ty = y;
      }
      stand(e, e.tx, e.ty - 6, dt);
      if (e.t > w + n * v + 0.4) e.toRecover(1.3);
      return;
    }
    case 2: {
      const n = [2, 3][q], v = [0.46, 0.4][q], rest = [1.45, 1.3][q], step = TOLL_AT + 3 * v + rest + 0.95;
      if (e.sub < n && e.t >= e.sub * step) {
        let k = 1 + Math.floor(rand(0, 4));
        if (k === e.homeX) k = (k % 4) + 1;
        e.homeX = k;
        set({ k: TOLLS, n: k, v, w: TOLL_AT + (k - 1) * v + rest + k * 0.09, d: 0.05, dmg: e.dmg * 0.9 });
      }
      beside(e, 134, dt);
      if (e.t > n * step) e.toRecover(1.3);
      return;
    }
    case 3: {
      const n = [3, 5][q], T = 1.9 + n * 1.75;
      if (!e.sub) set({ k: ALARM, n, v: [1.15, 0.95][q], w: 0.7, d: T, dmg: e.dmg * 0.6 });
      hold(e, d, toP, 80, dt);
      if (e.t > T + 0.8 || ended(e, run, ALARM)) e.toRecover(1.4);
      return;
    }
    default: {
      const n = [3, 5][q], v = [2.1, 1.75][q], w = 0.9;
      if (!e.sub) set({ k: MEET, a: rand(0, TAU), n: n + q * 10, v, w, d: n * v + 0.3, dmg: e.dmg * 0.85 });
      beside(e, 126, dt);
      if (e.t > w + n * v + 0.4) e.toRecover(1.3);
    }
  }
}

function treeStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const set = setter(e, run, 0x5ae07a), p = run.player;
  switch (e.pattern) {
    case 0: {
      // cords run from the tree to a bulb beside its prey
      const n = [2, 3][q], T = 2.7 + n * 1.75, L = clamp(d, 120, 160);
      if (!e.sub) set({ k: FUSE, a: toP + Math.PI, n, v: Math.round(L), x: Math.round(p.x + Math.cos(toP) * 22), y: Math.round(p.y + Math.sin(toP) * 22), w: 0.7, d: T, dmg: e.dmg * 0.8 });
      stand(e, e.tx - Math.cos(e.atk) * L, e.ty - Math.sin(e.atk) * L, dt);
      if (e.t > T + 0.8 || ended(e, run, FUSE)) e.toRecover(1.4);
      return;
    }
    case 1: {
      const n = [4, 5][q], v = [2.25, 1.9][q], w = 1;
      if (!e.sub) set({ k: CANDLE, n, v, w, d: n * v, dmg: e.dmg * 0.45 });
      hold(e, d, toP, 78, dt);
      if (e.t > w + n * v + 0.3) e.toRecover(1.2);
      return;
    }
    case 2: {
      const n = [2, 3][q], w = [2.5, 2.1][q], step = w + 0.6;
      if (e.sub < n && e.t >= e.sub * step) set({ k: ODD, w, d: 0.05, dmg: e.dmg * 0.9 });
      beside(e, 138, dt);
      if (e.t > n * step) e.toRecover(1.3);
      return;
    }
    case 3: {
      const T = [6, 7][q], w = 0.9;
      if (!e.sub) set({ k: DRIFT, n: [7, 11][q], w, d: T, dmg: e.dmg * 0.45 });
      hold(e, d, toP, 78, dt);
      if (e.t > T + w + 0.2) e.toRecover(1.2);
      return;
    }
    default: {
      const n = [5, 7][q], v = [62, 72][q], w = 0.8, T = blinkTime(n, v), i = e.sub ? 0 : Math.floor(rand(0, 4));
      if (!e.sub) set({ k: BLINK, a: (i * TAU) / 4, n, v, w, d: T, dmg: e.dmg * 0.6 });
      hold(e, d, toP, 80, dt);
      if (e.t > T + w + 0.2) e.toRecover(1.2);
    }
  }
}

// ---------------- warnings on the floor ----------------
export function yuleFloor(g: Gfx, e: Enemy, time: number) {
  const k = yuleWind(e), blink = Math.sin(time * 40) > 0;
  const landing = (R: number, f: number) => {
    g.disc(e.tx, e.ty, R, 0xff3040, 0.1 + f * 0.16, true);
    g.ring(e.tx, e.ty, Math.max(2, R * f), 1, 0xff7080, 0.95);
    g.ring(e.tx, e.ty, R, 1, blink ? 0xffa0ac : 0xc02a3c, 1);
  };
  const lane = (L: number, w: number) => {
    const ex = e.x + Math.cos(e.atk) * L, ey = e.y + Math.sin(e.atk) * L;
    g.glowLine(e.x, e.y, ex, ey, w, 0xff3040, 0.12 + 0.16 * k);
    g.line(e.x, e.y, ex, ey, blink && k > 0.6 ? 0xffd0d4 : 0xd03044, 0.45 + k * 0.5);
  };
  if (!e.boss) {
    const f = foeWind(e);
    if (e.type === 'box' && (e.state === 'windup' || e.state === 'air')) return landing(e.r + 11, e.state === 'air' ? clamp((e.t + f) / (HOP + f), 0, 1) : (e.t / (HOP + f)));
    if (!k) return;
    if (e.type === 'snow') lane(96, 5);
    else if (e.type === 'sled') lane(156, 8);
    else if (e.type === 'cookie') {
      const cx = e.x + Math.cos(e.atk) * 13, cy = e.y + Math.sin(e.atk) * 13;
      g.disc(cx, cy, COOKIE, 0xff3040, 0.12 + k * 0.15, true);
      g.ring(cx, cy, COOKIE * k, 1, 0xff6070, 0.9);
      g.ring(cx, cy, COOKIE, 1, blink ? 0xff8090 : 0xa02030, 1);
    } else if (e.type === 'bell') g.ring(e.x, e.y, e.r + 4 + (1 - k) * 22, 1, blink && k > 0.6 ? 0xffffff : 0xffc860, 0.75);
    else if (e.type === 'bulb') {
      const n = strung(e);
      for (let i = 0; i < n; i++) {
        const a = e.atk + (i / (n - 1) - 0.5) * 0.9;
        g.line(e.x + Math.cos(a) * 10, e.y + Math.sin(a) * 10, e.x + Math.cos(a) * (26 + k * 34), e.y + Math.sin(a) * (26 + k * 34), LIGHTS[i % 5], 0.25 + k * 0.5);
      }
    }
    return;
  }
  if (e.state !== 'windup') return;
  const c = e.type === 'bigbox' ? 0xff6a5a : e.type === 'bigbell' ? 0xffc860 : 0x6af08a;
  g.ring(e.x, e.y, e.r + 8 + k * 24, 1, blink ? 0xffffff : c, 0.8);
  g.disc(e.x, e.y, e.r + 12, c, 0.06 + k * 0.12, true);
}

// ---------------- seen and heard ----------------
export interface Seen { key: string; last: number; sub: number; broke: number }
const seen = new WeakMap<Enemy, Seen>();
const WAKE: Record<Boss, [string, string, string]> = {
  bigbox: ['선물이 열립니다', '안에 든 것이 한꺼번에 쏟아집니다', '#ffb0a0'],
  bigbell: ['열두 번째 종', '자정이 지나도 종은 멈추지 않습니다', '#ffe0a0'],
  xtree: ['모든 불이 켜집니다', '거목의 별이 깨어납니다', '#b0ffc0'],
};
const HUES: Record<Boss, number> = { bigbox: 0xff6a5a, bigbell: 0xffc860, xtree: 0x6af08a };

/** called every step for every foe of this world, on every screen */
export function yuleShow(run: Run, e: Enemy) {
  watch(e, (q, fresh, at) => (e.boss ? bossShow(run, e, q, fresh, at) : foeShow(run, e, at)));
}
/** follow a foe's own clock: is this a new state, and has it just passed a moment in it */
export function watch(e: Enemy, tell: (q: Seen, fresh: boolean, at: (T: number) => boolean) => void) {
  let q = seen.get(e);
  const key = `${e.state}${e.boss ? e.pattern : ''}`;
  if (!q) seen.set(e, (q = { key, last: e.t, sub: 0, broke: -9 }));
  const fresh = key !== q.key || e.t < q.last - 0.12;
  if (fresh) {
    q.key = key;
    q.last = -1;
    if (e.state !== 'strike') q.sub = 0;
  }
  const last = q.last, at = (T: number) => last < T && e.t >= T;
  tell(q, fresh, at);
  q.last = e.t;
  if (e.state === 'strike') q.sub = Math.floor(e.sub);
}

function foeShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, c = e.spec.color, ca = Math.cos(e.atk), sa = Math.sin(e.atk);
  if (e.state === 'strike') {
    if (e.type === 'snow') {
      if (at(0)) sfx.cue('foe_snow');
      if (Math.random() < 0.7) fx.spawn(PK.Dust, e.x - ca * e.r + rand(-3, 3), e.y + 3 + rand(-2, 2), -ca * 26 + rand(-10, 10), -sa * 26 + rand(-14, 4), rand(0.25, 0.5), 0xe8f4ff, { s: 2 });
    } else if (e.type === 'sled') {
      if (at(0)) {
        sfx.cue('foe_sled');
        fx.dust(e.x, e.y + 4, 6);
      }
      for (const o of [-4, 4]) fx.spawn(PK.Star, e.x - ca * e.r - sa * o, e.y - sa * e.r + ca * o, -ca * 40 + rand(-12, 12), -sa * 40 + rand(-12, 12), rand(0.2, 0.45), Math.random() < 0.5 ? 0xffe08a : 0xffffff, { s: 1 });
    } else if (e.type === 'cookie' && at(0)) {
      const cx = e.x + ca * 13, cy = e.y + sa * 13;
      fx.ring(cx, cy, 4, COOKIE + 3, 0.3, 0xffe0b0, 3, 0.7);
      fx.shards(cx, cy, 9, 0xc88040, 0xfff0e0, 1);
      fx.dust(cx, cy, 10);
      run.shake(3, true);
      sfx.cue('foe_cookie');
    } else if (e.type === 'cane' && at(0)) sfx.cue('foe_cane');
    else if (e.type === 'bell') {
      for (let i = 0; i < (e.elite ? 3 : 2); i++)
        if (at(i * TOLL)) {
          fx.light(e.x, e.y, 46, 0xffd070, 0.7, 0.2);
          sfx.cue('foe_bell', 1, 1 + i * 0.12);
        }
    } else if (e.type === 'bulb' && at(0)) {
      fx.light(e.x, e.y, 34, 0xffe0a0, 0.7, 0.2);
      sfx.cue('foe_bulb');
    }
  } else if (e.state === 'air') {
    if (at(0)) {
      fx.dust(e.x, e.y + 4, 5);
      sfx.cue('foe_hop');
    }
    if (at(HOP - 0.05)) {
      fx.ring(e.tx, e.ty, 3, e.r + 14, 0.25, 0xffe0a0, 2);
      fx.sparks(e.tx, e.ty, 0, Math.PI, 8, 120, 0xffd04a, 0xff5a5a, 0.3);
      fx.dust(e.tx, e.ty + 3, 6);
      sfx.cue('foe_box');
    }
  }
  void c;
}

/** what every boss with a stance shares: the stance breaking, and the moment it wakes; true while that scene runs */
export function kingly(run: Run, e: Enemy, q: Seen, fresh: boolean, at: (T: number) => boolean, hue: number, lights: number[], wake: [string, string, string]) {
  const fx = run.fx;
  if (fresh && e.state === 'stun' && e.poise <= 0 && run.clock - q.broke > 1.5) {
    q.broke = run.clock;
    fx.pop(e.x, e.y - e.r - 14, '자세 붕괴!', '#ffe46a', 1.7, true);
    fx.ring(e.x, e.y, 6, 58, 0.4, 0xffe0a0, 3);
    fx.shards(e.x, e.y, 14, 0xffd070, hue, 1.5);
    run.shake(7, true);
    sfx.cue('guard_break');
  }
  if (e.scene() !== AWAKE) return false;
  if (at(0)) {
    run.flash(0.35);
    run.hitstop(0.14, true);
    run.shake(7, true);
    sfx.cue('fin_crack');
  }
  if (e.t < 0.95 && Math.random() < 0.7) {
    const a = rand(0, TAU), R = rand(50, 95);
    fx.spawn(PK.Star, e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, -Math.cos(a) * R * 2, -Math.sin(a) * R * 2, 0.42, lights[Math.floor(rand(0, lights.length))], { s: 2 });
  }
  if (at(0.95)) {
    run.flash(0.5, 0xfff0d8);
    run.shake(11, true);
    for (let i = 0; i < 3; i++) fx.ring(e.x, e.y, 8 + i * 8, 110 + i * 40, 0.5 + i * 0.12, i === 1 ? hue : i ? 0xffd070 : 0xffffff, 4 - i);
    for (const c of lights) fx.sparks(e.x, e.y, 0, Math.PI, 9, 270, c, 0xffffff, 0.55);
    fx.shards(e.x, e.y, 18, hue, 0xffd070, 2);
    fx.light(e.x, e.y, 180, 0xffe0a0, 1.3, 0.7);
    sfx.cue(`wake_${e.type}` as Cue);
    run.hooks?.banner(...wake);
  }
  return true;
}

/** what each game asks of you, said the first time it comes */
const ASK: Record<Boss, string[]> = {
  bigbox: ['화살표 방향으로 돌아 리본을 푸세요', '보스에게 다가가 선물을 떠넘기세요', '선물을 밀어 굴뚝에 넣으세요', '접히는 종이를 피하세요', '좌우로 흔들어 테이프를 떼세요'],
  bigbell: ['적힌 시각의 자리에 서세요', '추가 지나갈 길에서 비키세요', '종이 울린 횟수만큼 점이 있는 고리에 서세요', '번호 순서대로 시계를 베세요', '두 바늘이 만날 곳을 피하세요'],
  xtree: ['불꽃이 닿기 전에 전선을 베세요', '촛불 곁에서 몸을 녹이세요', '혼자 다르게 생긴 장식 곁에 서세요', '눈에 묻히지 않게 계속 움직이세요', '불이 꺼졌을 때 지나가세요'],
};
const told = new WeakMap<Enemy, Set<number>>();

function bossShow(run: Run, e: Enemy, q: Seen, fresh: boolean, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Boss, hue = HUES[t], sub = Math.floor(e.sub), more = e.state === 'strike' && sub > q.sub;
  if (kingly(run, e, q, fresh, at, hue, LIGHTS, WAKE[t])) return;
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
  fx.ring(e.x, e.y, e.r, e.r + 24, 0.25, LIGHTS[sub % 5], 3);
  sfx.cue(`shot_${t}`, 0.9, 1 + (sub % 4) * 0.05);
}
void AWAKE_T;
