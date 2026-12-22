// The awakened powers of the eight relics: each one is something its king did, turned round on the kings.
import { TAU, angDiff, clamp, ease, mix, rand } from '../engine/math';
import type { Gfx } from '../engine/gfx';
import { sfx } from '../engine/audio';
import { LegendAwakening } from './awakenLegend';
import type { Enemy } from './enemies';
import { PK } from './fx';
import type { GunCtl, SwordCtl } from './weapons';

type Ramp = readonly [number, number, number, number];
interface Hung { x: number; y: number; a: number; t: number; go: number; n: number }

/** four rows of a well, nine columns settled; the tenth waits for the long piece */
const WELL = ['AAABEEFFF', 'CABBEEGGF', 'CCDBHHHGG', 'CDDDHIIII'];
/** the order the pieces come down in, and their shades */
const FALL = 'DICHBGAEF', GOLDS = [0xf4c860, 0xffe49a, 0xd89a34, 0xffd27a, 0xe8b04a];

/** a flat square with a lit top edge */
function tile(g: Gfx, x: number, y: number, a: number, w: number, d: number, m: number, l: number, f = 1) {
  if (w < 1) return;
  const h = w / 2;
  g.quad(x, y, a, -h, -h, w, w, d, f);
  if (w < 4) return;
  g.quad(x, y, a, -h + 1, -h + 1, w - 2, w - 2, m, f);
  g.quad(x, y, a, -h + 1, -h + 1, w - 2, Math.max(1, w * 0.18), l, f);
}

export class RelicAwakening extends LegendAwakening {
  private hung = new Map<SwordCtl, Hung[]>();
  private turns = new WeakMap<SwordCtl, number>();

  // ====================================================================
  // guns: the arsenal calls these when a relic's own round has done its work
  // ====================================================================
  landed(gun: GunCtl, e: Enemy, x: number, y: number) {
    if (gun.def.id === 'g_rime') {
      if (this.count(gun) % 12 === 0) this.flake(gun, e, gun.dmg() * 13, gun.def.awake!.ramp);
      return;
    }
    super.landed(gun, e, x, y);
  }
  burst(gun: GunCtl, x: number, y: number) {
    const r = gun.def.awake!.ramp;
    switch (gun.def.id) {
      case 'g_lord':
        if (this.count(gun) % 3 === 0) this.board(gun, x, y, gun.dmg() * 1.5, r);
        return;
      case 'g_dusk': return this.eclipse(gun, x, y, gun.dmg() * 3, r);
      case 'g_origin':
        if (this.count(gun) % 2 === 0) this.well(gun, x, y, gun.dmg() * 2.1);
        return;
    }
    super.burst(gun, x, y);
  }

  /** a chequered floor unrolls; the dark squares go up first, then the red ones */
  private board(gun: GunCtl, x: number, y: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, C = 19, N = 2, T0 = 0.16, T1 = 0.38, all = 0.8;
    sfx.cue('aw_board');
    this.scene(all, true, (g, k, t) => {
      const open = ease.outCubic(Math.min(1, t / 0.14)), f = 1 - clamp((k - 0.7) / 0.3, 0, 1);
      for (let i = -N; i <= N; i++)
        for (let j = -N; j <= N; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) > open * (N + 0.99)) continue;
          const odd = (i + j) & 1;
          g.quad(x + i * C, y + j * C, 0, -C / 2, -C / 2, C, C, odd ? d : m, (odd ? 0.8 : 0.55) * f, 1, true);
        }
      const w = (N + 0.5) * C * open;
      for (const e of [-1, 1]) {
        g.quad(x, y, 0, -w, e * w - 1, w * 2, 2, s, f, 1, true);
        g.quad(x, y, 0, e * w - 1, -w, 2, w * 2, s, f, 1, true);
      }
    });
    for (const beat of [0, 1])
      this.after(beat ? T1 : T0, () => {
        const met = new Set<Enemy>();
        for (let i = -N; i <= N; i++)
          for (let j = -N; j <= N; j++) if (((i + j) & 1) !== beat) this.area(x + i * C, y + j * C, C * 0.5, dmg, 'gun', 130, !!beat, puppet, met);
        this.scene(0.36, false, (g, _k, t) => {
          for (let i = -N; i <= N; i++)
            for (let j = -N; j <= N; j++) {
              if (((i + j) & 1) !== beat) {
                const q = clamp((t - (Math.abs(i) + Math.abs(j)) * 0.018) / 0.28, 0, 1);
                if (q <= 0 || q >= 1) continue;
                const up = q < 0.25 ? ease.outBack(q / 0.25) : 1 - ease.inCubic((q - 0.25) / 0.75);
                tile(g, x + i * C, y + j * C, 0, (C - 2) * up, d, q < 0.16 ? 0xffffff : beat ? l : m, s);
              }
            }
          g.glow(x, y, C * 3.2, 0xff4a30, 0.5 * (1 - t / 0.36));
        });
        for (let i = 0; i < 5; i++) run.fx.chunk(x + rand(-38, 38), y + rand(-38, 38), rand(-60, 60), rand(-170, -60), beat ? l : m, 3, 3, rand(0.6, 1));
        run.fx.light(x, y, 90, 0xff5a3a, 0.9, 0.18);
        if (!puppet) run.shake(3 + beat * 1.6);
        sfx.cue('aw_board_up', beat ? 1 : 0.8, beat ? 0.84 : 1);
      });
  }

  /** the two moons meet on one spot: the light goes out, then breaks round the rim */
  private eclipse(gun: GunCtl, x: number, y: number, dmg: number, [, m, l, s]: Ramp) {
    const run = this.run, T = 0.17, R = 17, b = rand(-0.6, 0.6), ux = Math.cos(b), uy = Math.sin(b), off = rand(0, TAU);
    sfx.cue('aw_eclipse');
    this.scene(0.66, false, (g, _k, t) => {
      if (t < T) {
        // a sun and a moon slide over each other
        const q = 1 - ease.inCubic(t / T), D = 40 * q;
        g.disc(x - ux * D, y - uy * D, R - 3, l);
        g.disc(x - ux * D, y - uy * D, R - 6, s);
        g.glow(x - ux * D, y - uy * D, 34, l, 0.6);
        g.disc(x + ux * D, y + uy * D, R - 3, m);
        g.disc(x + ux * D, y + uy * D, R - 5, 0x160a28);
        return;
      }
      const k = (t - T) / (0.66 - T), f = 1 - ease.inCubic(k), grow = ease.outBack(Math.min(1, k * 4));
      // the corona: long and short rays by turns
      for (let i = 0; i < 16; i++) {
        const q = off + (i * TAU) / 16 + t * 0.5, L = (i % 2 ? 14 : 27) * grow * f, w = 0.09;
        g.tri(x + Math.cos(q - w) * R, y + Math.sin(q - w) * R, x + Math.cos(q + w) * R, y + Math.sin(q + w) * R, x + Math.cos(q) * (R + L), y + Math.sin(q) * (R + L), i % 2 ? m : l, f);
      }
      g.glow(x, y, 62, l, 0.75 * f);
      g.disc(x, y, R * f + 2.4 * f, s);
      g.disc(x, y, R * f, 0x0c0616);
      if (f > 0.1) g.hole(x, y, R * f);
      // the diamond: one point of light left on the rim
      const q = off + 0.8, dx = x + Math.cos(q) * R * f, dy = y + Math.sin(q) * R * f, z = 5 * f * (k < 0.5 ? 1 : 1 - (k - 0.5) * 2);
      if (z > 0.6) {
        g.tri(dx - z * 2, dy, dx + z * 2, dy, dx, dy - z * 0.5, 0xffffff);
        g.tri(dx - z * 2, dy, dx + z * 2, dy, dx, dy + z * 0.5, 0xffffff);
        g.tri(dx, dy - z * 2, dx, dy + z * 2, dx + z * 0.5, dy, 0xffffff);
        g.tri(dx, dy - z * 2, dx, dy + z * 2, dx - z * 0.5, dy, 0xffffff);
        g.glow(dx, dy, 18, 0xffffff, 0.7 * f);
      }
    });
    this.after(T, () => {
      this.area(x, y, 46, dmg, 'gun', 110, true, gun.puppet);
      run.fx.ring(x, y, R, 50, 0.3, l, 2);
      run.fx.sparks(x, y, 0, Math.PI, 10, 210, l, s, 0.3);
      run.fx.light(x, y, 110, l, 1, 0.2);
      if (!gun.puppet) run.shake(2.6);
    });
  }

  /** frost gathers in the foe until a snowflake opens out of it, branch by branch, and breaks */
  private flake(gun: GunCtl, e: Enemy, dmg: number, [, m, l, s]: Ramp) {
    const run = this.run, x = e.x, y = e.y - e.z, R = 66 + e.r * 0.5, T = 0.2, BREAK = 0.46, rot = rand(0, TAU / 6), puppet = gun.puppet;
    // where the side branches leave an arm, and how long they are
    const twigs = [[0.34, 0.3], [0.56, 0.24], [0.76, 0.14]] as const;
    sfx.cue('aw_flake');
    this.scene(BREAK, false, (g, _k, t) => {
      const q = ease.outCubic(Math.min(1, t / T)), lit = t < T + 0.05 ? 1 : 0.4, pulse = clamp((t - BREAK + 0.08) / 0.08, 0, 1);
      const c = mix(l, 0xffffff, pulse);
      for (let i = 0; i < 6; i++) {
        const b = rot + (i * TAU) / 6, ca = Math.cos(b), sa = Math.sin(b), L = R * q;
        const w = 3.4;
        g.glowLine(x, y, x + ca * L, y + sa * L, 9, l, 0.3 * lit);
        g.tri(x - sa * w, y + ca * w, x + ca * L, y + sa * L, x + sa * w, y - ca * w, m);
        g.tri(x - sa * w * 0.5, y + ca * w * 0.5, x + ca * L, y + sa * L, x + sa * w * 0.5, y - ca * w * 0.5, c);
        for (const [at, len] of twigs) {
          const z = clamp((q - at) / 0.24, 0, 1) * len * R;
          if (z < 1) continue;
          const bx = x + ca * R * at, by = y + sa * R * at;
          for (const o of [-1.05, 1.05]) {
            const tx = bx + Math.cos(b + o) * z, ty = by + Math.sin(b + o) * z;
            g.beam(bx, by, tx, ty, 2.6, m, 1);
            g.beam(bx, by, tx, ty, 1.2, c, 1);
          }
        }
        // a small plate at the tip
        if (q > 0.96) tile(g, x + ca * L, y + sa * L, b + Math.PI / 4, 6, m, c, s);
      }
      // the heart is a hexagon
      const h = 11 * q, pts: number[] = [];
      for (let i = 0; i < 6; i++) pts.push(x + Math.cos(rot + ((i + 0.5) * TAU) / 6) * h, y + Math.sin(rot + ((i + 0.5) * TAU) / 6) * h);
      g.poly(pts, m, 0.85);
      g.poly(pts.map((v, i) => (i % 2 ? y + (v - y) * 0.62 : x + (v - x) * 0.62)), c);
      g.glow(x, y, R * 1.1, l, 0.25 + 0.5 * pulse);
    });
    this.after(T * 0.7, () => {
      this.area(x, y, R, dmg * 0.5, 'gun', 40, false, puppet);
      run.fx.light(x, y, 100, l, 0.8, 0.2);
    });
    this.after(BREAK, () => {
      this.area(x, y, R, dmg * 0.5, 'gun', 130, true, puppet);
      for (let i = 0; i < 12; i++) {
        const b = rot + (i * TAU) / 6, at = (i < 6 ? 0.42 : 0.86) * R;
        run.fx.shards(x + Math.cos(b) * at, y + Math.sin(b) * at, 1, s, m, 1, b, 0.6);
      }
      run.fx.ring(x, y, R * 0.5, R + 10, 0.24, l, 1.6);
      if (!puppet) run.shake(2.6);
      sfx.cue('aw_flake_break');
    });
  }

  /** a well comes down over the foe, fills but for one column, and the long piece clears four rows at once */
  private well(gun: GunCtl, x: number, y: number, dmg: number) {
    const run = this.run, puppet = gun.puppet, C = 12, W = C * 10, H = C * 4, x0 = x - W / 2, y0 = y - H / 2;
    const STEP = 0.028, DROP = 0.11, LONG = 0.4, HIT = LONG + 0.12, GAP = 0.05, END = HIT + GAP * 4 + 0.16;
    sfx.cue('aw_well');
    this.scene(END, false, (g, _k, t) => {
      const inn = ease.outCubic(Math.min(1, t / 0.1)), done = clamp((t - END + 0.14) / 0.14, 0, 1);
      // walls and floor of the well
      g.rect(x0, y0, W, H, 0x0a0812, 0.5 * inn * (1 - done));
      for (const [u, v, w, h] of [[-3, -14, 2, H + 17], [W + 1, -14, 2, H + 17], [-3, H + 1, W + 6, 2]]) g.rect(x0 + u, y0 + v, w, h, 0xe8b84c, inn * (1 - done));
      const cell = (cx: number, cy: number, c: number) => {
        g.rect(cx + 0.5, cy + 0.5, C - 1, C - 1, 0x8f641e);
        g.rect(cx + 1.5, cy + 1.5, C - 3, C - 3, c);
        g.rect(cx + 1.5, cy + 1.5, C - 3, 2, 0xfff0c0);
      };
      for (let j = 0; j < 4; j++) {
        const ct = HIT + (3 - j) * GAP, wipe = clamp((t - ct) / 0.13, 0, 1), white = t > LONG + 0.1;
        for (let i = 0; i < 10; i++) {
          if (Math.abs(i - 4.5) / 5 < wipe) continue;
          let fall: number, c: number;
          if (i < 9) {
            const n = FALL.indexOf(WELL[j][i]);
            fall = clamp((t - 0.04 - n * STEP) / DROP, 0, 1);
            c = GOLDS[n % GOLDS.length];
          } else {
            fall = clamp((t - LONG) / 0.09, 0, 1);
            c = 0xffffff;
          }
          if (fall <= 0) continue;
          const lift = (1 - fall * fall) * (i < 9 ? 70 : 110);
          cell(x0 + i * C, y0 + j * C - lift, white ? mix(c, 0xffffff, 0.75) : c);
          if (i === 9 && fall < 1) g.glow(x0 + (i + 0.5) * C, y0 + (j + 0.5) * C - lift, 14, 0xffe49a, 0.4);
        }
        if (wipe > 0 && wipe < 1) g.glowLine(x0, y0 + (j + 0.5) * C, x0 + W, y0 + (j + 0.5) * C, 12, 0xffd86a, 0.9 * (1 - wipe));
      }
    });
    for (let j = 0; j < 4; j++)
      this.after(HIT + j * GAP, () => {
        if (!puppet) {
          for (const e of run.enemies) {
            if (e.dead || Math.abs(e.x - x) > W / 2 + e.r || Math.abs(e.y - y) > H / 2 + e.r) continue;
            run.damageEnemy(e, dmg, Math.sign(e.x - x) * 60, 0, j === 3, 'gun');
          }
          run.shake(1.6 + j);
        }
        const yy = y0 + (3.5 - j) * C;
        for (let i = 0; i < 5; i++) run.fx.chunk(x0 + rand(0, W), yy, rand(-90, 90), rand(-150, -40), GOLDS[i % 5], 3, 3, rand(0.6, 1));
        if (j === 3) {
          run.fx.light(x, y, 140, 0xffd070, 1.1, 0.25);
          if (!puppet) run.hitstop(0.05);
        }
        sfx.cue('aw_well_clear', 0.75 + j * 0.08, 0.84 + j * 0.13);
      });
  }

  // ====================================================================
  // blades
  // ====================================================================
  cut(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean): void {
    const r = sw.def.awake!.ramp;
    switch (sw.def.id) {
      case 's_lord': return this.tower(sw, px, py, a, side, dmg * 2.1, fin, r);
      case 's_dusk': return this.hang(sw, px, py, a, side, dmg, r);
      case 's_rime': return this.aurora(sw, px, py, a, side, dmg * 0.5, fin);
      case 's_origin': return this.seals(sw, px, py, a, dmg);
    }
    super.cut(sw, px, py, a, side, dmg, fin);
  }

  /** a tower of red blocks goes up beside the wielder and comes down along the cut */
  private tower(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, N = fin ? 8 : 6, S = fin ? 19 : 17, UP = 0.15, DOWN = 0.3, END = 0.62;
    const x = px + Math.cos(a) * 16, y = py + Math.sin(a) * 16;
    // it stands upright on the screen, unless that is the way it has to fall
    const b0 = Math.abs(angDiff(a, -Math.PI / 2)) > 0.75 ? -Math.PI / 2 : a - side * 1.9, turn = angDiff(b0, a);
    let hit = false;
    sfx.cue('aw_tower');
    this.actor(
      (_dt, t) => {
        if (t >= DOWN && !hit) {
          hit = true;
          const L = S * N, ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L;
          this.along(x, y, ex, ey, S * 0.5 + 6, dmg, 'shot', -Math.sin(a) * 60 + Math.cos(a) * 120, Math.cos(a) * 60 + Math.sin(a) * 120, true, puppet);
          this.scene(0.9, true, (g, k) => {
            // broken slabs in the floor where it lay
            for (let i = 0; i < N; i++) g.quad(x, y, a, i * S + 1.5, -S / 2 - 1, S - 3, S + 2, 0x16060a, 0.55 * (1 - k), 1, true);
          });
          for (let i = 0; i < N; i++) {
            const u = (i + 0.5) * S, bx = x + Math.cos(a) * u, by = y + Math.sin(a) * u;
            run.fx.dust(bx, by, 2);
            run.fx.chunk(bx, by, rand(-110, 110), rand(-170, -60), i % 2 ? m : l, 4, 4, rand(0.7, 1.2));
          }
          run.fx.light((x + ex) / 2, (y + ey) / 2, 130, 0xff5a3a, 1, 0.22);
          if (!puppet) {
            run.shake(fin ? 8 : 5.5);
            run.hitstop(fin ? 0.06 : 0.035);
          }
          sfx.cue('aw_tower_fall', fin ? 1 : 0.85, fin ? 0.85 : 1);
        }
        return t > END;
      },
      (g, t) => {
        const q = clamp((t - UP) / (DOWN - UP), 0, 1), b = b0 + turn * q * q * q, ca = Math.cos(b), sa = Math.sin(b);
        const out = clamp((t - DOWN - 0.06) / (END - DOWN - 0.06), 0, 1);
        if (q > 0.3 && q < 1)
          for (let i = 1; i <= 4; i++) {
            // the sweep of the falling end
            const w = b0 + turn * Math.max(0, q - i * 0.07) ** 3, R = S * N * (1 - i * 0.02);
            g.beam(x + Math.cos(w) * R * 0.45, y + Math.sin(w) * R * 0.45, x + Math.cos(w) * R, y + Math.sin(w) * R, 5 - i, l, 0.34 - i * 0.06);
          }
        for (let i = 0; i < N; i++) {
          const born = clamp((t - (i * UP * 0.8) / N) / 0.05, 0, 1);
          if (born <= 0) break;
          // once down, the courses jump apart and shrink
          const jump = out > 0 ? Math.sin(Math.min(1, out * 1.6) * Math.PI) * 5 * (i % 2 ? 1 : -1) : 0;
          const u = (i + 0.5) * S, w = (S - 1) * born * (1 - ease.inCubic(out));
          const bx = x + ca * u - sa * jump, by = y + sa * u + ca * jump;
          tile(g, bx, by, b, w, d, hit && t < DOWN + 0.05 ? 0xffffff : i % 2 ? m : mix(m, l, 0.4), l);
          if (i === N - 1 && w > 6)
            for (const e of [-1, 0, 1]) {
              // battlements
              const mx = bx + ca * (w * 0.5 + 2) - sa * e * w * 0.36, my = by + sa * (w * 0.5 + 2) + ca * e * w * 0.36;
              g.quad(mx, my, b, -2.4, -2.4, 4.8, 4.8, d);
              g.quad(mx, my, b, -1.6, -1.6, 3.4, 3.4, s);
            }
        }
        g.glow(x + (ca * S * N) / 2, y + (sa * S * N) / 2, S * N * 0.5, 0xff4a30, 0.35 * (1 - out));
      },
    );
  }

  /** every cut leaves its moon hanging in the air; the fifth calls them all down on one foe */
  private hang(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, [d, , l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, FULL = 5, R = 20, KEEP = 7;
    const list = this.hung.get(sw) ?? [];
    this.hung.set(sw, list);
    const n = list.length, H: Hung = { x: px + Math.cos(a) * 30, y: py + Math.sin(a) * 30, a: a + side * rand(0.15, 0.5), t: 0, go: -1, n };
    const met = new Set<Enemy>(), touched = new Set<Enemy>();
    const col = mix(0x8a5ae0, l, n / (FULL - 1));
    let to: Enemy | undefined, past = 0;
    const put = this.actor(
      (dt) => {
        H.t += dt;
        if (H.go < 0) {
          this.area(H.x, H.y, R * 0.8, dmg * 0.3, 'shot', 40, false, puppet, touched);
          if (H.t < KEEP) return;
          const i = list.indexOf(H);
          if (i >= 0) list.splice(i, 1);
          return true;
        }
        H.go -= dt;
        if (H.go > 0) return;
        H.go = 0;
        if (!to && !past) to = this.mark(px, py, 300);
        if (to && !to.dead && !past) {
          H.a = Math.atan2(to.y - H.y, to.x - H.x);
          if (Math.hypot(to.x - H.x, to.y - H.y) < 18) {
            past = 0.001;
            run.fx.crescent(to.x, to.y, to.r + 9, H.a - 1.1, H.a + 1.1, 3, col, 0.24);
            run.fx.sparks(to.x, to.y, H.a, 0.7, 5, 210, col, s, 0.2);
            sfx.cue('aw_moon_fly', 0.7 + H.n * 0.07, 0.86 + H.n * 0.08);
          }
        } else past += dt;
        H.x += Math.cos(H.a) * 620 * dt;
        H.y += Math.sin(H.a) * 620 * dt;
        this.area(H.x, H.y, R * 0.8, dmg * 0.85, 'shot', 90, H.n === FULL - 1, puppet, met);
        return past > 0.16 || H.t > KEEP + 2;
      },
      (g) => {
        const fly = H.go === 0, f = fly ? 1 - clamp(past / 0.16, 0, 1) : clamp((KEEP - H.t) / 0.5, 0, 1), born = ease.outBack(Math.min(1, H.t / 0.12));
        const ca = Math.cos(H.a), sa = Math.sin(H.a), bob = fly ? 0 : Math.sin(H.t * 3 + H.n) * 1.4;
        const cx = H.x - ca * R * 0.8, cy = H.y - sa * R * 0.8 + bob, w = 6.4 * born * f;
        if (w < 0.6) return;
        if (fly) g.beam(H.x - ca * 34, H.y - sa * 34, H.x, H.y, 7 * f, col, 0.35);
        g.arc(cx, cy, R, w, H.a - 1, H.a + 1, d);
        g.arc(cx, cy, R + 0.6, w * 0.66, H.a - 0.9, H.a + 0.9, col);
        g.arc(cx, cy, R + 1.6, Math.max(1, w * 0.24), H.a - 0.7, H.a + 0.7, s);
        g.glow(H.x, H.y + bob, 24, col, (fly ? 0.6 : 0.34) * f);
      },
    );
    if (!put) return;
    list.push(H);
    sfx.cue('aw_moon_hang', 0.8, 0.9 + n * 0.09);
    if (list.length < FULL) return;
    list.forEach((h, i) => (h.go = 0.16 + i * 0.055));
    this.hung.set(sw, []);
  }

  /** five curtains of light open round the point of the thrust and turn once over whoever stands there */
  private aurora(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean) {
    const run = this.run, puppet = sw.puppet, R = fin ? 92 : 74, T = fin ? 0.72 : 0.56, D = 74;
    const x = px + Math.cos(a) * D, y = py + Math.sin(a) * D, spin = side * (fin ? 2.6 : 2.1);
    const bands = [0xe8fff8, 0x7affd0, 0x4ae0e8, 0x5a9aff, 0x9a6aff, 0xc05aff];
    sfx.cue('aw_aurora', 1, fin ? 0.88 : 1);
    this.scene(T, false, (g, k, t) => {
      const open = ease.outCubic(Math.min(1, k / 0.25)), f = 1 - clamp((k - 0.68) / 0.32, 0, 1), rot = a + spin * ease.outCubic(k), L = R * open, n = bands.length;
      const at = (arm: number, i: number, back: number): [number, number] => {
        const u = i / n, b = rot + (arm * TAU) / 5 - side * back + Math.sin(u * 5 - t * 9 + arm) * 0.1 * u;
        return [x + Math.cos(b) * (6 + u * L), y + Math.sin(b) * (6 + u * L)];
      };
      for (let arm = 0; arm < 5; arm++)
        for (let i = 0; i < n; i++) {
          const [ax, ay] = at(arm, i, 0), [bx, by] = at(arm, i + 1, 0);
          let [px0, py0] = [ax, ay], [qx0, qy0] = [bx, by];
          // the cloth trails behind the bright hem, fainter fold by fold
          for (let z = 1; z <= 3; z++) {
            const [cx, cy] = at(arm, i, z * 0.17), [dx, dy] = at(arm, i + 1, z * 0.17), o = (0.56 - z * 0.14) * f;
            g.tri(px0, py0, qx0, qy0, dx, dy, bands[i], o, true);
            g.tri(px0, py0, dx, dy, cx, cy, bands[i], o, true);
            px0 = cx; py0 = cy; qx0 = dx; qy0 = dy;
          }
          g.beam(ax, ay, bx, by, 2.4 * f + 0.6, mix(bands[i], 0xffffff, 0.35), f);
          if (i % 2) g.glow(bx, by, 20, bands[i], 0.22 * f);
        }
      tile(g, x, y, rot + Math.PI / 4, 13 * f, 0x3a7ab0, 0xc8f8ff, 0xffffff);
      g.glow(x, y, 26, 0x8af0ff, 0.5 * f);
    });
    const beats = fin ? 4 : 3;
    for (let i = 0; i < beats; i++)
      this.after(0.08 + (i * T * 0.62) / beats, () => {
        this.area(x, y, R, dmg, 'shot', 30, i === beats - 1, puppet);
        run.fx.spawn(PK.Star, x + rand(-R, R) * 0.7, y + rand(-R, R) * 0.7, 0, -20, 0.4, 0xc8fff0, { s: 2 });
      });
    run.fx.light(x, y, R + 40, 0x6affe0, 0.7, T * 0.8);
  }

  /** the seals of the three kings by turns; the fourth cut brings them together */
  private seals(sw: SwordCtl, px: number, py: number, a: number, dmg: number) {
    const run = this.run, fx = run.fx, puppet = sw.puppet, turn = (this.turns.get(sw) ?? 0) % 4;
    this.turns.set(sw, turn + 1);
    const e = this.mark(px, py, 150), x = e ? e.x : px + Math.cos(a) * 66, y = e ? e.y : py + Math.sin(a) * 66;
    if (turn === 0) {
      // red: three blocks drop in a row
      const met = new Set<Enemy>();
      for (let i = -1; i <= 1; i++) {
        const bx = x + i * 27, wait = 0.04 + (i + 1) * 0.05, FALLS = 0.13;
        this.scene(wait + FALLS + 0.24, false, (g, _k, t) => {
          const q = clamp((t - wait) / FALLS, 0, 1), out = clamp((t - wait - FALLS) / 0.24, 0, 1);
          if (t < wait) return;
          const h = (1 - q * q) * 120, w = 25 * (1 - ease.inCubic(out));
          g.rect(bx - 12, y + 11, 24, 2, 0xff5a3a, 0.7 * q * (1 - out));
          if (q < 1) g.beam(bx, y - h - 34, bx, y - h, 14, 0xff4a30, 0.35);
          tile(g, bx, y - h, 0, w, 0x6e1620, out > 0 && out < 0.2 ? 0xffffff : 0xd8382e, 0xff8a6a);
          g.glow(bx, y - h, 26, 0xff4a30, 0.45 * (1 - out));
        });
        this.after(wait + FALLS, () => {
          this.area(bx, y, 17, dmg * 0.95, 'shot', 90, false, puppet, met);
          for (let j = 0; j < 3; j++) fx.chunk(bx, y, rand(-90, 90), rand(-130, -40), 0xd8382e, 3, 3, 0.8);
          if (!puppet) run.shake(2);
          sfx.cue('aw_seal_red', 0.8, 1.1 - (i + 1) * 0.09);
        });
      }
    } else if (turn === 1) {
      // dusk: a cross of two long cuts, one after the other
      for (const i of [0, 1]) {
        const b = a + (i ? -0.8 : 0.8), ca = Math.cos(b), sa = Math.sin(b), L = 78, c = i ? 0xff9a4a : 0x9a6aff;
        this.after(0.04 + i * 0.09, () => {
          this.along(x - ca * L, y - sa * L, x + ca * L, y + sa * L, 9, dmg * 0.55, 'shot', ca * 60, sa * 60, !!i, puppet);
          this.scene(0.3, false, (g, k) => {
            const q = ease.outCubic(Math.min(1, k * 5)), f = 1 - k, ex = x - ca * L + ca * L * 2 * q, ey = y - sa * L + sa * L * 2 * q, w = 8 * f;
            const mx = (x - ca * L + ex) / 2, my = (y - sa * L + ey) / 2;
            g.tri(x - ca * L, y - sa * L, mx - sa * w, my + ca * w, ex, ey, c);
            g.tri(x - ca * L, y - sa * L, mx + sa * w, my - ca * w, ex, ey, c);
            g.beam(x - ca * L * 0.8, y - sa * L * 0.8, ex, ey, w * 0.4 + 0.8, 0xfff4dc, 1);
            g.glowLine(x - ca * L, y - sa * L, ex, ey, 14, c, 0.6 * f);
          });
          fx.light(x, y, 80, c, 0.8, 0.14);
          sfx.cue('aw_seal_dusk', 0.85, i ? 1.16 : 0.96);
        });
      }
    } else if (turn === 2) {
      // frost: a star of five spikes
      const off = rand(0, TAU);
      this.after(0.06, () => {
        this.area(x, y, 52, dmg * 1.05, 'shot', 100, true, puppet);
        sfx.cue('aw_seal_ice');
        fx.light(x, y, 90, 0x8af0ff, 0.9, 0.18);
        this.scene(0.4, false, (g, k) => {
          const q = ease.outBack(Math.min(1, k * 5)), f = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
          for (let i = 0; i < 5; i++) {
            const b = off + (i * TAU) / 5, w = 0.62, R = 60 * q, r0 = 17 * f;
            const lx = x + Math.cos(b - w) * r0, ly = y + Math.sin(b - w) * r0, rx = x + Math.cos(b + w) * r0, ry = y + Math.sin(b + w) * r0, ex = x + Math.cos(b) * R, ey = y + Math.sin(b) * R;
            g.tri(lx, ly, rx, ry, ex, ey, 0x4aa8cc, f);
            g.tri(x, y, rx, ry, ex, ey, k < 0.12 ? 0xffffff : 0xc8f4ff, f);
          }
          g.glow(x, y, 60, 0x8af0ff, 0.5 * f);
        });
        this.after(0.24, () => {
          for (let i = 0; i < 5; i++) fx.shards(x + Math.cos(off + (i * TAU) / 5) * 38, y + Math.sin(off + (i * TAU) / 5) * 38, 1, 0xd8f8ff, 0x6ab8d8, 0.9);
        });
      });
    } else {
      // the end: three seals close in, a dark cube opens where they meet
      const T = 0.24, off = rand(0, TAU);
      sfx.cue('aw_seal_end');
      this.scene(0.74, false, (g, _k, t) => {
        if (t < T) {
          const q = ease.inCubic(t / T), D = 58 * (1 - q);
          for (let i = 0; i < 3; i++) {
            const b = off + (i * TAU) / 3 + q * 2.4, sx = x + Math.cos(b) * D, sy = y + Math.sin(b) * D, c = [0xff4a3a, 0xff9a4a, 0x8af0ff][i];
            for (let j = 1; j < 5; j++) g.disc(x + Math.cos(b - j * 0.14) * D, y + Math.sin(b - j * 0.14) * D, 5 - j, c, 0.4 - j * 0.07);
            if (i === 0) tile(g, sx, sy, 0, 14, 0x6e1620, 0xd8382e, 0xff8a6a);
            else if (i === 1) g.arc(sx, sy, 7, 4, b - 1.5, b + 1.5, 0xffa860);
            else for (const v of [-1, 1]) g.tri(sx - 6, sy, sx + 6, sy, sx, sy + v * 9, v < 0 ? 0xffffff : 0x7ad0ee);
            g.glow(sx, sy, 20, c, 0.6);
          }
          return;
        }
        const k = (t - T) / (0.74 - T), f = 1 - ease.inCubic(k), q = ease.outBack(Math.min(1, k * 3.4)), h = 34 * q;
        // eight gold cells round a black heart, blown a little further apart as it fades
        for (let i = -1; i <= 1; i++)
          for (let j = -1; j <= 1; j++) {
            const z = h * 0.68 * (1 + k * 0.5);
            if (i || j) tile(g, x + i * z, y + j * z, 0, h * 0.64 * f, 0x8f641e, k < 0.12 ? 0xffffff : 0xf4c860, 0xfff0c0);
            else tile(g, x, y, 0, h * 0.7 * f, 0xffe49a, 0x0a0812, 0x2a2438);
          }
        g.glow(x, y, 84, 0xffd070, 0.85 * f);
      });
      this.after(T, () => {
        this.area(x, y, 62, dmg * 2.4, 'shot', 220, true, puppet);
        for (let i = 0; i < 12; i++) fx.chunk(x + rand(-20, 20), y + rand(-20, 20), rand(-160, 160), rand(-190, -40), [0xd8382e, 0xffa860, 0xc8f4ff, 0xf4c860][i % 4], 3.4, 3.4, rand(0.7, 1.2));
        fx.ring(x, y, 12, 78, 0.34, 0xffe49a, 2.4);
        fx.light(x, y, 150, 0xffd070, 1.2, 0.26);
        if (!puppet) {
          run.shake(6);
          run.hitstop(0.05);
        }
      });
    }
  }
}
