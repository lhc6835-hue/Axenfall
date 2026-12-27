// Dangers without a body, called up by the last boss: pieces falling on marked ground, whole rows being cleared,
// beams turning about a point. Each screen judges its own cube against them, so they feel the same in co-op.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, mix } from '../engine/math';
import { sfx } from '../engine/audio';
import type { Run } from './run';
import { drawMachine, lasts, stepMachine } from './machines';

/** kinds 3 and up are the arcade's: machines.ts, from 12 on riddles.ts, from 23 on tricks.ts, from 36 on counts.ts, from 45 on carols.ts, from 60 on graces.ts, from 75 on blooms.ts, from 90 on hymns.ts */
export const DROP = 0, LINE = 1, SWEEP = 2;

export interface Zone {
  k: number;
  x: number;
  y: number;
  /** drop: shape * 4 + quarter turns; line, sweep: angle */
  a: number;
  /** sweep: number of arms */
  n: number;
  /** line: half its width; sweep: turning speed */
  v: number;
  /** warning time, then how long it lasts */
  w: number;
  d: number;
  dmg: number;
  c: number;
  t: number;
  hit: boolean;
  /** until it can touch the player again */
  cd: number;
  /** what this screen has worked out or noted down for it (riddles.ts) */
  mem?: number[];
}

const CELL = 15;
export const REACH = 230;
const I = [[-1.5, 0], [-0.5, 0], [0.5, 0], [1.5, 0]], O = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]];
const T = [[-1, -0.5], [0, -0.5], [1, -0.5], [0, 0.5]], Sh = [[0, -0.5], [1, -0.5], [-1, 0.5], [0, 0.5]], Z = [[-1, -0.5], [0, -0.5], [0, 0.5], [1, 0.5]];
const J = [[-1, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]], Lz = [[1, -0.5], [-1, 0.5], [0, 0.5], [1, 0.5]];
const SHAPES = [I, O, T, Sh, Z, J, Lz].flatMap((s) => [0, 1, 2, 3].map((r) => s.map(([x, y]) => (r === 0 ? [x, y] : r === 1 ? [-y, x] : r === 2 ? [-x, -y] : [y, -x]))));

/** the middle of each square of a falling piece */
const cells = (z: Zone) => SHAPES[z.a % 28].map(([u, v]) => [Math.round(z.x + u * CELL), Math.round(z.y + v * CELL)]);
const armsAt = (z: Zone) => z.a + z.v * Math.max(0, z.t - z.w);

export function updateZones(run: Run, dt: number) {
  const p = run.player;
  if (p.hopping) p.hopping--;
  for (const z of run.zones) {
    const was = z.t;
    z.t += dt;
    z.cd -= dt;
    if (z.k > SWEEP) {
      stepMachine(run, z, dt);
      continue;
    }
    const lands = was < z.w && z.t >= z.w, can = !p.dead && !run.over;
    if (z.k === DROP) {
      if (!lands) continue;
      sfx.cue('origin_block');
      run.shake(3.5, true);
      let on = false;
      for (const [cx, cy] of cells(z)) {
        run.fx.dust(cx, cy + 5, 2);
        if (Math.abs(p.x - cx) < CELL / 2 + 3 && Math.abs(p.y - cy) < CELL / 2 + 3) on = true;
      }
      run.fx.shards(z.x, z.y, 5, z.c, 0x1a1626, 0.8);
      run.fx.light(z.x, z.y, 44, z.c, 0.6, 0.16);
      // it comes from straight above: a blade in motion meets it whichever way it points
      if (on && can) run.hazard(z.dmg, p.swordAim);
    } else if (z.k === LINE) {
      if (!lands) continue;
      sfx.cue('origin_clear');
      run.shake(4, true);
      const off = (p.x - z.x) * -Math.sin(z.a) + (p.y - z.y) * Math.cos(z.a);
      if (can && Math.abs(off) < z.v + 3) run.hazard(z.dmg, z.a + (off > 0 ? -Math.PI / 2 : Math.PI / 2));
    } else {
      if (lands) sfx.cue('origin_beam');
      if (z.t < z.w || z.t > z.w + z.d || z.cd > 0 || !can) continue;
      const a0 = armsAt(z), rx = p.x - z.x, ry = p.y - z.y;
      for (let i = 0; i < z.n; i++) {
        const a = a0 + (i * TAU) / z.n, c = Math.cos(a), s = Math.sin(a), along = rx * c + ry * s;
        if (along < 10 || along > REACH || Math.abs(ry * c - rx * s) > 6) continue;
        z.cd = 0.7;
        // face the beam as it comes round, or the boss it comes from
        const side = a - (Math.sign(z.v) * Math.PI) / 2;
        run.hazard(z.dmg, p.sword.guards(side) ? side : Math.atan2(-ry, -rx));
        break;
      }
    }
  }
  run.zones = run.zones.filter((z) => z.t < z.w + (z.k > SWEEP ? lasts(z) : z.k === DROP ? 0.7 : z.k === LINE ? 0.34 : z.d + 0.2));
}

/** one square of a piece, flat as a tile */
function tile(g: Gfx, x: number, y: number, half: number, c: number, a = 1) {
  const x0 = Math.round(x - half), y0 = Math.round(y - half), w = Math.round(half * 2);
  if (a < 1) return g.rectBlend(x0, y0, w, w, c, a);
  g.rect(x0 - 1, y0 - 1, w + 2, w + 2, 0x0c0a14);
  g.rect(x0, y0, w, w, mix(c, 0xffffff, 0.45));
  g.rect(x0 + 1, y0 + 1, w - 2, w - 2, c);
  g.rect(x0 + 4, y0 + 4, w - 8, w - 8, mix(c, 0x000000, 0.28));
}

/** `over`: the parts that stand above the bodies */
export function drawZones(g: Gfx, zones: Zone[], clock: number, over: boolean, px: number, py: number) {
  const blink = Math.sin(clock * 34) > 0;
  for (const z of zones) {
    if (z.k > SWEEP) {
      drawMachine(g, z, clock, over, px, py);
      continue;
    }
    const k = clamp(z.t / z.w, 0, 1), after = z.t - z.w;
    if (z.k === DROP) {
      const cs = cells(z);
      if (!over) {
        if (after < 0) {
          for (const [x, y] of cs) {
            const h = CELL / 2;
            g.rectBlend(x - 7, y - 7, CELL, CELL, 0x000000, 0.4);
            g.rectBlend(Math.round(x - h * k), Math.round(y - h * k), Math.round(CELL * k), Math.round(CELL * k), 0xff3040, 0.2 + k * 0.25);
          }
          const line = k > 0.65 && blink ? 0xffffff : 0xff5464;
          for (const [x, y] of cs) {
            const same = (dx: number, dy: number) => cs.some(([a, b]) => Math.abs(a - x - dx) < 3 && Math.abs(b - y - dy) < 3);
            if (!same(0, -CELL)) g.rect(x - 7, y - 7, CELL, 1, line);
            if (!same(0, CELL)) g.rect(x - 7, y + 7, CELL, 1, line);
            if (!same(-CELL, 0)) g.rect(x - 7, y - 7, 1, CELL, line);
            if (!same(CELL, 0)) g.rect(x + 7, y - 7, 1, CELL, line);
          }
        } else if (after < 0.32) for (const [x, y] of cs) tile(g, x, y, CELL / 2, mix(z.c, 0xffffff, Math.max(0, 1 - after * 9)));
        else {
          // locked, it clears away square by square
          const f = (after - 0.32) / 0.38;
          cs.forEach(([x, y], i) => {
            const q = 1 - clamp(f * 1.8 - i * 0.25, 0, 1);
            if (q > 0) tile(g, x, y, (CELL / 2) * q, 0xffffff, q * 0.8);
          });
        }
      } else if (after < 0 && after > -0.24) {
        const f = -after / 0.24, up = (1 - (1 - f) * (1 - f)) * 150;
        for (const [x, y] of cs) tile(g, x, y - up, CELL / 2, z.c);
      }
    } else if (z.k === LINE) {
      const c = Math.cos(z.a), s = Math.sin(z.a), R = 340;
      const at = (u: number, v: number) => [z.x + u * c - v * s, z.y + u * s + v * c] as const;
      const band = (h: number, col: number, a: number) => g.poly([...at(-R, -h), ...at(R, -h), ...at(R, h), ...at(-R, h)], col, a, true);
      if (after < 0 && !over) {
        band(z.v, 0x000000, 0.3);
        band(z.v * k, 0xff3040, 0.16 + k * 0.2);
        for (const v of [-z.v, z.v]) g.line(...at(-R, v), ...at(R, v), k > 0.65 && blink ? 0xffffff : 0xff5464, 0.9);
      } else if (after >= 0 && over) {
        // the row flashes and empties from the middle outward
        const f = after / 0.34, gap = f * R;
        for (let u = -R; u < R; u += 12) {
          if (Math.abs(u) < gap) continue;
          const q = z.v * (1 - f * 0.5);
          g.poly([...at(u, -q), ...at(u + 11, -q), ...at(u + 11, q), ...at(u, q)], f < 0.35 ? 0xffffff : z.c, 1 - f * 0.6, true);
        }
        g.glowLine(...at(-R, 0), ...at(R, 0), z.v * 1.8, z.c, 0.7 * (1 - f));
      }
    } else {
      const a0 = armsAt(z), end = z.t - z.w - z.d, live = after >= 0 && end < 0;
      for (let i = 0; i < z.n; i++) {
        const a = a0 + (i * TAU) / z.n, c = Math.cos(a), s = Math.sin(a), x0 = z.x + c * 20, y0 = z.y + s * 20, x1 = z.x + c * REACH, y1 = z.y + s * REACH;
        if (!over) {
          if (after < 0) {
            g.line(x0, y0, z.x + c * REACH * k, z.y + s * REACH * k, k > 0.7 && blink ? 0xffffff : 0xff5464, 0.4 + k * 0.5);
            // which way it will turn
            const b = a + Math.sign(z.v) * 0.28 * k;
            for (let q = 40; q < REACH; q += 26) g.px(z.x + Math.cos(b) * q, z.y + Math.sin(b) * q, 0xff8a96, 0.9);
          }
        } else if (live || (end >= 0 && end < 0.2)) {
          const w = live ? Math.min(1, after / 0.12) * (3.2 + Math.sin(clock * 40 + i) * 0.5) : 3 * (1 - end / 0.2);
          g.glowLine(x0, y0, x1, y1, 11, z.c, 0.5);
          g.beam(x0, y0, x1, y1, w + 1.4, z.c);
          g.beam(x0, y0, x1, y1, Math.max(0.8, w - 0.8), 0xffffff);
        }
      }
    }
  }
}
