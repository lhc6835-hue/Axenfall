// World Arcade, stage 3: the pinball palace. What its foes and two bosses do, their warnings on the floor, and what each
// screen shows and plays for them, read off their own clocks so that co-op looks the same. pinballArt.ts is how they look,
// and tricks.ts holds the games they start.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import type { Run } from './run';
import { poiseOf } from './kings';
import { BAND, CRASH, CUPS, HOPPING, LAUNCH, MARCH, PADDLE, POLAR, POP, RALLY, ROPE, SEESAW, SLOT, WHEEL, ropeTime, weightAt } from './tricks';
import { kingly, watch, type Seen } from './yule';
import type { Zone } from './zones';

type Foe = 'marble' | 'flipper' | 'popper' | 'spring' | 'dicer' | 'coiner';
type Boss = 'chrome' | 'jackpot';
const FOES: EType[] = ['marble', 'flipper', 'popper', 'spring', 'dicer', 'coiner'];
export const PIN_BOSSES: EType[] = ['chrome', 'jackpot'];
export const isPinball = (t: EType) => FOES.includes(t) || PIN_BOSSES.includes(t);

export const TINT: Record<Foe, number> = { marble: 0xd4dcf0, flipper: 0xff6a5a, popper: 0xffc84a, spring: 0x6af0b0, dicer: 0xfff0dc, coiner: 0xffb03a };
export const CHERRY = 0xff5a74, GILT = 0xffc840;
const LIGHTS = [0xff5a74, 0xffd24a, 0x5ae0ff, 0x7af08a];

// ---------------- the lesser foes ----------------
/** a marble's roll: how fast, how long, and how sharply it bends */
const ROLL_V = 235, ROLL_T = 0.62, BEND = 2.5;
/** the spring: how far its head flies, and when it is out and back */
export const REACH = 84, OUT = 0.12, BACK = 0.46;
const TUMBLE = 0.3, TUMBLE_L = 38;
const REST: Record<Foe, [number, number]> = { marble: [1, 1.8], flipper: [1.1, 1.8], popper: [1.3, 2.1], spring: [1.3, 2.1], dicer: [1.4, 2.2], coiner: [2.4, 3.4] };
const foeWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;
/** how far out the spring's head is, 0..1 */
export const sprung = (e: Enemy) => (e.type !== 'spring' || e.state !== 'strike' ? 0 : e.t < OUT ? ease.outCubic(e.t / OUT) : clamp(1 - (e.t - OUT - 0.08) / (BACK - OUT - 0.08), 0, 1));
/** what a die has thrown: how many times it will tumble */
export const thrown = (e: Enemy) => clamp(Math.round(e.face), 1, 3);
/** a marble's way, `t` seconds after it sets off; face is 1 or -1: which way it bends */
const rollAt = (e: Enemy, x: number, y: number, t: number): [number, number] => {
  const w = BEND * (Math.sin(e.face) > 0 ? 1 : -1), R = ROLL_V / w;
  return [x + R * (Math.sin(e.atk + w * t) - Math.sin(e.atk)), y - R * (Math.cos(e.atk + w * t) - Math.cos(e.atk))];
};

function foeUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1);
  const touch = (R: number) => {
    if (e.struck || d > e.r + R) return;
    e.struck = true;
    run.meleeStrike(e, e.dmg, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const keep = t === 'coiner' ? 120 : t === 'spring' ? 62 : t === 'marble' ? 66 : 0, mv = !keep || d > keep + 14 ? 1 : d < keep - 18 ? -0.8 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.7) * (keep ? 0.6 : 0.3);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * dt;
      if (e.cd > 0 || d > (keep ? keep + 34 : e.spec.range)) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      const w = foeWind(e), side = Math.random() < 0.5 ? 1 : -1;
      if (t === 'marble') {
        // it sets off to one side and comes round
        e.face = side;
        e.atk = toP - side * BEND * (d / ROLL_V) * 0.5;
      } else if (t === 'dicer') e.face = 1 + Math.floor(Math.random() * 3);
      else if (t === 'flipper') {
        e.face = toP - side * 1.15;
        run.zone({ k: PADDLE, x: Math.round(e.x), y: Math.round(e.y), a: toP, n: side, v: 44, w, d: 0.1, dmg: e.dmg * 0.7, c: TINT.flipper });
      } else if (t === 'popper') {
        for (let i = 0; i < (e.elite ? 2 : 1); i++) run.zone({ k: POP, x: Math.round(e.x), y: Math.round(e.y), a: 0, n: 0, v: i ? 54 : 38, w: w + i * 0.55, d: 0.1, dmg: e.dmg, c: TINT.popper });
      } else if (t === 'coiner') run.zone({ k: MARCH, x: Math.round(e.x), y: Math.round(e.y), a: toP, n: e.elite ? 9 : 7, v: 23, w, d: 2.4, dmg: e.dmg, c: TINT.coiner });
      break;
    }
    case 'windup': {
      const w = foeWind(e);
      if (t === 'spring' && e.t < w * 0.6) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 9);
      if (t === 'dicer') e.atk = toP;
      if (e.t < w) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      break;
    }
    case 'strike':
      if (t === 'marble') {
        const w = BEND * (Math.sin(e.face) > 0 ? 1 : -1);
        e.atk += w * dt;
        e.x += Math.cos(e.atk) * ROLL_V * dt;
        e.y += Math.sin(e.atk) * ROLL_V * dt;
        touch(8);
        if (e.state === 'strike' && e.t > ROLL_T) e.toRecover(0.5);
      } else if (t === 'spring') {
        const f = sprung(e) * REACH, x = e.x + Math.cos(e.atk) * f, y = e.y + Math.sin(e.atk) * f;
        if (!e.struck && e.t < OUT + 0.14 && Math.abs((p.x - e.x) * Math.sin(e.atk) - (p.y - e.y) * Math.cos(e.atk)) < 11 && (p.x - e.x) * Math.cos(e.atk) + (p.y - e.y) * Math.sin(e.atk) < f + 10 && Math.abs(angDiff(e.atk, toP)) < 1.3) {
          e.struck = true;
          run.meleeStrike(e, e.dmg, x, y);
        }
        if (e.state === 'strike' && e.t > BACK) e.toRecover(0.5);
      } else if (t === 'dicer') {
        // as many tumbles as it has thrown, each aimed afresh when it comes down
        const n = Math.floor(e.t / TUMBLE), f = e.t - n * TUMBLE;
        if (n >= thrown(e)) { e.toRecover(0.6); break; }
        if (n >= e.sub) {
          e.sub = n + 1;
          e.struck = false;
          if (n) e.atk = toP;
        }
        if (f < TUMBLE * 0.7) {
          const v = Math.min(TUMBLE_L, Math.max(6, d)) / (TUMBLE * 0.7);
          e.x += Math.cos(e.atk) * v * dt;
          e.y += Math.sin(e.atk) * v * dt;
        } else touch(9);
      } else if (e.t > (t === 'coiner' ? 0.9 : t === 'popper' && e.elite ? 0.8 : 0.3)) e.toRecover(0.6);
      break;
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses: 0 as they come, 1 once they have woken ----------------
const WIND: Record<Boss, number[]> = { chrome: [0.55, 0.6, 0.6, 0.6, 0.6], jackpot: [0.6, 0.6, 0.6, 0.6, 0.6] };
/** (come back in the last stage, it starts out awake) */
const ph = (e: Enemy) => (e.phase || e.risen ? 1 : 0);

/** how far the next blow is wound up, 0..1 */
export function pinWind(e: Enemy) {
  if (e.state === 'windup') return clamp(e.t / (e.boss ? WIND[e.type as Boss][e.pattern] ?? 0.6 : foeWind(e)), 0, 1);
  return 0;
}

export function pinUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (!e.boss) return foeUpdate(e, run, dt, d, toP);
  const t = e.type as Boss, q = ph(e);
  if (e.poise <= 0) e.poise = poiseOf(q);
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      const mv = d > 82 ? 1 : d < 52 ? -0.6 : 0, strafe = Math.sin(e.bob * 0.16) * 0.6, sp = e.spec.spd * (q ? 1.3 : 1);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * strafe) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * strafe) * sp * dt;
      if (e.cd > 0) break;
      e.startWindup(e.pickPattern(t === 'chrome' ? [0, 0, 1, 2, 3, 4] : [0, 1, 2, 3, 4]), toP, run);
      break;
    }
    case 'windup':
      e.face = toP;
      e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 8);
      if (e.t < WIND[t][e.pattern]) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.guardCd = 0;
      e.struck = true;
      break;
    case 'strike':
      e.face = toP;
      if (t === 'chrome') chromeStrike(e, run, dt, d, toP, q);
      else jackpotStrike(e, run, dt, d, toP, q);
      break;
    case 'recover':
      e.z = Math.max(0, e.z - dt * 90);
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = q ? 0.5 : 0.8;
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
/** keep this far from the cube */
function hold(e: Enemy, d: number, toP: number, R: number, dt: number) {
  if (Math.abs(d - R) < 8) return;
  const s = Math.sign(d - R) * 90 * dt;
  e.x += Math.cos(toP) * s;
  e.y += Math.sin(toP) * s;
}

function chromeStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const p = run.player, x = Math.round(p.x), y = Math.round(p.y);
  const set = (z: Omit<Zone, 't' | 'hit' | 'cd'>) => { e.sub++; run.zone(z); };
  switch (e.pattern) {
    case 0: {
      // a ball is served; bat it back as often as it comes
      const T = [6.5, 7.5][q];
      if (!e.sub) set({ k: RALLY, x: Math.round(e.x), y: Math.round(e.y), a: toP, n: 3 + q, v: [118, 134][q], w: 0.45, d: T, dmg: e.dmg * 0.8, c: CHERRY });
      hold(e, d, toP, 92, dt);
      if (e.t > T + 0.5 || ended(e, run, RALLY)) e.toRecover(0.9);
      return;
    }
    case 1: {
      const T = [2.35, 2.0][q], n = [2, 3][q];
      if (e.sub < n && e.t >= e.sub * (T + 0.45)) set({ k: LAUNCH, x, y, a: rand(0, TAU), n: 0, v: [74, 88][q], w: T - 0.35, d: 0.35, dmg: e.dmg * 0.9, c: CHERRY });
      hold(e, d, toP, 95, dt);
      if (e.t > n * (T + 0.45)) e.toRecover(0.6);
      return;
    }
    case 2: {
      const T = [1.25, 1.4][q], n = [4, 5][q];
      if (!e.sub) set({ k: BAND, x, y, a: rand(0, TAU), n: q, v: T, w: 0, d: T * n, dmg: e.dmg * 0.8, c: CHERRY });
      hold(e, d, toP, 104, dt);
      if (e.t > T * n + 0.2) e.toRecover(0.6);
      return;
    }
    case 3: {
      const T = [6, 7][q];
      if (!e.sub) set({ k: CRASH, x, y, a: rand(0, TAU), n: [2, 4][q], v: [150, 158][q], w: 0.7, d: T, dmg: e.dmg * 0.75, c: 0x9ad8ff });
      hold(e, d, toP, 104, dt);
      if (e.t > T + 0.8 || ended(e, run, CRASH)) e.toRecover(0.7);
      return;
    }
    default: {
      const n = [5, 7][q], v = [84, 96][q], T = 236 / v + (n - 1) * [1.2, 1.02][q];
      if (!e.sub) {
        e.tx = x;
        e.ty = y;
        set({ k: POLAR, x, y, a: 0, n, v, w: 0.8, d: T, dmg: e.dmg * 0.85, c: GILT });
      }
      stand(e, e.tx, e.ty - 70, dt);
      if (e.t > T + 0.9) e.toRecover(0.6);
    }
  }
}

function jackpotStrike(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const p = run.player, x = Math.round(p.x), y = Math.round(p.y);
  const set = (z: Omit<Zone, 't' | 'hit' | 'cd'>) => { e.sub++; e.tx = z.x; e.ty = z.y; run.zone(z); };
  /** a game of chance, played `n` times over, each at the table where its prey then stands */
  const table = (k: number, n: number, T: number, over: number, deal: () => Partial<Zone>, aside = 0) => {
    if (e.sub < n && e.t >= e.sub * (T + 0.5)) set({ k, x, y, a: 0, n: 0, v: 0, w: T, d: 0.05, dmg: e.dmg, c: CHERRY, ...deal() });
    stand(e, e.tx + (e.x < e.tx ? -aside : aside), e.ty - over, dt);
    if (e.t > n * (T + 0.5)) e.toRecover(0.8);
  };
  switch (e.pattern) {
    case 0: return table(SLOT, 1 + q, [2.9, 2.6][q], 58, () => ({}));
    case 1: {
      const moves = [4, 6][q];
      return table(CUPS, 1, 1.9 + moves * [0.5, 0.44][q], 76, () => ({ n: 3 + q, v: moves }));
    }
    case 2: return table(WHEEL, 1 + q, [3.4, 3][q], 0, () => ({ a: rand(0, TAU), v: rand(10, 16) * (Math.random() < 0.5 ? 1 : -1) }), 122);
    case 3: {
      const n = [6, 8][q], v = [1.1, 0.95][q], T = ropeTime(n, v);
      if (!e.sub) set({ k: ROPE, x, y, a: 0, n, v, w: 0.9, d: T, dmg: e.dmg * 0.55, c: CHERRY });
      hold(e, d, toP, 106, dt);
      if (e.t > T + 1) e.toRecover(0.8);
      return;
    }
    default: {
      // it sits down on one end of a plank: keep the other in balance
      const v = [1.3, 1.1][q], T = v * [5, 7][q], w = 0.9;
      if (!e.sub) set({ k: SEESAW, x, y, a: e.homeX = e.x < x ? Math.PI : 0, n: 0, v, w, d: T, dmg: e.dmg * 0.8, c: CHERRY });
      const z = { x: e.tx, y: e.ty, a: e.homeX, v, t: e.t, w } as Zone, X = e.tx + weightAt(z);
      e.z = 10 + HOPPING(z, e.t - w) * 12;
      stand(e, X, e.ty + 1, dt, 400);
      if (e.t > T + w + 0.1) e.toRecover(0.8);
      return;
    }
  }
}

// ---------------- warnings on the floor (from what co-op sends: place, state, time, headings, pattern, sub, tx, ty) ----------------
export function pinFloor(g: Gfx, e: Enemy, time: number) {
  if (e.state !== 'windup') return;
  const k = pinWind(e), blink = Math.sin(time * 34) > 0, ca = Math.cos(e.atk), sa = Math.sin(e.atk), hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
  if (e.boss) {
    // lamps light up round it, one after another
    const c = e.type === 'chrome' ? CHERRY : GILT, R = e.r + 14, n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n - TAU / 4, on = i < k * n;
      g.quad(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, TAU / 8, -2.5, -2.5, 5, 5, on ? (blink ? 0xffffff : c) : 0x2a1830);
    }
    return;
  }
  if (e.type === 'marble') {
    const at = (t: number, o: number) => { const [x, y] = rollAt(e, e.x, e.y, t), a = e.atk + BEND * (Math.sin(e.face) > 0 ? 1 : -1) * t; return [x - Math.sin(a) * o, y + Math.cos(a) * o]; }, n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * ROLL_T, b = ((i + 1) / n) * ROLL_T, p = [at(a, 6), at(b, 6), at(b, -6), at(a, -6)];
      g.poly(p.flat(), 0xff3040, 0.1 + k * 0.18, true);
      g.line(p[0][0], p[0][1], p[1][0], p[1][1], hot, 0.85);
      g.line(p[3][0], p[3][1], p[2][0], p[2][1], hot, 0.85);
    }
  } else if (e.type === 'spring') {
    const L = REACH + 8;
    g.quad(e.x, e.y, e.atk, 0, -8, L, 16, 0xff3040, 0.1 + k * 0.18, 1, true);
    for (const o of [-8, 8]) g.line(e.x - sa * o, e.y + ca * o, e.x + ca * L - sa * o, e.y + sa * L + ca * o, hot, 0.85);
    g.line(e.x + ca * L + sa * 8, e.y + sa * L - ca * 8, e.x + ca * L - sa * 8, e.y + sa * L + ca * 8, hot, 0.85);
  } else if (e.type === 'dicer') {
    // as many squares as it will come
    const L = Math.min(TUMBLE_L, 38);
    for (let i = 1; i <= thrown(e); i++) {
      const x = e.x + ca * L * i, y = e.y + sa * L * i;
      g.quad(x, y, 0, -9, -9, 18, 18, 0xff3040, 0.1 + k * 0.18, 1, true);
      for (const s of [-1, 1]) { g.rect(Math.round(x) - 9, Math.round(y) + s * 9, 19, 1, hot, 0.85); g.rect(Math.round(x) + s * 9, Math.round(y) - 9, 1, 19, hot, 0.85); }
    }
  }
}

// ---------------- seen and heard ----------------
const WAKE: Record<Boss, [string, string, string]> = {
  chrome: ['멀티볼이 시작됩니다', '모든 범퍼에 불이 들어옵니다', '#ffc0cc'],
  jackpot: ['판돈이 두 배가 됩니다', '이제 컵도 하나 더 늘어납니다', '#ffe490'],
};
/** what each game asks of you, said the first time it comes */
const ASK: Record<Boss, string[]> = {
  chrome: ['공을 계속 받아치세요', '초록 칸에 착지하세요', '당겨지는 줄을 피하세요', '공끼리 부딪치게 하세요', '벽과 같은 색이 되세요'],
  jackpot: ['두 번 나온 그림에 서세요', '동전이 든 컵을 따라가세요', '공이 멈출 칸에 서세요', '네모가 닫힐 때 베세요', '반대쪽에서 균형을 맞추세요'],
};
const told = new WeakMap<Enemy, Set<number>>();

/** called every step for every foe of this stage, on every screen */
export function pinShow(run: Run, e: Enemy) {
  watch(e, (q, fresh, at) => (e.boss ? bossShow(run, e, q, fresh, at) : foeShow(run, e, at)));
}

function foeShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = TINT[t], ca = Math.cos(e.atk), sa = Math.sin(e.atk);
  if (e.state === 'windup' && t === 'dicer' && at(0)) return sfx.cue('foe_dice', 0.8, 1.2);
  if (e.state !== 'strike') return;
  if (t === 'marble') {
    if (at(0)) sfx.cue('foe_marble');
    if (Math.random() < 0.8) fx.spawn(PK.Spark, e.x - ca * e.r + rand(-2, 2), e.y - sa * e.r + rand(-2, 2), 0, 0, rand(0.15, 0.3), Math.random() < 0.5 ? 0xffffff : c, { s: 2 });
  } else if (t === 'spring') {
    if (at(0)) sfx.cue('foe_spring');
    if (at(OUT)) fx.sparks(e.x + ca * REACH, e.y + sa * REACH, e.atk, 0.8, 7, 140, c, 0xffffff, 0.25);
  } else if (t === 'dicer') {
    for (let i = 0; i < thrown(e); i++) if (at((i + 0.7) * TUMBLE)) {
      sfx.cue('foe_dice', 1, 0.95 + i * 0.1);
      fx.dust(e.x, e.y + 5, 5);
      fx.ring(e.x, e.y, 6, 18, 0.18, c, 2);
    }
  } else if (at(0)) fx.light(e.x, e.y, 44, c, 0.8, 0.18);
}

function bossShow(run: Run, e: Enemy, q: Seen, fresh: boolean, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Boss, hue = t === 'chrome' ? CHERRY : GILT, sub = Math.floor(e.sub), more = e.state === 'strike' && sub > q.sub;
  if (kingly(run, e, q, fresh, at, hue, LIGHTS, WAKE[t])) return;
  if (e.state === 'windup') {
    if (!at(0)) return;
    sfx.cue(`warn_${t}`, 0.9, 1 + e.pattern * 0.05);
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
  sfx.cue(`shot_${t}`, 0.9, 1 + (sub % 4) * 0.06);
}
