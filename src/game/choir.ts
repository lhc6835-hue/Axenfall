// World Heaven, stage 3: the choir of light. What its foes do and the games its two bosses play. The bosses fight by the same
// rules as those of the gate (heavens.ts drives them); hymns.ts holds the games, choirArt.ts how everything looks.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Enemy, EType } from './enemies';
import { PK } from './fx';
import { play, standBack } from './heavens';
import { BEND, BRAID, BREATH, CENSER, CHORD, CLAP, FOCUS, GALE, GLARE, HOP, LANDS, SHIELD, STAFF, TRACE, TRAIL, VIGIL, WAVE, flashAt } from './hymns';
import type { Run } from './run';

type Foe = 'taper' | 'chime' | 'quaver' | 'psalter' | 'lens' | 'pipe';
const FOES: EType[] = ['taper', 'chime', 'quaver', 'psalter', 'lens', 'pipe'];
export const isChoir = (t: EType) => FOES.includes(t);
export const SUNG: Record<Foe, number> = { taper: 0xffc878, chime: 0xffd870, quaver: 0xa8b4ff, psalter: 0xff9ab0, lens: 0x8ae8ff, pipe: 0xffe0a0 };

/** the taper's run: how fast, how long */
const RUSH = 270, RUSH_T = 0.32;
const REST: Record<Foe, [number, number]> = { taper: [1, 1.7], chime: [1.7, 2.4], quaver: [1.9, 2.7], psalter: [2, 2.8], lens: [2, 2.8], pipe: [2.2, 3] };
const KEEP: Record<Foe, number> = { taper: 46, chime: 74, quaver: 120, psalter: 108, lens: 128, pipe: 72 };
export const songWind = (e: Enemy) => e.spec.windup * (e.elite ? 0.88 : 1) * e.wuMul;

export function choirUpdate(e: Enemy, run: Run, dt: number, d: number, toP: number) {
  const t = e.type as Foe, p = run.player, sp = e.spec.spd * (e.elite ? 0.92 : 1), keep = KEEP[t];
  switch (e.state) {
    case 'chase': {
      e.cd -= dt;
      e.face = toP;
      if (standBack(e, run, dt, d, toP, t !== 'taper')) break;
      const mv = d > keep + 12 ? 1 : d < keep - 16 ? -0.8 : 0, s = Math.sin(e.bob * 0.14 + e.id * 1.9) * (t === 'taper' ? 0.8 : 0.5);
      e.x += (Math.cos(toP) * mv - Math.sin(toP) * s) * sp * dt;
      e.y += (Math.sin(toP) * mv + Math.cos(toP) * s) * sp * dt;
      if (e.cd > 0 || d > e.spec.range) break;
      if (run.attackers() >= run.attackCap()) { e.cd = rand(0.25, 0.6); break; }
      e.state = 'windup';
      e.t = e.sub = 0;
      e.struck = false;
      e.atk = toP;
      const w = songWind(e), x = Math.round(e.x), y = Math.round(e.y), c = SUNG[t];
      if (t === 'chime') run.zone({ k: WAVE, x, y, a: toP, n: e.elite ? 2 : 1, v: 128, w, d: e.elite ? 1.4 : 1.02, dmg: e.dmg, c });
      else if (t === 'quaver') run.zone({ k: BRAID, x, y, a: toP, n: 0, v: e.elite ? 150 : 128, w, d: e.elite ? 2.2 : 2.6, dmg: e.dmg, c });
      else if (t === 'psalter') {
        // the second page comes down where the first one drives you
        const a = rand(0, TAU);
        for (let i = 0; i < (e.elite ? 2 : 1); i++) run.zone({ k: CLAP, x: Math.round(p.x), y: Math.round(p.y), a: a + (i * TAU) / 4, n: 0, v: 0, w: w + 0.2 + i * 0.5, d: 0.2, dmg: e.dmg, c });
      } else if (t === 'lens') run.zone({ k: FOCUS, x: Math.round(p.x), y: Math.round(p.y), a: 0, n: 0, v: e.elite ? 80 : 66, w: w + 0.75, d: 0.25, dmg: e.dmg, c });
      else if (t === 'pipe') run.zone({ k: GALE, x: x + Math.round(Math.cos(toP) * 12), y: y + Math.round(Math.sin(toP) * 12), a: toP, n: e.elite ? 160 : 128, v: 125, w, d: 0.95, dmg: e.dmg, c });
      break;
    }
    case 'windup':
      if (t === 'taper' && e.t < songWind(e) * 0.65) e.atk = toP;
      if (e.t < songWind(e)) break;
      e.state = 'strike';
      e.t = e.sub = 0;
      // what it runs over goes on burning behind it
      if (t === 'taper') run.zone({ k: TRAIL, x: Math.round(e.x), y: Math.round(e.y), a: e.atk, n: Math.round(RUSH * RUSH_T), v: 0, w: 0.3, d: e.elite ? 1.6 : 1, dmg: e.dmg, c: SUNG.taper });
      break;
    case 'strike':
      if (t === 'taper') {
        e.x += Math.cos(e.atk) * RUSH * dt;
        e.y += Math.sin(e.atk) * RUSH * dt;
        if (!e.struck && Math.hypot(p.x - e.x, p.y - e.y) < e.r + 8) {
          e.struck = true;
          run.meleeStrike(e, e.dmg, e.x + Math.cos(toP) * e.r, e.y + Math.sin(toP) * e.r);
        }
        if (e.state === 'strike' && e.t > RUSH_T) e.toRecover(0.5);
      } else if (e.t > (t === 'pipe' ? 1 : t === 'lens' ? 0.75 : 0.45)) e.toRecover(0.6);
      break;
    case 'recover':
      if (e.t < e.sub) break;
      e.state = 'chase';
      e.t = 0;
      e.cd = rand(...REST[t]) * (e.elite ? 0.75 : 1);
  }
}

// ---------------- the bosses' games: q is 0 as they come, 1 once they have woken ----------------
const side = () => (Math.random() < 0.5 ? 1 : -1);
export function prismaStrike(e: Enemy, run: Run, q: number) {
  switch (e.pattern) {
    // four lamps, and a ray that only a body stops
    case 0: { const n = [4, 5][q], v = [2.1, 1.85][q]; return play(e, run, q, { k: SHIELD, a: Math.atan2(run.player.y - e.y, run.player.x - e.x), n, v, w: 0.7, d: n * v + 0.05 }, 0.75); }
    // not to be looked at
    case 1: { const n = [7, 9][q], v = [1, 0.86][q]; return play(e, run, q, { k: GLARE, a: q ? 1 : -1, n, v, w: 0.7, d: flashAt({ v } as never, n - 1) + 0.1 }, 0.7); }
    // it goes on from wherever one stands, but not straight
    case 2: { const n = [3, 4][q], v = [2.9, 2.6][q]; return play(e, run, q, { k: BEND, a: side(), n, v, w: 0.7, d: n * v + 0.05 }, 0.8); }
    // so many candles, and only two hands
    case 3: return play(e, run, q, { k: VIGIL, n: [5, 6][q], v: [5.2, 5.4][q], w: 0.9, d: [9, 9.6][q] }, 0.75);
    // a figure to be walked, line by line
    default: return play(e, run, q, { k: TRACE, a: side(), n: [3, 5][q], w: 1.2, d: [6.8, 6.9][q] }, 0.9);
  }
}
export function cantorStrike(e: Enemy, run: Run, q: number) {
  switch (e.pattern) {
    // the tune, at its height
    case 0: { const n = [8, 11][q], v = [0.98, 0.9][q]; return play(e, run, q, { k: STAFF, n, v, w: 0.7, d: 1.4 + (n - 1) * v + 0.12 }, 0.7); }
    // everything keeps time
    case 1: { const n = [9, 11][q], v = [0.8, 0.7][q]; return play(e, run, q, { k: HOP, n, v, w: 0.8, d: 0.55 + (n - 1) * v + LANDS + 0.15 }, 0.75); }
    // three keys at once, for one pair of feet
    case 2: { const n = [2, 3][q], v = [5.8, 6.2][q]; return play(e, run, q, { k: CHORD, a: [3.4, 4][q], n, v, w: 0.7, d: n * v + 0.05 }, 0.9); }
    // a censer on its chain
    case 3: return play(e, run, q, { k: CENSER, n: [4, 5][q], w: 0.8, d: [8.6, 8.8][q] }, 0.9);
    // one breath for the whole line
    default: return play(e, run, q, { k: BREATH, n: [5, 6][q], v: [0, 1.75][q], w: 0.8, d: [9.4, 11][q] }, 0.85);
  }
}

// ---------------- seen and heard ----------------
export function choirFloor(g: Gfx, e: Enemy, time: number) {
  if (e.type !== 'taper' || e.state !== 'windup') return;
  const k = clamp(e.t / songWind(e), 0, 1), hot = k > 0.7 && Math.sin(time * 34) > 0 ? 0xffffff : 0xff5464, L = RUSH * RUSH_T + 6, c = Math.cos(e.atk), s = Math.sin(e.atk);
  g.quad(e.x, e.y, e.atk, 0, -6, L, 12, 0xff3040, 0.12 + k * 0.2, 1, true);
  for (const o of [-6, 6]) g.line(e.x - s * o, e.y + c * o, e.x + c * L - s * o, e.y + s * L + c * o, hot, 0.8);
}
export function choirShow(run: Run, e: Enemy, at: (T: number) => boolean) {
  const fx = run.fx, t = e.type as Foe, c = SUNG[t];
  if (e.state === 'windup' && t !== 'taper' && at(0)) sfx.cue(`foe_${t}`, 0.8);
  if (e.state !== 'strike') return;
  if (at(0)) { fx.light(e.x, e.y, 44, c, 0.8, 0.18); if (t === 'taper') sfx.cue('foe_taper'); }
  if (t === 'taper' && Math.random() < 0.8) fx.spawn(PK.Spark, e.x, e.y - 6, rand(-14, 14), rand(-40, -10), 0.35, Math.random() < 0.5 ? 0xffffff : c, { s: 2 });
}
