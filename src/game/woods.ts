// World Legacy, stage 2: the goblin wood. What its foes do, their warnings on the floor, what each screen shows and plays
// for them, and when the blows of the great shaman and of the goblin king fall. They live by the same rules as the folk of the open
// country (legacy.ts hands them on to here); wilds.ts holds the blows of the two bosses, woodsArt.ts how everybody looks and moves.
import type { Gfx } from '../engine/gfx';
import { angDiff, clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { ahead, close, flip, glide, string } from './blows';
import { standBack } from './heavens';
import { BAT, BACK, BREW, CAPE, COIL, COIL_FROM, CROWS, FALL, HEX, PINS, POUND, PULL, PULL_D, SACK, SERPENT, SPORE, TOPPLE, TREE, TREE_D, WHIP } from './wilds';
import type { Run } from './run';

type Foe = 'pike' | 'thief' | 'barrel' | 'hexer' | 'shroom' | 'ent';
const FOES: EType[] = ['pike', 'thief', 'barrel', 'hexer', 'shroom', 'ent'];
export const isWoods = (t: EType) => FOES.includes(t);
export const WOODS: Record<Foe, number> = { pike: 0xb4e04a, thief: 0xc48aff, barrel: 0xe0a050, hexer: 0x7aff9a, shroom: 0xff7a6a, ent: 0xc8a060 };

const REST: Record<Foe, [number, number]> = { pike: [1, 1.7], thief: [1.5, 2.3], barrel: [1.7, 2.6], hexer: [1.8, 2.7], shroom: [1.1, 1.9], ent: [1.6, 2.4] };
const KEEP: Record<Foe, number> = { pike: 42, thief: 74, barrel: 86, hexer: 122, shroom: 24, ent: 44 };
export const woodsWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

/** the pike: when each thrust lands, how far and how wide it goes */
export const THRUSTS = [0.09, 0.5], PIKE_L = 60, PIKE_W = 6, PIKE_END = 0.72;
/** the thief: three quick runs from side to side, a breath before each. Where the runs begin, how long and how far they are */
export const DARTS = [0, 0.34, 0.68], DART_T = 0.17, DART_L = 52, THIEF_END = 0.95;
/** the barrel: out, a stop to turn round in, and back */
export const ROLL = 205, ROLL_T = 0.72, TURN_T = 0.42;
/** the mushroom's burst; the roots of the old tree, one after another */
export const PUFF_R = 33, ROOTS = [0.08, 0.24, 0.4], ROOT_AT = [28, 56, 84], ROOT_R = 16;
/** (it bends to one side and then to the other on its way in) */
export const dartOf = (e: Enemy, i: number) => (i > 1 ? 0 : ((e.id + i) & 1 ? 1 : -1) * 0.8);

export function woodsUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  const strike = (k = 1) => run.meleeStrike(e, e.dmg * k, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
  const touch = (R: number, k = 1) => { if (e.struck || Math.hypot(p.x - e.x, p.y - e.y) > e.r + R) return; e.struck = true; strike(k); };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, t !== 'shroom')) break;
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.8 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'thief' ? 1 : t === 'hexer' ? 0.6 : 0.35);
      const beat = t === 'shroom' ? 1.7 * Math.max(0, Math.sin(e.bob * 0.55 + e.id)) : 1;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * beat * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * beat * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      if (t === 'hexer') run.zone({ k: HEX, x: Math.round(p.x + p.vx * 0.3), y: Math.round(p.y + p.vy * 0.3), a: toP, n: e.elite ? 4 : 1, v: 0, w: woodsWind(e) + 0.1, d: 0.4, dmg: e.dmg, c: WOODS.hexer });
      break;
    }
    case 'windup':
      if (e.t < woodsWind(e) * 0.68) { e.atk = toP; e.face = toP; }
      if (e.t < woodsWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      if (t === 'thief') e.atk = toP + dartOf(e, 0);
      if (t === 'shroom') {
        if (d < PUFF_R + 5) strike();
        run.zone({ k: SPORE, x: Math.round(e.x), y: Math.round(e.y), a: 0, n: 0, v: 0, w: 0, d: e.elite ? 3 : 2.2, dmg: e.dmg * 0.4, c: WOODS.shroom });
      }
      break;
    case 'strike': {
      const i = Math.floor(e.sub);
      if (t === 'pike') {
        if (i === 1 && e.t < THRUSTS[1] - 0.17) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 11); e.face = e.atk; }
        const step = THRUSTS.some((T) => e.t > T - 0.1 && e.t < T + 0.05) ? 120 : 0;
        e.x += Math.cos(e.atk) * step * dt;
        e.y += Math.sin(e.atk) * step * dt;
        if (i < THRUSTS.length && e.t >= THRUSTS[i]) {
          e.sub = i + 1;
          const u = (p.x - e.x) * Math.cos(e.atk) + (p.y - e.y) * Math.sin(e.atk), v = Math.abs((p.y - e.y) * Math.cos(e.atk) - (p.x - e.x) * Math.sin(e.atk));
          if (u > -4 && u < PIKE_L + 4 && v < PIKE_W + 5) strike(0.72);
        }
        if (e.state === 'strike' && e.t > PIKE_END) e.toRecover(0.6);
      } else if (t === 'thief') {
        if (i + 1 < DARTS.length && e.t >= DARTS[i + 1] - 0.12) { e.sub = i + 1; e.struck = false; e.atk = toP + dartOf(e, i + 1); e.face = e.atk; }
        const u = e.t - DARTS[Math.floor(e.sub)];
        if (u >= 0 && u < DART_T) { const v = (DART_L / DART_T) * (e.sub > 1 ? 1.25 : 1); e.x += Math.cos(e.atk) * v * dt; e.y += Math.sin(e.atk) * v * dt; touch(6, e.sub > 1 ? 1 : 0.7); }
        if (e.state === 'strike' && e.t > THIEF_END) e.toRecover(0.6);
      } else if (t === 'barrel') {
        const back = e.t >= ROLL_T + TURN_T, u = back ? e.t - ROLL_T - TURN_T : e.t;
        if (e.sub < 1 && e.t > ROLL_T) { e.sub = 1; e.struck = false; }
        if (e.t > ROLL_T && e.t < ROLL_T + TURN_T * 0.6) { e.atk = toP; e.face = toP; }
        if (e.t < ROLL_T || back) {
          const f = clamp(u / ROLL_T, 0, 1), v = ROLL * 1.2 * (1 - f * f * f);
          e.x += Math.cos(e.atk) * v * dt;
          e.y += Math.sin(e.atk) * v * dt;
          touch(5);
        }
        if (e.state === 'strike' && back && u > ROLL_T) e.toRecover(1);
      } else if (t === 'ent') {
        if (i < ROOTS.length && e.t >= ROOTS[i]) {
          e.sub = i + 1;
          const [x, y] = rootAt(e, i);
          if (Math.hypot(p.x - x, p.y - y) < ROOT_R + 3) strike();
        }
        if (e.state === 'strike' && e.t > 0.75) e.toRecover(0.8);
      } else if (e.t > (t === 'shroom' ? 0.5 : 0.35)) e.toRecover(t === 'shroom' ? 0.7 : 0.6);
      break;
    }
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}
export const rootAt = (e: Enemy, i: number): [number, number] => [e.x + Math.cos(e.atk) * ROOT_AT[i], e.y + Math.sin(e.atk) * ROOT_AT[i]];

// ---------------- helpers of the games that are left (forts.ts, keep.ts): q is 0 as they come, 1 once they have woken ----------------
/** while a game is on he throws something now and then: guardCd (which runs down by itself) says when, and is set back to `gap` */
export const THROWS: Partial<Record<EType, number[][]>> = {
  durgan: [[0, 2.6], [2.4, 1.9], [], [0, 2.8], []],
  krom: [[2.4, 1.9], [2.4, 1.9], [], [], []],
  mortis: [[], [], [2.4, 1.9]],
  valzer: [[], [], [], [2.6, 2.2]],
};
export const throwGap = (e: Enemy) => THROWS[e.type]?.[e.pattern]?.[e.phase || e.risen ? 1 : 0] ?? 0;
function throws(e: Enemy, run: Run, lead: number, c: number) {
  const gap = throwGap(e), p = run.player;
  if (!gap || e.t < lead || e.t > e.tx - 0.9) return;
  if (e.guardCd > 0) return;
  e.guardCd = gap;
  e.sub++;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  run.enemyShot(e.x + Math.cos(a) * 20, e.y + Math.sin(a) * 18 - 4, Math.cos(a) * 165, Math.sin(a) * 165, e.dmg * 0.45, 4.5, c, undefined, true);
}
/** he leaves the ground to the game and goes to stand at its edge */
export function aside(e: Enemy, dx: number, dy: number, T: number) {
  const f = ease.inOutCubic(clamp(e.t / T, 0, 1));
  if (e.t > T + 0.1) return;
  e.x = e.homeX + dx * f;
  e.y = e.homeY + dy * f;
}
export const enter = (e: Enemy) => { if (e.sub) return; e.homeX = Math.round(e.x); e.homeY = Math.round(e.y); e.guardCd = throwGap(e) * 0.6; };
export const awake = (e: Enemy, run: Run, w: number, c: number) => { if (e.state === 'strike') throws(e, run, w, c); };

// ---------------- the shaman's and the king's blows ----------------
const LEAFY = 0xc48aff, ROYAL = 0xffb840;
export const LASHES = { at: [[0, 0.95, 2.1, 3.05], [0, 0.72, 1.44, 2.5, 3.22, 4.1]], end: [4.6, 5.7] };
export const FLOODS = { at: [[0, 1.55, 3], [0, 1.05, 2.1, 3.15, 4.2]], end: [5, 6] };
export const FLOCKS = { at: [[0, 0.85, 1.7, 2.8, 3.55], [0, 0.72, 1.44, 2.16, 3.1, 3.76, 4.42]], end: [5.3, 6.2] };
export const NEEDLES = { at: [[0, 0.62, 1.24, 2.7, 3.32], [0, 0.5, 1, 1.5, 2.8, 3.3, 3.8]], end: [5.6, 6.2] };
export const SNAKES = { at: [[0, 1.75, 3.5], [0, 1.45, 2.9, 4.2]], end: [5.5, 6.2] };
export function ugaStrike(e: Enemy, run: Run, q: number, dt: number) {
  const x = Math.round(e.x), y = Math.round(e.y), dmg = e.dmg;
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  const crack = (T: number, w: number) => run.zone({ k: WHIP, ...close(e, run, T, 86, 60), n: 0, v: 172, w, d: 0.4, dmg: dmg * 0.72, c: LEAFY });
  switch (e.pattern) {
    // from one side, from the other, and straight down
    case 0: {
      const w = [0.7, 0.58][q], down = [[3], [2, 5]][q];
      return string(e, q, LASHES.at[q], LASHES.end[q], (i) => (down.includes(i) ? crack(i & 1 ? 0.2 : 0.6, w + 0.06) : run.zone({ k: WHIP, ...close(e, run, i & 1 ? 0.15 : w, 74, 100), n: flip(i), v: 122, w, d: 0.45, dmg: dmg * 0.58, c: LEAFY })));
    }
    // her supper, in your face; and the vine through the steam
    case 1: return string(e, q, FLOODS.at[q], FLOODS.end[q], (i) => {
      if (i & 1) return crack(q ? 0.2 : 0.5, 0.72);
      run.zone({ k: BREW, ...close(e, run, 0.6, 80, 70), n: 0, v: 190, w: [0.85, 0.7][q], d: 1.05, dmg: dmg * 0.6, c: 0xc88aff });
    });
    // they come in low, along a bend, one flock on the heels of another
    case 2: return string(e, q, FLOCKS.at[q], FLOCKS.end[q], (i) => {
      const w = [1.05, 0.9][q], o = ahead(e, run, i & 1 ? 0.3 : w, 999), a = o.a + rand(-0.4, 0.4) + (i & 1 ? 1 : -1) * rand(0.9, 1.7);
      run.zone({ k: CROWS, x: o.x, y: o.y, a, n: flip(i + e.id) * 100, v: 0, w, d: 0.85, dmg: dmg * 0.52, c: LEAFY });
    });
    // bone needles: in, and then out again, back along the thread
    case 3: return string(e, q, NEEDLES.at[q], NEEDLES.end[q], (i) => {
      const o = ahead(e, run, i & 1 ? 0.25 : 0.7, 230);
      run.zone({ k: PINS, x: o.x, y: o.y, a: o.a, n: x, v: y - 10, w: [0.78, 0.66][q], d: PULL + PULL_D + 0.1, dmg: dmg * 0.52, c: LEAFY });
    });
    // what she leans on is alive
    default: return string(e, q, SNAKES.at[q], SNAKES.end[q], (i) => {
      const o = ahead(e, run, i & 1 ? 0.25 : 0.7, 999);
      run.zone({ k: SERPENT, x, y, a: o.a, n: 0, v: clamp(o.d + 40, 100, 200), w: [0.74, 0.6][q], d: COIL_FROM + COIL + 0.1, dmg: dmg * 0.62, c: LEAFY });
    });
  }
}

export const SWINGS = { at: [[0, 3.75], [0, 3.1, 4.05]], end: [5.3, 5.6] };
export const DROPS = { at: [[0, 2.45], [0, 2.1, 4.2]], end: [4.9, 6.4] };
export const VOLLEYS = { at: [[0, 1.25, 2.5], [0, 0.95, 1.9, 2.95, 3.9]], end: [4.3, 5.5] };
export const TREES = { at: [[0, 2.2], [0, 1.9, 3.8]], end: [4.5, 5.8] };
/** the mantle first, then the club */
export const CATCHES = { at: [[0, 0.98, 2.4, 3.38], [0, 0.86, 1.46, 2.7, 3.56, 4.16]], end: [4.8, 5.6] };
export function wargStrike(e: Enemy, run: Run, q: number, dt: number) {
  const dmg = e.dmg;
  if (!e.sub) e.guardCd = 0;
  glide(e, dt);
  const pound = (T: number, w: number) => run.zone({ k: POUND, ...close(e, run, T, 60, 90), n: 0, v: 0, w, d: 0.3, dmg: dmg * 0.7, c: ROYAL });
  switch (e.pattern) {
    // all he owns, at the end of a rope
    case 0: return string(e, q, SWINGS.at[q], SWINGS.end[q], (i) => {
      if (i) return pound(i & 1 ? 0.6 : 0.2, 0.62);
      run.zone({ k: SACK, ...close(e, run, 0.7, 70, 90), n: flip(e.id), v: 0, w: 0.8, d: [2.55, 2.05][q], dmg: dmg * 0.56, c: ROYAL });
    });
    // up it goes, and comes down on its head; and then it falls over
    case 1: return string(e, q, DROPS.at[q], DROPS.end[q], (i) => {
      const o = ahead(e, run, i & 1 ? 0.35 : 1, 230);
      run.zone({ k: TOPPLE, x: o.x, y: o.y, a: o.a, n: Math.round(e.x), v: Math.round(e.y), w: [1.15, 0.98][q], d: FALL + 0.3, dmg: dmg * 0.7, c: ROYAL });
    });
    // a stone thrown up, and the club through it
    case 2: return string(e, q, VOLLEYS.at[q], VOLLEYS.end[q], (i) => run.zone({ k: BAT, x: Math.round(e.x), y: Math.round(e.y), a: ahead(e, run, i & 1 ? 0.3 : 0.85, 999).a, n: i & 1 ? 6 : 5, v: 0, w: [0.76, 0.62][q], d: 1.1, dmg: dmg * 0.55, c: ROYAL }));
    // the nearest tree: out with the crown, home with the trunk
    case 3: return string(e, q, TREES.at[q], TREES.end[q], (i) => run.zone({ k: TREE, ...close(e, run, 0.8, 104, 70), n: flip(i + e.id), v: 0, w: [0.95, 0.8][q], d: BACK + TREE_D + 0.15, dmg: dmg * 0.7, c: ROYAL }));
    // wrapped up, dragged in, and hit
    default: { const step = [2, 3][q]; return string(e, q, CATCHES.at[q], CATCHES.end[q], (i) => (i % step ? pound(i % step === 1 ? 0.15 : 0.5, 0.52) : run.zone({ k: CAPE, ...close(e, run, 0.7, 62, 110), n: flip(i), v: 0, w: [0.76, 0.64][q], d: 0.35, dmg: dmg * 0.4, c: 0xc88aff }))); }
  }
}

// ---------------- warnings on the floor ----------------
export function woodsFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0, c = Math.cos(e.atk), s = Math.sin(e.atk), live = e.state === 'strike', i = Math.floor(e.sub);
  const lane = (a: number, L: number, w: number, k: number, x = e.x, y = e.y) => {
    const hot = k > 0.7 && blink ? 0xffffff : 0xff5464, u = Math.cos(a), v = Math.sin(a);
    g.quad(x, y, a, 0, -w, L, w * 2, 0xff3040, 0.12 + k * 0.2, 1, true);
    for (const o of [-w, w]) g.line(x - v * o, y + u * o, x + u * L - v * o, y + v * L + u * o, hot, 0.8);
  };
  if (live) {
    if (e.type === 'pike' && i === 1 && e.t < THRUSTS[1]) lane(e.atk, PIKE_L, PIKE_W, clamp((e.t - 0.16) / 0.34, 0, 1));
    if (e.type === 'thief' && e.t < DARTS[i]) lane(e.atk, DART_L + 6, 7, 1);
    if (e.type === 'barrel' && e.t > ROLL_T && e.t < ROLL_T + TURN_T) lane(e.atk, 120, 9, (e.t - ROLL_T) / TURN_T);
    if (e.type === 'ent') for (let j = i; j < ROOTS.length; j++) { const [x, y] = rootAt(e, j); g.ellipse(x, y, ROOT_R, ROOT_R * 0.86, 0xff3040, 0.34, true); g.ring(x, y, ROOT_R, 1.4, blink ? 0xffffff : 0xff5464, 0.95, 0.86); }
    return;
  }
  if (e.state !== 'windup') return;
  const k = clamp(e.t / woodsWind(e), 0, 1), hot = k > 0.7 && blink ? 0xffffff : 0xff5464;
  if (e.type === 'pike') lane(e.atk, PIKE_L, PIKE_W, k);
  else if (e.type === 'thief') lane(e.atk + dartOf(e, 0), DART_L + 6, 7, k);
  else if (e.type === 'barrel') lane(e.atk, 122, 9, k);
  else if (e.type === 'shroom') { g.ellipse(e.x, e.y + 2, PUFF_R, PUFF_R * 0.9, 0xff3040, 0.12 + k * 0.2, true); g.ring(e.x, e.y + 2, PUFF_R, 1.4, hot, 0.9, 0.9); g.ring(e.x, e.y + 2, PUFF_R * k, 1, 0xffffff, 0.6, 0.9); }
  else if (e.type === 'ent') for (let j = 0; j < 3; j++) { const x = e.x + c * ROOT_AT[j], y = e.y + s * ROOT_AT[j], f = clamp(k * 1.5 - j * 0.2, 0, 1); g.ellipse(x, y, ROOT_R * f, ROOT_R * 0.86 * f, 0xff3040, 0.12 + k * 0.2, true); g.ring(x, y, ROOT_R * f, 1.4, hot, 0.9, 0.86); }
}

// ---------------- seen and heard ----------------
export function woodsShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = WOODS[t];
  if (e.state === 'windup' && at(0)) return sfx.cue(`foe_${t}`, 0.75);
  if (e.state !== 'strike') return;
  if (t === 'pike') { for (let i = 0; i < THRUSTS.length; i++) if (at(THRUSTS[i])) { sfx.cue('gw_thrust', 0.8, 0.95 + i * 0.12); fx.tracer(e.x + Math.cos(e.atk) * 22, e.y + Math.sin(e.atk) * 22, e.x + Math.cos(e.atk) * PIKE_L, e.y + Math.sin(e.atk) * PIKE_L, 0xf0f8ff, 2, 0.1); } }
  else if (t === 'thief') {
    for (let i = 0; i < DARTS.length; i++) if (at(DARTS[i])) { sfx.cue(i > 1 ? 'lg_slash' : 'gw_dash', 0.8, 1 + i * 0.1); fx.smoke(e.x, e.y + 3, 4, 0x6a5a90, 2, 0.4); }
    if (Math.random() < 0.5) fx.spawn(PK.Spark, e.x, e.y, 0, 0, 0.22, c, { s: 2 });
  } else if (t === 'barrel') {
    if (at(0) || at(ROLL_T + TURN_T)) sfx.cue('gw_roll2', 0.8);
    if ((e.t < ROLL_T || e.t > ROLL_T + TURN_T) && Math.random() < 0.6) fx.dust(e.x - Math.cos(e.atk) * 9, e.y - Math.sin(e.atk) * 9 + 5, 1, e.atk + Math.PI, 0.6);
  } else if (t === 'shroom') { if (at(0)) { sfx.cue('gw_puff', 0.85); fx.ring(e.x, e.y + 2, 8, PUFF_R + 4, 0.28, 0xffc8f0, 3, 0.9); fx.light(e.x, e.y, 46, 0xf0a0ff, 0.8, 0.22); for (let i = 0; i < 14; i++) { const a = i * 0.45, v = 50 + Math.random() * 60; fx.spawn(PK.Star, e.x, e.y - 4, Math.cos(a) * v, Math.sin(a) * v, 0.55, i & 1 ? 0xffffff : 0xf0a0ff, { s: 1 }); } } }
  else if (t === 'ent') { for (let i = 0; i < ROOTS.length; i++) if (at(ROOTS[i])) { const [x, y] = rootAt(e, i); sfx.cue(i ? 'gw_root' : 'lg_heavy', 0.85, 1 + i * 0.08); fx.dust(x, y, 7); fx.ring(x, y, 4, ROOT_R + 7, 0.2, 0xffe0b0, 2, 0.8); if (!i) run.shake(3); } }
  else if (at(0)) fx.light(e.x, e.y - 8, 34, c, 0.8, 0.2);
}
