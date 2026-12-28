// How the blows in the reactor look: their marks on the floor, and everything that has left the body: a lid standing on its
// rim, steam, a fist out of a puddle, air that bursts, arteries through the floor, a heartbeat running over it, a jet, a beam,
// a small sun. Red can be met with the blade, violet only dashed through.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { noted, type P2 } from './blows';
import { VIOLET, marks, sweep } from './blowsArt';
import { BEAM, BEAM_W, BEATS, BLINK, BLINK_W, CHOP, CLENCH, CLENCH_R, FIST, FIST_R, FLICK, JET, JET_W, MAW, MELT, NOVA, PALM_L, PALM_W, PUNCH, PUNCH_T, PUNCH_W, RING_T, RISE_R, RISE_T, SCYTHE, SCY_0, SLAB, SLIDE, SLIDE_T, SLIDE_W, SNAPS, SPEAR, SPILL, SPLIT, STAFF, STAFF_A, STAFF_R, TOPPLE, UPPER, UPPER_R, VAULT, VAULT_R, VENT, ringAt, turnAt } from './fission';
import { lidDisc, moltenFist } from './reactorsBoss';
import { CRUST as ROCK, limbTo as curve } from './flesh';
import { line } from './ruinsBoss';
import type { Zone } from './zones';

const same = (n: number) => n, BLOOD = 0xe8405a, DARK = 0x140a1c;
/** a crack with light at the bottom, jagged the same way every time */
function crack(g: Gfx, x: number, y: number, a: number, L: number, w: number, f: number, key: number, lit: number) {
  const c = Math.cos(a), s = Math.sin(a), n = 9; let p: P2 = [x, y];
  for (let i = 1; i <= n; i++) { const u = (i / n) * L, v = Math.sin(i * 12.9 + key) * w * 0.7 * (i < n ? 1 : 0), q: P2 = [x + c * u - s * v, y + s * u + c * v], z = w * (1 - (i / n) * 0.7) * f; g.beam(...p, ...q, z + 2.4, DARK, 0.75 * f); g.beam(...p, ...q, z * 0.5, lit, 0.95 * f); p = q; }
}
/** the floor broken up in a star */
function burst(g: Gfx, x: number, y: number, r: number, f: number, lit: number) { for (let i = 0; i < 6; i++) crack(g, x, y, i * 1.05 + 0.3, r * (0.8 + 0.3 * ((i * 7) % 3) / 2), 5, f, i * 3, lit); }
const boom = (g: Gfx, x: number, y: number, r: number, u: number, c: number) => { if (u < 0 || u >= 1) return; const R = r * (0.6 + 0.5 * ease.outCubic(u)); g.glow(x, y, R * 2, c, 0.9 * (1 - u)); g.disc(x, y, R * (1 - u * u), mix(c, 0xffffff, 0.2), 0.75 * (1 - u)); g.disc(x, y, R * 0.68 * (1 - u), 0xffffff, 0.95 * (1 - u)); g.ring(x, y, R * 1.1, 4 * (1 - u) + 1, 0xffffff, 0.9 * (1 - u)); };

export function drawFission(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const M = marks(g, z, clock), { k, t, c, s } = M;
  if (!top && z.k !== SPILL) noted(z, clock, px, py, z.k === BEATS ? 0.16 : z.k === JET || z.k === BEAM ? z.d : z.k === SNAPS || z.k === SPEAR ? 0.06 : z.k === NOVA ? 0.5 : z.k === MELT ? 0.8 : z.k === SLIDE || z.k === PUNCH ? 0.36 : 0.26);
  const gone = (T: number) => 1 - clamp(t / T, 0, 1);
  switch (z.k) {
    case STAFF:
      if (!top) { if (t < 0) M.fan(z.x, z.y, z.a, 16, STAFF_R, STAFF_A); return; }
      if (t > -0.06 && t < 0.18) sweep(g, z.x, z.y, 34, STAFF_R, z.a - z.n * STAFF_A, z.a + z.n * STAFF_A * clamp((t + 0.1) / 0.14, 0, 1), 0x8ae8ff, 1 - clamp(t / 0.18, 0, 1));
      return;
    case VAULT:
      if (!top) { if (t < 0) M.spot(z.x, z.y, VAULT_R); else burst(g, z.x, z.y, VAULT_R * 1.1, gone(0.6), 0xffb050); } else boom(g, z.x, z.y, 24, t / 0.16, 0xffc080);
      return;
    case SLAB: {
      if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, 14, z.n, z.v); else crack(g, z.x + c * 20, z.y + s * 20, z.a, z.n - 20, 9, gone(0.65), 5, 0xffa040); return; }
      // up on its rim, tall as a house; then over, rim first, and it breaks
      const up = ease.outBack(clamp(z.t / (z.w * 0.5), 0, 1)), f = ease.inCubic(clamp((t + 0.3) / 0.3, 0, 1)), r = 62, fade = gone(0.42);
      if (fade <= 0) return;
      const u = lerp(34, z.n - r + 2, f), stand = (1 - f) * r * 0.86 * up, fy = lerp(0.98, 0.5, f), cx = z.x + c * u, cy = z.y + s * u - stand + (1 - up) * 30 + (t > 0 ? t * 12 : 0), sh = lerp(0.3, 1, f);
      g.ellipse(z.x + c * (u + 10 * f), z.y + s * u + 4, r * 0.95, 10 + 22 * sh, DARK, 0.45 * fade, true);
      if (t > 0.05) { for (let i = 0; i < 7; i++) { const a = i * 0.9, d = 14 + (i % 3) * 16 + t * 90, X = cx + Math.cos(a) * d, Y = cy + Math.sin(a) * d * 0.6 - Math.sin(clamp(t / 0.42, 0, 1) * Math.PI) * 14, q = 13 * fade; g.poly([X - q, Y - q * 0.6, X + q * 0.7, Y - q * 0.8, X + q, Y + q * 0.5, X - q * 0.4, Y + q * 0.8], line(0x8e9ac4)); g.poly([X - q * 0.84, Y - q * 0.46, X + q * 0.56, Y - q * 0.64, X + q * 0.8, Y + q * 0.36, X - q * 0.34, Y + q * 0.62], [0x8e9ac4, 0xe0a850, 0x4aa890, 0xc05a70][i % 4]); } return; }
      lidDisc(g, cx, cy, r * Math.max(0.3, up), z.a * 0.4 + f * 0.3, fy, k > 0.7 && M.blink && t < 0 ? (n) => mix(n, 0xffffff, 0.35) : same, 0.4);
      if (f < 0.6) g.beam(cx - r * 0.5, cy + r * fy * 0.94, cx + r * 0.5, cy + r * fy * 0.94, 4, 0xff9a40, 0.7);
      return;
    }
    case SLIDE: case PUNCH: {
      const L = Math.hypot(z.x - z.n, z.y - z.v), W = z.k === SLIDE ? SLIDE_W : PUNCH_W, T = z.k === SLIDE ? SLIDE_T : PUNCH_T;
      if (!top) { if (t < 0) M.lane(z.n, z.v, z.a, 0, L + 16, W); else { const f = clamp(t / T, 0, 1), lit = z.k === SLIDE ? 0xffa040 : 0xffb0a0, q = gone(T + 0.35); g.beam(z.n, z.v + 12, z.n + c * L * f, z.v + s * L * f + 12, W * 1.3 * q, z.k === SLIDE ? 0xe0601c : DARK, 0.55 * q); if (z.k === SLIDE) g.beam(z.n, z.v + 12, z.n + c * L * f, z.v + s * L * f + 12, W * 0.6 * q, 0xffc850, 0.7 * q); else crack(g, z.n, z.v + 10, z.a, L * f, 7, q, 2, lit); } }
      else if (t > 0 && t < T) for (const o of [-0.8, -0.3, 0.3, 0.8]) { const f = t / T, u0 = L * Math.max(0, f - 0.5), u1 = L * f; g.beam(z.n + c * u0 - s * o * W, z.v + s * u0 + c * o * W, z.n + c * u1 - s * o * W, z.v + s * u1 + c * o * W, 3, 0xffffff, 0.6); }
      return;
    }
    case VENT: {
      if (!top) { if (t < 0) for (let i = 0; i < 3; i++) M.fan(z.x, z.y, z.a + i * (TAU / 3), 22, z.n, z.v, k, VIOLET); return; }
      if (t < 0 || t > 0.5) return;
      const f = ease.outCubic(clamp(t / 0.12, 0, 1)), q = 1 - clamp((t - 0.24) / 0.26, 0, 1);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) { const a = z.a + i * (TAU / 3) + Math.sin(j * 2.4 + clock * 9) * z.v * 0.62, u = 26 + (z.n - 30) * f * ((j + 1) / 7), r = (7 + u * 0.13 + Math.sin(clock * 30 + j) * 2) * q; g.disc(z.x + Math.cos(a) * u, z.y + Math.sin(a) * u, r + 2, 0xc8a8ff, 0.4 * q); g.disc(z.x + Math.cos(a) * u, z.y + Math.sin(a) * u - 1, r * 0.7, 0xffffff, 0.8 * q); }
      return;
    }
    case MELT: {
      const u = t - RISE_T;
      if (!top) {
        if (t < 0) M.spot(z.x, z.y, FIST_R); else if (u < 0) { M.spot(z.x, z.y, RISE_R, clamp(t / RISE_T, 0, 1)); g.ellipse(z.x, z.y, 34, 22, line(0xff8a30)); g.ellipse(z.x, z.y, 32, 20, 0xff8a30); g.ellipse(z.x, z.y - 1, 22, 13, 0xffd060); } else burst(g, z.x, z.y, RISE_R, 1 - clamp(u / 0.3, 0, 1), 0xffa040);
        return;
      }
      if (t > -0.05 && u < 0) { const h = 44 * ease.outBack(clamp((t + 0.05) / 0.14, 0, 1)) * (1 - ease.inCubic(clamp((t - 0.34) / 0.24, 0, 1))); if (h > 2) { curve(g, [z.x, z.y + 6], [z.x, z.y - h], 3, 26, 20, 0x8a6478, 6, 0.6, clock, ROCK); moltenFist(g, z.x, z.y - h - 6, -Math.PI / 2, 1.25, same, 0.4); } }
      boom(g, z.x, z.y - 4, 24, t / 0.16, 0xffb050); boom(g, z.x, z.y, 46, u / 0.2, 0xffa040);
      return;
    }
    case FLICK: {
      if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, 26, z.n, z.v); return; }
      const f = clamp(t / 0.07, 0, 1), q = gone(0.26); if (t < 0 || q <= 0) return;
      // the air itself, in rings that are thrown along the lane
      g.beam(z.x + c * 40, z.y + s * 40, z.x + c * lerp(40, z.n, f), z.y + s * lerp(40, z.n, f), z.v * 1.5 * q, 0xffd8c8, 0.4 * q); g.beam(z.x + c * 40, z.y + s * 40, z.x + c * lerp(40, z.n, f), z.y + s * lerp(40, z.n, f), z.v * 0.6 * q, 0xffffff, 0.9 * q);
      for (let i = 0; i < 5; i++) { const u = 50 + i * 36 * f + t * 120, w = z.v * (0.8 + i * 0.1); if (u < z.n + 16) g.beam(z.x + c * (u - 6) - s * w, z.y + s * (u - 6) + c * w, z.x + c * u, z.y + s * u, 2.6, 0xffffff, q), g.beam(z.x + c * (u - 6) + s * w, z.y + s * (u - 6) - c * w, z.x + c * u, z.y + s * u, 2.6, 0xffffff, q); }
      return;
    }
    case UPPER:
      if (!top) { if (t < 0) M.spot(z.x, z.y, UPPER_R); else burst(g, z.x, z.y, UPPER_R * 1.2, gone(0.6), 0xffb0a0); }
      else if (t >= 0 && t < 0.28) { const q = gone(0.28), h = 84 * ease.outCubic(clamp(t / 0.1, 0, 1)); for (const o of [-22, -9, 7, 20]) g.beam(z.x + o, z.y, z.x + o * 0.8, z.y - h * (0.7 + ((o * o) % 5) * 0.08), 5 * q, 0xffffff, 0.75 * q); g.ring(z.x, z.y, UPPER_R * (0.8 + t * 2), 4 * q, 0xffe0d0, q, 0.86); }
      return;
    case CHOP:
      if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, 10, z.n, z.v); else crack(g, z.x + c * 12, z.y + s * 12, z.a, z.n - 10, 8, gone(0.8), 9, 0xffb0a0); } else if (t >= 0 && t < 0.12) g.beam(z.x + c * 20, z.y + s * 20, z.x + c * (z.n + 10), z.y + s * (z.n + 10), z.v * 1.6 * (1 - t / 0.12), 0xffffff, 0.8);
      return;
    case TOPPLE: {
      const at = (u: number, v: number): P2 => [z.x + c * u - s * v * z.n, z.y + s * u + c * v * z.n];
      if (!top) { if (t < 0) { const e = PALM_W * k; g.poly([...at(8, 0), ...at(PALM_L, 0), ...at(PALM_L, PALM_W), ...at(8, PALM_W)], 0x000000, 0.2, true); g.poly([...at(8, 0), ...at(PALM_L, 0), ...at(PALM_L, e), ...at(8, e)], 0xff3040, 0.24 + k * 0.18, true); const L: [P2, P2][] = [[at(8, 0), at(PALM_L, 0)], [at(PALM_L, 0), at(PALM_L, PALM_W)], [at(PALM_L, PALM_W), at(8, PALM_W)], [at(8, PALM_W), at(8, 0)]]; for (const [a, b] of L) g.line(...a, ...b, M.hot(k), 0.95); } else { const [x, y] = at(70, 32); burst(g, x, y, 58, gone(0.5), 0xffb0a0); } return; }
      if (t >= 0 && t < 0.2) { const q = 1 - t / 0.2, [x, y] = at(70, 32); g.ring(x, y, 60 + t * 160, 5 * q, 0xffffff, 0.8 * q, 0.8); }
      return;
    }
    case CLENCH:
      if (!top) { if (t < 0) { M.spot(z.x, z.y, CLENCH_R, k, VIOLET); for (let i = 0; i < 5; i++) { const a = z.a + (i / 5) * TAU; g.ellipse(z.x + Math.cos(a) * z.n, z.y + Math.sin(a) * z.n * 0.86 + 3, 9, 4, DARK, 0.7); } } else burst(g, z.x, z.y, 40, gone(0.5), 0xc890ff); }
      return;
    case SNAPS: {
      const big = z.v > 40;
      if (!top) { if (t < 0) { M.spot(z.x, z.y, z.v); // sparks crowd together over it
          for (let i = 0; i < 6; i++) { const a = i * 1.05 + clock * 3, r = z.v * (1 - k) * 1.1 + 3; g.rect(Math.round(z.x + Math.cos(a) * r) - 1, Math.round(z.y + Math.sin(a) * r * 0.9) - 1, 3, 3, 0xffe8b0); } } else burst(g, z.x, z.y, z.v * 0.9, gone(0.5), 0xffa060); return; }
      boom(g, z.x, z.y - 3, z.v * 0.9, t / (big ? 0.28 : 0.22), 0xff9a60);
      return;
    }
    case SPILL: {
      if (top) return;
      const f = Math.min(1, z.t / 0.2) * clamp((z.d - t) / 0.4, 0, 1), r = z.n * f; if (r < 1) return;
      g.ellipse(z.x, z.y, r + 1.6, r * 0.8 + 1.6, line(0xff7a2a)); g.ellipse(z.x, z.y, r, r * 0.8, 0xff7a2a); g.ellipse(z.x, z.y, r * 0.76, r * 0.58, 0xffb040); g.ellipse(z.x + Math.sin(clock * 3) * 2, z.y, r * 0.44, r * 0.32, 0xffe080); g.ring(z.x, z.y, r + 1, 1.2, 0xe0a0ff, 0.8, 0.8);
      for (let i = 0; i < 3; i++) { const u = (clock * 1.1 + i * 0.37 + z.x) % 1, a = i * 2.4 + z.y; g.ring(z.x + Math.cos(a) * r * 0.5, z.y + Math.sin(a) * r * 0.36, 1 + u * 3, 1, 0xfff0c0, 1 - u); } g.glow(z.x, z.y, r * 2, 0xff8a30, 0.35 * f);
      return;
    }
    case SPEAR: {
      if (!top) { if (t < 0) { M.lane(z.x, z.y, z.a, 0, z.n, z.v); for (let i = 0; i < 5; i++) { const a = i * 1.26, r = 9 + Math.sin(clock * 26 + i) * 1.4 * k; g.rect(Math.round(z.x + Math.cos(a) * r) - 3, Math.round(z.y + Math.sin(a) * r * 0.8) - 2, 6, 5, line(0x8a94b8)); g.rect(Math.round(z.x + Math.cos(a) * r) - 2, Math.round(z.y + Math.sin(a) * r * 0.8) - 1, 4, 3, 0x8a94b8); } } else g.beam(z.x, z.y + 4, z.x + c * z.n * 0.9, z.y + s * z.n * 0.9 + 4, 8, DARK, 0.35 * gone(0.4)); g.ellipse(z.x, z.y + 1, 9, 6, 0x2a0a20); g.ellipse(z.x, z.y + 1, 6, 4, BLOOD, 0.4 + 0.5 * k); return; }
      const f = t < 0 ? clamp((t + 0.05) / 0.06, 0, 1) : 1 - ease.inCubic(clamp((t - 0.12) / 0.28, 0, 1)), L = t < -0.05 ? 0 : z.n * f;
      if (t < -0.05) { const h = 13 * ease.outBack(clamp(z.t / 0.4, 0, 1)) + Math.sin(clock * 30) * k; g.beam(z.x, z.y + 2, z.x - c * 4, z.y - h, 10, line(BLOOD)); g.beam(z.x, z.y + 2, z.x - c * 4, z.y - h, 7, BLOOD); g.tri(z.x - c * 4 - 4, z.y - h, z.x - c * 4 + 4, z.y - h, z.x + c * 5, z.y - h - 7 + s * 5, 0xffd8c0); return; }
      if (L < 6) return;
      curve(g, [z.x, z.y], [z.x + c * L, z.y + s * L], Math.sin(z.a * 9) * 7, 14, 8, BLOOD, 10, 1, clock);
      { const x = z.x + c * L, y = z.y + s * L, P = (w: number, l: number) => [x - s * w - c * 4, y + c * w - s * 4, x + c * l, y + s * l, x + s * w - c * 4, y - c * w - s * 4]; g.poly(P(9, 20), line(0xffe0c8)); g.poly(P(7, 17), 0xffe0c8); g.poly([x - c * 3, y - s * 3, x + c * 16, y + s * 16, x + s * 6, y - c * 6], 0xffffff); }
      if (t < 0.08) g.beam(z.x + c * 20, z.y + s * 20, z.x + c * z.n, z.y + s * z.n, 5, 0xffffff, 0.8);
      return;
    }
    case BEATS: {
      if (!top) { if (t < 0) M.round(z.x, z.y, 16, 40); else return; return; }
      if (t < 0 || t > RING_T) return;
      const r = ringAt(z), q = Math.min(1, (RING_T - t) / 0.25), n = 40, C = z.n ? 0xff8a5a : 0xff4a62;
      g.ring(z.x, z.y, r - 5, 11, C, 0.35 * q); g.ring(z.x, z.y, r, 5, line(C), 0.8 * q); g.ring(z.x, z.y, r, 3.4, C, q); g.ring(z.x, z.y, r + 0.6, 1.4, 0xffffff, q);
      // the trace of a beat, running all round
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU, h = i % 5 === 0 ? 9 : i % 5 === 1 ? -5 : 0; if (h) g.beam(z.x + Math.cos(a) * r, z.y + Math.sin(a) * r, z.x + Math.cos(a + 0.02) * (r + h), z.y + Math.sin(a + 0.02) * (r + h), 2.4, 0xffffff, q); }
      return;
    }
    case JET: case BEAM: {
      const beam = z.k === BEAM, W = beam ? BEAM_W : JET_W, hue = beam ? 0x8ae8ff : BLOOD;
      if (!top) {
        if (t < 0) { const g0 = Math.sign(z.n), e = z.a + z.n * k, R = Math.min(z.v, 230); g.arc(z.x, z.y, R / 2 + 8, R - 16, Math.min(z.a, z.a + z.n), Math.max(z.a, z.a + z.n), 0x000000, 0.16); g.arc(z.x, z.y, R / 2 + 8, R - 16, Math.min(z.a, e), Math.max(z.a, e), 0xff3040, 0.16 + k * 0.14); g.arc(z.x, z.y, R, 1.8, Math.min(z.a, z.a + z.n), Math.max(z.a, z.a + z.n), M.hot(k), 0.95); g.beam(z.x + c * 18, z.y + s * 18, z.x + c * z.v, z.y + s * z.v, 2.6, M.hot(k), 0.95);
          for (let i = 0; i < 4; i++) { const a = z.a + z.n * ((clock * 0.8 + i * 0.25) % 1), x = z.x + Math.cos(a) * 84, y = z.y + Math.sin(a) * 84, b = a + (Math.PI / 2) * g0; for (const o of [2.5, -2.5]) g.beam(x, y, x + Math.cos(b + o) * 8, y + Math.sin(b + o) * 8, 2.4, 0xffd8dc, 0.9); } }
        return;
      }
      if (beam && t < 0) { const r = 5 + 13 * k + Math.sin(clock * 40) * 1.2; g.glow(z.x, z.y - 6, r * 4, hue, 0.8 * k); g.disc(z.x, z.y - 6, r, hue, 0.8); g.disc(z.x, z.y - 6, r * 0.7, 0xffffff); return; }
      if (t < 0 || t > z.d + 0.14) return;
      const a = turnAt(z), C = Math.cos(a), S = Math.sin(a), q = Math.min(1, t / 0.05) * (1 - clamp((t - z.d) / 0.14, 0, 1)), r0 = 24, L = beam ? z.v : lerp(r0, z.v, Math.min(1, t / 0.08));
      // where it has just been
      for (let i = 1; i < 5; i++) { const b = a - Math.sign(z.n) * i * 0.07; g.beam(z.x + Math.cos(b) * r0, z.y + Math.sin(b) * r0, z.x + Math.cos(b) * L, z.y + Math.sin(b) * L, W * (1 - i * 0.16) * q, hue, 0.2 * q); }
      if (beam) { g.glowLine(z.x + C * r0, z.y + S * r0, z.x + C * L, z.y + S * L, W * 5, hue, 0.9 * q); g.beam(z.x + C * r0, z.y + S * r0, z.x + C * L, z.y + S * L, W * 2 * q, 0x3a9aff, 0.9); g.beam(z.x + C * r0, z.y + S * r0, z.x + C * L, z.y + S * L, W * 1.4 * q, 0xa8f0ff); g.beam(z.x + C * r0, z.y + S * r0, z.x + C * L, z.y + S * L, W * 0.7 * q, 0xffffff); for (let i = 0; i < 7; i++) { const u = r0 + ((i * 53 + clock * 620) % (L - r0)), o = Math.sin(i * 7 + clock * 30) * W * 1.1; g.beam(z.x + C * u - S * o, z.y + S * u + C * o, z.x + C * (u + 16) - S * o, z.y + S * (u + 16) + C * o, 2, 0xffffff, q); } }
      else { curve(g, [z.x + C * r0, z.y + S * r0], [z.x + C * L, z.y + S * L], -Math.sign(z.n) * 12, W * 1.5 * q, W * 2.1 * q, BLOOD, 12, 2, clock * 4); for (let i = 0; i < 6; i++) { const u = r0 + ((i * 41 + clock * 420) % Math.max(1, L - r0)), o = Math.sin(i * 7 + clock * 24) * W * 0.6; g.disc(z.x + C * u - S * o, z.y + S * u + C * o, 2.6 * q, 0xffa0a0); } g.disc(z.x + C * L, z.y + S * L, W * 1.4 * q, 0xff7a88, 0.9); }
      return;
    }
    case FIST:
      if (!top) { if (t < 0) M.spot(z.x, z.y, z.v); else burst(g, z.x, z.y, z.v * 1.05, gone(0.6), 0xff9a80); } else if (t >= 0 && t < 0.2) { const q = 1 - t / 0.2; g.ring(z.x, z.y, z.v * (0.7 + t * 3), 5 * q, 0xffffff, 0.85 * q, 0.86); }
      return;
    case MAW:
      if (!top) { if (t < 0) M.fan(z.x, z.y, z.a, 14, z.n, z.v, k, VIOLET); return; }
      if (t >= -0.08 && t < 0.24) { // two rows of ribs shut on it
        const f = clamp((t + 0.08) / 0.09, 0, 1) ** 2, q = 1 - clamp((t - 0.1) / 0.14, 0, 1); for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const a = z.a + d * lerp(z.v + 0.5, 0.06, f), r = 24 + i * 16, x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r, b = a - d * 1.4, L = 26; g.tri(x - Math.cos(a) * 6, y - Math.sin(a) * 6, x + Math.cos(a) * 6, y + Math.sin(a) * 6, x + Math.cos(b) * L, y + Math.sin(b) * L, line(0xf4e6cc), q); g.tri(x - Math.cos(a) * 4, y - Math.sin(a) * 4, x + Math.cos(a) * 4, y + Math.sin(a) * 4, x + Math.cos(b) * (L - 4), y + Math.sin(b) * (L - 4), 0xfff6e0, q); } }
      return;
    case SCYTHE: {
      if (!top) { if (t < 0) M.fan(z.x, z.y, z.a + z.n / 2, SCY_0, z.v, Math.abs(z.n) / 2); return; }
      if (t > 0 && t < z.d + 0.14) { const a = turnAt(z), b = Math.max(0, Math.abs(z.n) * 0.42) * Math.sign(z.n); sweep(g, z.x, z.y, z.v * 0.5, z.v, Math.sign(z.n) > 0 ? Math.max(z.a, a - b) : Math.min(z.a, a - b), a, 0xff9aa8, 1 - clamp((t - z.d) / 0.14, 0, 1)); }
      return;
    }
    case SPLIT:
      if (!top) { if (t < 0) M.lane(z.x, z.y, z.a, 10, z.n, z.v); else crack(g, z.x + c * 10, z.y + s * 10, z.a, z.n - 10, 10, gone(0.7), 4, 0xff7a88); } else if (t >= 0 && t < 0.16) { const q = 1 - t / 0.16; g.glowLine(z.x, z.y, z.x + c * z.n, z.y + s * z.n, 40, 0xff8a98, q); g.beam(z.x + c * 10, z.y + s * 10, z.x + c * z.n, z.y + s * z.n, z.v * 1.5 * q, 0xffffff, 0.9 * q); }
      return;
    case BLINK: {
      const L = Math.hypot(z.x - z.n, z.y - z.v);
      if (!top) { if (t < 0) M.lane(z.n, z.v, z.a, 0, L, BLINK_W); return; }
      if (t < -0.06 || t > 0.3) return;
      const q = 1 - clamp(t / 0.3, 0, 1); g.glowLine(z.n, z.v, z.x, z.y, 34, 0x8ae8ff, 0.8 * q); g.beam(z.n, z.v, z.x, z.y, BLINK_W * 1.2 * q * q, 0xffffff, q);
      // four blades cross where it went through
      const mx = (z.n + z.x) / 2, my = (z.v + z.y) / 2; for (const o of [-0.5, 0.5, -0.16, 0.16]) { const b = z.a + o, l = 54 * (1.1 - q * 0.3); g.poly([mx - Math.cos(b) * l, my - Math.sin(b) * l, mx - Math.sin(b) * 3.4 * q, my + Math.cos(b) * 3.4 * q, mx + Math.cos(b) * l, my + Math.sin(b) * l, mx + Math.sin(b) * 3.4 * q, my - Math.cos(b) * 3.4 * q], 0xe8fcff, q); }
      return;
    }
    case NOVA: {
      if (t < 0) {
        if (!top) { // it reaches everywhere: the ring closes in, and when it is in, it goes off
          const r = lerp(170, 26, ease.inOutSine(k)); g.ring(z.x, z.y, r, 3, M.hot(k), 0.95); g.ring(z.x, z.y, r + 8, 1.4, M.hot(k), 0.6); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13, x = z.x + Math.cos(a) * (r + 14), y = z.y + Math.sin(a) * (r + 14); g.beam(x, y, x - Math.cos(a) * 9, y - Math.sin(a) * 9, 2.4, M.hot(k), 0.9); } return; }
        const r = (6 + 13 * k) * (1 + 0.08 * Math.sin(clock * 40)); g.glow(z.x, z.y - 14, 30 + 90 * k, 0x8ae8ff, 0.5 + 0.4 * k); g.disc(z.x, z.y - 14, r + 3, 0x5ac8ff, 0.9); g.disc(z.x, z.y - 14, r, 0xffffff);
        return;
      }
      if (!top) return;
      const f = ease.outCubic(clamp(t / 0.6, 0, 1)), q = 1 - f; g.ring(z.x, z.y, 280 * f, 34 * q + 2, 0x8ae8ff, 0.55 * q); g.ring(z.x, z.y, 280 * f, 12 * q + 1, 0xffffff, q); g.glow(z.x, z.y, 200, 0xe8fcff, q);
      return;
    }
  }
}
