// The awakened powers of the legendary, mythic and transcendent weapons.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { RareAwakening } from './awakenRare';
import type { Enemy } from './enemies';
import { Fuel } from './fire';
import { PK } from './fx';
import type { GunCtl, SwordCtl } from './weapons';

type Ramp = readonly [number, number, number, number];
interface Brass { n: number; idle: number; tick: number }
interface Moon { n: number; idle: number; grow: number }

/** a jagged line that jumps a few times a second */
function bolt(g: Gfx, x0: number, y0: number, x1: number, y1: number, seed: number, w: number, c: number, f: number, jag = 7) {
  const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 11)), b = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2;
  let qx = x0, qy = y0;
  for (let i = 1; i <= n; i++) {
    const h = Math.sin(seed * 91.7 + i * 47.3) * 43758.5, o = i === n ? 0 : ((h - Math.floor(h)) * 2 - 1) * jag, k = i / n;
    const nx = x0 + (x1 - x0) * k + Math.cos(b) * o, ny = y0 + (y1 - y0) * k + Math.sin(b) * o;
    g.beam(qx, qy, nx, ny, w + 1.6, c, f);
    g.beam(qx, qy, nx, ny, w, 0xffffff, f);
    qx = nx;
    qy = ny;
  }
  g.glowLine(x0, y0, x1, y1, 12, c, 0.5 * f);
}

export class LegendAwakening extends RareAwakening {
  private tallies = new WeakMap<GunCtl, number>();
  private brass = new Map<GunCtl, Brass>();
  private moons = new Map<SwordCtl, Moon>();
  private clouds = 0;
  private mines = 0;
  private veins = new Set<Enemy>();

  protected count(gun: GunCtl) {
    const n = (this.tallies.get(gun) ?? 0) + 1;
    this.tallies.set(gun, n);
    return n;
  }
  /** the king if he is in reach, else whoever is nearest */
  protected mark(x: number, y: number, range: number) {
    const k = this.run.boss;
    return k && !k.dead && !k.untouchable() && Math.hypot(k.x - x, k.y - y) - k.r < range ? k : this.next(x, y, range);
  }

  // ====================================================================
  // guns
  // ====================================================================
  fire(gun: GunCtl, x: number, y: number, a: number, crit: boolean): boolean {
    const r = gun.def.awake!.ramp, dmg = gun.dmg();
    switch (gun.def.id) {
      case 'g_minigun': this.gather(gun, dmg, r); return false;
      case 'g_railgun': this.train(gun, x, y, a, dmg, r); return false;
      case 'g_drum':
        if (this.once(gun) && gun.ammo % 2 === 0) this.sow(gun, x, y, gun.aim, dmg * 4.6, r);
        return false;
      case 'g_dragon':
        if (this.count(gun) % 44 === 0) this.dragon(gun, x, y, a, dmg * 2.6, r);
        return false;
    }
    return super.fire(gun, x, y, a, crit);
  }
  landed(gun: GunCtl, e: Enemy, x: number, y: number) {
    const r = gun.def.awake!.ramp;
    switch (gun.def.id) {
      case 'g_tesla':
        if (this.count(gun) % 10 === 0 && this.clouds < 3) this.cloud(gun, e, gun.dmg() * 2.6, r);
        return;
      case 'g_void':
        if (this.once(gun)) this.gates(gun, e, gun.dmg() * 0.42, r);
        return;
      case 'g_leech':
        if (this.count(gun) % 8 === 0) this.vein(gun, e, gun.dmg() * 1.7, r);
        return;
    }
    super.landed(gun, e, x, y);
  }
  burst(gun: GunCtl, x: number, y: number) {
    const r = gun.def.awake!.ramp;
    switch (gun.def.id) {
      case 'g_launcher': return this.fireworks(gun, x, y, gun.dmg() * 0.55);
      case 'g_nova': return this.system(gun, x, y, gun.dmg(), r);
      case 'g_meteor':
        if (this.count(gun) % 3 === 0) this.boulder(gun, x, y, gun.dmg() * 2.6, r);
        return;
    }
    super.burst(gun, x, y);
  }

  /** spent brass never lands: it circles the shooter, and leaves all at once */
  private gather(gun: GunCtl, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, FULL = 30, had = this.brass.get(gun);
    if (had) {
      had.idle = 0;
      if (++had.n < FULL) return;
      had.n = 0;
      // out it goes
      const x = run.player.gun === gun ? run.player.x : gun.hx, y = run.player.gun === gun ? run.player.y : gun.hy, met = new Set<Enemy>(), R0 = 24, R1 = 128, T = 0.32, off = rand(0, 1);
      sfx.cue('aw_brass');
      this.actor(
        (_dt, t) => {
          const R = R0 + (R1 - R0) * ease.outCubic(Math.min(1, t / T));
          this.area(x, y, R, dmg * 7, 'gun', 170, true, gun.puppet, met);
          return t > T + 0.1;
        },
        (g, t) => {
          const k = ease.outCubic(Math.min(1, t / T)), R = R0 + (R1 - R0) * k, f = 1 - clamp((t - T + 0.08) / 0.18, 0, 1);
          for (let i = 0; i < FULL; i++) {
            const b = ((i + off) * TAU) / FULL, X = new Xf(g, x + Math.cos(b) * R, y + Math.sin(b) * R, b);
            g.beam(x + Math.cos(b) * (R - 22 * (1 - k) - 5), y + Math.sin(b) * (R - 22 * (1 - k) - 5), x + Math.cos(b) * R, y + Math.sin(b) * R, 1.6, m, 0.6 * f);
            X.q(-3, -1.6, 6, 3.2, d, f);
            X.q(-2.4, -1, 5, 2, l, f);
            X.q(-2.4, -1, 5, 0.8, s, f);
          }
          g.ring(x, y, R, 1.2, l, 0.5 * f);
          g.glow(x, y, R + 14, 0xffb040, 0.22 * f);
        },
      );
      if (!gun.puppet) run.shake(2.4);
      return;
    }
    const st: Brass = { n: 1, idle: 0, tick: 0 }, mine = run.player.gun === gun;
    const put = this.actor(
      (dt) => {
        st.idle += dt;
        st.tick -= dt;
        if (st.tick <= 0 && st.n > 5) {
          st.tick = 0.25;
          this.area(mine ? run.player.x : gun.hx, mine ? run.player.y : gun.hy, 29, dmg * (0.6 + st.n * 0.05), 'gun', 60, false, gun.puppet);
        }
        if (st.idle < 3.4) return;
        this.brass.delete(gun);
        return true;
      },
      (g, t) => {
        const x = mine ? run.player.x : gun.hx, y = mine ? run.player.y : gun.hy, f = clamp((3.4 - st.idle) / 0.4, 0, 1);
        for (let i = 0; i < st.n; i++) {
          // three rings of casings, each turning its own way
          const lane = i % 3, per = Math.ceil(st.n / 3), b = (Math.floor(i / 3) * TAU) / per + t * (lane === 1 ? -5.4 : 4.6 + lane), R = 19 + lane * 4.6;
          const X = new Xf(g, x + Math.cos(b) * R, y + Math.sin(b) * R, b + Math.PI / 2 + t * 9);
          X.q(-2.2, -1.2, 4.4, 2.4, d, f);
          X.q(-1.7, -0.7, 3.6, 1.4, l, f);
          X.q(-1.7, -0.7, 1, 1.4, s, f);
        }
        g.ring(x, y, 24, 0.8, l, (0.15 + (st.n / FULL) * 0.5) * f);
      },
    );
    if (put) this.brass.set(gun, st);
  }

  /** rails are laid where the beam went, and something heavy comes down them */
  private train(gun: GunCtl, x: number, y: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, L = this.reachOf(x, y, a, 470), ca = Math.cos(a), sa = Math.sin(a), GO = 0.16, V = 760, CARS = 4, LEN = 23, W = 9, T = GO + (L + CARS * LEN) / V, met = Array.from({ length: CARS }, () => new Set<Enemy>());
    this.scene(T + 0.25, true, (g, _k, t) => {
      const on = Math.min(1, t / GO) * L, f = 1 - clamp((t - T) / 0.25, 0, 1);
      for (let i = 4; i < on; i += 9) g.quad(x + ca * i, y + sa * i, a, -1.6, -10, 3.2, 20, 0x1a2230, 0.8 * f);
      for (const e of [-1, 1]) g.beam(x - sa * e * 6.5, y + ca * e * 6.5, x + ca * on - sa * e * 6.5, y + sa * on + ca * e * 6.5, 1.6, mix(l, s, 0.4), f);
      g.glowLine(x, y, x + ca * on, y + sa * on, 12, 0x6ad8ff, 0.22 * f);
    });
    let rung = false, puff = 0;
    this.actor(
      (dt, t) => {
        if (t < GO) return;
        if (!rung) {
          rung = true;
          sfx.cue('aw_train');
        }
        const u = (t - GO) * V;
        for (let i = 0; i < CARS; i++) {
          const q = u - i * LEN;
          if (q < 0 || q > L + 8) continue;
          this.along(x + ca * Math.max(0, q - LEN), y + sa * Math.max(0, q - LEN), x + ca * q, y + sa * q, W, dmg * (i ? 0.2 : 0.42), 'gun', ca * 150, sa * 150, !i, puppet, met[i]);
        }
        if ((puff += dt) > 0.03 && u < L) {
          puff = 0;
          run.fx.smoke(x + ca * (u - 10), y + sa * (u - 10) - 5, 1, 0x4a6a80, 4, 0.7);
          run.fx.sparks(x + ca * u - sa * 7, y + sa * u + ca * 7, a + Math.PI, 0.5, 1, 160, l, 0xffffff, 0.2);
          run.fx.sparks(x + ca * u + sa * 7, y + sa * u - ca * 7, a + Math.PI, 0.5, 1, 160, l, 0xffffff, 0.2);
          if (!puppet) run.shake(1.6);
        }
        return t > T;
      },
      (g, t) => {
        if (t < GO) return;
        const u = (t - GO) * V;
        for (let i = CARS - 1; i >= 0; i--) {
          const q = u - i * LEN, f = clamp(q / 16, 0, 1) * clamp((L + 14 - q) / 14, 0, 1);
          if (f <= 0) continue;
          const X = new Xf(g, x + ca * q, y + sa * q, a);
          X.q(-LEN - 1, -1.4, 4, 2.8, 0x0c121c, f); // coupling
          X.q(-LEN + 2.4, -W - 0.8, LEN - 3, W * 2 + 1.6, 0x0c121c, f);
          X.q(-LEN + 3.2, -W, LEN - 4.6, W * 2, i ? d : m, f);
          X.q(-LEN + 3.2, -W, LEN - 4.6, 3, i ? m : l, f);
          if (i) {
            // cars carry a lit cell each
            X.q(-LEN + 6, -W + 5, LEN - 10, W * 2 - 8, 0x0c1a28, f);
            for (let j = 0; j < 3; j++) X.q(-LEN + 7 + j * 4.4, -W + 6.4, 3, W * 2 - 11, j === Math.floor(t * 16 + i) % 3 ? s : 0x5ad0ff, f);
          } else {
            X.q(-LEN + 4.4, -5.5, 6, 11, d, f); // cab
            X.disc(-8, 0, 4.2, d, f); // stack
            X.disc(-8, 0, 2.4, 0xffffff, f);
            X.tri(-1.6, -W - 1, -1.6, W + 1, 10, 0, l, f); // plough
            X.tri(-1.6, -W - 1, -1.6, 0, 10, 0, s, f);
            for (const e of [-1, 1]) g.beam(X.pt(2, e * 5)[0], X.pt(2, e * 5)[1], X.pt(46, e * 11)[0], X.pt(46, e * 11)[1], 7, 0x9ae8ff, 0.16 * f);
            X.glow(12, 0, 40, 0x7ae0ff, 0.5 * f);
          }
        }
      },
    );
  }

  /** mines that look like nothing until they are stepped on */
  private sow(gun: GunCtl, x: number, y: number, aim: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet;
    for (let i = 0; i < 2 && this.mines < 18; i++) {
      const e = i ? undefined : this.mark(x, y, 170), b = aim + rand(-0.45, 0.45), D = rand(46, 118), tx = e ? e.x + rand(-12, 12) : x + Math.cos(b) * D, ty = e ? e.y + rand(-12, 12) : y + Math.sin(b) * D, x0 = x, y0 = y, FLY = 0.26, rot = rand(0, TAU);
      let down = false;
      this.mines++;
      const put = this.actor(
        (_dt, t) => {
          if (t < FLY) return;
          if (!down) {
            down = true;
            sfx.cue('aw_mine_set', 0.7, rand(0.9, 1.15));
            run.fx.dust(tx, ty, 2);
          }
          if (t < FLY + 0.12) return;
          if (!this.next(tx, ty, 11) && t < 7) return;
          this.mines--;
          this.area(tx, ty, 26, dmg, 'gun', 130, true, puppet);
          run.fx.fireball(tx, ty, 11, Fuel.Fire, 0.55);
          run.fx.ring(tx, ty, 3, 26, 0.2, l, 2.4);
          run.fx.shards(tx, ty, 5, m, d, 1.1);
          run.fx.light(tx, ty, 60, 0xffa050, 0.9, 0.14);
          this.scene(0.22, false, (g, k) => {
            // a square blast, four corners thrown out
            const f = 1 - k, R = 8 + ease.outCubic(k) * 22;
            for (let q = 0; q < 4; q++) g.quad(tx + Math.cos(rot + (q * TAU) / 4) * R, ty + Math.sin(rot + (q * TAU) / 4) * R, rot, -4 * f, -4 * f, 8 * f, 8 * f, q % 2 ? l : s);
          });
          if (!puppet) run.shake(1.8);
          sfx.cue('aw_mine', 0.8, rand(0.9, 1.12));
          return true;
        },
        (g, t) => {
          const k = Math.min(1, t / FLY), qx = x0 + (tx - x0) * k, qy = y0 + (ty - y0) * k - Math.sin(k * Math.PI) * 24, b2 = rot + (1 - k) * 9;
          if (k < 1) g.ellipse(qx, y0 + (ty - y0) * k, 4, 2, 0x000000, 0.35, true);
          const lit = k >= 1 && t % 0.5 < 0.16;
          g.quad(qx, qy, b2, -5, -5, 10, 10, 0x0c0a08);
          g.quad(qx, qy, b2, -4.2, -4.2, 8.4, 8.4, d);
          g.quad(qx, qy, b2, -4.2, -4.2, 8.4, 2, m);
          for (let q = 0; q < 4; q++) g.quad(qx, qy, b2 + (q * TAU) / 4, 4, -1.2, 3, 2.4, l);
          g.disc(qx, qy, 1.9, lit ? 0xffffff : 0xff5a2a);
          if (lit) g.glow(qx, qy, 16, 0xff6a2a, 0.7);
        },
      );
      if (!put) this.mines--;
    }
  }

  /** a long dragon of plates and fire, winding from one foe to the next */
  private dragon(gun: GunCtl, x: number, y: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, LIFE = 2, N = 15, GAP = 8, hit = new Map<Enemy, number>(), way: [number, number][] = [];
    let dir = a, puff = 0, last: Enemy | undefined, hold = 0;
    for (let i = 0; i < N * GAP; i++) way.push([x - Math.cos(a) * i, y - Math.sin(a) * i]);
    sfx.cue('aw_dragon');
    this.actor(
      (dt, t) => {
        // past one foe, on to another; it swims rather than flies straight
        hold -= dt;
        const e = hold > 0 ? undefined : this.next(x, y, 190, last ? new Set([last]) : undefined) ?? last;
        if (e && !e.dead) dir += clamp(angDiff(dir, Math.atan2(e.y - y, e.x - x)), -7.5 * dt, 7.5 * dt);
        const b = dir + Math.sin(t * 9) * 0.5, V = 300;
        const step = V * dt;
        x += Math.cos(b) * step;
        y += Math.sin(b) * step;
        const [lx, ly] = way[0], n = Math.max(1, Math.round(step));
        for (let i = 1; i <= n; i++) way.unshift([lx + ((x - lx) * i) / n, ly + ((y - ly) * i) / n]);
        way.length = Math.min(way.length, N * GAP + 2);
        for (const q of run.enemies) {
          if (q.dead || q.untouchable() || (hit.get(q) ?? -1) > t - 0.24) continue;
          let near = Math.hypot(q.x - x, q.y - y) < q.r + 13;
          for (let i = 1; !near && i < N; i += 2) {
            const p = way[Math.min(way.length - 1, i * GAP)];
            near = Math.hypot(q.x - p[0], q.y - p[1]) < q.r + 7;
          }
          if (!near) continue;
          hit.set(q, t);
          if (last !== q) {
            last = q;
            hold = 0.16;
          }
          if (!puppet) run.damageEnemy(q, dmg, Math.cos(b) * 50, Math.sin(b) * 50, false, 'gun');
          run.fx.fireball(q.x, q.y - q.z, 6, Fuel.Fire, 0.3);
        }
        if ((puff += dt) > 0.02) {
          puff = 0;
          const p = way[Math.min(way.length - 1, Math.floor(rand(0, N)) * GAP)];
          run.fx.flame(p[0] + rand(-3, 3), p[1] + rand(-3, 3), rand(-14, 14), rand(-44, -16), rand(0.24, 0.42), rand(2.4, 4.2), Fuel.Fire, { heat: 1.15 });
        }
        return t > LIFE;
      },
      (g, t) => {
        const f = Math.min(1, t / 0.12, (LIFE - t) / 0.3);
        for (let i = N - 1; i > 0; i--) {
          const p = way[Math.min(way.length - 1, i * GAP)], q = way[Math.min(way.length - 1, i * GAP - 5)], b = Math.atan2(q[1] - p[1], q[0] - p[0]), k = (1 - (i / N) ** 1.6) * f, w = 8.4 * k + 1.4, X = new Xf(g, p[0], p[1], b);
          for (const e of [-1, 1]) X.tri(2, e * w * 0.6, -4, e * w * 0.6, -6 * k - 3, e * (w + 4.6 * k), i % 2 ? m : 0xffc04a); // fins
          X.tri(6, 0, -4, -w, -4, w, d);
          X.tri(5, 0, -3.4, -w * 0.78, -3.4, w * 0.78, i % 2 ? m : l);
          X.tri(3.4, 0, -2.6, -w * 0.4, -2.6, w * 0.4, i % 2 ? l : s);
        }
        const [hx, hy] = way[0], [bx, by] = way[Math.min(way.length - 1, 6)], X = new Xf(g, hx, hy, Math.atan2(hy - by, hx - bx)), jaw = (0.5 + 0.5 * Math.sin(t * 16)) * 3.4;
        for (const e of [-1, 1]) {
          X.tri(-4, e * 5, 2, e * 6, -15, e * 13, l); // horns, swept back
          X.tri(-6, e * 3, -2, e * 6, -12, e * 6, s);
          X.tri(-6, 0, 4, e * 8.4, 17, e * (1.4 + jaw), d); // the two halves of the maw
          X.tri(-5, 0, 3.4, e * 7, 15.4, e * (1.6 + jaw), m);
          X.tri(-3, e * 3, 3.4, e * 7, 13, e * (2.4 + jaw), l);
        }
        X.tri(-7, 0, 1, -3.4, 1, 3.4, s);
        X.glow(12, 0, 34, 0xff7a2a, 0.8 * f);
      },
    );
  }

  /** a thundercloud that keeps to whoever was shot */
  private cloud(gun: GunCtl, e: Enemy, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, LIFE = 3.2, H = 46;
    let x = e.x, y = e.y, next = 0.35, to: Enemy | undefined = e;
    const struck: { x: number; y: number; t: number; q: number }[] = [];
    this.clouds++;
    const put = this.actor(
      (dt, t) => {
        if (!to || to.dead) to = this.mark(x, y, 150);
        if (to) {
          x += (to.x - x) * Math.min(1, dt * 3.4);
          y += (to.y - y) * Math.min(1, dt * 3.4);
        }
        if (t > next && t < LIFE - 0.2) {
          next += 0.3;
          const q = this.mark(x, y, 46);
          if (q) {
            if (!puppet) run.damageEnemy(q, dmg, 0, 0, true, 'gun');
            this.area(q.x, q.y, 15, dmg * 0.4, 'gun', 30, false, puppet, new Set([q]));
            struck.push({ x: q.x, y: q.y - q.z, t, q: rand(0, 99) });
            run.fx.sparks(q.x, q.y - q.z, -Math.PI / 2, 1.3, 5, 170, l, 0xffffff, 0.22);
            run.fx.light(q.x, q.y, 60, 0x8ad4ff, 0.9, 0.1);
            sfx.cue('aw_cloud', 0.8, rand(0.9, 1.15));
          }
        }
        if (t < LIFE) return;
        this.clouds--;
        return true;
      },
      (g, t) => {
        const f = Math.min(1, t / 0.2, (LIFE - t) / 0.3), cy = y - H - Math.sin(t * 2.4) * 1.6, lit = struck.length && t - struck[struck.length - 1].t < 0.1;
        g.ellipse(x, y + 3, 24 * f, 8 * f, 0x000000, 0.3, true);
        for (const q of struck) if (t - q.t < 0.13) bolt(g, x + (q.x - x) * 0.3, cy + 6, q.x, q.y, q.q + Math.floor(t * 40), 1.6, 0x7ac8ff, 1 - (t - q.t) / 0.13);
        // flat blocks of cloud, stepped like a skyline
        const B: [number, number, number, number][] = [[-25, -2, 50, 8], [-19, -8, 17, 9], [-6, -12, 17, 13], [7, -7, 14, 8], [-14, 5, 27, 4]];
        for (const [u, v, w, h] of B) g.rect(x + (u - 1.2) * f, cy + v - 1.2, (w + 2.4) * f, h + 2.4, 0x0c1424, f);
        for (const [u, v, w, h] of B) g.rect(x + u * f, cy + v, w * f, h, lit ? m : d, f);
        for (const [u, v, w] of B.slice(1, 4)) g.rect(x + u * f, cy + v, w * f, 2.4, lit ? s : m, f);
        for (let i = 0; i < 3; i++) {
          const k = (t * 1.7 + i * 0.37) % 1; // charge running about inside
          g.rect(x + (-18 + i * 13 + k * 6) * f, cy + 0.6 + (i % 2) * 2.4, 5 * f, 1.4, lit ? 0xffffff : l, f * Math.sin(k * Math.PI));
        }
        g.glow(x, cy + 2, 40, 0x6ab8ff, (lit ? 0.7 : 0.16) * f);
      },
    );
    if (!put) this.clouds--;
  }

  /** the bullet goes in through one door and comes out of three */
  private gates(gun: GunCtl, e: Enemy, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, off = rand(0, TAU), OPEN = 0.16;
    let x = e.x, y = e.y - e.z;
    sfx.cue('aw_gate');
    for (let i = 0; i < 3; i++) {
      const b = off + (i * TAU) / 3 + rand(-0.25, 0.25), D = 60 + Math.min(20, e.r), at = OPEN + i * 0.07;
      let gx = x + Math.cos(b) * D, gy = y + Math.sin(b) * D, shot = false, L = 0;
      this.actor(
        (_dt, t) => {
          if (!shot && !e.dead) {
            x = e.x;
            y = e.y - e.z;
            gx = x + Math.cos(b) * D;
            gy = y + Math.sin(b) * D;
          }
          if (!shot && t > at) {
            shot = true;
            L = D + 110;
            this.along(gx, gy, gx - Math.cos(b) * L, gy - Math.sin(b) * L, 5, dmg, 'gun', -Math.cos(b) * 60, -Math.sin(b) * 60, true, puppet);
            run.fx.sparks(x, y, b + Math.PI, 0.5, 6, 240, l, 0xffffff, 0.2);
            if (!puppet) run.shake(1.6);
            sfx.cue('aw_gate_shot', 0.8, 0.9 + i * 0.12);
          }
          return t > at + 0.3;
        },
        (g, t) => {
          const f = Math.min(1, t / 0.1) * (1 - clamp((t - at - 0.14) / 0.16, 0, 1)), X = new Xf(g, gx, gy, b + Math.PI), h = 17 * ease.outBack(Math.min(1, t / 0.14)) * (0.3 + 0.7 * f);
          if (shot) {
            const q = clamp((t - at) / 0.2, 0, 1), ex = gx - Math.cos(b) * L, ey = gy - Math.sin(b) * L;
            g.beam(gx, gy, ex, ey, 7 * (1 - q), m, 1 - q);
            g.beam(gx, gy, ex, ey, 3.4 * (1 - q) + 0.4, 0xffffff, 1 - q);
            g.glowLine(gx, gy, ex, ey, 14, 0xa86aff, 0.7 * (1 - q));
          }
          // a door seen edge on: a tall lozenge with nothing in it
          for (const [w, c] of [[1.25, s], [1.08, m], [0.84, d], [0.62, 0x050208]] as const) {
            X.tri(0, -h * w, -5.4 * w, 0, 5.4 * w, 0, c, f);
            X.tri(0, h * w, -5.4 * w, 0, 5.4 * w, 0, c, f);
          }
          for (let j = 0; j < 4; j++) {
            const k = (t * 3 + j / 4) % 1, v = (j % 2 ? 1 : -1) * h * (1.5 - k * 0.6);
            X.q(-1, v - 1, 2, 2, j % 2 ? l : s, f * k);
          }
          g.glow(gx, gy, 26, 0xa86aff, 0.55 * f);
        },
      );
    }
  }

  /** a vessel grows from the shooter to the shot */
  private vein(gun: GunCtl, e: Enemy, dmg: number, [d, m, l, s]: Ramp) {
    if (this.veins.size > 2) return;
    if (this.veins.has(e)) {
      const o = this.next(e.x, e.y, 90, this.veins);
      if (!o) return;
      e = o;
    }
    const run = this.run, puppet = gun.puppet, LIFE = 2.2, side = rand(-1, 1) > 0 ? 1 : -1;
    let tick = 0.12, x = e.x, y = e.y - e.z;
    this.veins.add(e);
    sfx.cue('aw_vein');
    const put = this.actor(
      (_dt, t) => {
        if (e.dead) {
          this.veins.delete(e);
          const o = this.next(x, y, 80, this.veins);
          if (!o) return true;
          e = o;
          this.veins.add(e);
        }
        x = e.x;
        y = e.y - e.z;
        if (t > tick) {
          tick += 0.18;
          if (!puppet) run.damageEnemy(e, dmg, 0, 0, false, 'gun');
          run.fx.spawn(PK.Mote, x + rand(-5, 5), y + rand(-5, 5), rand(-20, 20), rand(-30, 0), 0.4, 0xff3a54, { c2: 0x7a1020, drag: 2 });
        }
        if (t < LIFE && Math.hypot(x - gun.hx, y - gun.hy) < 230) return;
        this.veins.delete(e);
        return true;
      },
      (g, t) => {
        const f = Math.min(1, t / 0.1, (LIFE - t) / 0.2), x0 = gun.hx, y0 = gun.hy, dx = x - x0, dy = y - y0, D = Math.hypot(dx, dy) || 1, nx = (-dy / D) * side, ny = (dx / D) * side, N = 14;
        const at = (k: number): [number, number] => {
          const o = Math.sin(k * Math.PI) * 16 + Math.sin(k * 11 + t * 5) * 2.4 * Math.sin(k * Math.PI);
          return [x0 + dx * k + nx * o, y0 + dy * k + ny * o];
        };
        for (const [w, c] of [[5.4, d], [3.4, m], [1.2, l]] as const) {
          let [qx, qy] = at(0);
          for (let i = 1; i <= N; i++) {
            const [ax, ay] = at(i / N), beat = 1 + 0.55 * Math.max(0, Math.sin((i / N) * 9 + t * 15));
            g.beam(qx, qy, ax, ay, w * beat * f, c, f);
            qx = ax;
            qy = ay;
          }
        }
        for (let i = 0; i < 4; i++) {
          const k = 1 - ((t * 1.5 + i / 4) % 1), [ax, ay] = at(k);
          g.disc(ax, ay, 2.8 * f, l);
          g.disc(ax, ay, 1.4 * f, s);
        }
        // roots where it holds on
        for (let i = 0; i < 6; i++) {
          const b = (i * TAU) / 6 + 0.4, R = Math.min(22, e.r) * 0.9;
          g.beam(x, y, x + Math.cos(b) * R, y + Math.sin(b) * R + Math.sin(t * 9 + i) * 1.2, 2 * f, m, 0.9 * f);
        }
        g.glowLine(x0, y0, x, y, 12, 0xff2a4a, 0.22 * f);
      },
    );
    if (!put) this.veins.delete(e);
  }

  /** five rockets out of one, and every one opens */
  private fireworks(gun: GunCtl, x: number, y: number, dmg: number) {
    const run = this.run, puppet = gun.puppet, taken = new Set<Enemy>(), C = [0xff5a6a, 0xffc83a, 0x5ae48a, 0x5ab8ff, 0xc87aff];
    sfx.cue('aw_rocket');
    for (let i = 0; i < 5; i++) {
      let e = this.next(x, y, 105, taken);
      if (e && !e.boss) taken.add(e);
      if (!e && i < 2) e = this.next(x, y, 105);
      const b = (i * TAU) / 5 + rand(-0.3, 0.3), D = rand(32, 62), tx = e ? e.x + rand(-9, 9) : x + Math.cos(b) * D, ty = e ? e.y + rand(-9, 9) : y + Math.sin(b) * D, T = 0.26 + i * 0.055, up = rand(30, 54), c = C[i], n = [6, 8, 5, 10, 7][i];
      const at = (k: number): [number, number] => [x + (tx - x) * k, y + (ty - y) * k - Math.sin(k * Math.PI) * up];
      this.actor(
        (_dt, t) => {
          if (t < T) return;
          this.area(tx, ty, 25, dmg, 'gun', 70, false, puppet);
          run.fx.light(tx, ty, 70, c, 1, 0.2);
          run.fx.sparks(tx, ty, 0, Math.PI, 7, 190, c, 0xffffff, 0.34);
          const off = rand(0, TAU);
          this.scene(0.42, false, (g, k) => {
            const f = 1 - k, R = 6 + ease.outCubic(k) * 27;
            for (let j = 0; j < n; j++) {
              // each spoke a string of shrinking squares, bending down as it dies
              const q = off + (j * TAU) / n;
              for (let h = 0; h < 4; h++) {
                const r = R * (1 - h * 0.2), z = (4.4 - h * 0.8) * f, px = tx + Math.cos(q) * r, py = ty + Math.sin(q) * r + k * k * 9 * (1 - h * 0.2);
                g.quad(px, py, q + k * 3, -z / 2, -z / 2, z, z, h ? c : 0xffffff);
              }
            }
            g.glow(tx, ty, 38, c, 0.6 * f);
            if (k < 0.3) g.disc(tx, ty, 9 * (1 - k / 0.3), 0xffffff);
          });
          if (!puppet) run.shake(1.6);
          sfx.cue('aw_firework', 0.8, 0.85 + i * 0.09);
          return true;
        },
        (g, t) => {
          let [qx, qy] = at(t / T);
          g.disc(qx, qy, 2.2, 0xffffff);
          g.glow(qx, qy, 12, c, 0.6);
          for (let j = 1; j < 7; j++) {
            const [nx, ny] = at(Math.max(0, t / T - j * 0.055));
            g.beam(qx, qy, nx, ny, 2.8 * (1 - j / 7), c, 1 - j / 7);
            qx = nx;
            qy = ny;
          }
        },
      );
    }
  }

  /** what the blast leaves behind: a sun and three worlds, briefly */
  private system(gun: GunCtl, x: number, y: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, LIFE = 1.5, FALL = 0.26, hit = new Map<Enemy, number>(), P = [{ r: 19, v: 8.4, z: 3.4, c: 0xff9a6a, h: 0xffe0c0 }, { r: 33, v: -5.6, z: 4.8, c: 0x6ab8ff, h: 0xe0f4ff }, { r: 48, v: 4.2, z: 6, c: 0xb08aff, h: 0xf0e4ff }], off = rand(0, TAU);
    const king = run.boss && !run.boss.dead && Math.hypot(run.boss.x - x, run.boss.y - y) < run.boss.r + 20 ? run.boss : null;
    const at = (i: number, t: number): [number, number] => {
      const k = Math.min(1, t / 0.25), q = clamp((t - LIFE) / FALL, 0, 1), R = P[i].r * ease.outBack(k) * (1 - ease.inCubic(q)), b = off + i * 2.1 + t * P[i].v + q * 4;
      return [x + Math.cos(b) * R, y + Math.sin(b) * R];
    };
    sfx.cue('aw_system');
    this.actor(
      (_dt, t) => {
        if (king && !king.dead) {
          x = king.x;
          y = king.y;
        }
        if (!puppet)
          for (let i = 0; i < 3; i++) {
            const [px, py] = at(i, t);
            for (const e of run.enemies) {
              if (e.dead || e.untouchable() || (hit.get(e) ?? -1) > t - 0.2 || Math.hypot(e.x - px, e.y - py) > e.r + P[i].z + 3) continue;
              hit.set(e, t);
              run.damageEnemy(e, dmg * 0.13, (e.x - x) * 1.4, (e.y - y) * 1.4, false, 'gun');
              run.fx.sparks(px, py, rand(0, TAU), 0.8, 3, 140, P[i].c, 0xffffff, 0.2);
            }
          }
        if (t < LIFE + FALL) return;
        this.area(x, y, 62, dmg * 0.75, 'gun', 190, true, puppet);
        run.fx.ring(x, y, 4, 62, 0.32, l, 3.4);
        run.fx.ring(x, y, 2, 40, 0.22, 0xffffff, 2);
        run.fx.light(x, y, 150, 0xff9af0, 1.2, 0.26);
        for (const q of P) run.fx.sparks(x, y, rand(0, TAU), Math.PI, 7, 260, q.c, 0xffffff, 0.4);
        this.scene(0.36, false, (g, k) => {
          // the sun goes out in eight long points
          const f = 1 - k, R = 20 + ease.outCubic(k) * 58;
          for (let i = 0; i < 8; i++) {
            const X = new Xf(g, x, y, off + (i * TAU) / 8), w = (i % 2 ? 4 : 7) * f, L = i % 2 ? R * 0.62 : R;
            X.tri(0, -w, 0, w, L, 0, i % 2 ? m : l);
            X.tri(0, -w * 0.4, 0, w * 0.4, L * 0.8, 0, 0xffffff);
          }
          g.glow(x, y, 80, 0xff9af0, 0.9 * f);
        });
        if (!puppet) {
          run.shake(5);
          run.hitstop(0.03);
        }
        sfx.cue('aw_supernova');
        return true;
      },
      (g, t) => {
        const f = Math.min(1, t / 0.15), q = clamp((t - LIFE) / FALL, 0, 1), sun = (8 + Math.sin(t * 12) * 0.8) * ease.outBack(f) * (1 + q * 0.7);
        for (const p of P) g.ring(x, y, p.r * f * (1 - q), 0.8, l, 0.3 * f * (1 - q));
        for (let i = 0; i < 8; i++) {
          const X = new Xf(g, x, y, (i * TAU) / 8 + t * 1.4);
          X.tri(sun * 0.8, -2.6, sun * 0.8, 2.6, sun + 5 + (i % 2) * 2.4, 0, 0xffc85a);
        }
        g.disc(x, y, sun + 1, 0xff8a3a);
        g.disc(x, y, sun * 0.84, 0xffe08a);
        g.disc(x, y, sun * 0.5, 0xffffff);
        g.glow(x, y, 44, 0xffa85a, 0.6 * f);
        for (let i = 0; i < 3; i++) {
          const [px, py] = at(i, t), p = P[i], b = Math.atan2(py - y, px - x);
          for (let j = 1; j < 7; j++) {
            const [ax, ay] = at(i, Math.max(0, t - j * 0.018));
            g.disc(ax, ay, p.z * (1 - j / 8) * 0.8, p.c, 0.22);
          }
          g.disc(px, py, p.z + 1, d);
          g.disc(px, py, p.z, p.c);
          g.disc(px - Math.cos(b) * p.z * 0.32, py - Math.sin(b) * p.z * 0.32, p.z * 0.56, p.h); // the side turned to the sun
          if (i === 2) g.beam(px - 11, py + 2, px + 11, py - 2, 1.6, s);
          g.glow(px, py, p.z * 3, p.c, 0.35);
        }
      },
    );
  }

  /** every third shell calls the mountain itself */
  private boulder(gun: GunCtl, x: number, y: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = gun.puppet, T = 0.72, R = 74, e = this.mark(x, y, 90);
    if (e) {
      x = e.x;
      y = e.y;
    }
    const blocks: [number, number, number][] = [[-15, -15, 0], [0, -17, 1], [-22, -2, 1], [-7, -3, 2], [8, -2, 0], [-14, 11, 0], [1, 12, 1]];
    sfx.cue('aw_boulder');
    this.scene(T, true, (g, k) => {
      const f = Math.min(1, k * 5);
      g.ellipse(x, y, R * 0.5 * k + 8, (R * 0.5 * k + 8) * 0.7, 0x000000, 0.2 + 0.35 * k, true);
      for (let i = 0; i < 4; i++) {
        const b = (i * TAU) / 4 + k * 1.6, q = R * (1.25 - 0.25 * k);
        g.arc(x, y, q, 2, b, b + 0.9, mix(m, l, k), 0.9 * f);
      }
    });
    this.actor(
      (_dt, t) => {
        const k = ease.inCubic(Math.min(1, t / T)), z = (1 - k) * 330;
        for (let i = 0; i < 2; i++) run.fx.flame(x + z * 0.5 + rand(-15, 15), y - z + rand(-16, 10), 30 + rand(-20, 20), -120, rand(0.2, 0.4), rand(4, 7.5), Fuel.Fire, { heat: 1.2 });
        if (t < T) return;
        this.area(x, y, R, dmg, 'gun', 280, true, puppet);
        run.fx.fireball(x, y, 40, Fuel.Fire, 1.1);
        run.fx.ring(x, y, 8, R, 0.32, l, 4);
        run.fx.ring(x, y, 4, R * 0.7, 0.22, 0xffffff, 2.4);
        run.fx.shards(x, y, 14, m, d, 1.7);
        run.fx.dust(x, y, 14);
        run.fx.light(x, y, 190, 0xff8a3a, 1.4, 0.34);
        for (let i = 0; i < 9; i++) run.fx.chunk(x + rand(-14, 14), y + rand(-10, 10), rand(-190, 190), rand(-260, -80), i % 2 ? d : m, rand(4, 8), rand(4, 8), 1.3);
        this.scene(2.2, true, (g, k) => {
          // the hole it made, still glowing at the rim
          const f = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
          g.ellipse(x, y, 34, 22, 0x0a0608, 0.62 * f, true);
          for (let i = 0; i < 9; i++) {
            const b = (i * TAU) / 9 + 0.2, L = 30 + ((i * 37) % 24);
            g.beam(x + Math.cos(b) * 24, y + Math.sin(b) * 16, x + Math.cos(b) * L * 1.2, y + Math.sin(b) * L * 0.82, 2.4 * f, mix(0x1a0c0c, 0xff7a2a, Math.max(0, 1 - k * 1.8)), f);
          }
        });
        if (!puppet) {
          run.shake(10);
          run.hitstop(0.06);
          run.flash(0.16, 0xffc080);
        }
        sfx.cue('aw_boulder_hit');
        return true;
      },
      (g, t) => {
        const k = ease.inCubic(Math.min(1, t / T)), z = (1 - k) * 330, cx = x + z * 0.5, cy = y - z - 10, b = -0.5 + t * 1.1;
        g.glowLine(cx, cy, cx + 60, cy - 120, 40, 0xff7a2a, 0.5);
        for (const [w, o] of [[17, -1], [15, 0]] as const)
          for (const [u, v, c] of blocks) {
            g.quad(cx, cy, b, u + o, v + o, w, w, o ? 0x120a0c : c === 2 ? 0xff9a3a : c ? m : d);
            if (!o) {
              g.quad(cx, cy, b, u, v, w, 3, c === 2 ? 0xffe08a : c ? l : m);
              if (c === 1) g.quad(cx, cy, b, u + 5, v + 7, 6, 2, 0xff7a2a);
            }
          }
        g.glow(cx, cy, 62, 0xff7a2a, 0.55);
        g.glow(cx, cy, 24, s, 0.4);
      },
    );
  }

  // ====================================================================
  // blades
  // ====================================================================
  cut(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean): void {
    const r = sw.def.awake!.ramp;
    switch (sw.def.id) {
      case 's_scythe': return this.reap(sw, px, py, a, dmg, r);
      case 's_plasma': return this.lattice(sw, px, py, a, dmg * 0.4, fin, r);
      case 's_chainsword': return this.saw(sw, px, py, a, dmg * 0.34, fin, r);
      case 's_glaive': return this.phases(sw, px, py, a, dmg, r);
      case 's_void': return this.sever(sw, px, py, a, side, dmg * 0.95, fin, r);
      case 's_star': return this.pentagram(sw, px, py, a, dmg * 0.22, fin, r);
      case 's_fang': return this.bats(sw, px, py, a, dmg * 0.42, r);
      case 's_thunder': return this.cage(sw, px, py, a, dmg, r);
    }
    super.cut(sw, px, py, a, side, dmg, fin);
  }

  /** souls are drawn out first; the blow lands on them */
  private reap(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, met = new Set<Enemy>(), UP = 0.3, CUT = 0.26;
    const cx = px + Math.cos(a) * 22, cy = py + Math.sin(a) * 22;
    while (met.size < 7) {
      const e = this.next(cx, cy, 92, met);
      if (!e) break;
      met.add(e);
    }
    if (!met.size) return;
    const alone = met.size < 3;
    sfx.cue('aw_soul');
    let i = 0;
    for (const e of met) {
      const at = UP + i++ * 0.035, z = clamp(e.r, 7, 20), ph = rand(0, 9);
      let x = e.x, y = e.y - e.z, cut = false;
      this.actor(
        (_dt, t) => {
          if (!e.dead && !cut) {
            x = e.x;
            y = e.y - e.z;
          }
          if (!cut && t > at) {
            cut = true;
            if (!puppet && !e.dead) run.damageEnemy(e, dmg * (alone ? 1.35 : 0.9), 0, -30, true, 'shot');
            run.fx.sparks(x, y - z - 10, 0, 0.3, 4, 240, l, 0xffffff, 0.2);
            run.fx.sparks(x, y - z - 10, Math.PI, 0.3, 4, 240, l, 0xffffff, 0.2);
            for (let j = 0; j < 4; j++) run.fx.flame(x + rand(-z, z) * 0.6, y - z - 8, rand(-26, 26), rand(-70, -30), rand(0.3, 0.5), rand(2.6, 4.4), Fuel.Soul, { heat: 1 });
            if (!puppet) run.shake(1.4);
            sfx.cue('aw_reap', 0.85, rand(0.92, 1.1));
          }
          return t > at + CUT;
        },
        (g, t) => {
          const k = ease.outCubic(Math.min(1, t / UP)), q = clamp((t - at) / CUT, 0, 1), f = Math.min(1, t / 0.08) * (1 - q), cy2 = y - k * (z + 12), w = z * (0.7 + 0.3 * k);
          // the thread back to the body
          if (!q) for (let j = 0; j < 4; j++) g.quad(x + Math.sin(t * 9 + j) * 1.6, y - (z + 6) * k * (j / 4), 0.78, -1.2, -1.2, 2.4, 2.4, l, f * 0.8);
          for (const e2 of [-1, 1]) {
            // a pale square with a torn hem, in two halves that part when it is cut
            const ox = e2 * q * 12, oy = e2 * q * 7, y0 = e2 < 0 ? cy2 - w * 0.75 : cy2, h = w * 0.75;
            g.rect(x - w * 0.62 + ox - 1, y0 + oy - (e2 < 0 ? 1 : 0), w * 1.24 + 2, h + (e2 < 0 ? 1 : 0), d, f * 0.9);
            g.rect(x - w * 0.62 + ox, y0 + oy, w * 1.24, h, m, f * 0.85);
            g.rect(x - w * 0.62 + ox, y0 + oy, w * 1.24, e2 < 0 ? 2 : 1, s, f);
            if (e2 > 0)
              for (let j = 0; j < 4; j++) {
                const u = x - w * 0.62 + ox + j * w * 0.31;
                g.tri(u, y0 + h + oy, u + w * 0.31, y0 + h + oy, u + w * 0.155 + Math.sin(t * 10 + j + ph) * 1.6, y0 + h + oy + 5 + (j % 2) * 3, m, f * 0.85);
              }
          }
          if (t > at - 0.05) {
            const L = (w + 26) * (0.4 + 0.6 * Math.min(1, (t - at + 0.05) / 0.08)), n = 3.4 * (1 - q);
            g.tri(x - L, cy2 + 5, x + L, cy2 - 5, x, cy2 - n, s, 1 - q);
            g.tri(x - L, cy2 + 5, x + L, cy2 - 5, x, cy2 + n, l, 1 - q);
            g.glowLine(x - L, cy2 + 5, x + L, cy2 - 5, 9, 0x9a7aff, 0.7 * (1 - q));
          }
          g.glow(x, cy2, z * 2, 0x9a7aff, 0.35 * f);
        },
      );
    }
  }

  /** two sets of light bars pass through each other, and everything between is diced */
  private lattice(sw: SwordCtl, px: number, py: number, a: number, dmg: number, fin: boolean, [, m, l]: Ramp) {
    const run = this.run, puppet = sw.puppet, H = fin ? 54 : 40, x = px + Math.cos(a) * (H + 6), y = py + Math.sin(a) * (H + 6), ca = Math.cos(a), sa = Math.sin(a), N = fin ? 5 : 4, SW = 0.13, T = SW * 2 + 0.06;
    const pt = (u: number, v: number): [number, number] => [x + ca * u - sa * v, y + sa * u + ca * v];
    const strike = (k: number, crit: boolean) => {
      if (puppet) return;
      for (const e of run.enemies) {
        if (e.dead || e.untouchable()) continue;
        const dx = e.x - x, dy = e.y - y;
        if (Math.abs(dx * ca + dy * sa) < H + e.r && Math.abs(-dx * sa + dy * ca) < H + e.r) run.damageEnemy(e, dmg * k, ca * 34, sa * 34, crit, 'shot');
      }
    };
    this.after(SW * 0.6, () => strike(0.8, false));
    this.after(SW * 1.6, () => strike(0.8, false));
    this.after(T, () => {
      strike(1.2, true);
      run.fx.light(x, y, H * 2, 0x7af6ff, 0.9, 0.14);
      if (!puppet) run.shake(fin ? 3 : 1.6);
      sfx.cue('aw_lattice_cut', 1, fin ? 0.85 : 1);
    });
    sfx.cue('aw_lattice');
    this.scene(T + 0.24, false, (g, _k, t) => {
      const go = (i: number, from: number) => clamp((t - from) / SW, 0, 1) * 2 * H * ((i + 1) / N) - H;
      const f = t < T ? 1 : 1 - (t - T) / 0.24, hot = t > T;
      for (let i = 0; i < N; i++) {
        const c = hot ? 0xffffff : l, w = hot ? 3.4 * f : 1.8;
        const u = go(i, 0) - H / N, v = go(i, SW) - H / N;
        const lines: [[number, number], [number, number]][] = [[pt(u, -H), pt(u, H)]];
        if (t > SW) lines.push([pt(-H, v), pt(H, v)]);
        for (const [p, q] of lines) {
          g.beam(p[0], p[1], q[0], q[1], w + 2, m, 0.5 * f);
          g.beam(p[0], p[1], q[0], q[1], w, c, f);
          g.glowLine(p[0], p[1], q[0], q[1], 9, 0x5ae8ff, (hot ? 0.6 : 0.35) * f);
          for (const e of [p, q]) g.quad(e[0], e[1], a, -2.6, -2.6, 5.2, 5.2, c, f);
        }
      }
      if (hot)
        // the cells it cut drift apart
        for (let i = 0; i < N; i++)
          for (let j = 0; j < N; j++) {
            if ((i * 3 + j * 5) % 4) continue;
            const o = 1 + (1 - f) * 0.35, [cx, cy] = pt((-H + ((i + 0.5) * 2 * H) / N) * o, (-H + ((j + 0.5) * 2 * H) / N) * o), z = (H / N) * 0.8 * f;
            g.quad(cx, cy, a + (1 - f) * 0.7, -z, -z, z * 2, z * 2, l, 0.3 * f);
          }
    });
  }

  /** the chain comes off the bar as a wheel and goes to work alone */
  private saw(sw: SwordCtl, px: number, py: number, a: number, dmg: number, fin: boolean, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, R = fin ? 17 : 12, LIFE = fin ? 1.5 : 1.15, way: [number, number][] = [];
    let x = px + Math.cos(a) * 22, y = py + Math.sin(a) * 22, dir = a, tick = 0, bite = false, spark = 0, end = false;
    sfx.cue('aw_saw', fin ? 1 : 0.75, fin ? 0.85 : 1);
    this.scene(LIFE + 0.5, true, (g, _k, t) => {
      const f = 1 - clamp((t - LIFE) / 0.5, 0, 1);
      for (let i = 1; i < way.length; i++) g.beam(way[i - 1][0], way[i - 1][1], way[i][0], way[i][1], 3.4, 0x08060a, 0.7 * f);
      for (let i = Math.max(1, way.length - 9); i < way.length && !end; i++) g.beam(way[i - 1][0], way[i - 1][1], way[i][0], way[i][1], 1.4, 0xff7a3a, f);
    });
    this.actor(
      (dt, t) => {
        const e = this.mark(x, y, 120), on = e && Math.hypot(e.x - x, e.y - y) < e.r + R * 0.7;
        if (e && !on) dir += clamp(angDiff(dir, Math.atan2(e.y - y, e.x - x)), -6 * dt, 6 * dt);
        if (on && !bite) sfx.cue('aw_saw_bite', 0.8, rand(0.92, 1.1));
        bite = !!on;
        const v = on ? 16 : 230;
        x += Math.cos(dir) * v * dt;
        y += Math.sin(dir) * v * dt;
        const q = way[way.length - 1];
        if (!q || Math.hypot(x - q[0], y - q[1]) > 6) way.push([x, y]);
        if ((tick -= dt) <= 0) {
          tick = 0.09;
          this.area(x, y, R, dmg * 0.4, 'shot', 18, false, puppet);
        }
        if ((spark += dt) > (on ? 0.02 : 0.05)) {
          spark = 0;
          run.fx.sparks(x + Math.cos(dir) * R * 0.7, y + Math.sin(dir) * R * 0.7, dir + Math.PI + rand(-0.6, 0.6), 0.4, on ? 2 : 1, 230, 0xffb050, 0xffffff, 0.24);
          if (on && !puppet) run.shake(0.7);
        }
        end = t > LIFE;
        return end;
      },
      (g, t) => {
        const f = Math.min(1, t / 0.08, (LIFE - t) / 0.12), z = R * f, b = t * 26, n = 10;
        for (let i = 0; i < n; i++) {
          const X = new Xf(g, x, y, b + (i * TAU) / n);
          X.tri(z * 0.8, -z * 0.34, z * 0.8, z * 0.2, z * 1.42, z * 0.26, d);
          X.tri(z * 0.8, -z * 0.24, z * 0.8, z * 0.14, z * 1.3, z * 0.22, i % 2 ? l : s);
        }
        g.disc(x, y, z, d);
        g.disc(x, y, z * 0.88, m);
        g.ring(x, y, z * 0.62, 1.4, l, f);
        for (let i = 0; i < 3; i++) g.quad(x, y, b + (i * TAU) / 3, z * 0.26, -z * 0.12, z * 0.5, z * 0.24, d);
        g.quad(x, y, b, -z * 0.18, -z * 0.18, z * 0.36, z * 0.36, s);
        g.glow(x, y, R * 2, 0xff6a3a, bite ? 0.55 : 0.25);
      },
    );
  }

  /** four cuts fill the moon; then it comes down */
  private phases(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet;
    let st = this.moons.get(sw);
    const disc = (g: Gfx, x: number, y: number, R: number, k: number, f: number) => {
      // k: how much of it is lit, right to left, in flat steps
      g.disc(x, y, R + 1.2, 0x0c1424, f);
      g.disc(x, y, R, d, f);
      for (let v = -Math.floor(R); v <= R; v++) {
        const w = Math.sqrt(Math.max(0, R * R - v * v)), from = w - 2 * w * k;
        if (k > 0) g.rect(x + from, y + v, w - from, 1, l, f);
      }
      if (k > 0.45) for (const [u, v, z] of [[0.32, 0.36, 0.3], [-0.04, 0.6, 0.13], [0.64, 0, 0.1]] as const) g.disc(x + u * R, y + v * R, z * R, m, f);
      g.arc(x, y, R, 1.4, -1.2, 0.6, s, f * Math.min(1, k * 2));
    };
    if (!st) {
      const q: Moon = (st = { n: 0, idle: 0, grow: 0 });
      const put = this.actor(
        (dt) => {
          q.idle += dt;
          q.grow += (q.n / 4 - q.grow) * Math.min(1, dt * 14);
          if (q.idle < 7) return;
          this.moons.delete(sw);
          return true;
        },
        (g, t) => {
          const f = Math.min(1, t / 0.2, 7 - q.idle);
          if (q.n) {
            disc(g, sw.hx0, sw.hy0 - 31 + Math.sin(t * 2) * 1.4, 7.5, q.grow, f);
            g.glow(sw.hx0, sw.hy0 - 31, 20, 0x9ad0ff, 0.25 * q.grow * f);
          }
        },
      );
      if (put) this.moons.set(sw, st);
    }
    st.idle = 0;
    st.n++;
    // the tide goes out with each cut
    const R = 40 + st.n * 9;
    this.area(px, py, R, dmg * 0.4, 'shot', 90, false, puppet);
    this.scene(0.3, true, (g, k) => {
      const f = 1 - k, q = 16 + ease.outCubic(k) * (R - 16);
      g.ring(px, py, q, 5 * f + 0.5, m, 0.6 * f);
      g.ring(px, py, q, 1.6, s, f);
    });
    if (st.n < 4) return sfx.cue('aw_phase', 0.8, 0.8 + st.n * 0.14);
    st.n = 0;
    st.grow = 0;
    const e = this.mark(px, py, 130);
    let x = e?.x ?? px + Math.cos(a) * 46, y = e?.y ?? py + Math.sin(a) * 46;
    const T = 0.4, Z = 33;
    sfx.cue('aw_moonfall');
    this.scene(T, true, (g, k) => {
      g.ellipse(x, y, Z * k + 6, (Z * k + 6) * 0.6, 0x000000, 0.4, true);
      g.ring(x, y, 62 - 8 * k, 1.4, l, 0.7 * Math.min(1, k * 4));
    });
    this.actor(
      (_dt, t) => {
        if (t < T) {
          if (e && !e.dead) {
            x = e.x;
            y = e.y;
          }
          return;
        }
        this.area(x, y, 56, dmg * 2.7, 'shot', 230, true, puppet);
        run.fx.ring(x, y, 8, 60, 0.34, s, 4);
        run.fx.ring(x, y, 4, 82, 0.44, m, 2);
        run.fx.light(x, y, 150, 0x9ad0ff, 1.2, 0.3);
        run.fx.dust(x, y, 10);
        run.fx.shards(x, y, 12, l, d, 1.5);
        for (let i = 0; i < 8; i++) run.fx.chunk(x + rand(-14, 14), y + rand(-10, 6), rand(-170, 170), rand(-210, -60), i % 2 ? l : m, rand(4, 8), rand(4, 7), 1.2);
        if (!puppet) {
          run.shake(7);
          run.hitstop(0.05);
        }
        sfx.cue('aw_moonfall_hit');
        return true;
      },
      (g, t) => {
        const k = ease.inCubic(Math.min(1, t / T)), z = (1 - k) * 170 + 14;
        g.rectBlend(x - Z * 0.8, y - z, Z * 1.6, z, 0x9ad0ff, 0.12);
        disc(g, x, y - z, Z * (0.7 + 0.3 * k), 1, 1);
        g.glow(x, y - z, 66, 0x9ad0ff, 0.5);
      },
    );
  }

  /** the picture itself is cut, and the halves do not quite line up any more */
  private sever(sw: SwordCtl, px: number, py: number, a: number, side: number, dmg: number, fin: boolean, [, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, WAIT = fin ? 0.2 : 0.13, T = fin ? 0.42 : 0.28, L = fin ? 165 : 78, b = a + (Math.PI / 2 - 0.42) * side, cb = Math.cos(b), sb = Math.sin(b);
    const e = this.next(px + Math.cos(a) * 34, py + Math.sin(a) * 34, 44), x = e?.x ?? px + Math.cos(a) * 38, y = e ? e.y - e.z : py + Math.sin(a) * 38;
    this.after(WAIT, () => {
      this.along(x - cb * L, y - sb * L, x + cb * L, y + sb * L, 10, dmg, 'shot', cb * 60, sb * 60, fin, puppet);
      run.fx.light(x, y, 90, 0xa86aff, 0.8, 0.16);
      if (!puppet) {
        run.shake(fin ? 5 : 2);
        run.hitstop(fin ? 0.07 : 0.02);
      }
      sfx.cue('aw_sever', fin ? 1 : 0.8, fin ? 0.8 : 1.05);
    });
    this.scene(WAIT + T, false, (g, _k, t) => {
      if (t < WAIT) {
        const u = ease.outCubic(t / WAIT) * L;
        g.beam(x - cb * u, y - sb * u, x + cb * u, y + sb * u, 0.8, s, 0.9);
        return;
      }
      const k = (t - WAIT) / T, open = Math.min(1, k * 6) * (1 - ease.inCubic(k)), w = (fin ? 6 : 3.4) * open;
      g.shear(x, y, L * 0.95, b, (fin ? 15 : 8) * open);
      // what shows through the gap
      const n = 12;
      for (let i = 0; i < n; i++) {
        const u0 = -1 + (2 * i) / n, u1 = u0 + 2 / n, z = w * (1 - Math.abs(u0 + 1 / n) ** 2);
        const p0x = x + cb * L * u0, p0y = y + sb * L * u0, p1x = x + cb * L * u1, p1y = y + sb * L * u1;
        g.beam(p0x, p0y, p1x, p1y, z + 3, i % 2 ? m : l, open);
        g.beam(p0x, p0y, p1x, p1y, z + 1.4, s, open);
        g.beam(p0x, p0y, p1x, p1y, z, 0x06020c);
      }
      g.glowLine(x - cb * L, y - sb * L, x + cb * L, y + sb * L, 16, 0xa86aff, 0.5 * open);
    });
  }

  /** one line drawn five times is a star */
  private pentagram(sw: SwordCtl, px: number, py: number, a: number, dmg: number, fin: boolean, [, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, e = this.next(px + Math.cos(a) * 36, py + Math.sin(a) * 36, 56), R = (fin ? 46 : 31) + Math.min(14, e?.r ?? 0) * 0.5, ST = 0.042, rot = a - Math.PI / 2 + rand(-0.2, 0.2);
    let x = e?.x ?? px + Math.cos(a) * 42, y = e?.y ?? py + Math.sin(a) * 42;
    const P = [0, 2, 4, 1, 3, 0].map((i) => rot + (i * TAU) / 5), T = ST * 5;
    const at = (i: number): [number, number] => [x + Math.cos(P[i]) * R, y + Math.sin(P[i]) * R];
    sfx.cue('aw_penta', 1, fin ? 0.85 : 1);
    for (let i = 0; i < 5; i++)
      this.after(ST * (i + 1), () => {
        const [x0, y0] = at(i), [x1, y1] = at(i + 1);
        this.along(x0, y0, x1, y1, 12, dmg, 'shot', 0, 0, false, puppet);
        run.fx.sparks(x1, y1, P[i + 1], 0.6, 3, 150, l, 0xffffff, 0.24);
      });
    this.after(T + 0.07, () => {
      this.area(x, y, R + 8, dmg * 3, 'shot', 110, true, puppet);
      run.fx.light(x, y, R * 2.6, 0xffe08a, 1, 0.18);
      run.fx.ring(x, y, R * 0.5, R * 1.5, 0.26, l, 2.4);
      if (!puppet) run.shake(fin ? 3.6 : 2);
      sfx.cue('aw_penta_burst', 1, fin ? 0.85 : 1);
    });
    this.scene(T + 0.32, false, (g, _k, t) => {
      if (t < T && e && !e.dead) {
        x = e.x;
        y = e.y - e.z;
      }
      const u = Math.min(5, t / ST), f = t < T + 0.07 ? 1 : 1 - (t - T - 0.07) / 0.25, big = 1 + (1 - f) * 0.4;
      const Q = (i: number): [number, number] => [x + Math.cos(P[i]) * R * big, y + Math.sin(P[i]) * R * big];
      for (let i = 0; i < 5 && i < u; i++) {
        const [x0, y0] = Q(i), [x1, y1] = Q(i + 1), k = Math.min(1, u - i), ex = x0 + (x1 - x0) * k, ey = y0 + (y1 - y0) * k;
        g.beam(x0, y0, ex, ey, 4.2 * f + 0.4, m, 0.8 * f);
        g.beam(x0, y0, ex, ey, 2 * f + 0.4, s, f);
        g.glowLine(x0, y0, ex, ey, 9, 0xffd86a, 0.5 * f);
        if (k < 1) {
          g.disc(ex, ey, 3.4, 0xffffff);
          g.glow(ex, ey, 20, 0xffe9a0, 0.9);
        }
      }
      if (t > T)
        for (let i = 0; i < 5; i++) {
          // each point of the star is a small star
          const [cx, cy] = Q(i), z = 6 * f;
          g.quad(cx, cy, 0.785, -z / 2, -z / 2, z, z, 0xffffff);
          g.beam(cx - z * 1.4, cy, cx + z * 1.4, cy, 1.2, l, f);
          g.beam(cx, cy - z * 1.4, cx, cy + z * 1.4, 1.2, l, f);
        }
    });
  }

  /** bats, out and home again */
  private bats(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [d, m, l]: Ramp) {
    const run = this.run, puppet = sw.puppet, OUT = 0.36, N = 5, far = 108, met = new Set<Enemy>(), ph = rand(0, 9), bow = rand(-1, 1) > 0 ? 24 : -24;
    let x = px, y = py, qx = px, qy = py, back = false, fed = 0;
    sfx.cue('aw_bats', 0.85, rand(0.92, 1.1));
    this.actor(
      (dt, t) => {
        qx = x;
        qy = y;
        if (t < OUT) {
          const k = t / OUT, u = ease.outCubic(k) * far, o = Math.sin(k * Math.PI) * bow;
          x = px + Math.cos(a) * u - Math.sin(a) * o;
          y = py + Math.sin(a) * u + Math.cos(a) * o;
        } else {
          if (!back) {
            back = true;
            met.clear();
          }
          const b = Math.atan2(sw.hy0 - y, sw.hx0 - x), v = 260 + (t - OUT) * 500;
          x += Math.cos(b) * v * dt;
          y += Math.sin(b) * v * dt;
        }
        const n = this.area(x, y, 15, dmg, 'shot', back ? -30 : 40, false, puppet, met);
        if (n) {
          fed += n;
          run.fx.sparks(x, y, rand(0, TAU), 1, 4, 130, 0xff4a62, 0xffc0c8, 0.22);
          sfx.cue('aw_bite', 0.7, rand(0.9, 1.15));
        }
        if (!back || (Math.hypot(sw.hx0 - x, sw.hy0 - y) > 14 && t < 1.6)) return;
        if (fed) run.fx.ring(sw.hx0, sw.hy0, 16, 5, 0.18, 0xff4a62, 1.6);
        return true;
      },
      (g, t) => {
        const b = Math.atan2(y - qy, x - qx), f = Math.min(1, t / 0.08);
        for (let i = 0; i < N; i++) {
          const o = (i - 2) * 6.4, lag = Math.abs(i - 2) * 5.5, bx = x - Math.cos(b) * lag - Math.sin(b) * o + Math.sin(t * 17 + i * 2 + ph) * 2.4, by = y - Math.sin(b) * lag + Math.cos(b) * o + Math.cos(t * 15 + i * 3) * 2.4;
          const X = new Xf(g, bx, by, b), z = (i === 2 ? 1.25 : 0.95) * f, flap = Math.sin(t * 34 + i * 1.7);
          for (const e of [-1, 1]) {
            // a wing is two triangles with a notch between them
            const tip = e * (9.5 + flap * 2.6) * z, u = (-3 - flap * 3) * z;
            X.tri(3.2 * z, e * 0.8, -3 * z, e * 0.8, u, tip, d);
            X.tri(2.4 * z, e * 0.8, -1.4 * z, e * 0.8, u + 0.8, tip * 0.86, m);
            X.tri(-1 * z, e * 1, -5.4 * z, e * 4.6 * z, u, tip * 0.7, m);
          }
          X.tri(5.4 * z, 0, -3.4 * z, -2 * z, -3.4 * z, 2 * z, l);
          if (back && fed) X.disc(4.8 * z, 0, 1.5, 0xff5a70); // a drop carried home
        }
        g.glow(x, y, 26, 0xff2a4a, 0.3 * f);
      },
    );
  }

  /** eight bars of lightning, and then the lid */
  private cage(sw: SwordCtl, px: number, py: number, a: number, dmg: number, [, m, l, s]: Ramp) {
    const run = this.run, puppet = sw.puppet, e = this.mark(px + Math.cos(a) * 24, py + Math.sin(a) * 24, 80), N = 8, R = 27 + Math.min(20, e?.r ?? 0) * 0.6, STEP = 0.022, T = 0.36, H = 46, off = rand(0, TAU);
    let x = e?.x ?? px + Math.cos(a) * 34, y = e?.y ?? py + Math.sin(a) * 34;
    sfx.cue('aw_cage');
    this.after(N * STEP, () => {
      if (puppet) return;
      for (const q of run.enemies) {
        const D = Math.hypot(q.x - x, q.y - y);
        if (!q.dead && !q.untouchable() && D - q.r < R) run.damageEnemy(q, dmg * 0.35, ((x - q.x) / (D || 1)) * 80, ((y - q.y) / (D || 1)) * 80, false, 'shot', q.boss ? 0 : 0.45);
      }
    });
    this.after(T, () => {
      this.area(x, y, R + 6, dmg * 0.95, 'shot', 60, true, puppet);
      run.fx.ring(x, y, 4, R + 16, 0.24, l, 3);
      run.fx.sparks(x, y, 0, Math.PI, 12, 240, l, 0xffffff, 0.28);
      run.fx.light(x, y, 120, 0x8ab8ff, 1.2, 0.18);
      if (!puppet) run.shake(3.4);
      sfx.cue('aw_cage_shut');
    });
    this.scene(T + 0.24, true, (g, _k, t) => {
      if (t < T * 0.5 && e && !e.dead) {
        x = e.x;
        y = e.y;
      }
      const f = Math.min(1, t / 0.08) * (1 - clamp((t - T) / 0.24, 0, 1));
      g.ring(x, y, R, 2, m, 0.8 * f, 0.72);
      for (let i = 0; i < N; i++) g.quad(x + Math.cos(off + (i * TAU) / N) * R, y + Math.sin(off + (i * TAU) / N) * R * 0.72, off + i, -2.4, -2.4, 4.8, 4.8, s, i * STEP < t ? f : 0);
      if (t > T) g.ellipse(x, y, R, R * 0.72, 0x0a1428, 0.6 * f, true);
    });
    this.scene(T + 0.2, false, (g, _k, t) => {
      const out = clamp((t - T) / 0.2, 0, 1), sd = Math.floor(t * 26);
      for (let i = 0; i < N; i++) {
        const k = clamp((t - i * STEP) / 0.05, 0, 1);
        if (k <= 0) continue;
        const b = off + (i * TAU) / N, bx = x + Math.cos(b) * R, by = y + Math.sin(b) * R * 0.72, tx = bx + (x - bx) * out, top = H + (1 - k) * 120;
        bolt(g, tx, by - top, bx, by, sd + i * 7, 1.1, i % 2 ? 0x6a9aff : 0x9ac8ff, 1 - out, 3.4);
        const q = off + ((i + 1) * TAU) / N;
        if (i % 2 === sd % 2) bolt(g, bx, by - H, x + Math.cos(q) * R, y + Math.sin(q) * R * 0.72 - H, sd + i, 0.8, 0x6a9aff, (1 - out) * k, 3);
      }
      if (t > T) {
        const f = 1 - out;
        g.beam(x, y - 250, x, y, 13 * f, 0x5a8aff, f);
        bolt(g, x, y - 250, x, y, sd, 5 * f, 0x8ab8ff, f, 9);
        g.disc(x, y, 15 * f, 0xffffff, f);
      }
    });
  }
}
