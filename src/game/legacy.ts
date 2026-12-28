// World Legacy, stage 1: the open country. What its foes do, their warnings on the floor, and what each screen shows and
// plays for them; and which games the goblin chief and the hero play. The two bosses fight by the rules of heavens.ts
// (nothing pushes them about, and they only stand open once their games are over). quests.ts holds the games, folkArt.ts
// how everybody looks and moves.
import type { Gfx } from '../engine/gfx';
import { angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { play, standBack } from './heavens';
import { BACKFIRE, BANNER, COMMAND, ESCORT, MOLE, POTION, POTS, QUEST, SNARE, TIMBER, TRAP_R, heroAt, trapAt } from './quests';
import type { Run } from './run';
import { isWoods, woodsFloor, woodsShow, woodsUpdate, woodsWind } from './woods';
import { fortsFloor, fortsShow, fortsUpdate, fortsWind, isForts } from './forts';
import { isRuins, ruinsFloor, ruinsShow, ruinsUpdate, ruinsWind } from './ruins';
import { isKeep, keepFloor, keepShow, keepUpdate, keepWind } from './keep';

type Foe = 'slime' | 'goblin' | 'slinger' | 'boar' | 'rider' | 'orc';
const FOES: EType[] = ['slime', 'goblin', 'slinger', 'boar', 'rider', 'orc'];
export const isFolk = (t: EType) => FOES.includes(t) || isWoods(t) || isForts(t) || isKeep(t) || isRuins(t);
export const FOLK: Record<Foe, number> = { slime: 0x5ac8ff, goblin: 0xa8d84a, slinger: 0xc0dc58, boar: 0xb06a44, rider: 0x8a94b0, orc: 0x5aa05c };

const REST: Record<Foe, [number, number]> = { slime: [0.7, 1.4], goblin: [0.8, 1.4], slinger: [1.6, 2.4], boar: [1.6, 2.5], rider: [1.6, 2.4], orc: [1.3, 2] };
const KEEP: Record<Foe, number> = { slime: 34, goblin: 20, slinger: 112, boar: 78, rider: 92, orc: 30 };
export const folkWind = (e: Enemy) => isWoods(e.type) ? woodsWind(e) : isForts(e.type) ? fortsWind(e) : isKeep(e.type) ? keepWind(e) : isRuins(e.type) ? ruinsWind(e) : e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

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

// ---------------- the bosses' games: q is 0 as they come, 1 once they have woken ----------------
/** the chief's swing: guardCd counts down from SWING, the blow falls at HIT; above CAUGHT he sits in a trap */
export const SWING = 0.95, HIT = 0.38, CAUGHT = 2, REACH = 46;
export const TRAPS = [4, 5];
export function grabStrike(e: Enemy, run: Run, q: number, dt: number) {
  const fresh = !e.sub;
  if (fresh) { e.homeX = Math.round(e.x); e.homeY = Math.round(e.y); e.ty = 0; e.guardCd = 0; e.struck = true; }
  switch (e.pattern) {
    // down one hole and up the next
    case 0: { const n = [5, 7][q], v = [1.75, 1.42][q]; return play(e, run, q, { k: MOLE, a: q, n, v, w: 0.8, d: n * v + 0.05 }, 0.7); }
    // he comes after his prey, and looks nowhere else
    case 1: {
      const n = TRAPS[q], w = 0.8;
      play(e, run, q, { k: SNARE, n, w, d: [9.5, 10][q] }, 0.8);
      if (e.state !== 'strike' || e.t < w) return;
      const p = run.player, dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), won = bits(e.ty) >= [3, 4][q];
      if (e.guardCd > CAUGHT) { if (e.guardCd < CAUGHT + 0.06) { e.guardCd = 0; if (won) e.tx = Math.min(e.tx, e.t + 0.1); } return; }
      if (e.guardCd > 0) {
        if (e.guardCd > HIT + 0.12) e.atk += angDiff(e.atk, a) * Math.min(1, dt * 7);
        if (e.guardCd < HIT + 0.14 && e.guardCd > HIT - 0.04) { e.x += Math.cos(e.atk) * 130 * dt; e.y += Math.sin(e.atk) * 130 * dt; }
        if (!e.struck && e.guardCd <= HIT) { e.struck = true; if (d < REACH && Math.abs(angDiff(e.atk, a)) < 1.15) run.meleeStrike(e, e.dmg * 0.75, e.x + Math.cos(a) * e.r, e.y + Math.sin(a) * e.r); }
      } else {
        const v = [80, 90][q];
        e.atk = a;
        if (d > 24) { e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt; }
        if (d < REACH - 6) { e.guardCd = SWING; e.struck = false; }
      }
      const at = { x: e.homeX, y: e.homeY };
      for (let i = 0; i < n; i++) {
        const [x, y] = trapAt(at, i, n);
        if (e.ty & (1 << i) || Math.hypot(e.x - x, e.y - y) > TRAP_R + 3) continue;
        e.ty |= 1 << i;
        e.x = x;
        e.y = y;
        e.guardCd = CAUGHT + 1.15;
        break;
      }
      return;
    }
    // his flag, his javelins
    case 2: return play(e, run, q, { k: BANNER, n: q + 1, w: 0.9, d: [7.5, 9.5][q] }, 0.75);
    // the forest comes down on whoever stands under it
    case 3: { const n = [3, 4][q], v = [3.5, 3][q]; return play(e, run, q, { k: TIMBER, n, v, w: 0.7, d: n * v + 0.05 }, 0.8); }
    // the field burns; bare ground does not
    default: return play(e, run, q, { k: BACKFIRE, n: [5, 8][q], v: [0.52, 0.44][q], w: 1.2, d: [6.6, 7][q] }, 0.75);
  }
}
const bits = (n: number) => { let c = 0; for (n = Math.round(n); n; n &= n - 1) c++; return c; };

export const BOTTLES = [4, 6], ROUND = [2.3, 2.05];
export function heroStrike(e: Enemy, run: Run, q: number) {
  if (!e.sub) { e.homeX = Math.round(e.x); e.homeY = Math.round(e.y); }
  switch (e.pattern) {
    // everybody in turn
    case 0: { const n = [4, 6][q], v = [2.35, 1.85][q]; return play(e, run, q, { k: COMMAND, n, v, w: 0.9, d: n * v + 0.05 }, 0.85); }
    // a hero never goes without his potions
    case 1: {
      const n = BOTTLES[q], v = ROUND[q], w = 0.7;
      play(e, run, q, { k: POTION, n, v, w, d: n * v + 0.05 }, 0.85);
      if (e.state === 'strike' && e.t > w) [e.x, e.y] = heroAt({ x: e.homeX, y: e.homeY }, n, v, e.t - w);
      return;
    }
    // pots are there to be lifted
    case 2: return play(e, run, q, { k: POTS, n: [4, 5][q], v: [1.5, 1.15][q], w: 0.7, d: [9.5, 9.8][q] }, 0.8);
    // could you do something for me?
    case 3: { const n = [3, 4][q], v = [3.4, 2.9][q]; return play(e, run, q, { k: QUEST, n, v, w: 0.6, d: n * v + 0.05 }, 0.85); }
    // they follow whoever they saw first
    default: return play(e, run, q, { k: ESCORT, v: [0.95, 0.74][q], w: 1, d: [8.6, 9][q] }, 0.9);
  }
}

// ---------------- warnings on the floor ----------------
export function folkFloor(g: Gfx, e: Enemy, time: number) {
  if (isWoods(e.type)) return woodsFloor(g, e, time);
  if (isForts(e.type)) return fortsFloor(g, e, time);
  if (isKeep(e.type)) return keepFloor(g, e, time);
  if (isRuins(e.type)) return ruinsFloor(g, e, time);
  const blink = Math.sin(time * 34) > 0, c = Math.cos(e.atk), s = Math.sin(e.atk);
  const fan = (R: number, half: number, k: number) => {
    const hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
    g.arc(e.x, e.y, R / 2 + 4, R - 8, e.atk - half, e.atk + half, 0xff3040, 0.12 + k * 0.2);
    g.arc(e.x, e.y, R, 1.4, e.atk - half, e.atk + half, hot, 0.85);
  };
  if (e.boss) {
    if (e.type === 'grab' && e.state === 'strike' && e.pattern === 1 && e.guardCd > HIT && e.guardCd <= SWING) fan(REACH, 1.15, 1 - (e.guardCd - HIT) / (SWING - HIT));
    return;
  }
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
