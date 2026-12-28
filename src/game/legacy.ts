// World Legacy, stage 1: the open country. What its foes do, their warnings on the floor, and what each screen shows and
// plays for them; and when the blows of the goblin chief and the hero fall. The two bosses fight by the rules of heavens.ts
// (nothing pushes them about, and they only stand open once a string of blows is over). brawls.ts holds the blows,
// folkArt.ts how everybody looks and moves.
import type { Gfx } from '../engine/gfx';
import { angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { ahead, close, flip, glide, string } from './blows';
import { ALLY, BASH, BOLT, BOLT_T, CHOP, HANG, LEG, LOOP, LOW, RICO, SLASH, SOD, SOD_STEP, STABS, TOSS } from './brawls';
import { standBack } from './heavens';
import type { Run } from './run';
import { isWoods, woodsFloor, woodsShow, woodsUpdate, woodsWind } from './woods';
import { fortsFloor, fortsShow, fortsUpdate, fortsWind, isForts } from './forts';
import { isRuins, ruinsFloor, ruinsShow, ruinsUpdate, ruinsWind } from './ruins';
import { isWards, wardsFloor, wardsShow, wardsUpdate, wardsWind } from './wards';
import { isReactors, reactorsFloor, reactorsShow, reactorsUpdate, reactorsWind } from './reactors';
import { isTunnels, tunnelsFloor, tunnelsShow, tunnelsUpdate, tunnelsWind } from './tunnels';
import { isKeep, keepFloor, keepShow, keepUpdate, keepWind } from './keep';

type Foe = 'slime' | 'goblin' | 'slinger' | 'boar' | 'rider' | 'orc';
const FOES: EType[] = ['slime', 'goblin', 'slinger', 'boar', 'rider', 'orc'];
export const isFolk = (t: EType) => FOES.includes(t) || isWoods(t) || isForts(t) || isKeep(t) || isRuins(t) || isTunnels(t) || isWards(t) || isReactors(t);
export const FOLK: Record<Foe, number> = { slime: 0x5ac8ff, goblin: 0xa8d84a, slinger: 0xc0dc58, boar: 0xb06a44, rider: 0x8a94b0, orc: 0x5aa05c };

const REST: Record<Foe, [number, number]> = { slime: [0.7, 1.4], goblin: [0.8, 1.4], slinger: [1.6, 2.4], boar: [1.6, 2.5], rider: [1.6, 2.4], orc: [1.3, 2] };
const KEEP: Record<Foe, number> = { slime: 34, goblin: 20, slinger: 112, boar: 78, rider: 92, orc: 30 };
export const folkWind = (e: Enemy) => isWoods(e.type) ? woodsWind(e) : isForts(e.type) ? fortsWind(e) : isKeep(e.type) ? keepWind(e) : isRuins(e.type) ? ruinsWind(e) : isTunnels(e.type) ? tunnelsWind(e) : isWards(e.type) ? wardsWind(e) : isReactors(e.type) ? reactorsWind(e) : e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

/** the slime's leap; the boar's run; the rider's ride past */
export const LEAP = 50, LEAP_T = 0.44, RUN = 250, RUN_T = 0.62, RIDE_T = 0.95;
/** when each blow lands after the wind-up, how far it reaches and how wide it goes */
export const BLOWS: Partial<Record<EType, { at: number[]; R: number; half: number; end: number }>> = {
  goblin: { at: [0.07, 0.31], R: 27, half: 1.05, end: 0.44 },
  orc: { at: [0.1, 0.72], R: 44, half: 0.85, end: 0.95 },
};
/** the rider goes round his prey: from where he is, wide past one side, and out behind it */
export const rideAt = (e: Enemy, x: number, y: number, f: number): [number, number] => {
  const s = e.id & 1 ? 1 : -1, c = Math.cos(e.atk), v = Math.sin(e.atk), L = 172, u = L * f, w = Math.sin(f * Math.PI) * 26 * s;
  return [x + c * u - v * w, y + v * u + c * w];
};

export function folkUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (isWoods(e.type)) return woodsUpdate(e, run, dt, d, toP);
  if (isForts(e.type)) return fortsUpdate(e, run, dt, d, toP);
  if (isKeep(e.type)) return keepUpdate(e, run, dt, d, toP);
  if (isRuins(e.type)) return ruinsUpdate(e, run, dt, d, toP);
  if (isTunnels(e.type)) return tunnelsUpdate(e, run, dt, d, toP);
  if (isWards(e.type)) return wardsUpdate(e, run, dt, d, toP);
  if (isReactors(e.type)) return reactorsUpdate(e, run, dt, d, toP);
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t], hits = BLOWS[t];
  const touch = (R: number) => {
    if (e.struck || Math.hypot(p.x - e.x, p.y - e.y) > e.r + R) return;
    e.struck = true;
    run.meleeStrike(e, e.dmg, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, t !== 'slime' && t !== 'goblin')) break;
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.8 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'slinger' ? 0.7 : 0.4);
      // a slime only gets anywhere while it is off the ground
      const beat = t === 'slime' ? 1.9 * Math.max(0, Math.sin(e.bob * 0.62 + e.id)) : 1;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * beat * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * beat * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      break;
    }
    case 'windup':
      if (e.t < folkWind(e) * (t === 'goblin' || t === 'orc' ? 0.75 : 0.62)) { e.atk = toP; e.face = toP; }
      if (e.t < folkWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      e.homeX = e.x;
      e.homeY = e.y;
      if (t === 'slinger') for (const o of e.elite ? [0, -0.22, 0.22] : [0]) run.enemyShot(e.x + Math.cos(e.atk + o) * 9, e.y + Math.sin(e.atk + o) * 9 - 4, Math.cos(e.atk + o) * 165, Math.sin(e.atk + o) * 165, e.dmg * (o ? 0.6 : 1), 3, 0xe8dcc0);
      break;
    case 'strike':
      if (hits) {
        // on the front foot from one blow into the next, and turned after its prey between them
        const i = Math.floor(e.sub);
        if (i > 0 && i < hits.at.length && e.t < hits.at[i] - 0.14) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 9); e.face = e.atk; }
        const step = hits.at.some((T) => e.t > T - 0.12 && e.t < T + 0.04) ? (t === 'orc' ? 74 : 105) : 0;
        e.x += Math.cos(e.atk) * step * dt;
        e.y += Math.sin(e.atk) * step * dt;
        if (i < hits.at.length && e.t >= hits.at[i]) {
          e.sub = i + 1;
          if (d < hits.R + 5 && Math.abs(angDiff(e.atk, toP)) < hits.half + 0.15) run.meleeStrike(e, e.dmg * (t === 'goblin' ? 0.7 : 1), e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
        }
        if (e.state === 'strike' && e.t > hits.end) e.toRecover(t === 'orc' ? 0.8 : 0.45);
      } else if (t === 'slime') {
        const f = clamp(e.t / LEAP_T, 0, 1);
        e.x += (Math.cos(e.atk) * LEAP * dt) / LEAP_T;
        e.y += (Math.sin(e.atk) * LEAP * dt) / LEAP_T;
        e.z = Math.sin(f * Math.PI) * 16;
        if (f > 0.62) touch(7);
        if (f >= 1) { e.z = 0; if (e.state === 'strike') e.toRecover(0.5); }
      } else if (t === 'boar') {
        const v = RUN * ease.inCubic(clamp(1.35 - e.t / RUN_T * 0.6, 0, 1));
        e.x += Math.cos(e.atk) * v * dt;
        e.y += Math.sin(e.atk) * v * dt;
        touch(7);
        if (e.state === 'strike' && e.t > RUN_T) e.toRecover(0.8);
      } else if (t === 'rider') {
        const f = clamp(e.t / RIDE_T, 0, 1), [x, y] = rideAt(e, e.homeX, e.homeY, f);
        if (x !== e.x || y !== e.y) e.face = Math.atan2(y - e.y, x - e.x);
        e.x = x;
        e.y = y;
        touch(13);
        if (e.state === 'strike' && f >= 1) e.toRecover(0.5);
      } else if (e.t > 0.3) e.toRecover(0.6);
      break;
    case 'recover':
      e.z = 0;
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
  if (e.state === 'stun') e.z = 0;
}

// ---------------- the bosses' blows: q is 0 as they come, 1 once they have woken ----------------
const PALE = 0xb8e84a, LIGHT = 0xffd860;
/** when each blow of a string is announced, and when the string is over */
export const CHOPS = { at: [[0, 1.15, 2.3], [0, 0.95, 2.45, 3.3, 4.15]], end: [4.4, 6.1] };
export const LADS = { at: [[0, 1.75, 3.5], [0, 0.55, 2.2, 2.75, 4.6]], end: [5.3, 6.6] };
export const LOWS = { at: [[0, 0.85, 2.3, 3.15], [0, 0.72, 1.95, 2.6, 3.95, 4.67]], end: [4.9, 6.5] };
export const LOOPS = { at: [[0, 2.35], [0, 1.95, 3.9]], end: [4.8, 6.1] };
export const SODS = { at: [[0, 1.55, 3.1], [0, 1.2, 2.4, 3.6]], end: [5.3, 5.7] };
export function grabStrike(e: Enemy, run: Run, q: number, dt: number) {
  const x = Math.round(e.x), y = Math.round(e.y), dmg = e.dmg;
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  const chop = (lead: number, w: number, rip: boolean) => run.zone({ k: CHOP, ...close(e, run, lead, 58, 105), n: rip ? 1 : 0, v: 84, w, d: rip ? 1 : 0.35, dmg: dmg * (rip ? 0.78 : 0.62), c: PALE });
  switch (e.pattern) {
    // he splits his prey like firewood; when the blade sticks, half the field comes out with it
    case 0: {
      const rips = [[2], [1, 4]][q], w = [0.66, 0.54][q];
      return string(e, q, CHOPS.at[q], CHOPS.end[q], (i) => chop(i & 1 ? 0.12 : w, w, rips.includes(i)));
    }
    // whoever stands next to him goes first
    case 1: {
      const n = LADS.at[q].length;
      return string(e, q, LADS.at[q], LADS.end[q], (i) => {
        if (q && i === n - 1) return chop(0.3, 0.7, true);
        const o = ahead(e, run, i & 1 ? 0.2 : 0.75, 260);
        run.zone({ k: TOSS, x: o.x, y: o.y, a: o.a, n: x, v: y, w: [0.95, 0.85][q], d: 1.6, dmg: dmg * 0.62, c: PALE });
      });
    }
    // round at the ankles, then down on the head
    case 2: {
      const w = [0.78, 0.66][q];
      return string(e, q, LOWS.at[q], LOWS.end[q], (i) => {
        if (i & 1) return chop(0.35, 0.56, i === LOWS.at[q].length - 1);
        run.zone({ k: LOW, ...close(e, run, 0.6, 46, 110), n: flip(i >> 1), v: 88, w, d: 0.4, dmg: dmg * 0.6, c: 0xc88aff });
      });
    }
    // the cleaver goes by, and comes back for the neck
    case 3: return string(e, q, LOOPS.at[q], LOOPS.end[q], (i) => {
      const o = ahead(e, run, i & 1 ? 0.5 : 1.3, 190);
      run.zone({ k: LOOP, x, y, a: o.a, n: flip(i + e.id), v: Math.max(70, o.d), w: [0.8, 0.66][q], d: [1.35, 1.15][q], dmg: dmg * 0.7, c: PALE });
    });
    // he gets the blade under the turf, and turns the meadow over on whoever stands there
    default: return string(e, q, SODS.at[q], SODS.end[q], (i) => {
      run.zone({ k: SOD, x, y, a: ahead(e, run, i & 1 ? 0.4 : 1.15, 999).a, n: 5, v: 35, w: [0.8, 0.66][q], d: 5 * SOD_STEP + 0.4, dmg: dmg * 0.7, c: PALE });
    });
  }
}

export const RICOS = { at: [[0], [0, 5.35]], end: [4.4, 6.8] };
export const FLURRY = { at: [[0, 1.45, 2.95], [0, 1.2, 2.45, 3.6, 4.5]], end: [4.4, 6] };
/** the shield first, then the sword as he turns */
export const TURNS = { at: [[0, 1.02, 2.35, 3.37], [0, 0.9, 1.5, 2.6, 3.5, 4.1]], end: [4.7, 5.4] };
export const PARTY = { at: [[0, 1.05, 2.1, 3.2], [0, 0.8, 1.6, 2.4, 3.2, 4.2]], end: [4.8, 5.8] };
export const BOLTS = { at: [[0, 1.15, 2.4], [0, 0.85, 1.75, 2.85, 3.85]], end: [4.2, 5.6] };
const BASH_T = 0.16;
export function heroStrike(e: Enemy, run: Run, q: number, dt: number) {
  const x = Math.round(e.x), y = Math.round(e.y), dmg = e.dmg;
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  const thrust = (lead: number, w: number) => run.zone({ k: STABS, x, y, a: ahead(e, run, lead, 999).a, n: 1, v: 168, w, d: 0.4, dmg: dmg * 0.78, c: LIGHT });
  switch (e.pattern) {
    // the shield comes back for its prey as often as it can
    case 0: {
      const n = [4, 6][q];
      return string(e, q, RICOS.at[q], RICOS.end[q], (i) => {
        if (i) return thrust(0.7, 0.8);
        run.zone({ k: RICO, x, y, a: ahead(e, run, 0.2, 999).a, n, v: 0, w: 0.8, d: (n + 1) * (LEG + HANG) + 0.1, dmg: dmg * 0.55, c: LIGHT });
      });
    }
    // too quick to count, and one that goes right through
    case 1: {
      const deep = [[2], [2, 4]][q], w = [0.66, 0.54][q];
      return string(e, q, FLURRY.at[q], FLURRY.end[q], (i) => (deep.includes(i) ? thrust(i & 1 ? 0.2 : 0.7, 0.75) : run.zone({ k: STABS, ...close(e, run, w + 0.3, 52, 120), n: flip(i) * [7, 9][q], v: 92, w, d: 1.05, dmg: dmg * 0.55, c: LIGHT })));
    }
    // behind his shield; whoever slips past it meets the sword as he turns round
    case 2: {
      const step = [2, 3][q], w = [0.76, 0.62][q], i = e.sub - 1, T = i >= 0 && i % step === 0 ? e.t - TURNS.at[q][i] - w : -1;
      if (T >= 0 && T < BASH_T) { e.x += Math.cos(e.atk) * (58 / BASH_T) * dt; e.y += Math.sin(e.atk) * (58 / BASH_T) * dt; }
      return string(e, q, TURNS.at[q], TURNS.end[q], (j) => {
        const o = close(e, run, j % step ? 0.4 : w, j % step ? 44 : 58, j % step ? 60 : 110);
        if (j % step === 0) { e.atk = o.a; run.zone({ k: BASH, ...o, n: 0, v: 0, w, d: 0.3, dmg: dmg * 0.5, c: 0xc88aff }); }
        else run.zone({ k: SLASH, ...o, n: flip(j), v: 80, w: 0.5, d: 0.3, dmg: dmg * 0.62, c: LIGHT });
      });
    }
    // nobody ever slew a monster alone
    case 3: {
      const who = [[0, 2, 1, 9], [0, 2, 0, 1, 2, 9]][q], w = [0.9, 0.76][q];
      return string(e, q, PARTY.at[q], PARTY.end[q], (i) => {
        if (who[i] === 9) return thrust(0.75, 0.85);
        const o = ahead(e, run, w + [0.1, 0.12, 0][who[i]], 999), a = o.a + Math.PI / 2 * flip(i) + rand(-0.5, 0.5);
        run.zone({ k: ALLY, x: o.x, y: o.y, a, n: who[i], v: [118, 96, 92][who[i]], w, d: 0.62, dmg: dmg * [0.55, 0.62, 0.62][who[i]], c: who[i] === 1 ? 0xc88aff : LIGHT });
      });
    }
    // sword in the ground, and the storm runs along it
    default: return string(e, q, BOLTS.at[q], BOLTS.end[q], (i) => {
      const o = ahead(e, run, [0.9, 0.25, 0.7][i % 3], 999), three = i === BOLTS.at[q].length - 1 || i === q * 2 - 1;
      for (const f of three ? [-0.36, 0, 0.36] : [0]) run.zone({ k: BOLT, x, y, a: o.a + f, n: 9, v: 21, w: [0.72, 0.6][q], d: 9 * BOLT_T + 0.3, dmg: dmg * 0.6, c: LIGHT });
    });
  }
}

// ---------------- warnings on the floor ----------------
export function folkFloor(g: Gfx, e: Enemy, time: number) {
  if (isWoods(e.type)) return woodsFloor(g, e, time);
  if (isForts(e.type)) return fortsFloor(g, e, time);
  if (isKeep(e.type)) return keepFloor(g, e, time);
  if (isRuins(e.type)) return ruinsFloor(g, e, time);
  if (isTunnels(e.type)) return tunnelsFloor(g, e, time);
  if (isWards(e.type)) return wardsFloor(g, e, time);
  if (isReactors(e.type)) return reactorsFloor(g, e, time);
  const blink = Math.sin(time * 34) > 0, c = Math.cos(e.atk), s = Math.sin(e.atk);
  const fan = (R: number, half: number, k: number) => {
    const hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
    g.arc(e.x, e.y, R / 2 + 4, R - 8, e.atk - half, e.atk + half, 0xff3040, 0.12 + k * 0.2);
    g.arc(e.x, e.y, R, 1.4, e.atk - half, e.atk + half, hot, 0.85);
  };
  if (e.boss) return;
  const h = BLOWS[e.type];
  if (h && e.state === 'strike' && e.sub >= 1 && e.sub < h.at.length) return fan(h.R, h.half, clamp((e.t - h.at[0]) / (h.at[1] - h.at[0]), 0, 1));
  if (e.state !== 'windup') return;
  const k = clamp(e.t / folkWind(e), 0, 1), hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
  if (h) return fan(h.R, h.half, k);
  if (e.type === 'slime') { g.ellipse(e.x + c * LEAP, e.y + s * LEAP, 13, 11, 0xff3040, 0.14 + k * 0.2, true); g.ring(e.x + c * LEAP, e.y + s * LEAP, 13, 1, hot, 0.85, 0.86); }
  else if (e.type === 'boar') {
    const L = 118;
    g.quad(e.x, e.y, e.atk, 0, -8, L, 16, 0xff3040, 0.12 + k * 0.2, 1, true);
    for (const o of [-8, 8]) g.line(e.x - s * o, e.y + c * o, e.x + c * L - s * o, e.y + s * L + c * o, hot, 0.8);
  } else if (e.type === 'slinger') g.line(e.x + c * 12, e.y + s * 12, e.x + c * (40 + k * 60), e.y + s * (40 + k * 60), hot, 0.5);
  else if (e.type === 'rider') {
    const n = 18;
    for (let i = 0; i < n; i++) {
      const [ax, ay] = rideAt(e, e.x, e.y, i / n), [bx, by] = rideAt(e, e.x, e.y, (i + 1) / n);
      g.beam(ax, ay, bx, by, 17, 0xff3040, 0.1 + k * 0.14);
      if (i & 1) g.line(ax, ay, bx, by, hot, 0.85);
    }
  }
}

// ---------------- seen and heard ----------------
export function folkShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  if (isWoods(e.type)) return woodsShow(run, e, at);
  if (isForts(e.type)) return fortsShow(run, e, at);
  if (isKeep(e.type)) return keepShow(run, e, at);
  if (isRuins(e.type)) return ruinsShow(run, e, at);
  if (isTunnels(e.type)) return tunnelsShow(run, e, at);
  if (isWards(e.type)) return wardsShow(run, e, at);
  if (isReactors(e.type)) return reactorsShow(run, e, at);
  const fx = run.fx, t = e.type as Foe, c = FOLK[t], h = BLOWS[t];
  if (e.state === 'windup' && at(0) && t !== 'slime') return sfx.cue(`foe_${t}`, 0.75);
  if (e.state === 'chase' && t === 'rider' && Math.random() < 0.12) fx.dust(e.x, e.y + 6, 1);
  if (e.state === 'recover' && t === 'slime' && at(0)) { fx.ring(e.x, e.y + 3, 4, 16, 0.22, c, 2, 0.6); for (let i = 0; i < 6; i++) fx.spawn(PK.Chunk, e.x, e.y + 2, rand(-60, 60), rand(-50, -10), 0.4, i & 1 ? 0xb8ecff : c, { s: 1 }); }
  if (e.state !== 'strike') return;
  if (h) for (let i = 0; i < h.at.length; i++) if (at(h.at[i])) {
    sfx.cue(t === 'orc' ? 'lg_heavy' : 'lg_slash', 0.8, 0.95 + i * 0.1);
    if (t === 'orc') { const x = e.x + Math.cos(e.atk) * 26, y = e.y + Math.sin(e.atk) * 26; fx.dust(x, y, 8); fx.ring(x, y, 4, 22, 0.2, 0xffe0b0, 2, 0.7); run.shake(3); }
  }
  if (t === 'slime' && at(0)) sfx.cue('foe_slime', 0.8);
  if (t === 'slinger' && at(0)) { sfx.cue('lg_sling', 0.8); fx.light(e.x, e.y, 26, c, 0.6, 0.12); }
  if ((t === 'boar' || t === 'rider') && Math.random() < 0.7) fx.dust(e.x - Math.cos(e.atk) * e.r, e.y - Math.sin(e.atk) * e.r + 4, 1, e.atk + Math.PI, 0.6);
  if (t === 'rider' && at(RIDE_T * 0.42)) sfx.cue('lg_slash', 0.8, 1.15);
}
