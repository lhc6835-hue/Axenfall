// The auras of the advanced classes: larger than the base ones and built round a figure of light behind the cube,
// so the way a job went can be read at a glance. Flat, and always behind, like everything else about a job.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, mix } from '../engine/math';
import { horn } from './advArt';
import { type Pose, type Tones, arcBolt, field, mantle, off, plume, scarf, spark4 } from './aura';
import { lightSword } from './advSkills2';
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
    case 'j_alchemist.1': {
      // the plague master: poison wells up at his feet, and globs of it circle him, stretch, touch and run together
      const T = [0x1e4a10, 0x4c9a1a, 0x8fdc30, 0xeaffb0] as Tones, balls: [number, number, number][] = [];
      for (let i = 0; i < 7; i++) {
        const a = t * (0.75 + 0.1 * (i % 3)) + i * 0.9, r = 19 + 5 * sin(t * 1.3 + i * 2.3), lag = 1 + 0.35 * sin(a + 1);
        balls.push([cos(a) * r - w.vx * 0.05 * lag, 1 + sin(a) * r * 0.86 - w.vy * 0.05 * lag, 4.2 + 1.5 * sin(t * 1.9 + i * 1.7)]);
      }
      for (let i = 0; i < 4; i++) {
        // drops let go of the pool and climb
        const [k, n] = life(i, 1.9);
        balls.push([(hash2(i, n) - 0.5) * 34 - w.vx * 0.05 * k, 9 - k * 38, 3.6 * sin(Math.min(1, k * 1.15) * PI * 0.92 + 0.2)]);
      }
      g.glow(x, y, 36, 0x8ae02a, 0.24);
      for (let iy = -36; iy <= 28; iy++) {
        const near = balls.filter((b) => Math.abs(iy - b[1]) < b[2] * 1.52);
        if (!near.length && iy < 0) continue;
        for (let ix = -36; ix <= 36; ix++) {
          let f = Math.max(0, 1.1 - (ix * ix) / 620 - ((iy - 11) * (iy - 11)) / 74) * 0.95, shine = false;
          for (const [bx, by, r] of near) {
            const u = ix - bx, v = iy - by, dd = u * u + v * v, q = 1 - dd / (r * r * 2.3);
            if (q <= 0) continue;
            f += q * q;
            // a curl of light just inside the upper left of each
            if (dd > r * r * 0.4 && dd < r * r * 0.86 && u < v * 0.4 + 0.5 && v < u * 0.4 + 0.5) shine = true;
          }
          if (f < 0.22) continue;
          const c = f < 0.33 ? T[0] : shine ? T[3] : f < 0.5 ? T[2] : f < 0.72 ? mix(T[1], T[2], 0.45) : T[1];
          g.blend(x + ix, y - 2 + iy, c, f < 0.33 ? 0.9 : 0.94);
          g.lit(x + ix, y - 2 + iy, T[2], 0.07);
        }
      }
      return true;
    }
    case 'j_alchemist.2': {
      // the golden king: two squares of light turn against each other, and small bars of gold rise through them
      const cx = x + wx * 0.8, cy = y - 2 + wy * 0.8, pulse = 0.5 + 0.5 * sin(t * 2.4);
      g.glow(cx, cy, 38, 0xffb82a, 0.24 + 0.08 * pulse);
      for (const [R, dir, c, th] of [[29, 1, 0xf0a020, 2.4], [22, -1, 0xffdc6a, 1.6]] as const)
        for (let i = 0; i < 4; i++) {
          const a = dir * t * 0.5 + (i * PI) / 2, b = a + PI / 2, ax = cx + cos(a) * R, ay = cy + sin(a) * R, bx = cx + cos(b) * R, by = cy + sin(b) * R;
          g.beam(ax, ay, bx, by, th + 2, 0x4a2806, 0.5);
          g.beam(ax, ay, bx, by, th, c);
          // a glint runs along every side
          const u = (t * 0.7 + i * 0.25) % 1, v = Math.min(1, u + 0.16);
          g.beam(ax + (bx - ax) * u, ay + (by - ay) * u, ax + (bx - ax) * v, ay + (by - ay) * v, th, 0xffffff);
          g.quad(ax, ay, a, -2.5, -2.5, 5, 5, 0x4a2806);
          g.quad(ax, ay, a, -1.6, -1.6, 3.2, 3.2, 0xfffae0);
        }
      mantle(g, x, y, t, w, [0x8a5010, 0xd8901c, 0xffcf4a, 0xfffae0], 6.5, 13, 34, 0.55, 1);
      for (let i = 0; i < 6; i++) {
        const [k, n] = life(i, 2), sx = Math.round(x + (hash2(i, n) - 0.5) * 44 + wx * 7 * k), sy = Math.round(y + 12 - k * 42), f = Math.min(1, k * 6, (1 - k) * 5), s = i % 2 ? 4 : 3;
        g.rect(sx - 1, sy - 1, s + 2, s * 2, 0x4a2806, f);
        g.rect(sx, sy, s, s * 2 - 2, 0xf0b02a, f);
        g.rect(sx, sy, s, 1, 0xfffae0, f);
        g.rect(sx, sy, 1, s * 2 - 2, 0xffdc6a, f);
      }
      return true;
    }
    case 'j_paladin.1': {
      // the judge: a great sword of light stands behind him, point down, under the halo
      const cx = x + wx * 0.7, cy = y + wy * 0.6, beat = 0.5 + 0.5 * sin(t * 2.2);
      g.glow(cx, cy - 10, 44, 0xffc23a, 0.26 + 0.08 * beat);
      field(g, x, y + 8, 17, 38, 4, [0xb87a18, 0xf0b030, 0xffe08a, 0xfffbe0], (dx, dy) => {
        // shafts of light rise off the ground either side of the blade
        const s = dx + w.vx * 0.05 * (dy / 38), col = clamp((tileNoise(s * 2.1 + 9, t * 4) - 0.24) * 1.9, 0, 1), h = 12 + 25 * col, e = 1 - Math.abs(s) / 17;
        return e <= 0 || dy > 3.4 * Math.sqrt(Math.max(0, 1 - (s / 17) ** 2)) ? 0 : (1 + Math.min(0, dy) / h) * (0.3 + 0.8 * col) * Math.min(1, e * 2.4);
      }, 0.6, 0.24);
      lightSword(g, cx, cy + 17 + sin(t * 1.6) * 1.2, 54, 13, 0.7);
      const gl = (t * 0.55) % 1;
      if (gl < 0.5) spark4(g, cx, cy - 18 + gl * 58, 5, 0xffffff, sin(gl * TAU));
      g.ring(cx, cy - 5, 13, 3.4, 0xa86a14, 0.7);
      g.ring(cx, cy - 5, 13, 1.6, 0xfff4c0);
      for (let i = 0; i < 7; i++) {
        const [k, n] = life(i, 1.5);
        g.blend(x + (hash2(i, n) - 0.5) * 34, y + 8 - k * 40, 0xffffff, sin(k * PI));
      }
      return true;
    }
    case 'j_paladin.2': {
      // the bulwark: twelve blocks of light keep a wall round him, and settle into place in turn
      const cx = x + wx * 0.6, cy = y - 2 + wy * 0.6, N = 12, R = 24;
      g.glow(cx, cy, 40, 0x4a90ff, 0.26);
      field(g, cx, cy, R, R, R, [0x1c3c80, 0x3a78d8, 0x86c8ff, 0xe4f6ff], (dx, dy) => {
        const d = Math.hypot(dx, dy) / R, u = (t * 0.7) % 1;
        return d > 1 ? 0 : 0.14 + 0.24 * d * d + 0.5 * Math.max(0, 1 - Math.abs(d - u) * 9) * (1 - u);
      }, 0.75, 0.05);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU + t * 0.22, u = ((t * 0.9 - i / N) % 1 + 1) % 1, hop = u < 0.14 ? sin((u / 0.14) * PI) : 0, r = R + hop * 4, bx = cx + cos(a) * r, by = cy + sin(a) * r;
        g.quad(bx, by, a, -4.6, -5.8, 9.2, 11.6, 0x10264e);
        g.quad(bx, by, a, -3.6, -4.8, 7.2, 9.6, mix(0x3a78d8, 0xffffff, hop * 0.7));
        g.quad(bx, by, a, 1.4, -4.8, 2.2, 9.6, 0xe4f6ff);
        g.quad(bx, by, a, -2, -3, 2.6, 6, mix(0x86c8ff, 0xffffff, hop));
      }
      mantle(g, x, y, t, w, [0x1c3c80, 0x3a78d8, 0x9ad4ff, 0xffffff], 5.5, 9, 26, 0.5, 0.95);
      g.ring(cx, cy - 3, 12, 3.4, 0x8a6418, 0.7);
      g.ring(cx, cy - 3, 12, 1.6, 0xfff0b8);
      for (let i = 0; i < 5; i++) {
        const [k, n] = life(i, 1.7);
        g.blend(x + (hash2(i, n) - 0.5) * 36, y + 10 - k * 32, 0xe4f6ff, sin(k * PI));
      }
      return true;
    }
    case 'j_storm.1': {
      // the thunder emperor: storm cloud boils round him and lightning keeps finding the ground beside him
      const T: Tones = [0x1e184a, 0x3c3486, 0x7a66e0, 0xe6e0ff], beat = Math.floor(t * 2.6), q = t * 2.6 - beat;
      const flash = q < 0.3 ? 1 - q / 0.3 : 0;
      g.glow(x, y - 4, 42, 0x7a5cff, 0.2 + 0.3 * flash);
      field(g, x + wx, y - 3 + wy, 30, 25, 20, T, (dx, dy) => {
        const d = Math.hypot(dx / 27, dy / 19), a = Math.atan2(dy, dx), n = tileNoise(cos(a + t * 0.35) * 20 + d * 14 + 60, sin(a + t * 0.35) * 20 + t * 5), ring = 1 - Math.abs(d - 0.72) * 2.7;
        return ring <= 0 ? 0 : ring * (0.1 + 0.95 * n) * (1 + 0.8 * flash) + (dy < -4 ? 0.06 : 0);
      }, 1.15, 0.08 + 0.1 * flash);
      mantle(g, x, y, t, w, [0x2a2070, 0x5a3cf0, 0xa08cff, 0xffffff], 6, 12, 46, 0.55, 1);
      if (q < 0.42) {
        // struck either side in turn
        const side = beat % 2 ? 1 : -1, ex = x + side * (15 + 8 * hash2(beat, 3)), n = Math.floor(q * 12) + beat * 5;
        let px = ex + side * 5 + (hash2(beat, 1) - 0.5) * 14, py = y - 33;
        for (let i = 1; i <= 6; i++) {
          const u = i / 6, nx = ex + (1 - u) * side * 5 + (i < 6 ? (hash2(i, n) - 0.5) * 11 : 0), ny = y - 33 + u * 42;
          g.beam(px, py, nx, ny, 4 * (1 - q), 0x7a5cff, 0.85);
          g.beam(px, py, nx, ny, 1.9 * (1 - q), 0xffffff);
          px = nx;
          py = ny;
        }
        g.glowLine(ex, y - 30, ex, y + 9, 11, 0x9a80ff, 0.45 * (1 - q * 2));
        g.ellipse(ex, y + 9, 8 * (0.4 + q), 3 * (0.4 + q), 0xe6e0ff, 1 - q * 2.2, true);
      }
      for (let i = 0; i < 2; i++) {
        const m = Math.floor(t * 7 + i * 0.5), a = hash2(m, i) * TAU;
        arcBolt(g, x + wx, y - 1 + wy, a, a + 1.5 * (m % 2 ? 1 : -1), 13 + hash2(m, i + 3) * 4, m * 7 + i, 0x7a5cff, 0xffffff);
      }
      return true;
    }
    case 'j_storm.2': {
      // the lord of magnetism: four pieces of iron ride a ring of current
      const cx = x + wx * 0.8, cy = y - 2 + wy * 0.8, R = 23, rot = t * 0.9, n = Math.floor(t * 14);
      g.glow(cx, cy, 38, 0x2ab8f0, 0.24);
      field(g, cx, cy, 31, 31, 31, [0x0a3a58, 0x0e78a8, 0x3ae0ff, 0xe0fdff], (dx, dy) => {
        // rings of force close in on him
        const d = Math.hypot(dx, dy), u = (d / 13 + t * 1.3) % 1;
        return d > 31 || d < 7 ? 0 : (u < 0.2 ? 0.42 : 0.1) * Math.min(1, (31 - d) / 9);
      }, 0.8, 0.06);
      mantle(g, x, y, t, w, [0x0a3a58, 0x0e8ac0, 0x3ae0ff, 0xffffff], 6, 9, 34, 0.55, 0.95);
      for (let i = 0; i < 4; i++) arcBolt(g, cx, cy, rot + (i * PI) / 2 + 0.3, rot + (i * PI) / 2 + PI / 2 - 0.3, R, n * 5 + i, 0x3ae0ff, 0xffffff);
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * PI) / 2, px = cx + cos(a) * R, py = cy + sin(a) * R + sin(t * 3 + i * 2), b = a + PI / 2;
        for (const pass of [0, 1])
          for (const [u, v] of [[-1, 0], [0, 0], [1, 0], [0, 1]]) {
            const s = 4.4, qx = px + (cos(b) * u - sin(b) * v) * s, qy = py + (sin(b) * u + cos(b) * v) * s;
            if (!pass) g.quad(qx, qy, b, -s / 2 - 1.1, -s / 2 - 1.1, s + 2.2, s + 2.2, 0x0c0a14);
            else {
              g.quad(qx, qy, b, -s / 2, -s / 2, s, s, 0x7c88a4);
              g.quad(qx, qy, b, -s / 2, -s / 2, s, 1.2, 0xd8e4f4);
              g.quad(qx, qy, b, -0.7, -0.7, 1.4, 1.4, 0x3ae0ff);
            }
          }
      }
      return true;
    }
    case 'j_necro.1': {
      // the lord of the dead: great ribs curve up out of the grave light on either side of him
      const cx = x + wx * 0.5, cy = y + wy * 0.4, breath = sin(t * 1.8);
      g.glow(cx, cy, 40, 0x3aff9a, 0.22);
      field(g, x, y + 8, 28, 8, 7, [0x0a2a1c, 0x14583e, 0x3ac88a, 0xdcffec], (dx, dy) => {
        const v = 1 - Math.hypot(dx / 28, dy / 7.5) + (tileNoise(dx * 0.9 + 30, dy * 1.7 + t * 5) - 0.5) * 0.45;
        return v < 0.04 ? 0 : v < 0.13 ? 0.62 : 0.2 + 0.25 * tileNoise(dx + t * 9, dy * 3);
      }, 1, 0.08);
      for (let i = 0; i < 5; i++) {
        const u = i / 2 - 1;
        flameTongue(g, cx + u * 17, y + 8 - u * u * 2, 9, 20 + 10 * (1 - u * u) + 4 * sin(t * 2.2 + i * 2), t * 0.6, i + 3, Fuel.Soul, -w.vx * 0.05, 0.4);
      }
      for (const d of [-1, 1])
        for (let i = 1; i >= 0; i--) {
          const bx = cx + d * (22 - i * 9), by = y + 9 - i * 2;
          horn(g, bx, by, -PI / 2 + d * (0.55 - i * 0.12 + breath * 0.04), 39 - i * 8, 7.4 - i * 1.2, -d * (1.75 + breath * 0.07), 0xc8ffe4, 0x2a9a6a, 0.86);
        }
      souled(g, x + wx, y - 2 + wy, t, souls, 17, 0x1e8a5a, 0x5affa8, 0xeafff4);
      return true;
    }
    case 'j_necro.2': {
      // the reaper: one great blade of cold light wheels behind him, and the souls follow it round
      const cx = x + wx * 0.7, cy = y - 3 + wy * 0.7, a = t * 0.8, L = 27;
      g.glow(cx, cy, 42, 0x6a78ff, 0.24);
      field(g, x, y + 8, 27, 9, 6, [0x16143a, 0x2c2a78, 0x5a5ae0, 0xc8d0ff], (dx, dy) => (1 - Math.hypot(dx / 27, dy / 8)) * (0.3 + 0.85 * tileNoise(dx * 0.8 + t * 11, dy * 2.2 + 30)), 1, 0.06);
      // its wake, then the blade itself: thick in the middle, a point at either end
      const wake = (R1: number, h: number, c: number, al: number) => {
        const N = 16;
        for (let i = 0; i < N; i++) {
          const f = (q: number): [number, number, number, number] => {
            const b = a + 1.1 - q * 3.4, h2 = h * (1 - q);
            return [cx + cos(b) * R1, cy + sin(b) * R1, cx + cos(b) * (R1 - h2), cy + sin(b) * (R1 - h2)];
          }, A = f(i / N), B = f((i + 1) / N);
          g.poly([A[0], A[1], B[0], B[1], B[2], B[3], A[2], A[3]], c, al * (1 - i / N));
        }
      };
      wake(L + 3, 11, 0x2c2a78, 0.9);
      wake(L + 3, 4.5, 0x7a88ff, 0.9);
      const n = 14;
      for (const [e, c, half] of [[1.4, 0x0c0a14, 0], [0, 0x9aa8ff, 0], [0, 0xffffff, 1]] as const)
        for (let i = 0; i < n; i++) {
          const p = (u: number): [number, number, number, number] => {
            const b = a + 0.2 + u * 1.9, h = 8.5 * Math.pow(sin(Math.min(1, u * 0.94 + 0.06) * PI), 0.8) + e, o = L + 3 + e, m = half ? o - h * 0.5 : o;
            return [cx + cos(b) * m, cy + sin(b) * m, cx + cos(b) * (o - h - e), cy + sin(b) * (o - h - e)];
          }, A = p(i / n), B = p((i + 1) / n);
          g.poly([A[0], A[1], B[0], B[1], B[2], B[3], A[2], A[3]], c);
        }
      g.glow(cx + cos(a + 1.1) * L, cy + sin(a + 1.1) * L, 18, 0x9aa8ff, 0.4);
      for (let i = 0; i < 3; i++) flameTongue(g, x + (i - 1) * 11, y + 9 - (i === 1 ? 0 : 1), 8, 17 + 6 * (i === 1 ? 1 : 0) + 3 * sin(t * 2 + i), t * 0.6, i + 21, Fuel.Star, -w.vx * 0.05, 0.35);
      souled(g, cx, cy + 1, t, souls, 16, 0x3a3ac0, 0x9aa8ff, 0xffffff);
      return true;
    }
  }
  return false;
}
/** the souls it has gathered, circling with short tails; past twelve they form a second ring the other way */
function souled(g: Gfx, x: number, y: number, t: number, souls: number, R: number, tail: number, mid: number, head: number) {
  for (let i = 0; i < souls; i++) {
    const out = i >= 12, n = out ? souls - 12 : Math.min(12, souls), a = (out ? -1 : 1) * t * 1.4 + ((i % 12) / n) * TAU, d = out ? -1 : 1;
    for (let j = 6; j >= 0; j--) {
      const q = a - d * j * 0.085, r = R + (out ? 7 : 0) + sin(t * 3 + i * 2 - j * 0.3) * 1.4;
      g.disc(x + cos(q) * r, y + sin(q) * r, 1.9 - j * 0.2, j > 3 ? tail : j ? mid : head, 1 - j * 0.12);
    }
    g.glow(x + cos(a) * R, y + sin(a) * R, 6, mid, 0.35);
  }
}
