// The auras of the advanced classes: larger than the base ones and built round a figure of light behind the cube,
// so the way a job went can be read at a glance. Flat, and always behind, like everything else about a job.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, mix } from '../engine/math';
import { type Pose, type Tones, field, mantle, off, plume, scarf, spark4 } from './aura';
import type { JobDef } from './data';
import { Fuel, flameTongue, tileNoise } from './fire';

const { sin, cos, PI } = Math;
type At = (u: number, v: number) => [number, number];

/** paints it and says so; false when this class has no aura of its own yet */
export function drawAdvanced(g: Gfx, def: JobDef, x: number, y: number, t: number, w: Pose, souls: number, at: At, hind: number): boolean {
  const wx = -w.vx * 0.02, wy = -w.vy * 0.02, spd = Math.hypot(w.vx, w.vy);
  const life = (i: number, dur: number): [number, number] => {
    const q = t / dur + hash2(i, 7) * 9;
    return [q % 1, Math.floor(q)];
  };

  switch (`${def.id}.${def.adv}`) {
    case 'j_merc.1': {
      // the bombardier: a sight locks on round him, and the powder in it keeps going off
      const cx = x + wx, cy = y - 1 + wy, R = 20;
      mantle(g, x, y, t, w, [0x8a2410, 0xd8421a, 0xff8a3a, 0xffe6b0], 8, 21, 60, 0.62, 1.1);
      for (let i = 0; i < 4; i++) {
        // four quarters of the ring, breathing in and out; ticks point at the heart
        const a = t * 0.9 + (i * PI) / 2, r = R + sin(t * 3) * 1.2;
        g.arc(cx, cy, r, 2, a + 0.2, a + PI / 2 - 0.2, 0xff6a2a, 1);
        g.arc(cx, cy, r + 2.6, 1, a + 0.45, a + PI / 2 - 0.45, 0xffd27a, 0.9);
        g.tri(cx + cos(a) * (r - 6), cy + sin(a) * (r - 6), cx + cos(a + 0.13) * (r + 3), cy + sin(a + 0.13) * (r + 3), cx + cos(a - 0.13) * (r + 3), cy + sin(a - 0.13) * (r + 3), 0xffd27a);
      }
      g.glow(cx, cy, 30, 0xff5a2a, 0.22);
      for (let i = 0; i < 3; i++) {
        // small bursts, somewhere new every time
        const [k, n] = life(i, 0.85), a = hash2(i, n) * TAU, r = 11 + hash2(n, i) * 10, bx = cx + cos(a) * r, by = cy + sin(a) * r;
        if (k > 0.5) continue;
        const q = k * 2, s = 1.5 + 5 * ease.outCubic(q);
        g.disc(bx, by, s * (1 - q * 0.35), q < 0.3 ? 0xffffff : q < 0.6 ? 0xffd27a : 0xff5a2a, 1 - q * 0.8);
        for (let j = 0; j < 6; j++) {
          const b = (j / 6) * TAU + n, d = s + 2 + q * 3;
          g.blend(bx + cos(b) * d, by + sin(b) * d, 0xffb060, 1 - q);
        }
        g.glow(bx, by, 12, 0xff7a2a, 0.6 * (1 - q));
      }
      for (let i = 0; i < 9; i++) {
        const [k, n] = life(i + 9, 1.1), sx = (hash2(i, n) - 0.5) * 34;
        g.blend(x + sx + wx * 8 * k, y + 8 - k * 32, k < 0.5 ? 0xffe6b0 : 0xff7a3a, 1 - k);
      }
      return true;
    }
    case 'j_merc.2': {
      // the warlord: pennants of light stand in a fan at his back, one more for every win in a row
      const cx = x + wx * 0.7, cy = y + 1 + wy * 0.5, won = clamp(souls, 0, 5) / 5;
      g.glow(cx, cy - 6, 34, 0xffa82a, 0.2 + 0.14 * won);
      for (let i = 0; i < 12; i++) {
        // sun rays, turning slowly
        const a = t * 0.25 + (i / 12) * TAU, r1 = (i % 2 ? 22 : 28) + won * 4 + sin(t * 2 + i) * 1.4;
        g.tri(cx + cos(a) * r1, cy - 3 + sin(a) * r1, cx + cos(a + 0.12) * 9, cy - 3 + sin(a + 0.12) * 9, cx + cos(a - 0.12) * 9, cy - 3 + sin(a - 0.12) * 9, i % 2 ? 0xd88a1a : 0xffc84a, 0.5, true);
      }
      for (const i of [-2, 2, -1, 1, 0]) {
        const a = -PI / 2 + i * 0.44 - w.vx * 0.0016, L = 28 - Math.abs(i) * 3.4 + won * 4, nx = -sin(a), ny = cos(a);
        let px = cx + cos(a) * 5, py = cy + sin(a) * 5, pw = 3;
        for (let q = 1; q <= 9; q++) {
          // each a tapering streamer that ripples outwards
          const u = q / 9, s = sin(t * 6 - q * 0.8 + i * 1.3) * 2.6 * u, qx = cx + cos(a) * (5 + L * u) + nx * s - w.vx * 0.035 * u * u, qy = cy + sin(a) * (5 + L * u) + ny * s - w.vy * 0.035 * u * u, qw = 3.6 * (1 - u * u) + 0.4;
          const c = q % 9 === 1 ? 0xfff2c0 : mix(0xd02a1c, 0xffb82a, u);
          g.poly([px - nx * pw, py - ny * pw, qx - nx * qw, qy - ny * qw, qx + nx * qw, qy + ny * qw, px + nx * pw, py + ny * pw], c);
          g.line(px - nx * pw, py - ny * pw, qx - nx * qw, qy - ny * qw, 0xffe08a);
          g.line(px + nx * pw, py + ny * pw, qx + nx * qw, qy + ny * qw, 0xffd45a);
          px = qx;
          py = qy;
          pw = qw;
        }
      }
      mantle(g, x, y, t, w, [0x8a4a0c, 0xd88a1a, 0xffc84a, 0xfff8d8], 5.5, 8, 40, 0.5, 0.95);
      for (let i = 0; i < 8; i++) {
        const [k, n] = life(i, 1.5), sx = (hash2(i, n) - 0.5) * 38, s = k < 0.7 ? 2 : 1;
        g.rectBlend(Math.round(x + sx), Math.round(y + 9 - k * 34), s, s, i % 2 ? 0xffd45a : 0xfff2c0, sin(k * PI));
      }
      return true;
    }
    case 'j_hunter.1': {
      // the divine archer: one great bow of light arches over him, draws, and looses into the sky
      const held = w.bow, S = held?.s ?? 1, lean = held ? held.a + PI / 2 : -w.vx * 0.0022, ca = cos(lean), sa = sin(lean), cx = x + wx * 0.8, cy = y - 1 + wy * 0.8 + sin(t * 1.8) * 0.8;
      const P = (u: number, v: number): [number, number] => [cx + (ca * u - sa * v) * S, cy + (sa * u + ca * v) * S];
      // one breath: draw slowly, hold, let go; the string shivers and the next arrow gathers
      const q = held ? 0 : (t / 2.6) % 1, draw = held ? held.draw : q < 0.55 ? ease.inOutSine(q / 0.55) : q < 0.7 ? 1 : 0, gone = q < 0.7 ? 0 : (q - 0.7) / 0.3;
      const hum = gone ? sin(gone * 60) * 2.2 * Math.exp(-gone * 7) : 0, flex = draw * 2.6 - (gone ? 1.6 * Math.exp(-gone * 9) : 0);
      g.glow(cx, cy - 8, 34, 0xb8f04a, 0.16 + 0.12 * draw);
      mantle(g, x, y, t, w, [0x2e4a14, 0x5e8e1e, 0xb8e84a, 0xfaffe0], 5, 7, 26, 0.42, 0.7);
      // the limb: a deep belly that turns up again at the tips
      const limb = (k: number): [number, number] => {
        const a = Math.abs(k);
        return P(Math.sign(k) * (a < 0.8 ? a * 31 : 24.8 + 5.4 * sin(((a - 0.8) / 0.2) * 1.5)) * (1 - flex * 0.03), -20 + 21 * Math.pow(Math.min(a, 0.86) / 0.86, 1.9) + flex * a * a - (a > 0.8 ? Math.pow((a - 0.8) / 0.2, 1.5) * 7.5 : 0));
      };
      const N = 26, wide = (k: number) => S * 1.5 + S * 5 * Math.pow(1 - Math.abs(k), 0.8);
      const nock = P(0, -3 + draw * 8 + hum), tipL = limb(-0.86), tipR = limb(0.86);
      for (const T of [tipL, tipR]) {
        g.line(...T, ...nock, 0xe8ffb0, 0.6 + 0.4 * draw);
        g.glowLine(...T, ...nock, 4, 0xb8f04a, 0.25 + 0.3 * draw);
      }
      // lit along its upper edge, deep green underneath
      for (const [grow, up, col] of [[2.4, 0, 0x16280c], [0, 0, 0x4e8a1c], [-1.8, -0.9, 0xa8e03a], [-3.4, -1.7, 0xf4ffc8]] as const)
        for (let i = -N; i < N; i++) {
          const k = i / N, d = wide(k) + grow, [ax, ay] = limb(k), [bx, by] = limb((i + 1) / N);
          if (d > 0.3) g.beam(ax + sa * up * -1, ay + ca * up, bx - sa * up, by + ca * up, d, col);
        }
      // bands of gold bind each limb
      for (const k of [-0.62, -0.34, 0.34, 0.62]) {
        const [ax, ay] = limb(k - 0.03), [bx, by] = limb(k + 0.03), a = Math.atan2(by - ay, bx - ax), h = wide(k) / 2 + 0.9;
        g.quad((ax + bx) / 2, (ay + by) / 2, a, -0.9, -h, 1.8, h * 2, 0xffd86a);
      }
      for (let i = -N; i < N; i++) if (((i + 60 - Math.floor(t * 22)) % 26 + 26) % 26 < 4) g.beam(...limb(i / N), ...limb((i + 1) / N), 1.4, 0xffffff);
      // the grip
      g.quad(...P(0, -20), lean, -3.6, -3.6, 7.2, 7.2, 0x16280c);
      g.quad(...P(0, -20), lean, -2.6, -2.6, 5.2, 5.2, 0xffd86a);
      g.quad(...P(0, -20), lean, -2.6, -2.6, 5.2, 1.6, 0xfffbe0);
      if (!gone) {
        // the arrow on the string, brighter the further it is drawn
        const tip = P(0, -30 + draw * 8), hot = mix(0xd8ff6a, 0xffffff, draw);
        g.beam(...nock, ...tip, 3, 0x5e8e1e, 0.8);
        g.beam(...nock, ...tip, 1.2, hot);
        g.poly([...P(0, -39 + draw * 8), ...P(5, -28 + draw * 8), ...P(0, -31 + draw * 8), ...P(-5, -28 + draw * 8)], 0x5e8e1e);
        g.poly([...P(0, -37.6 + draw * 8), ...P(3.8, -29 + draw * 8), ...P(0, -31.6 + draw * 8)], 0xffffff);
        g.poly([...P(0, -37.6 + draw * 8), ...P(-3.8, -29 + draw * 8), ...P(0, -31.6 + draw * 8)], hot);
        g.glow(...tip, 8 + 7 * draw, 0xd8ff6a, 0.3 + 0.6 * draw);
      } else if (gone < 0.45) {
        // and gone: a streak straight up, a ring where it left
        const f = gone / 0.45, h = -30 - 60 * ease.outCubic(f);
        g.beam(...P(0, -16), ...P(0, h), 4 * (1 - f), 0xd8ff6a, 1 - f);
        g.beam(...P(0, -16), ...P(0, h), 1.6 * (1 - f) + 0.4, 0xffffff, 1 - f);
        g.ring(...P(0, -22), 3 + 12 * ease.outCubic(f), 1.2, 0xe8ffb0, 0.9 * (1 - f), 0.4);
        g.glow(...P(0, -24), 20, 0xd8ff6a, 0.7 * (1 - f));
      }
      for (let i = 0; i < 6; i++) {
        // motes of light sink towards the string while it is drawn
        const [k, n] = life(i, 1.6), a = hash2(i, n) * TAU, r = (1 - k) * 22 + 3, s = i % 2 ? 1 : 2;
        const [mx, my] = P(cos(a) * r, -10 + sin(a) * r * 0.8);
        g.rectBlend(Math.round(mx), Math.round(my), s, s, i % 3 ? 0xd8ff6a : 0xffffff, sin(k * PI) * 0.85);
      }
      return true;
    }
    case 'j_hunter.2': {
      // the king of thorns: two briars wind about each other in a ring, budding and flowering as they turn
      const cx = x + wx, cy = y - 1 + wy, N = 46;
      g.glow(cx, cy, 32, 0x3ecf6a, 0.17);
      field(g, cx, cy, 18, 18, 14, [0x123e1e, 0x1e6a34, 0x3ecf6a, 0xd8ffc0], (dx, dy) => (1 - off(dx, dy) / 13) * (0.2 + 0.95 * tileNoise(dx + 30, dy + t * 12)) - 0.14, 0.9);
      const pt = (i: number, s: number): [number, number] => {
        const a = (i / N) * TAU + t * 0.5, r = 18.5 + sin((i / N) * TAU * 5 + s * PI + t * 0.7) * 3.4;
        return [cx + cos(a) * r, cy + sin(a) * r];
      };
      for (const s of [0, 1])
        for (let i = 0; i < N; i++) {
          const p = pt(i, s), q = pt(i + 1, s), over = sin((i / N) * TAU * 5 + s * PI + t * 0.7) > 0;
          g.beam(...p, ...q, 3.6, 0x0c1a10);
          g.beam(...p, ...q, 2.2, over ? 0x2f9a4a : 0x1f6a34);
          if (over) g.line(...p, ...q, 0x6ae07a);
          if ((i + s * 2) % 4 === 0) {
            const a = Math.atan2(p[1] - cy, p[0] - cx), o = s ? 1 : -1;
            g.tri(p[0] + cos(a) * 5 * o, p[1] + sin(a) * 5 * o, p[0] - sin(a) * 1.7, p[1] + cos(a) * 1.7, p[0] + sin(a) * 1.7, p[1] - cos(a) * 1.7, 0xd8ffc0);
          }
        }
      for (let i = 0; i < 5; i++) {
        // blossoms open and close along it
        const [bx, by] = pt((i * N) / 5, i % 2), r = 3.4 + 1.8 * sin(t * 1.4 + i * 1.9);
        for (let j = 0; j < 5; j++) {
          const a = (j / 5) * TAU + t * 0.6 + i;
          g.disc(bx + cos(a) * r * 0.62, by + sin(a) * r * 0.62, r * 0.46, j % 2 ? 0xff9acc : 0xffc8e4);
        }
        g.disc(bx, by, 1.2, 0xffe86a);
        g.glow(bx, by, 9, 0xff8ac0, 0.35);
      }
      for (let i = 0; i < 7; i++) {
        const [k, n] = life(i, 2.4), px = cx + (hash2(i, n) - 0.5) * 46 + sin(t * 2 + i) * 4 - w.vx * 0.06 * k, py = cy - 22 + k * 36;
        g.quad(px, py, t * 3 + i, -1.4, -0.8, 2.8, 1.8, i % 2 ? 0xffc8e4 : 0xff8ac0, sin(k * PI));
      }
      return true;
    }
    case 'j_ninja.1': {
      // the phantom: shadows of itself step out to both sides and back, under a thin crescent
      const cx = x + wx, cy = y - 2 + wy;
      // the crescent
      field(g, cx, cy, 25, 25, 25, [0x2a1458, 0x5a2ab8, 0x9a5aff, 0xf2e6ff], (dx, dy) => {
        const r = Math.hypot(dx, dy), a = -0.7 + sin(t * 0.7) * 0.12, ix = dx - cos(a) * 7, iy = dy - sin(a) * 7;
        if (r > 23.5) return 0;
        const d = Math.hypot(ix, iy) - 19.5;
        return d < 0 ? 0 : clamp(0.36 + d * 0.13, 0, 1);
      }, 0.95, 0.12);
      const sl = clamp(spd / 90, 0, 1);
      field(g, x, y, 27, 22, 20, [0x1c1040, 0x341a78, 0x5a2ab8, 0x9a5aff], (dx, dy) => {
        const s = spd > 1 ? Math.max(0, -(dx * w.vx + dy * w.vy) / spd) : 0, d = off(dx, dy) - s * 0.5 * sl;
        return (1 - d / 12) * (0.3 + 1.2 * tileNoise(dx * 1.1 + w.vx * t * 0.35 + 20, dy * 1.1 + t * 17 + w.vy * t * 0.35)) - 0.12;
      }, 1.1, 0.05);
      for (let i = 0; i < 4; i++) {
        const q = (t * 0.55 + i / 4) % 1, side = i % 2 ? 1 : -1, d = 6 + 17 * ease.outCubic(q), k = sin(q * PI) * 0.85, px = x + side * d - w.vx * 0.08 * q, py = y - (i > 1 ? 5 : -2) * q - w.vy * 0.08 * q;
        g.quad(px, py, w.ang + side * 0.12, -5.5, -5.5, 11, 11, 0x9a5aff, k * 0.9);
        g.quad(px, py, w.ang + side * 0.12, -4.5, -4.5, 9, 9, 0x3a1e78, k);
        g.quad(px, py, w.ang + side * 0.12, -4.5, 1, 9, 2, 0xb888ff, k);
      }
      for (let i = 0; i < 2; i++) {
        // a cut opens in the air now and then
        const [k, n] = life(i, 1.7);
        if (k > 0.2) continue;
        const a = hash2(i, n) * PI, q = 1 - k / 0.2, L = 24, ox = cx + (hash2(n, i) - 0.5) * 14, oy = cy + (hash2(n, i + 3) - 0.5) * 14;
        g.tri(ox - cos(a) * L, oy - sin(a) * L, ox + cos(a) * L, oy + sin(a) * L, ox - sin(a) * 1.8 * q, oy + cos(a) * 1.8 * q, 0xf2e6ff, q);
        g.glowLine(ox - cos(a) * L, oy - sin(a) * L, ox + cos(a) * L, oy + sin(a) * L, 7, 0x9a5aff, 0.5 * q);
      }
      scarf(g, at, hind, t, w, [0xc89aff, 0x6a2ae0, 0x9a5aff, 0x3a1a90], 1.35);
      return true;
    }
    case 'j_ninja.2': {
      // the wind demon: a great shuriken of light turns at its back, gales spinning off the tips
      const cx = x + wx, cy = y - 1 + wy, rot = t * (2.1 + clamp(spd / 90, 0, 1) * 3);
      g.glow(cx, cy, 34, 0x3fe0cc, 0.2);
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * PI) / 2, T = [cx + cos(a) * 25, cy + sin(a) * 25] as const, A = [cx + cos(a + 0.8) * 10, cy + sin(a + 0.8) * 10] as const, B = [cx + cos(a - 0.8) * 8, cy + sin(a - 0.8) * 8] as const;
        for (let q = 0; q < 16; q++) {
          // the tail of wind a tip leaves
          const u = q / 16, b = a - u * 1.25, r = 25 - u * 3;
          g.disc(cx + cos(b) * r, cy + sin(b) * r, 1.9 * (1 - u) + 0.3, q < 4 ? 0xeafffa : q < 9 ? 0x7af0de : 0x2a9a90, 0.95 * (1 - u));
        }
        g.tri(...T, ...A, cx, cy, 0x9af6e6, 0.85);
        g.tri(...T, ...B, cx, cy, 0x1f8a80, 0.85);
        g.line(...T, ...A, 0xffffff);
      }
      g.ring(cx, cy, 11.5, 1, 0xeafffa, 0.7);
      field(g, cx, cy, 15, 15, 15, [0x0e3a38, 0x1a6a64, 0x3fe0cc, 0xeafffa], (dx, dy) => {
        const r = Math.hypot(dx, dy), a = Math.atan2(dy, dx) - t * 6 + r * 0.25;
        return (1 - r / 14.5) * (0.25 + 0.9 * tileNoise(cos(a) * 12 + 60, sin(a) * 12 + 60));
      }, 0.8);
      for (let i = 0; i < 6; i++) {
        const [k, n] = life(i, 0.8), py = y - 16 + hash2(i, n) * 28, dir = spd > 20 ? -Math.sign(w.vx || 1) : i % 2 ? 1 : -1, px = x + dir * (-24 + k * 48), L = 5 + 5 * sin(k * PI);
        g.line(px - (dir * L) / 2, py, px + (dir * L) / 2, py, 0xb8fff2, sin(k * PI) * 0.8);
      }
      scarf(g, at, hind, t, w, [0x9af6e6, 0x1f8a80, 0x3fe0cc, 0x146058], 1.35);
      return true;
    }
    case 'j_berserker.1': {
      // the inferno: a corona burning outwards on every side, that flares with its heart and its wounds
      const rage = clamp((w.rage - 0.1) / 0.65, 0, 1), q = (t * (1.3 + rage * 1.4)) % 1, beat = Math.max(0, 1 - q * 5) + 0.7 * Math.max(0, 1 - Math.abs(q - 0.24) * 7);
      const T: Tones = [0x7a1408, 0xe0400e, 0xff9a2e, 0xfff4c0], cx = x + wx * 0.6, cy = y - 1 + wy * 0.6;
      g.glow(cx, cy, 36, 0xff5a1a, 0.26 + 0.1 * beat + 0.1 * rage);
      for (let i = 0; i < 11; i++) {
        const a = -PI / 2 + (i / 11) * TAU + sin(t * 0.8 + i * 1.7) * 0.16, up = Math.max(0, -sin(a)), L = 12 + up * 9 + beat * 3.5 + rage * 5 + 2 * sin(t * 5 + i * 2.3);
        const ex = cos(a) - w.vx * 0.0045, ey = sin(a) * 0.95 - w.vy * 0.0045;
        plume(g, cx + cos(a) * 4, cy + sin(a) * 4, Math.atan2(ey, ex), L, 5, t, i + 1, T);
      }
      mantle(g, x, y, t, w, T, 7 + beat * 1.5, 12, 66, 0.5, 0.95);
      // cracks of light in the ground
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.4, r = 11 + 5 * hash2(i, 2), m = a + 0.3 * (hash2(i, 4) - 0.5) * 2;
        g.beam(x + cos(a) * 5, y + 8 + sin(a) * 2.5, x + cos(m) * r, y + 8 + sin(m) * r * 0.42, 1.4, i % 2 ? 0xff8a2e : 0xffd27a, 0.55 + 0.45 * beat);
      }
      for (let i = 0; i < 10; i++) {
        const [k, n] = life(i, 1.2), sx = (hash2(i, n) - 0.5) * 36;
        g.blend(x + sx + sin(t * 4 + i) * 2 + wx * 9 * k, y + 8 - k * 38, k < 0.4 ? 0xfff4c0 : 0xff8a2e, 1 - k);
      }
      return true;
    }
    case 'j_berserker.2': {
      // the titan: slabs of rock torn loose hang in a ring round it, runes burning in them
      const rage = clamp((w.rage - 0.15) / 0.65, 0, 1), cx = x + wx * 0.8, cy = y - 2 + wy * 0.8, beat = 0.5 + 0.5 * sin(t * (2.2 + rage * 3));
      g.glow(cx, cy, 34, 0xe0a050, 0.18 + 0.1 * rage);
      field(g, x, y + 6, 24, 24, 5, [0x4a3018, 0x8a5c30, 0xd89c58, 0xfff0d2], (dx, dy) => {
        // dust and light forced up out of the ground in broad columns
        const col = clamp((tileNoise(dx * 1.5 + 40, t * 4) - 0.25) * 1.7, 0, 1), h = 10 + 16 * col, e = 1 - Math.abs(dx) / 24;
        return (1 + Math.min(0, dy) / h) * (0.22 + 0.72 * col) * Math.min(1, e * 2) * clamp(1 - (dy - 2.5 * Math.sqrt(Math.max(0, e))) / 2.5, 0, 1);
      }, 0.7, 0.12);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + t * 0.45, r = 21 + sin(t * 1.6 + i * 2) * 1.8 + rage * 2, bx = cx + cos(a) * r, by = cy + sin(a) * r, s = 4.6 + 2 * hash2(i, 6), b = a + sin(t * 0.8 + i) * 0.35;
        const P = (k: number): number[] => {
          const out: number[] = [];
          for (let j = 0; j < 5; j++) {
            const c = b + (j / 5) * TAU, l = s * k * (0.78 + 0.42 * hash2(i, j + 11)) * (j ? 1 : 1.35);
            out.push(bx + cos(c) * l, by + sin(c) * l);
          }
          return out;
        };
        g.poly(P(1.28), 0x140c08);
        g.poly(P(1), 0x6a4a34);
        const f = P(1);
        g.tri(f[0], f[1], f[2], f[3], bx, by, 0xc89a6a);
        g.tri(f[2], f[3], f[4], f[5], bx, by, 0x9a7048);
        // the rune: one stroke and a branch
        const lit = mix(0xb86a1a, 0xffe8a8, 0.35 + 0.65 * beat);
        g.line(bx - cos(b) * s * 0.5, by - sin(b) * s * 0.5, bx + cos(b) * s * 0.6, by + sin(b) * s * 0.6, lit);
        g.line(bx, by, bx + cos(b + 1.1) * s * 0.5, by + sin(b + 1.1) * s * 0.5, lit);
        g.glow(bx, by, 9, 0xffa040, 0.2 + 0.25 * beat);
      }
      mantle(g, x, y, t, w, [0x5a3a1c, 0xa87440, 0xe0a868, 0xfff0d2], 6 + rage * 2, 10 + rage * 4, 34, 0.45, 0.95);
      for (let i = 0; i < 7; i++) {
        const [k, n] = life(i, 1.5), sx = (hash2(i, n) - 0.5) * 38, s = i % 3 ? 1 : 2;
        g.rectBlend(Math.round(x + sx), Math.round(y + 10 - k * 30), s, s, i % 2 ? 0xc89a6a : 0xfff0d2, sin(k * PI));
      }
      return true;
    }
  }
  return false;
}
