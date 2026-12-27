// World Heaven's last stage: the white duelling ground. A swordsman in white comes down twice to try the player's blade, his
// wings folded round him; the third time he opens them, cuts the player's gun in two, and it is sword against sword.
// This file is what he does and what the foes of the stage do; blades.ts holds the exchanges, duelArt.ts how it all looks,
// whiteDuel.ts how it is staged. He neither gives ground nor can be pushed: a blow struck while he stands ready is turned
// by his sword, and he is open only once an exchange is over.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { BEHIND, DISARM, GIANT, LOCK, PASS, PASS_T, SKY, SPLIT, TRADE, passAt, tradeTime, view } from './blades';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { SHOVE } from './graces';
import { standBack } from './heavens';
import { DUELISTS, isDuelist } from './last';
import { BIRTH, FALL, SHIFT } from './origin';
import type { Run } from './run';
import type { Zone } from './zones';

type Foe = 'foil' | 'sabre' | 'crest' | 'pennon';
const FOES: EType[] = ['foil', 'sabre', 'crest', 'pennon'];
export const isDuel = (t: EType) => FOES.includes(t) || isDuelist(t);
export const ARMS: Record<Foe, number> = { foil: 0x9ce4ff, sabre: 0xffa0b8, crest: 0x7aa8ff, pennon: 0xffd070 };

/** he comes down out of the sky before anything else (a scene: nothing harms him meanwhile) */
export const LAND = 40, LAND_T = 1.9;
/** the last one's scenes, in seconds */
export const LASTS: Record<number, number> = { [BIRTH]: 11, [SHIFT]: 2.8, [FALL]: 9.6 };
/**
 * birth: light, he comes down, opens his wings, draws. The gun fires at him, and he turns every bullet aside; he sinks onto
 * his heel (FLICK) and is past (CUT). For a moment nothing has happened. Then he flicks his blade clean and the gun slides
 * apart (SPLITS), he turns round (TURNS), and what is left of it goes into the player's blade (POUR).
 */
export const BEAM = 0.7, DOWN = [1.1, 2.9], UNFOLD = 3.5, DRAWS = 5.2, SHOTS = [5.95, 6.2, 6.42], FLICK = 6.62, CUT = 7.25, DASH_T = 0.13, SPLITS = 8.15, TURNS = 9.05, POUR = 9.35;
/** fall: they step apart, a feather comes down, and when it touches the ground both draw */
export const APART = 0.9, FEATHER = 1.7, TOUCH = 4.1, LATE = 0.5, PAST = 4.68, SHEATHED = 6.1, BREAKS = 6.9, GONE = 8.6;

// ---------------- the lesser foes: arms that nobody holds ----------------
const REST: Record<Foe, [number, number]> = { foil: [1.1, 1.8], sabre: [1.4, 2.2], crest: [2, 2.8], pennon: [3, 4] };
const KEEP: Record<Foe, number> = { foil: 52, sabre: 24, crest: 88, pennon: 132 };
export const armWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;
/** the foil's first thrust stops short; the second does not */
export const FEINT = 0.5, LUNGE_T = 0.2, LUNGE = 330;
/** the sabre's three cuts: short, short, long */
export const BEATS = [0.02, 0.36, 0.94], CUT_R = 25;
/** the crest stands behind itself, then gives back what it was given */
export const WARD = 1.5;
/** how far a standard is heard */
export const CALL = 112;

function armsUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  const go = (a: number, v: number) => { e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt; };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, t !== 'foil')) break;
      const mv = d > keep + 10 ? 1 : d < keep - 14 ? -0.8 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.9) * 0.55;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      // a standard calls only when somebody is there to hear it
      if (t === 'pennon' && !run.enemies.some((o) => o !== e && !o.dead && !o.boss && o.type !== 'pennon' && Math.hypot(o.x - e.x, o.y - e.y) < CALL)) { e.cd = 0.5; break; }
      if (t !== 'pennon' && run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      break;
    }
    case 'windup':
      if (e.t < armWind(e) * 0.7) e.atk = toP;
      if (t === 'foil') go(e.atk, -16);
      if (e.t < armWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = false;
      if (t === 'pennon') for (const o of run.enemies) if (o !== e && !o.dead && !o.boss && Math.hypot(o.x - e.x, o.y - e.y) < CALL) { o.cd = Math.min(o.cd, 0.05 + (o.id % 5) * 0.12); o.wuMul = Math.min(o.wuMul, 0.78); }
      break;
    case 'strike':
      if (t === 'foil') {
        if (e.t < 0.08) go(e.atk, 150);
        else if (e.t < FEINT) { go(e.atk, -34); if (e.t < FEINT - 0.16) e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 12); }
        else if (e.t < FEINT + LUNGE_T) {
          go(e.atk, LUNGE);
          if (!e.struck && d < e.r + 9) { e.struck = true; run.meleeStrike(e, e.dmg, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r); }
        } else e.toRecover(0.7);
      } else if (t === 'sabre') {
        const i = e.sub, T = BEATS[i];
        if (i < 3 && e.t >= T - 0.16 && e.t < T) { e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 10); if (d > 18) go(e.atk, i === 2 ? 250 : 110); }
        if (i < 3 && e.t >= T) {
          e.sub++;
          const R = i === 2 ? CUT_R + 9 : CUT_R;
          if (d < e.r + R && Math.abs(angDiff(e.atk, toP)) < 1.25) run.meleeStrike(e, e.dmg * (i === 2 ? 1.25 : 0.75), e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
        }
        if (e.state === 'strike' && e.t > 1.25) e.toRecover(0.7);
      } else if (t === 'crest') {
        e.atk += angDiff(e.atk, toP) * Math.min(1, dt * 5);
        const n = e.elite ? 5 : 3, i = Math.floor((e.t - WARD) / 0.16);
        if (e.t >= WARD && i >= e.sub && e.sub < n) { e.sub++; run.enemyShot(e.x + Math.cos(e.atk) * e.r, e.y + Math.sin(e.atk) * e.r, Math.cos(e.atk) * 170, Math.sin(e.atk) * 170, e.dmg, 3.4, ARMS.crest, 'blade'); }
        if (e.sub >= n) e.toRecover(0.6);
      } else if (e.t > 0.5) e.toRecover(0.6);
      break;
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = e.sub = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the swordsman ----------------
/** his exchanges, by number: also what e.pattern holds */
export const GAMES = [TRADE, PASS, LOCK, SPLIT, DISARM, SKY, BEHIND, GIANT];
const POOL: Record<string, number[]> = { herald: [0, 1], rival: [2, 0, 1], seraph0: [0, 1, 2, 0], seraph1: [3, 4, 5, 0, 1], seraph2: [6, 7, 0, 4, 3, 2, 1, 5] };
/** the first thing he does in each act */
const OPENS: Record<string, number> = { herald: 0, rival: 2, seraph0: 0, seraph1: 3, seraph2: 6 };
const WIND = [0.52, 0.42, 0.34], REACH = 62;
const OPEN = [2.5, 2.3, 2.1];
/** exchanges in a row before he is open */
const ROW: Record<string, number> = { herald: 1, rival: 2, seraph0: 2, seraph1: 2, seraph2: 3 };
const hard = (e: Enemy) => (e.type === 'seraph' ? e.phase : 0);
const keyOf = (e: Enemy) => (e.type === 'seraph' ? `seraph${e.phase}` : e.type);
export const windOf = (e: Enemy) => (e.state === 'windup' ? clamp(e.t / WIND[hard(e)], 0, 1) : 0);

/** his scenes come before everything else; true while one is playing */
export function duelScene(e: Enemy, run: Run) {
  const sc = e.scene();
  if (sc) {
    if (sc === BIRTH && e.t > DRAWS) throughTheGun(e, run);
    if (e.t < (LASTS[sc] ?? LAND_T)) return true;
    if (sc === FALL) { run.bossFell(e); return true; }
    e.state = 'chase';
    e.t = e.pattern = 0;
    e.cd = 0.4;
    // each act opens with an exchange of its own
    e.chain = OPENS[keyOf(e)] + 1;
    return false;
  }
  if (e.type !== 'seraph' || e.hp > e.least() + 0.01) return false;
  if (e.phase < 2) { e.phase++; e.pattern = SHIFT; } else e.pattern = FALL;
  e.state = 'recover';
  e.sub = LASTS[e.pattern];
  e.t = e.stun = e.z = 0;
  e.marks = [];
  run.clearSky();
  return true;
}

/** past the one he has come for, and round again */
function throughTheGun(e: Enemy, run: Run) {
  const p = run.player, a = Math.atan2(p.y - e.y, p.x - e.x);
  if (e.t < CUT || e.t > TURNS) { e.face = e.atk = a; return; }
  if (e.tx !== CUT) { e.tx = CUT; e.homeX = e.x; e.homeY = e.y; e.face = e.atk = a + Math.min(0.2, 15 / (Math.hypot(p.x - e.x, p.y - e.y) || 1)); e.chain = Math.hypot(p.x - e.x, p.y - e.y) + 52; }
  const f = passAt((e.t - CUT) / DASH_T) * e.chain + 10 * passAt((e.t - CUT - DASH_T) / 0.3);
  e.x = e.homeX + Math.cos(e.atk) * f;
  e.y = e.homeY + Math.sin(e.atk) * f;
}

/** one exchange is over; from the second act on another follows before he is open */
function done(e: Enemy) {
  e.z = 0;
  if (++e.aid < ROW[keyOf(e)]) {
    e.state = 'chase';
    e.t = 0;
    e.cd = 0.16;
    return;
  }
  e.aid = 0;
  e.toRecover(OPEN[hard(e)]);
}
const ended = (e: Enemy, run: Run, k: number) => e.t > 0.5 && !run.coop && Array.isArray(run.zones) && !run.zones.some((z) => z.k === k);

export function duelUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  if (!e.boss) return armsUpdate(e, run, dt, d, toP);
  const q = hard(e), step = (a: number, v: number) => { e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt; };
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      // he comes on at a walk, a little to one side, and closes at once with whoever runs
      if (d > REACH) { step(toP, d > 150 ? 250 : d > REACH + 24 ? 96 : 40); step(toP + TAU / 4, Math.sin(e.bob * 0.07 + e.id) * 46); }
      if (e.cd > 0 || d > 126) break;
      if (e.aid === 5) e.aid = 0;
      const k = e.chain ? e.chain - 1 : e.pickPattern([...new Set(POOL[keyOf(e)])]);
      e.chain = 0;
      e.startWindup(k, toP, run);
      break;
    }
    case 'windup':
      e.face = toP;
      e.atk = toP;
      if (e.t < WIND[q]) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.struck = true;
      e.homeX = e.x;
      e.homeY = e.y;
      break;
    case 'strike':
      if (e.pattern !== 1) e.face = toP;
      exchange(e, run, dt, d, toP, q);
      break;
    case 'recover':
      if (e.t < e.sub) break;
      // one beat of his wings, and there is room between them again
      run.zone({ k: SHOVE, x: Math.round(e.x), y: Math.round(e.y), a: 0, n: 0, v: 86, w: 0, d: 0.3, dmg: 0, c: 0xe8f0ff });
      e.state = 'chase';
      e.t = 0;
      e.cd = [0.7, 0.55, 0.45][q];
  }
}

const side = () => (Math.random() < 0.5 ? 1 : -1);
function exchange(e: Enemy, run: Run, dt: number, d: number, toP: number, q: number) {
  const p = run.player, X = Math.round(e.x), Y = Math.round(e.y);
  const set = (z: Pick<Zone, 'k' | 'w' | 'd'> & Partial<Zone>, k: number) => {
    e.sub++;
    e.tx = e.t + z.w + z.d + 0.3;
    run.zone({ x: X, y: Y, a: 0, n: 0, v: 0, c: 0xffffff, dmg: e.dmg * k, ...z });
  };
  /** the whole of an exchange that is one zone */
  const play = (z: Pick<Zone, 'k' | 'w' | 'd'> & Partial<Zone>, k: number) => {
    if (!e.sub) set(z, k);
    if (e.t > e.tx || ended(e, run, z.k)) done(e);
  };
  switch (e.pattern) {
    case 0: {
      const n = e.type === 'herald' ? 5 : [6, 7, 9][q], v = e.type === 'herald' ? 0.84 : [0.76, 0.68, 0.61][q];
      // on his feet all the while: after every blow he slips round to another side, and he does not let the other walk away
      const mine = !run.coop && Array.isArray(run.zones) ? run.zones.find((z) => z.k === TRADE) : null, beat = mine ? (mine.mem?.[1] ?? 0) : Math.max(0, Math.floor((e.t - 1.05) / v) + 1);
      if (!e.sub) { e.homeX = toP + Math.PI; e.homeY = 0; }
      else if (beat > e.homeY) { e.homeY = beat; if (beat < n) e.homeX += side() * rand(0.55, 1.25); }
      footwork(e, p.x + Math.cos(e.homeX) * 48, p.y + Math.sin(e.homeX) * 44, 290, dt);
      return play({ k: TRADE, a: e.type === 'herald' ? 0 : e.type === 'rival' ? 1 : q + 1, n, v, w: 0.3, d: tradeTime(n) }, 0.56);
    }
    case 1: {
      // three passes and more: he runs by with the sword held out on one side
      const n = e.type === 'herald' ? 3 : [4, 5, 6][q], w = e.type === 'herald' ? 0.86 : [0.78, 0.68, 0.6][q], gap = w + PASS_T + [0.42, 0.34, 0.28][q], i = Math.floor(e.t / gap), u = e.t - i * gap;
      if (i >= n) { done(e); return; }
      if (e.sub <= i) {
        e.atk = e.face = toP;
        e.homeX = e.x;
        e.homeY = e.y;
        e.ty = side();
        const L = Math.round(clamp(d + 86, 140, 215));
        e.chain = L;
        set({ k: PASS, a: toP, n: e.ty * (e.type !== 'herald' && Math.random() < [0.3, 0.45, 0.55][q] ? 2 : 1), v: L, w, d: PASS_T + 0.12 }, 0.66);
      }
      if (u >= w) { const f = e.chain * passAt((u - w) / PASS_T) + 13 * passAt((u - w - PASS_T) / 0.26); e.x = e.homeX + Math.cos(e.atk) * f; e.y = e.homeY + Math.sin(e.atk) * f; }
      if (u > w + PASS_T + 0.15) e.face = toP;
      if (i === n - 1 && u > w + PASS_T + 0.3) { e.chain = 0; done(e); }
      return;
    }
    case 2:
      if (d > 25 && e.t < 0.35) { const s = Math.min(d - 25, 260 * dt); e.x += Math.cos(toP) * s; e.y += Math.sin(toP) * s; }
      if (!e.sub && e.t < 0.3) return;
      return play({ k: LOCK, n: 1, v: [0.28, 0.32, 0.36][q], w: 0.35, d: 5 }, 0.8);
    case 3: {
      // the ground is cut, and falls away on the side he is not on
      const n = [2, 3, 4][q], w = [1.15, 1, 0.85][q], T = 0.95, gap = w + T + 0.15, i = Math.floor(e.t / gap), u = e.t - i * gap;
      if (i >= n) { done(e); return; }
      if (e.sub <= i) {
        const a = toP + TAU / 4 + rand(-0.5, 0.5), nx = -Math.sin(a), ny = Math.cos(a), s = nx * (e.x - p.x) + ny * (e.y - p.y) > 0 ? 1 : -1, off = Math.min(24, d * 0.4);
        set({ k: SPLIT, a, n: s, x: Math.round(p.x + nx * s * off), y: Math.round(p.y + ny * s * off), w, d: T }, 0.8);
      }
      // between two cuts he goes round to the other side
      if (u > w + 0.35 && i < n - 1) { const a = toP + TAU / 4 * ((e.id + i) & 1 ? 1 : -1); step2(e, a, 150 * dt); }
      return;
    }
    case 4: { const n = [1, 2, 2][q], v = [2.8, 2.65, 2.5][q]; // round the unarmed one he walks, in no hurry
      const w = toP + Math.PI + (e.id & 1 ? 0.5 : -0.5); footwork(e, p.x + Math.cos(w) * 62, p.y + Math.sin(w) * 56, e.t < 0.55 ? 160 : 64, dt); return play({ k: DISARM, a: toP + side() * rand(0.7, 1.5), n, v, w: 0.55, d: n * v - 0.02 }, 0.8); }
    case 5: {
      const T = [7, 6.6, 6.2][q];
      play({ k: SKY, a: rand(0, TAU), n: [5, 5, 6][q], v: [4, 4, 5][q], w: 1, d: T }, 0.8);
      if (e.state !== 'strike' || e.pattern !== 5) return;
      // up and out of reach, and down again when the time has come
      e.z = 78 * clamp((e.t - 0.25) / 0.6, 0, 1) * clamp((1 + T - e.t) / 0.14, 0, 1);
      return;
    }
    case 6: { const n = [2, 3, 4][q], v = [2.2, 2, 1.8][q]; return play({ k: BEHIND, a: toP, n, v, w: 0.5, d: n * v + 0.05 }, 0.78); }
    default: {
      const n = 2, T = 3.4, gap = 0.9 + T;
      const i = Math.floor(e.t / gap);
      if (i >= n || (e.sub && e.t > 1.2 && ended(e, run, GIANT) && e.sub >= n)) { done(e); return; }
      if (e.sub <= i || (e.sub < n && ended(e, run, GIANT))) {
        if (e.sub) e.t = Math.max(e.t, e.sub * gap);
        const a = toP + rand(-0.6, 0.6);
        set({ k: GIANT, a, x: Math.round(p.x), y: Math.round(p.y), v: 1.45, w: 0.9, d: T - 0.2 }, 0.82);
      }
    }
  }
}
/** toward a place, quickly at first and softly at the end */
function footwork(e: Enemy, x: number, y: number, v: number, dt: number) {
  const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy);
  if (d < 1) return;
  const s = Math.min(d, Math.min(v, d * 8) * dt);
  e.x += (dx / d) * s;
  e.y += (dy / d) * s;
}
function step2(e: Enemy, a: number, s: number) { e.x += Math.cos(a) * s; e.y += Math.sin(a) * s; }

// ---------------- on the floor ----------------
export function duelFloor(g: Gfx, e: Enemy, time: number) {
  const blink = Math.sin(time * 34) > 0;
  if (e.boss) {
    const X = Math.abs(view.x - e.x) < 130 ? view.x : e.x, Y = Math.abs(view.y - e.y) < 130 ? view.y : e.y, up = clamp(e.z / 90, 0, 0.6);
    g.ellipse(X, Y + 7, 7.5 * (1 - up), 2.6 * (1 - up), 0x000000, 0.42, true);
    if (e.state !== 'windup') return;
    const k = windOf(e);
    g.ring(e.x, e.y + 8, 22 + (1 - k) * 26, 1, blink ? 0xffffff : 0x9cc0ff, 0.8, 0.5);
    return;
  }
  const t = e.type as Foe, k = clamp(e.t / armWind(e), 0, 1), ca = Math.cos(e.atk), sa = Math.sin(e.atk);
  if (t === 'foil' && e.state === 'strike' && e.t > 0.1 && e.t < FEINT + 0.05) {
    const f = clamp((e.t - 0.1) / (FEINT - 0.1), 0, 1), L = LUNGE * LUNGE_T + 10;
    g.quad(e.x, e.y, e.atk, 0, -5, L, 10, 0xff3040, 0.14 + f * 0.22, 1, true);
    for (const o of [-5, 5]) g.line(e.x - sa * o, e.y + ca * o, e.x + ca * L - sa * o, e.y + sa * L + ca * o, f > 0.6 && blink ? 0xffffff : 0xff5464, 0.85);
  } else if (t === 'sabre' && (e.state === 'windup' || (e.state === 'strike' && e.sub < 3))) {
    const R = e.r + (e.sub === 2 ? CUT_R + 9 : CUT_R), T = BEATS[e.sub], f = e.state === 'windup' ? k * 0.8 : clamp(1 - (T - e.t) / 0.4, 0, 1);
    for (let i = 0; i < 8; i++) { const a0 = e.atk - 1.2 + (i / 8) * 2.4, a1 = a0 + 0.3; g.tri(e.x, e.y, e.x + Math.cos(a0) * R, e.y + Math.sin(a0) * R, e.x + Math.cos(a1) * R, e.y + Math.sin(a1) * R, 0xff3040, 0.08 + f * 0.2, true); }
    g.arc(e.x, e.y, R, 1, e.atk - 1.2, e.atk + 1.2, f > 0.7 && blink ? 0xffffff : 0xff5464, 0.9);
  } else if (t === 'pennon' && (e.state === 'windup' || (e.state === 'strike' && e.t < 0.3))) {
    g.disc(e.x, e.y + 8, CALL, ARMS.pennon, 0.04 + k * 0.05, true);
    g.ring(e.x, e.y + 8, e.state === 'strike' ? CALL : CALL * k, 1, ARMS.pennon, 0.8);
  }
}

// ---------------- seen and heard: the lesser foes (the swordsman's own cues are in whiteDuel.ts) ----------------
export function armsShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = ARMS[t];
  if (e.state === 'windup' && t !== 'sabre' && at(0)) return sfx.cue(`foe_${t}`, 0.75);
  if (e.state !== 'strike') return;
  if (t === 'foil') {
    if (at(0)) sfx.cue('dl_foil_feint', 0.8);
    if (at(FEINT)) { sfx.cue('dl_foil', 0.9); fx.tracer(e.x, e.y, e.x + Math.cos(e.atk) * 66, e.y + Math.sin(e.atk) * 66, c, 2, 0.14); }
    if (e.t > FEINT && e.t < FEINT + LUNGE_T && Math.random() < 0.8) fx.spawn(PK.Spark, e.x, e.y, 0, 0, 0.25, 0xffffff, { s: 2 });
  } else if (t === 'sabre') {
    BEATS.forEach((T, i) => {
      if (!at(T)) return;
      const s = i & 1 ? -1 : 1, R = e.r + (i === 2 ? CUT_R + 9 : CUT_R);
      sfx.cue('foe_sabre', i === 2 ? 1 : 0.75, i === 2 ? 0.86 : 1.05 + i * 0.05);
      fx.crescent(e.x, e.y, R - 3, e.atk - 1.2, e.atk + 1.2, i === 2 ? 6 : 4, 0xffffff, 0.14);
      fx.crescent(e.x, e.y, R - 7, e.atk - 0.9 + s * 0.2, e.atk + 0.9 + s * 0.2, 3, c, 0.2);
    });
  } else if (t === 'crest') {
    if (at(WARD)) sfx.cue('dl_crest', 0.9);
  } else if (at(0)) {
    sfx.cue('dl_call', 0.9);
    fx.ring(e.x, e.y + 8, 10, CALL, 0.35, c, 3);
    for (const o of run.enemies) if (o !== e && !o.dead && !o.boss && Math.hypot(o.x - e.x, o.y - e.y) < CALL) { fx.pop(o.x, o.y - o.r - 8, '돌격!', '#ffd888', 0.9); fx.sparks(o.x, o.y, -TAU / 4, 0.8, 5, 90, c, 0xffffff, 0.3); }
  }
}
export { SWORD_SIDE } from './blades';
export { view };
