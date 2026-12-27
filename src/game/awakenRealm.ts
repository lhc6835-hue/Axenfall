// What the weapons of World Heaven and World Legacy can do once awakened: the great gun made of light, the torn last
// chapter, six wings, and the two swords that cross.
import { Xf } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, hash2, lerp, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { bestSpot, bestWay, marks } from './aim';
import { ArcadeAwakening } from './awakenArcade';
import { wings } from './duelArt';
import type { Enemy } from './enemies';
import { PK } from './fx';
import { RUNES, feather, glassGun, leaf, lightSword } from './realmArt';
import type { GunCtl, SwordCtl } from './weapons';

const { cos, sin, hypot, PI } = Math;
const GOLD = 0xffd070, WHITE = 0xffffff;
/** rounds to the great gun, spells to the last chapter, cuts to the wings, finished combos to the crossing */
const ROUNDS = 26, SPELLS = 22, CUTS = 7, COMBOS = 3;

export class RealmAwakening extends ArcadeAwakening {
  private spent = new WeakMap<object, number>();
  private due(who: object, n: number) {
    const k = (this.spent.get(who) ?? 0) + 1;
    this.spent.set(who, k);
    return k % n === 0;
  }

  burst(gun: GunCtl, x: number, y: number): void {
    if (gun.def.id === 'g_heaven') return void (this.due(gun, ROUNDS) && this.greatGun(gun, gun.dmg() * 2.1));
    if (gun.def.id === 'g_legacy') return void (this.due(gun, SPELLS) && this.lastChapter(gun, gun.dmg() * 1.9));
    super.burst(gun, x, y);
  }
  cut(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean): void {
    if (sw.def.id === 's_heaven') return void (this.due(sw, CUTS) && this.sixWings(sw, sw.dmg()));
    if (sw.def.id === 's_legacy') return void (fin && this.due(sw, COMBOS) && this.after(0.12, () => this.crossing(sw, px, py, a, sw.dmg())));
    super.cut(sw, px, py, a, side, dmg, fin);
  }

  // ---------------- 하얀 포성 ----------------
  /** splinters pour in from all over, close up into a gun as long as the screen is high, and it fires once */
  private greatGun(gun: GunCtl, dmg: number) {
    const run = this.run, puppet = gun.puppet, S = 5.2, IN = 0.34, HOLD = 0.62, LIT = 0.5, OUT = 0.45, W = 21;
    const P = { x: 0, y: 0, a: gun.aim, kick: 0 };
    const place = () => {
      const x = puppet ? gun.hx : run.player.x, y = puppet ? gun.hy : run.player.y;
      P.x = x - cos(P.a) * 34;
      P.y = y - 46;
    };
    place();
    const way = () => bestWay(marks(run, P.x, P.y, 420, 0.15, !puppet), P.x, P.y, (u, v, er) => (u < 20 ? 0 : clamp((W + er - Math.abs(v)) / er, 0, 1)), P.a, PI)?.a;
    let want = way() ?? P.a, look = 0, tick = 0, lit = false;
    P.a = want;
    sfx.cue('hvn_build');
    if (!puppet) run.fx.pop(run.player.x, run.player.y - 74, '하얀 포성', '#fff0b8', 1.3, true);
    this.actor(
      (dt, t) => {
        if (t < HOLD) {
          if ((look -= dt) <= 0) {
            look = 0.1;
            want = way() ?? want;
          }
          P.a += clamp(angDiff(P.a, want), -7 * dt, 7 * dt);
        }
        place();
        P.kick *= Math.exp(-6 * dt);
        if (t >= HOLD && t < HOLD + LIT) {
          if (!lit) {
            lit = true;
            P.kick = 16;
            sfx.cue('hvn_cannon');
            if (!puppet) {
              run.shake(8);
              run.hitstop(0.05);
              run.camKick(P.a, 7);
            }
          }
          if ((tick -= dt) <= 0) {
            tick = 0.1;
            for (const e of run.enemies) {
              if (e.dead) continue;
              const u = (e.x - P.x) * cos(P.a) + (e.y - e.z - P.y) * sin(P.a), v = Math.abs((e.x - P.x) * -sin(P.a) + (e.y - e.z - P.y) * cos(P.a));
              if (u < 60 || u > 480 || v > W + e.r) continue;
              if (!puppet) run.damageEnemy(e, dmg, cos(P.a) * 60, sin(P.a) * 60, true, 'shot');
              run.arms.crash(e.x, e.y - e.z, P.a, 0.8);
            }
          }
        }
        return t > HOLD + LIT + OUT;
      },
      (g, t) => {
        const c = cos(P.a), s = sin(P.a), fy = c < 0 ? -1 : 1, x = P.x - c * P.kick, y = P.y - s * P.kick + sin(t * 3) * 1.5, mx = x + c * 18.2 * S + s * 4.2 * S * fy, my = y + s * 18.2 * S - c * 4.2 * S * fy;
        const charge = clamp((t - 0.3) / (HOLD - 0.3), 0, 1), out = clamp((t - HOLD - LIT) / OUT, 0, 1);
        // the light is let go: a white core, a gold rim, and streaks that run along it
        if (t >= HOLD && t < HOLD + LIT + 0.12) {
          const q = (t - HOLD) / (LIT + 0.12), w = W * (q < 0.12 ? ease.outBack(q / 0.12) : 1 - ease.inCubic(clamp((q - 0.6) / 0.4, 0, 1))) * (0.94 + 0.06 * sin(t * 90)), L = 520;
          g.glowLine(mx, my, mx + c * L, my + s * L, w * 2.2, GOLD, 0.45);
          for (const [f, col] of [[1, GOLD], [0.82, 0xfff0b8], [0.6, WHITE]] as const) g.poly([mx + s * w * f * 0.35, my - c * w * f * 0.35, mx + c * 26 + s * w * f, my + s * 26 - c * w * f, mx + c * L + s * w * f, my + s * L - c * w * f, mx + c * L - s * w * f, my + s * L + c * w * f, mx + c * 26 - s * w * f, my + s * 26 + c * w * f, mx - s * w * f * 0.35, my + c * w * f * 0.35], col);
          for (let i = 0; i < 9; i++) {
            const u = 30 + ((hash2(i, 3) * 460 + t * 900) % 460), v = (hash2(i, 7) - 0.5) * w * 2.3;
            g.beam(mx + c * u - s * v, my + s * u + c * v, mx + c * (u + 34) - s * v, my + s * (u + 34) + c * v, 1.4, i % 2 ? 0xbcd0ff : GOLD, 0.8);
          }
        } else if (charge > 0 && t < HOLD) {
          // it gathers at the mouth
          const r = 3 + 13 * charge;
          g.glow(mx, my, r * 3, GOLD, 0.5 * charge);
          for (let i = 0; i < 8; i++) {
            const q = (t * 2.6 + i / 8) % 1, b = i * 2.4, d = (1 - q) * 46;
            g.beam(mx + cos(b) * d, my + sin(b) * d, mx + cos(b) * (d + 9 * (1 - q)), my + sin(b) * (d + 9 * (1 - q)), 1.6, WHITE, q * charge);
          }
          g.disc(mx, my, r, GOLD);
          g.disc(mx, my, r * 0.74, WHITE);
        }
        const X = new Xf(g, x, y, P.a, fy);
        glassGun(X, S, (i) => {
          const q = ease.outCubic(clamp((t - i * 0.045) / IN, 0, 1));
          return [(1 - q) * (3.2 + (i % 3)) + ease.inQuad(out) * (2 + (i % 2)), Math.min(clamp(q * 3, 0, 1), clamp((1 - out) * 1.6, 0, 1))];
        }, t, charge);
      },
    );
  }

  // ---------------- 찢겨 나간 책장 ----------------
  /** the pages burst out of the book, rock down over the field, and each burns up into the spell written on it */
  private lastChapter(gun: GunCtl, dmg: number) {
    const run = this.run, puppet = gun.puppet, N = 14, R = 30, x0 = gun.hx, y0 = gun.hy - 10;
    const ms = marks(run, run.camX, run.camY, 320, 0.7, true), used = new Map<Enemy, number>();
    const to = Array.from({ length: N }, (_, i) => {
      // each page takes the thickest place that is still short of one
      let b = null as (typeof ms)[number] | null, bn = 0;
      for (const m of ms) {
        let n = 0;
        for (const o of ms) if (hypot(o.x - m.x, o.y - m.y) < R + o.r) n += o.w / (1 + (o.e.boss ? 0.5 : 2) * (used.get(o.e) ?? 0));
        if (n > bn) { bn = n; b = m; }
      }
      if (b && bn > 0.45) {
        for (const o of ms) if (hypot(o.x - b.x, o.y - b.y) < R + o.r) used.set(o.e, (used.get(o.e) ?? 0) + 1);
        return { x: b.x + rand(-7, 7), y: b.y + rand(-7, 7) };
      }
      const a = i * 2.4, d = 40 + rand(0, 90);
      return { x: x0 + cos(a) * d * 1.3, y: y0 + sin(a) * d };
    });
    sfx.cue('lgc_pages');
    if (!puppet) run.fx.pop(run.player.x, run.player.y - 32, '찢겨 나간 책장', '#ffd8a0', 1.25, true);
    // the book throws its light up
    this.scene(0.5, false, (g, q) => {
      const k = 1 - q;
      g.glowLine(x0, y0, x0, y0 - 80 * ease.outCubic(q), 18, 0xb08aff, 0.5 * k);
      g.ring(x0, y0, 6 + 34 * ease.outCubic(q), 2.4 * k + 0.4, 0xffd8a0, k);
    });
    to.forEach((p, i) => {
      const k = i % 4, T = 0.62 + i * 0.06, seed = rand(0, 9), hx = lerp(x0, p.x, 0.5) + rand(-30, 30), hy = Math.min(y0, p.y) - rand(50, 90);
      this.actor(
        (_dt, t) => {
          if (t < T) return;
          run.arms.rune(k, p.x, p.y, dmg, puppet);
          for (let j = 0; j < 4; j++) run.fx.spawn(PK.Ember, p.x + rand(-6, 6), p.y + rand(-6, 6), rand(-30, 30), rand(-70, -20), rand(0.4, 0.8), RUNES[k][1], { c2: RUNES[k][2] });
          return true;
        },
        (g, t) => {
          // thrown up and over, then it rocks from side to side on its way down
          const q = clamp(t / T, 0, 1), e = ease.outQuad(q), u = 1 - e, sway = sin(t * 9 + seed) * 11 * sin(q * PI);
          const x = u * u * x0 + 2 * u * e * hx + e * e * p.x + sway, y = u * u * y0 + 2 * u * e * hy + e * e * p.y, burn = clamp((q - 0.7) / 0.3, 0, 1);
          if (q > 0.45) {
            const m = (q - 0.45) / 0.55, r = 15 - 5 * m;
            g.ring(p.x, p.y, r, 1.2, RUNES[k][1], 0.75 * m);
            g.quad(p.x, p.y, PI / 4 + t * 2, -r * 0.42, -r * 0.42, r * 0.84, r * 0.84, RUNES[k][1], 0.35 * m);
          }
          leaf(g, x, y, sin(t * 9 + seed) * 0.6 + (1 - q) * seed, 8.5 * (0.6 + 0.4 * Math.min(1, q * 5)), 0.35 * sin(t * 13 + seed), k, 1, burn);
          if (burn > 0) g.glow(x, y, 20, RUNES[k][1], 0.6 * burn);
        },
      );
    });
  }

  // ---------------- 날갯짓 ----------------
  /** a pair of wings as wide as the field opens behind the wielder and beats once; the feathers it shed then go hunting */
  private sixWings(sw: SwordCtl, dmg: number) {
    const run = this.run, puppet = sw.puppet, UP = 0.3, BEAT = 0.14, R = 150, N = 12, at = (): [number, number] => (puppet ? [sw.hx, sw.hy] : [run.player.x, run.player.y]);
    sfx.cue('hvn_unfold');
    let done = false;
    this.actor(
      (_dt, t) => {
        if (!done && t > UP + BEAT * 0.6) {
          done = true;
          const [x, y] = at();
          sfx.cue('hvn_beat');
          this.area(x, y, R, dmg * 1.9, 'shot', 260, true, puppet);
          if (!puppet) {
            run.player.job.sweepShots(x, y, R);
            run.shake(6);
            run.hitstop(0.045);
          }
          run.fx.light(x, y, 210, 0xe8f0ff, 0.6, 0.2);
          for (let i = 0; i < 18; i++) run.fx.dust(x + rand(-90, 90), y + rand(10, 40), 1);
          this.scene(0.42, true, (g, q) => {
            const f = 1 - q, o = ease.outCubic(q);
            for (const m of [1, 0.74, 0.5]) g.ring(x, y + 6, R * o * m + 8, (5 * f + 0.6) * m, m === 1 ? WHITE : 0xbcd0ff, f * m, 0.72);
          });
          this.quills(x, y - 14, N, dmg * 0.72, puppet);
        }
        return t > UP + BEAT + 0.42;
      },
      () => {},
    );
    // under everybody's feet, so nothing hides behind them
    this.scene(UP + BEAT + 0.42, true, (g, _q, t) => {
      const [x, y] = at(), o = ease.outCubic(clamp(t / UP, 0, 1)), b = clamp((t - UP) / BEAT, 0, 1), k = clamp((UP + BEAT + 0.42 - t) / 0.3, 0, 1), down = ease.inOutSine(b);
      // three pairs, one above the other, the lower ones a moment late
      for (const [i, dy, sz] of [[2, 13, 0.52], [1, 4, 0.7], [0, -7, 1.02]] as const) {
        const op = ease.outCubic(clamp((t - i * 0.05) / UP, 0, 1));
        wings(g, x, y + dy, sz * (0.6 + 0.4 * o), op, lerp(0.9 - i * 0.55, -0.35 - i * 0.3, down), down * 0.9 - 0.12, k * clamp(t * 12, 0, 1) * 0.85, 0, i === 1 ? 0xf0f4ff : WHITE);
      }
      g.glow(x, y - 20, 70, 0x9ab8ff, 0.24 * k);
    });
  }
  /** feathers hang in the air, choose somebody, turn their points down and go */
  private quills(x: number, y: number, n: number, dmg: number, puppet: boolean) {
    const run = this.run, taken = new Set<Enemy>();
    for (let i = 0; i < n; i++) {
      const b = -PI + (PI * (i + 0.5)) / n, x0 = x + cos(b) * rand(60, 105), y0 = y + sin(b) * rand(26, 58), hang = 0.32 + i * 0.045, seed = rand(0, 6), P = { x, y, a: rand(0, TAU) };
      let e: Enemy | undefined, hit = false, gone = 0;
      this.actor(
        (dt, t) => {
          if (hit) return (gone += dt) > 0.22;
          if (t < hang) {
            P.x += (x0 - P.x) * Math.min(1, dt * 9);
            P.y += (y0 + sin(t * 5 + seed) * 4 - P.y) * Math.min(1, dt * 9);
            if (t > hang - 0.16) {
              if (!e || e.dead) {
                e = this.next(P.x, P.y, 260, taken) ?? this.next(P.x, P.y, 260);
                if (e) taken.add(e);
              }
              if (e) P.a += angDiff(P.a, Math.atan2(e.y - e.z - P.y, e.x - P.x)) * Math.min(1, dt * 22);
            } else P.a += dt * 3 * sin(t * 4 + seed);
            return;
          }
          if (!e || e.dead) e = this.next(P.x, P.y, 260);
          if (!e) return (P.y += dt * 30, t > hang + 0.5);
          P.a += angDiff(P.a, Math.atan2(e.y - e.z - P.y, e.x - P.x)) * Math.min(1, dt * 20);
          P.x += cos(P.a) * 560 * dt;
          P.y += sin(P.a) * 560 * dt;
          if (hypot(e.x - P.x, e.y - e.z - P.y) < e.r + 8) {
            hit = true;
            this.area(P.x, P.y, 15, dmg, 'shot', 30, i % 3 === 0, puppet);
            run.fx.sparks(P.x, P.y, P.a, 0.8, 5, 170, WHITE, 0xbcd0ff, 0.22);
            run.fx.flare(P.x, P.y, 6, WHITE, 0.07);
            sfx.cue('hvn_quill', 0.8, rand(0.9, 1.15));
          }
          return t > 3;
        },
        (g, t) => {
          const k = hit ? 1 - gone / 0.22 : clamp(t * 10, 0, 1), go = !hit && t > hang;
          if (go) g.beam(P.x - cos(P.a) * 34, P.y - sin(P.a) * 34, P.x, P.y, 1.6, 0xbcd0ff, 0.7);
          feather(g, P.x - cos(P.a) * 11, P.y - sin(P.a) * 11, P.a, 23, 3.6, WHITE, k, 0.08);
        },
      );
    }
  }

  // ---------------- 두 검의 교차 ----------------
  /** the holy sword and the demon lord's fall from either side and meet in the middle of them */
  private crossing(sw: SwordCtl, px: number, py: number, a: number, dmg: number) {
    const run = this.run, puppet = sw.puppet, T = 0.36, R = 62, L = 150;
    const at = bestSpot(run, marks(run, px, py, 235, T, !puppet), px, py, 170, R, !puppet)?.at ?? [px + cos(a) * 70, py + sin(a) * 70], [x, y] = at;
    const SW = [{ s: -1, cols: [0xf0a030, 0xffe490, WHITE] as const, c: GOLD }, { s: 1, cols: [0x3a0a4a, 0xc02a6a, 0xff9ac0] as const, c: 0xe0306a }];
    sfx.cue('lgc_call');
    if (!puppet) run.fx.pop(x, y - 92, '두 검의 교차', '#ffd8a0', 1.35, true);
    // the mark on the floor: an X that fills in
    this.scene(T + 0.5, true, (g, _q, t) => {
      const k = Math.min(1, t / 0.12) * clamp((T + 0.5 - t) / 0.4, 0, 1), o = clamp(t / T, 0, 1);
      g.ring(x, y, R * (1.15 - 0.15 * o), 1.6, GOLD, 0.6 * k, 0.72);
      for (const s of SW) g.beam(x - s.s * 46 * o, y - 26 * o, x + s.s * 46 * o, y + 26 * o, 4, s.c, 0.6 * k);
    });
    let hit = false;
    this.actor(
      (_dt, t) => {
        if (!hit && t >= T) {
          hit = true;
          sfx.cue('lgc_cross');
          this.area(x, y, R, dmg * 4.3, 'shot', 260, true, puppet);
          run.fx.light(x, y, 200, 0xffe0b0, 0.9, 0.24);
          run.fx.shards(x, y, 14, 0xffe490, 0x8a4a2a, 1.6);
          run.fx.dust(x, y + 8, 14);
          run.fx.sparks(x, y - 10, -PI / 2, 1.5, 20, 300, GOLD, 0xff6a9a, 0.4);
          if (!puppet) {
            run.shake(10);
            run.hitstop(0.09);
          }
          // a second later the ground they cut gives out light
          this.after(0.22, () => {
            this.area(x, y, R + 12, dmg * 1.9, 'shot', 200, true, puppet);
            sfx.cue('lgc_holy', 1, 0.8);
            if (!puppet) run.shake(5);
            this.scene(0.5, false, (g, q) => {
              const f = 1 - q, o = ease.outCubic(clamp(q * 2.2, 0, 1));
              for (const s of SW) for (const h of [-1, 1]) {
                const ex = x + s.s * h * 84 * o, ey = y + h * 47 * o, w = 13 * f;
                g.poly([x, y - w, ex, ey, x, y + w], s.c, f);
                g.poly([x, y - w * 0.5, x + (ex - x) * 0.94, y + (ey - y) * 0.94, x, y + w * 0.5], WHITE, f);
              }
              g.ring(x, y, 14 + (R + 6) * o, 4 * f + 0.5, mix(WHITE, GOLD, q), f, 0.8);
              g.glow(x, y, 110, 0xffb070, 0.6 * f);
            });
          });
        }
        return t > T + 0.62;
      },
      (g, t) => {
        const q = ease.inCubic(clamp(t / T, 0, 1)), k = Math.min(clamp(t * 9, 0, 1), clamp((T + 0.62 - t) / 0.34, 0, 1));
        for (const s of SW) {
          // each comes down past the other: the points end up buried on the far side
          const b = PI / 2 + s.s * 0.62, back = (1 - q) * 210, tx = x + cos(b) * (58 - back), ty = y - 6 + sin(b) * (58 - back), rock = t > T ? sin((t - T) * 46) * 0.02 * Math.exp(-(t - T) * 9) : 0;
          if (q > 0.05 && t < T + 0.05) g.glowLine(tx - cos(b) * (L + 90), ty - sin(b) * (L + 90), tx - cos(b) * L, ty - sin(b) * L, 18, s.c, 0.4 * k);
          lightSword(g, tx, ty, b + rock, L, s.cols, k);
        }
        if (t > T && t < T + 0.12) g.disc(x, y - 22, 20 * (1 - (t - T) / 0.12), WHITE);
      },
    );
  }
}
