// World Heaven, stage 2: the garden of stars. What its foes do and the games its two bosses play. The bosses fight by the
// same rules as those of the gate (heavens.ts drives them); blooms.ts holds the games, gardenArt.ts how everything looks.
import type { Gfx } from '../engine/gfx';
import { clamp, ease, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { BLOOM, BOLAS, CREEP, DAISY, DEW, FIGURE, GAZE, HEDGE, INVERT, LURE, MIRROR, RIPE, RIPE_T, ROOM, SEEK, SWEEP } from './blooms';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { play, standBack } from './heavens';
import type { Run } from './run';

type Foe = 'glim' | 'dewdrop' | 'briar' | 'gemini' | 'dial' | 'topiary';
const FOES: EType[] = ['glim', 'dewdrop', 'briar', 'gemini', 'dial', 'topiary'];
export const isGarden = (t: EType) => FOES.includes(t);
export const LEAFY: Record<Foe, number> = { glim: 0xffa8d0, dewdrop: 0x7ae0ff, briar: 0x5ce0a0, gemini: 0xffd870, dial: 0xb8a0ff, topiary: 0x4ad0a0 };

/** the bud's leap: a crescent round to one side, how long it takes, how far, how wide */
export const LEAP_T = 0.46;
const LEAP = 74, BOW = 26;
const REST: Record<Foe, [number, number]> = { glim: [0.9, 1.6], dewdrop: [1.9, 2.7], briar: [2, 2.8], gemini: [1.9, 2.7], dial: [1.5, 2.2], topiary: [2.1, 2.9] };
const KEEP: Record<Foe, number> = { glim: 40, dewdrop: 118, briar: 96, gemini: 124, dial: 52, topiary: 70 };
/** how long the creeper grows before its thorns come out */
const GROW = 1.35;
export const leafWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;
/** where a leaping bud is, f 0..1 through it */
export const leapAt = (e: Enemy, x: number, y: number, f: number): [number, number] => {
  const u = LEAP * ease.inOutSine(clamp(f, 0, 1)), v = Math.sin(clamp(f, 0, 1) * Math.PI) * BOW * (e.id & 1 ? 1 : -1);
  return [x + Math.cos(e.atk) * u - Math.sin(e.atk) * v, y + Math.sin(e.atk) * u + Math.cos(e.atk) * v];
};

export function gardenUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, t !== 'glim')) break;
      const mv = d > keep + 12 ? 1 : d < keep - 16 ? -0.8 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'glim' ? 0.9 : 0.5);
      // buds come in short rolls, with a rest between
      const beat = t === 'glim' ? 0.35 + 1.1 * Math.max(0, Math.sin(e.bob * 0.55 + e.id * 2)) : 1;
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * beat * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * beat * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      const w = leafWind(e), x = Math.round(e.x), y = Math.round(e.y), c = LEAFY[t];
      if (t === 'dewdrop') {
        // one where its prey is; a great one adds one to either side
        for (let i = e.elite ? -1 : 0; i <= (e.elite ? 1 : 0); i++) {
          const X = Math.round(p.x - Math.sin(toP) * i * 52), Y = Math.round(p.y + Math.cos(toP) * i * 52);
          run.zone({ k: DEW, x: X, y: Y, a: Math.atan2(e.y - Y, e.x - X), n: Math.round(Math.hypot(e.x - X, e.y - Y)), v: 58, w: w + 0.35 + Math.abs(i) * 0.25, d: 1, dmg: e.dmg, c });
        }
      } else if (t === 'briar') {
        for (const o of e.elite ? [-0.8, 0.8] : [0]) run.zone({ k: CREEP, x, y, a: toP + o, n: 0, v: 108, w: GROW, d: 0.35, dmg: e.dmg, c });
      } else if (t === 'gemini') run.zone({ k: BOLAS, x, y, a: toP, n: 0, v: e.elite ? 165 : 140, w, d: e.elite ? 2.1 : 2.4, dmg: e.dmg, c });
      else if (t === 'dial') run.zone({ k: SWEEP, x, y, a: toP, n: e.id & 1 ? 1 : -1, v: 0, w, d: e.elite ? 0.34 : 0.42, dmg: e.dmg, c });
      else if (t === 'topiary') run.zone({ k: HEDGE, x: x + Math.round(Math.cos(toP) * 16), y: y + Math.round(Math.sin(toP) * 16), a: toP, n: e.elite ? 38 : 27, v: 135, w, d: 0.85, dmg: e.dmg, c });
      break;
    }
    case 'windup':
      if (t === 'glim' && e.t < leafWind(e) * 0.65) e.atk = toP;
      if (e.t < (t === 'briar' ? GROW : leafWind(e))) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      e.homeX = e.x;
      e.homeY = e.y;
      break;
    case 'strike':
      if (t === 'glim') {
        [e.x, e.y] = leapAt(e, e.homeX, e.homeY, e.t / LEAP_T);
        if (!e.struck && Math.hypot(p.x - e.x, p.y - e.y) < e.r + 8) {
          e.struck = true;
          run.meleeStrike(e, e.dmg, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
        }
        if (e.state === 'strike' && e.t > LEAP_T) e.toRecover(0.45);
      } else if (e.t > (t === 'topiary' ? 0.9 : 0.45)) e.toRecover(0.6);
      break;
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses' games: q is 0 as they come, 1 once they have woken ----------------
export function floraStrike(e: Enemy, run: Run, q: number) {
  switch (e.pattern) {
    // in, out, in, out: the last petal has the say
    case 0: { const n = [3, 4][q], v = [3.1, 2.65][q]; return play(e, run, q, { k: DAISY, n, v, w: 0.7, d: n * v }, 0.8); }
    // thorn buds that only a falling star burns away
    case 1: { const n = [4, 5][q], v = [1.3, 1.12][q]; return play(e, run, q, { k: LURE, n, v, w: 0.7, d: 0.45 + (n + 2) * v + 0.9 }, 0.85); }
    // one half of the garden answers the other
    case 2: { const n = [3, 4][q], v = [2.6, 2.35][q]; return play(e, run, q, { k: MIRROR, a: q ? 1 : -1, n, v, w: 0.7, d: n * v + 0.05 }, 0.8); }
    // to be cut when it is gold, neither before nor after
    case 3: { const n = [4, 5][q], v = [1.75, 1.5][q]; return play(e, run, q, { k: RIPE, n, v, w: 0.7, d: 1.3 + (n - 1) * v + RIPE_T + 0.1 }, 0.75); }
    // soil that blooms where it is trodden, and wilts where it is trodden twice
    default: return play(e, run, q, { k: BLOOM, n: [12, 16][q], w: 0.9, d: [6.4, 6.9][q] }, 0.9);
  }
}
export function seleneStrike(e: Enemy, run: Run, q: number) {
  switch (e.pattern) {
    // one star of the figure is missing
    case 0: { const n = [3, 4][q], v = [2.8, 2.5][q]; return play(e, run, q, { k: FIGURE, n: [5, 6][q], v, w: 0.7, d: n * v + 0.05 }, 0.8); }
    // left is right and up is down
    case 1: { const n = [5, 7][q], v = [1.2, 1][q]; return play(e, run, q, { k: INVERT, n, v, w: 0.8, d: 0.5 + (n - 1) * v + 1.2 }, 0.75); }
    // they only move behind your back
    case 2: return play(e, run, q, { k: GAZE, n: [4, 5][q], v: [58, 68][q], w: 0.9, d: [6.4, 7.4][q] }, 0.75);
    // the halo grows, and nothing may be in it when it closes
    case 3: { const n = [5, 6][q], v = [1.45, 1.25][q]; return play(e, run, q, { k: ROOM, n: [6, 7][q], v, w: 0.9, d: n * v + 0.1 }, 0.75); }
    // it cannot be seen, only felt
    default: { const n = [2, 3][q], v = [4, 3.8][q]; return play(e, run, q, { k: SEEK, n, v, w: 0.7, d: n * v }, 0.9); }
  }
}

// ---------------- seen and heard ----------------
export function gardenFloor(g: Gfx, e: Enemy, time: number) {
  if (e.type !== 'glim' || e.state !== 'windup') return;
  const k = clamp(e.t / leafWind(e), 0, 1), hot = k > 0.7 && Math.sin(time * 34) > 0 ? 0xffffff : 0xff5464, n = 12;
  for (let i = 0; i < n; i++) {
    const [ax, ay] = leapAt(e, e.x, e.y, i / n), [bx, by] = leapAt(e, e.x, e.y, (i + 1) / n);
    g.beam(ax, ay, bx, by, 10, 0xff3040, 0.12 + k * 0.2);
    g.line(ax, ay, bx, by, hot, 0.8);
  }
}
export function gardenShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = LEAFY[t];
  if (e.state === 'windup' && t !== 'glim' && t !== 'dewdrop' && at(0)) sfx.cue(`foe_${t}`, 0.8);
  if (e.state !== 'strike') return;
  if (t !== 'glim') { if (at(0)) fx.light(e.x, e.y, 44, c, 0.8, 0.18); return; }
  if (at(0)) sfx.cue('foe_glim');
  if (Math.random() < 0.6) fx.spawn(PK.Star, e.x, e.y, rand(-12, 12), rand(-12, 12), 0.35, Math.random() < 0.5 ? 0xffffff : c, { s: 1 });
}
