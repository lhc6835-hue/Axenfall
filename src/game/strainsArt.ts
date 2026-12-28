// How the ruined city's games look: signs of light over the broken road, and living stuff in three colours that always
// mean the same (coral: sick, mint: well, white: what to do now).
import { TAU, clamp, ease, hash2, lerp, mix } from '../engine/math';
import type { Gfx } from '../engine/gfx';
import { GREEN, NEAR, RED } from './graces';
import { bar, corners } from './gracesArt';
import { limb } from './mutateArt';
import {
  ANTIDOTE, CELL_R, DOSE, FLOOD, FRAME, GATES, GERMS, GW, HEAP, HOLE_R, KNOT, LINEUP, MITOSIS, PADR, PUDDLE, SIZES, SPLIT, SPORE, STEPS, STITCH, STREAM, SWITCH, TANGLE, TM, VIAL, WOUND,
  cellAt, crossed, crowdOf, fits, frameAt, gape, gapeSoon, gatesOf, germsOf, heapAt, heapHigh, judge, knotAt, levelOf, oddOne, padSide, personAt, puddleR, rowAt, seam, sizeOf, stitchAt, strands, switchAt, switches, tide, turned, vialAt, wanted, worth, type Op,
} from './strains';
import type { Zone } from './zones';

const INK = 0x2a1e48, CORAL = 0xff6a7a, MINT = 0x6af0c0, FLESH = 0xff8a9a, LIME = 0xb8f04a, AMBER = 0xffc85a, R = Math.round;
type P2 = [number, number];

const NUMS = [0x7b6f, 0x2c97, 0x73e7, 0x72cf, 0x5bc9, 0x79cf, 0x79ef, 0x7292, 0x7bef, 0x7bcf];
/** a number in the middle of a spot, three blocks by five, with a dark edge so that it reads on anything */
function num(g: Gfx, x: number, y: number, n: number, z: number, c: number, k = 1) {
  if (k <= 0) return;
  const s = String(Math.max(0, Math.round(n))), x0 = R(x - (s.length * 4 * z - z) / 2), y0 = R(y - z * 2.5);
  for (const e of [1, 0]) [...s].forEach((d, i) => { for (let b = 0; b < 15; b++) if ((NUMS[+d] >> (14 - b)) & 1) g.rect(x0 + (i * 4 + (b % 3)) * z - e, y0 + Math.floor(b / 3) * z - e, z + e * 2, z + e * 2, e ? INK : c, k); });
}
function sign(g: Gfx, x: number, y: number, s: Op['s'], r: number, c: number) {
  for (const e of [1, 0]) {
    const w = 1.3 + e, q = e ? INK : c;
    if (s === '+') { g.quad(x, y, 0, -r - e, -w, (r + e) * 2, w * 2, q); g.quad(x, y, 0, -w, -r - e, w * 2, (r + e) * 2, q); }
    else if (s === '-') g.quad(x, y, 0, -r - e, -w, (r + e) * 2, w * 2, q);
    else if (s === 'x') for (const a of [Math.PI / 4, -Math.PI / 4]) g.quad(x, y, a, -r - e, -w, (r + e) * 2, w * 2, q);
    else { g.quad(x, y, 0, -r - e, -w, (r + e) * 2, w * 2, q); for (const v of [-1, 1]) g.quad(x, y + v * (r - 0.4), 0, -w, -w, w * 2, w * 2, q); }
  }
}
/** a flat square with a lit edge: whatever may be stepped on */
function pad(g: Gfx, x: number, y: number, h: number, c: number, on: number, k = 1) {
  g.rectBlend(R(x - h) - 1, R(y - h) - 1, h * 2 + 2, h * 2 + 3, INK, 0.62 * k);
  g.rectBlend(R(x - h), R(y - h), h * 2, h * 2, c, (0.2 + on * 0.42) * k);
  g.rect(R(x - h), R(y - h), h * 2, 2, mix(c, 0xffffff, 0.45), k); g.rect(R(x - h), R(y + h) - 1, h * 2, 1, c, 0.7 * k);
  g.rect(R(x - h), R(y - h), 1, h * 2, c, 0.8 * k); g.rect(R(x + h) - 1, R(y - h), 1, h * 2, c, 0.8 * k);
}
/** a small person: a square, lighter on top, on two short legs */
function body(g: Gfx, x: number, y: number, h: number, c: number, lean = 0, k = 1) {
  g.ellipse(x, y + h * 0.95, h * 0.95, h * 0.34, 0x120e22, 0.45 * k, true);
  for (const s of [-1, 1]) g.quad(x + s * h * 0.42, y + h * 0.7, 0, -h * 0.2, 0, h * 0.4, h * 0.4, mix(c, INK, 0.5), k);
  g.quad(x, y, lean, -h * 0.76, -h * 0.86, h * 1.52, h * 1.62, mix(c, INK, 0.38), k);
  g.quad(x, y, lean, -h * 0.62, -h * 0.72, h * 1.24, h * 1.34, c, k);
  g.quad(x, y, lean, -h * 0.62, -h * 0.72, h * 1.24, h * 0.34, mix(c, 0xffffff, 0.4), k);
}
const hex = (g: Gfx, x: number, y: number, r: number, a: number, c: number, k = 1, sx = 1) => g.poly(Array.from({ length: 6 }, (_, i) => { const b = (i / 6) * TAU, u = Math.cos(b) * r * sx, v = Math.sin(b) * r; return [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)]; }).flat(), c, k, k < 1);

export function drawStrain(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 30) > 0, m = z.mem, here = Math.hypot(px - z.x, py - z.y) < NEAR;
  const gone = clamp((t - z.d) / 0.35, 0, 1), show = ease.outCubic(k) * (1 - gone);
  /** the i-th thing springs up a little after the one before it */
  const pop = (i: number) => ease.outBack(clamp(k * 1.9 - i * 0.07, 0, 1)) * (1 - gone);
  switch (z.k) {
    case GATES: {
      const G = gatesOf(z), n = m?.[0] ?? 5, took = m?.[1] ?? 0;
      if (gone) return;
      if (!top) {
        // the way they come down
        for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const y = z.y - 112 + ((i * 26 + clock * 60) % 234); g.quad(z.x + s * (GW + 3), y, 0, -1.5, -6, 3, 12, AMBER, 0.5 * show); }
        g.rectBlend(R(z.x - GW), R(z.y - 116), GW * 2, 232, 0x241a4c, 0.2 * show);
      }
      for (let i = Math.max(0, took - 1); i < z.n; i++) {
        const y = rowAt(z, i);
        if (y < z.y - 122 || y > z.y + 116) continue;
        const past = i < took, a = clamp((y - z.y + 122) / 20, 0, 1) * (past ? 0.3 : 1) * show;
        if ((y > py) !== top && !past) continue;
        if (past && top) continue;
        G.rows[i].forEach((o, j) => {
          const x = z.x + (j ? 1 : -1) * GW * 0.5, up = o.s === '+' || o.s === 'x', c = up ? 0x4ab8ff : 0xffa050, mine = !past && i === took && here && (px < z.x) === (j === 0) && Math.abs(px - z.x) < GW;
          g.rectBlend(R(x - GW / 2) + 3, R(y) - 24, GW - 6, 25, c, (mine ? 0.55 : 0.36) * a);
          g.rectBlend(R(x - GW / 2) + 3, R(y) - 24, GW - 6, 2, 0xffffff, (mine ? 0.95 : 0.55) * a);
          g.rectBlend(R(x - GW / 2) + 3, R(y), GW - 6, 2, c, a);
          if (past) return;
          const w = o.n > 9 ? 22 : 14;
          sign(g, x - w * 0.62, y - 11, o.s, 4.4, 0xffffff);
          num(g, x + w * 0.45 + 2, y - 11, o.n, 2, 0xffffff);
        });
        for (const s of [-1, 0, 1]) { const x = z.x + s * GW; g.rectBlend(R(x) - 3, R(y) - 29, 6, 33, INK, a); g.rectBlend(R(x) - 2, R(y) - 28, 4, 31, 0xc8d0f0, a); g.rectBlend(R(x) - 2, R(y) - 28, 4, 5, AMBER, a); }
      }
      if (!here) return;
      if (!top) {
        // the flock itself, running along
        const N = Math.min(26, n);
        for (let i = 0; i < N; i++) { const a = i * 2.4, r = 13 + Math.sqrt(i) * 5.2, x = px + Math.cos(a + Math.sin(clock + i) * 0.1) * r, y = py + 3 + Math.sin(a) * r * 0.7 - Math.abs(Math.sin(clock * 11 + i * 1.7)) * 2.4; body(g, x, y, 3.9, i % 5 ? 0x8af0c8 : 0xd0ffe8, 0, show); }
      } else {
        // how many it takes, and how many there are
        const X = z.x + GW + 32, Y = z.y - 62, ok = n >= G.need;
        g.rectBlend(X - 23, Y - 14, 46, 37, INK, 0.78 * show); corners(g, X, Y + 4, 21, ok ? GREEN : AMBER, show);
        body(g, X - 13, Y, 4.4, ok ? 0x8af0c8 : 0xffd890); num(g, X + 6, Y, G.need, 2, ok ? GREEN : 0xffffff, show);
        bar(g, X, Y + 14, 36, n / G.need, ok ? GREEN : AMBER);
        num(g, px, py - 21, n, 2, ok ? GREEN : 0xffffff, show);
      }
      return;
    }
    case SIZES: {
      if (!m || gone) return;
      const now = m[2], want = now < z.n ? sizeOf(z, now) : -1;
      if (!top) {
        for (const s of [-1, 1]) {
          const [x, y] = padSide(z, s), on = m[1] === (s > 0 ? 2 : 1) ? 1 : 0, c = s > 0 ? 0xffa060 : 0x6ac8ff, h = PADR * clamp(pop(s > 0 ? 1 : 0), 0, 1.1), can = s > 0 ? m[0] < 2 : m[0] > 0;
          pad(g, x, y, h, c, on);
          // two squares: the one becoming the other
          const f = (clock * 0.8) % 1, a = s > 0 ? lerp(4, 9, ease.outCubic(f)) : lerp(9, 4, ease.outCubic(f));
          if (can) { g.rectBlend(R(x - a), R(y - a), R(a * 2), R(a * 2), 0xffffff, 0.25); for (const [u, v, w, l] of [[-a, -a, a * 2, 1], [-a, a, a * 2 + 1, 1], [-a, -a, 1, a * 2], [a, -a, 1, a * 2]]) g.rect(R(x + u), R(y + v), R(w), R(l), 0xffffff); }
          sign(g, x, y - h - 8, s > 0 ? '+' : '-', 4, can ? 0xffffff : 0x7a7498);
        }
        return;
      }
      if (!here) return;
      // the flesh one wears
      const f = clamp((t - m[3]) / 0.2, 0, 1), h = fits[m[0]] + (f < 1 ? Math.sin(f * Math.PI) * 2.4 : 0) + Math.sin(clock * 6) * 0.4, wob = (i: number) => Math.sin(clock * 7 + i * 1.7) * 0.9;
      for (let i = 0; i < 4; i++) { const [ux, uy, vx, vy] = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]][i], H = h - 1; g.beam(px + ux * H, py + uy * H + wob(i), px + vx * H, py + vy * H + wob(i + 1), 4.4, mix(FLESH, INK, 0.45), show); g.beam(px + ux * H, py + uy * H + wob(i), px + vx * H, py + vy * H + wob(i + 1), 2.6, FLESH, show); }
      for (let i = 0; i < 4; i++) g.disc(px + (i & 1 ? 1 : -1) * (h - 1), py + (i & 2 ? 1 : -1) * (h - 1) + wob(i), 2.4, 0xffb4bc);
      // the frame closing in
      if (want >= 0) {
        const T = frameAt(z, now), u = clamp((t - T + FRAME) / FRAME, 0, 1), ok = m[0] === want, c = ok ? GREEN : u > 0.55 && blink ? 0xffffff : RED;
        if (u > 0) {
          const H = fits[want] + 4 + (1 - ease.inOutCubic(u)) * 74, th = 5, a = clamp(u * 4, 0, 1);
          for (const [x, y, w, l] of [[-H - th, -H - th, (H + th) * 2, th], [-H - th, H, (H + th) * 2, th], [-H - th, -H, th, H * 2], [H, -H, th, H * 2]]) { g.rectBlend(R(px + x) - 1, R(py + y) - 1, R(w) + 2, R(l) + 2, INK, 0.8 * a); g.rectBlend(R(px + x), R(py + y), R(w), R(l), c, 0.85 * a); }
          for (const s of [-1, 1]) for (const v of [-1, 1]) g.quad(px + s * (H + 2.5), py + v * (H + 2.5), Math.PI / 4, -3.4, -3.4, 6.8, 6.8, 0xffffff, a);
        }
      }
      // what is to come, in order
      for (let i = 0; i < z.n; i++) {
        const x = z.x + (i - (z.n - 1) / 2) * 30, y = z.y - 78, s = [4, 7, 10][sizeOf(z, i)], done = i < now, on = i === now;
        g.rectBlend(R(x) - 13, y - 13, 26, 26, INK, (on ? 0.85 : 0.6) * show);
        if (on) corners(g, x, y, 14, 0xffffff, show);
        const c = done ? 0x6a6490 : on ? AMBER : 0xb0a8d8;
        for (const [u, v, w, l] of [[-s, -s, s * 2, 2], [-s, s - 2, s * 2, 2], [-s, -s, 2, s * 2], [s - 2, -s, 2, s * 2]]) g.rect(R(x) + u, y + v, w, l, c, show);
        if (!done) g.rectBlend(R(x) - s + 2, y - s + 2, s * 2 - 4, s * 2 - 4, FLESH, 0.55 * show);
      }
      return;
    }
    case STREAM: {
      if (!top) {
        // a vessel laid open across the road
        const H = 62 * ease.outCubic(k) * (1 - gone);
        g.rectBlend(R(z.x - 118), R(z.y - H), 236, R(H * 2), 0x5a1c4c, 0.3);
        for (const s of [-1, 1]) for (let i = 0; i < 24; i++) { const x = z.x - 118 + i * 10, y = z.y + s * (H + Math.sin(clock * 2 + i * 0.7) * 1.6); g.rect(R(x), R(y) - 1, 10, 3, mix(CORAL, INK, 0.3)); g.rect(R(x), R(y) - 1, 10, 1, FLESH); }
        for (let i = 0; i < 22; i++) { const s = i & 1 ? -1 : 1, x = z.x + (((hash2(i, 7) * 236 + clock * 46 * s) % 236) + 236) % 236 - 118, y = z.y + (hash2(i, 9) - 0.5) * 112; if (Math.abs(y - z.y) < H - 2) g.rectBlend(R(x), R(y), 7, 1, 0xffb0c8, 0.3); }
        return;
      }
      if (!m || t < 0) return;
      for (let i = 0; i < z.n; i++) {
        const c = m[1 + i] ? null : cellAt(z, i);
        if (!c) continue;
        const [x, y, u] = c, bad = turned(z, i, u), a = clamp(Math.min(u, 1 - u) * 18, 0, 1), s = i & 1 ? -1 : 1, late = bad > 0.6 && u > 0.8 && blink, r = CELL_R - 1 + Math.sin(clock * 6 + i) * 0.5, base = mix(MINT, CORAL, bad);
        // the sick grow thorns, the well stay smooth
        if (bad > 0.05) for (let j = 0; j < 8; j++) { const b = (j / 8) * TAU + clock * s * 0.8, l = r + 5 * bad; g.tri(x + Math.cos(b - 0.24) * r, y + Math.sin(b - 0.24) * r, x + Math.cos(b + 0.24) * r, y + Math.sin(b + 0.24) * r, x + Math.cos(b) * l, y + Math.sin(b) * l, late ? 0xffffff : 0xd83a5c, a); }
        g.disc(x, y, r + 1.2, mix(base, INK, 0.5), a, a < 1); g.disc(x, y, r, late ? 0xffd0d8 : base, a, a < 1);
        g.poly([x - r * 0.6, y - r * 0.5, x - r * 0.1, y - r * 0.82, x + r * 0.3, y - r * 0.74, x - r * 0.42, y - r * 0.2], 0xffffff, 0.75 * a, true);
        if (bad <= 0.5) sign(g, x, y + 1, '+', 3.2, 0xffffff);
      }
      return;
    }
    case LINEUP: {
      const n = crowdOf(z);
      if (!m) return;
      if (t < 0) { if (!top) { g.ring(z.x, z.y, 88 * show, 2, 0xb8c4e8, 0.7, 0.86); for (let i = 0; i < n; i++) { const [x, y] = personAt(z, 0, i); body(g, x, y - (1 - clamp(k * 2 - i * 0.08, 0, 1)) * 26, 8, 0x8a98b8, 0, clamp(k * 2 - i * 0.08, 0, 1)); } } return; }
      const r = Math.min(z.n - 1, Math.floor(t / z.v)), u = t - r * z.v, odd = oddOne(z, r), set = m[1] === r + 1, out = Math.max(gone, clamp((u - z.v + 0.22) / 0.2, 0, 1) * (r < z.n - 1 ? 1 : 0)), inn = r ? clamp(u / 0.25, 0, 1) : 1;
      if (!top) g.ring(z.x, z.y, 88, 2, 0xb8c4e8, 0.55 * (1 - gone), 0.86);
      for (let i = 0; i < n; i++) {
        const [x, y] = personAt(z, r, i);
        if ((y > py) !== top) continue;
        // all step on the same beat; one is off it
        const beat = 5.2 + z.a * 0.4, ph = i === odd ? [2.4, 1.7, 1.45][Math.min(2, r)] : 0, q = u * beat + ph, hop = Math.abs(Math.sin(q)) * 4.4, lean = Math.sin(q) * 0.24, a = (1 - out) * inn, seen = set && i === odd, hue = [0x6ab8ff, 0xb090ff, 0x5ad8b8, 0xf0b868][(i + r) % 4];
        if (set && m[2] === i + 1 && t - m[3] < 0.5 && Math.floor(t * 20) % 2) { body(g, x, y - hop, 8, 0xffffff, lean, a); continue; }
        body(g, x, y - hop, 8, seen ? CORAL : hue, lean, a);
        g.quad(x, y - hop, lean, -5, 1, 10, 2.4, mix(seen ? CORAL : hue, INK, 0.42), a);
        if (seen) { g.glow(x, y, 26, CORAL, 0.6); limb(g, [x + 5, y - hop], [x + 14, y - 9 + Math.sin(clock * 9) * 3], 5, 4, 2, CORAL, 5); corners(g, x, y - 3, 14, m[2] === odd + 1 ? GREEN : RED, a); }
      }
      if (top) { if (!set) bar(g, z.x, z.y - 82, 60, 1 - u / z.v, u > z.v * 0.7 && blink ? RED : AMBER); for (let i = 0; i < z.n; i++) g.quad(z.x + (i - (z.n - 1) / 2) * 12, z.y - 90, 0, -4, -2, 8, 4, i < m[4] ? GREEN : i === r ? 0xffffff : 0x5a5488, 1 - gone); }
      return;
    }
    case STITCH: {
      if (top) { if (m && t > 0 && !m[2] && !gone) bar(g, z.x, z.y - 58, 70, 1 - t / z.d, t > z.d - 2 && blink ? RED : AMBER); return; }
      const open = gape(t), soon = gapeSoon(t), won = !!m?.[2], done = m?.[0] ?? 0, wide = won ? 1 - clamp((t - z.d + 1) / 0.4, 0, 1) : 1, N = 26;
      // the wound: lips, and what is under them
      for (const p of [2, 1, 0]) for (let i = 0; i < N; i++) {
        const u0 = (i / N) * 2 - 1, u1 = ((i + 1) / N) * 2 - 1, sewn = (done / z.n) * 2 - 1, w = (u: number) => { const s = 1 - Math.abs(u) ** 3, shut = clamp((sewn - u) * 4, 0, 0.75); return (2 + s * (4 + open * 8)) * (1 - shut) * wide * ease.outCubic(k) * (1 - gone); }, y0 = z.y + seam(z, u0), y1 = z.y + seam(z, u1), A = w(u0) + p * 1.8, B = w(u1) + p * 1.8;
        g.poly([z.x + u0 * WOUND, y0 - A, z.x + u1 * WOUND, y1 - B, z.x + u1 * WOUND, y1 + B, z.x + u0 * WOUND, y0 + A], p === 2 ? INK : p === 1 ? (soon && !open && blink ? 0xffffff : FLESH) : mix(0x7a1440, CORAL, open * 0.5 + 0.1 * Math.sin(clock * 5 + i)));
        // strands of flesh across it, stretching thin as it opens
        if (p === 0 && i % 4 === 2 && A > 2) g.beam(z.x + u0 * WOUND - 3, y0 - A, z.x + u1 * WOUND + 2, y1 + B, 2.6 - open * 1.4, FLESH);
      }
      if (gone) return;
      // thread already drawn, holes still to come
      for (let i = 1; i < done; i++) { const a = stitchAt(z, i - 1), b = stitchAt(z, i); g.beam(...a, ...b, 3, INK); g.beam(...a, ...b, 1.7, won ? GREEN : 0xffffff); }
      if (done && !won && here && t > 0) { const a = stitchAt(z, done - 1), d = Math.hypot(px - a[0], py - a[1]); limb(g, a, [px, py], clamp(18 - d * 0.2, 0, 18), 1.6, 1.4, 0xffffff, 8, 1.5, clock); }
      for (let i = 0; i < z.n; i++) {
        const [x, y] = stitchAt(z, i), on = i === done && t > -0.4, h = clamp(pop(i), 0, 1.1);
        if (i < done) { g.disc(x, y, 3, INK); g.disc(x, y, 1.8, won ? GREEN : 0xffffff); continue; }
        g.disc(x, y, (on ? HOLE_R - 1 : 6) * h, on ? 0xffffff : 0x9a90c8, on ? 0.3 + 0.14 * Math.sin(clock * 9) : 0.3, true);
        g.disc(x, y, 3.4 * h, INK); g.ring(x, y, 4 * h, 1, on ? 0xffffff : 0xb0a8d8);
        if (on) corners(g, x, y, HOLE_R, AMBER); else if (i === done + 1) g.ring(x, y, 8, 1, AMBER, 0.6);
      }
      return;
    }
    case MITOSIS: {
      const G = germsOf(z), max = GERMS[z.a];
      if (!G || !m) return;
      if (!top) { if (!gone && !m[1]) { const f = G.length / max; for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU + clock * 0.1; g.quad(z.x + Math.cos(a) * 102, z.y + Math.sin(a) * 88, a, -1.5, -5, 3, 10, i / 30 < f ? (f > 0.75 && blink ? 0xffffff : CORAL) : 0x5a5088, 0.85 * show); } } return; }
      if (m[1] === 2 && t > z.d) return;
      for (const q of G) {
        const s = t < 0 ? pop(2) : 1, u = clamp(q.t / SPLIT[z.a], 0, 1), split = clamp((u - 0.62) / 0.38, 0, 1), r = q.r * s * (1 + Math.sin(clock * 5 + q.x) * 0.04), a = q.x * 0.05 + clock * 0.4, sh = split > 0.6 ? Math.sin(clock * 50) * 0.8 : 0, c = q.big ? 0xf07ac8 : 0xff9ab8, d = split * r * 0.52;
        for (const e of split > 0.05 ? [-1, 1] : [0]) { const x = q.x + Math.cos(a) * d * e + sh, y = q.y + Math.sin(a) * d * e; hex(g, x, y, r + 1.4, a, mix(c, INK, 0.5)); }
        for (const e of split > 0.05 ? [-1, 1] : [0]) { const x = q.x + Math.cos(a) * d * e + sh, y = q.y + Math.sin(a) * d * e; hex(g, x, y, r, a, split > 0.7 && blink ? 0xffffff : c); g.poly([x - r * 0.62, y - r * 0.28, x - r * 0.3, y - r * 0.68, x + r * 0.2, y - r * 0.68, x - r * 0.3, y - r * 0.1], 0xffffff, 0.55, true); }
      }
      if (!gone) { const n = G.length, X = z.x, Y = z.y - 100; num(g, X - 10, Y, n, 2, n > max * 0.7 ? RED : 0xffffff, show); g.beam(X + 1, Y + 6, X + 5, Y - 6, 1.6, 0xb0a8d8); num(g, X + 15, Y, max, 2, 0xb0a8d8, show); }
      return;
    }
    case TANGLE: {
      if (!m) return;
      const S = strands(z), X = crossed(z, m), won = !!m[0], place = Array(z.n).fill(0);
      for (let i = 0; i < z.n; i++) place[m[TM + i]] = i;
      const spot = (kn: number): P2 => { const [x, y] = knotAt(z, place[kn]); return [z.x + (x - z.x) * clamp(show, 0, 1), z.y + (y - z.y) * clamp(show, 0, 1)]; };
      if (!top) {
        if (gone > 0.9) return;
        for (const p of [0, 1]) S.forEach(([a, b], i) => { if (+X[i] !== p) return; const c = won ? GREEN : p ? CORAL : 0x6ad8c8; limb(g, spot(a), spot(b), 0, p ? 4.2 : 3.2, p ? 4.2 : 3.2, c, 10, p ? 1.6 : 0.6, clock + i); });
        return;
      }
      for (let i = 0; i < z.n; i++) {
        const kn = m[TM + i], [x, y] = spot(kn), on = m[2] === i + 1, h = clamp(pop(i), 0, 1.15), near = here && Math.hypot(x - px, y - py) < 40, r = (KNOT - 1 + (on ? 2 + Math.sin(clock * 12) : 0)) * h, bad = S.some(([a, b], j) => X[j] && (a === kn || b === kn)), c = won ? GREEN : on ? 0xffffff : bad ? 0xff9ab8 : 0x9af0dc;
        g.quad(x, y, Math.PI / 4, -r - 1.4, -r - 1.4, r * 2 + 2.8, r * 2 + 2.8, INK, 1 - gone); g.quad(x, y, Math.PI / 4, -r, -r, r * 2, r * 2, mix(c, 0x6a2a78, 0.3), 1 - gone); g.quad(x, y, Math.PI / 4, -r, -r, r * 2, r * 0.9, c, 1 - gone); g.quad(x, y, Math.PI / 4, -r * 0.4, -r, r * 0.8, r * 2, mix(c, INK, 0.3), 1 - gone);
        if (near && !on && !won) corners(g, x, y, 15, 0xffffff, 0.8);
      }
      if (!won && t > 0 && !gone) bar(g, z.x, z.y - 88, 70, 1 - t / z.d, t > z.d - 3 && blink ? RED : AMBER);
      return;
    }
    case ANTIDOTE: {
      if (!m) return;
      const HUE = [0xff6a7a, 0x5ab8ff, 0xffc84a, 0xb88aff, 0x6af0b8, 0xff9a4a], tries = m.slice(3), full = Math.floor(tries.length / 3), cur = tries.slice(full * 3), won = !!m[0], flask = (x: number, y: number, s: number, c: number, lv: number, a = 1) => {
        const w = R(4 * s), h = R(9 * s);
        g.rect(R(x) - w - 1, R(y) - h, w * 2 + 2, h * 2 + 1, INK, a); g.rect(R(x) - w, R(y) - h + 1, w * 2, h * 2 - 1, 0x8aa0c8, 0.6 * a); g.rect(R(x) - w, R(y + h - h * 2 * lv), w * 2, Math.max(1, R(h * 2 * lv)), c, a); g.rect(R(x) - w, R(y) - h + 2, 1, h * 2 - 4, 0xffffff, 0.85 * a); g.rect(R(x) - w - 1, R(y) - h - 2, w * 2 + 2, 3, 0xf0e8ff, a);
      };
      if (!top) {
        for (let i = 0; i < z.n; i++) { const [x, y] = vialAt(z, i), on = cur.includes(i), h = clamp(pop(i), 0, 1.1); if (h <= 0) continue; pad(g, x, y, VIAL * h, HUE[i], on ? 1 : m[1] === i + 1 ? 0.6 : 0, 1 - gone); flask(x, y - 1 + (on ? 0 : Math.sin(clock * 3 + i)), h, HUE[i], on ? 0.2 : 0.72 + 0.05 * Math.sin(clock * 6 + i), 1 - gone); }
        return;
      }
      // the board of what has been tried: green right, amber elsewhere, dark not in it
      const Y = z.y - 72, from = Math.max(0, full - 2), rows = Math.min(3, full - from + (won ? 0 : 1));
      g.rectBlend(R(z.x) - 36, Y - 11, 72, rows * 21 + 3, INK, 0.8 * show); corners(g, z.x, Y - 9 + (rows * 21) / 2, 36, won ? GREEN : 0xb0a8e8, 0);
      for (let r = 0; r < rows; r++) {
        const G = tries.slice((from + r) * 3, (from + r) * 3 + 3), J = G.length === 3 ? judge(z, G) : null, y = Y + r * 21;
        for (let i = 0; i < 3; i++) {
          const x = R(z.x) + (i - 1) * 22, c = J ? [0x4a4470, AMBER, GREEN][J[i]] : 0x6a6494;
          g.rect(x - 9, y - 8, 18, 17, c, show); g.rect(x - 7, y - 6, 14, 13, 0x1c1638, show);
          if (G[i] !== undefined) flask(x, y + 1, 0.52, HUE[G[i]], 0.75, show); else if (i === G.length && blink) g.rect(x - 3, y + 5, 6, 1, 0xffffff, show);
        }
      }
      if (!won && t > 0 && !gone) bar(g, z.x, Y - 17, 70, 1 - t / z.d, t > z.d - 3 && blink ? RED : AMBER);
      return;
    }
    case DOSE: {
      if (!m) return;
      const r = clamp(Math.floor(Math.max(0, t) / z.v), 0, z.n - 1), W = worth(z, r), want = wanted(z, r), bits = m[0] === r ? m[1] : 0, ok = m[0] === r && !!m[5], sum = W.reduce((s, n, i) => s + (bits & (1 << i) ? n : 0), 0), over = sum > want, u = t < 0 ? 0 : t - r * z.v;
      if (!top) {
        for (let i = 0; i < switches(z); i++) {
          const [x, y] = switchAt(z, i), on = !!(bits & (1 << i)), h = clamp(pop(i), 0, 1.1);
          if (h <= 0) continue;
          g.beam(x, y, lerp(x, z.x, 0.7), lerp(y, z.y, 0.7), on ? 2.6 : 1.6, on ? (ok ? GREEN : LIME) : 0x5a5088, 0.8 * show);
          pad(g, x, y + (on ? 1 : 0), SWITCH * h, on ? (ok ? GREEN : LIME) : 0x9a90d8, on ? 1 : 0, 1 - gone); num(g, x, y + (on ? 1 : 0), W[i], 3, on ? 0xffffff : 0xe0d8ff, 1 - gone);
        }
        return;
      }
      // the syringe: how much is wanted, how much is in it
      const H = 46, Y = R(z.y) - 20, f = clamp(sum / (want * 1.35), 0, 1), mark = 1 / 1.35, c = ok ? GREEN : over ? RED : LIME;
      g.rectBlend(R(z.x) - 25, Y - 7, 50, H + 14, INK, 0.72 * show);
      g.rect(R(z.x) - 19, Y - 3, 12, H + 6, 0xd8e0ff, show); g.rect(R(z.x) - 17, Y - 1, 8, H + 2, 0x2a2450, show); g.rect(R(z.x) - 17, Y + 1 + R(H * (1 - f)), 8, R(H * f), c, show);
      g.rect(R(z.x) - 21, Y + R(H * (1 - mark)), 16, 2, blink && !ok ? 0xffffff : AMBER, show);
      num(g, z.x + 9, Y + 10, want, 3, AMBER, show); g.rect(R(z.x) - 1, Y + 21, 21, 1, 0x8a80c0, show); num(g, z.x + 9, Y + 33, sum, 2, c, show);
      if (t > 0 && !ok && !gone) bar(g, z.x, Y - 13, 50, 1 - u / z.v, u > z.v - 2 && blink ? RED : AMBER);
      for (let i = 0; i < z.n; i++) g.quad(z.x + (i - (z.n - 1) / 2) * 12, Y - 19, 0, -4, -2, 8, 4, i < m[4] ? GREEN : i === r ? 0xffffff : 0x5a5488, show);
      return;
    }
    case FLOOD: {
      if (top) return;
      const q = tide(z), L = t < 0 ? 0 : levelOf(q.s), next = t < 0 ? 1 : levelOf(Math.min(STEPS - 1, q.s + 1)), H = heapHigh(z, q.r), a = t < 0 ? 0 : L ? Math.min(1, L === 1 ? q.f * 4 : 1) : 1 - clamp(q.f * 3, 0, 1);
      // the acid itself, everywhere but on what stands above it
      if (a > 0 && !gone) {
        g.rectBlend(R(z.x - 190), R(z.y - 125), 380, 250, 0x3a7a1c, 0.46 * a); g.rectBlend(R(z.x - 190), R(z.y - 125), 380, 250, 0x9ad83a, 0.2 * a);
        for (let i = 0; i < 46; i++) { const x = z.x + (hash2(i, 3) - 0.5) * 370 + Math.sin(clock + i) * 6, y = z.y + (hash2(i, 5) - 0.5) * 240, w = 6 + hash2(i, 6) * 14; g.rectBlend(R(x), R(y + Math.sin(clock * 2 + i) * 1.4), R(w), 1, 0xe0ff8a, 0.6 * a); if (i % 3 === 0) { const f = (clock * 0.8 + hash2(i, 8)) % 1; g.ring(x + 5, y + 8, 1 + f * 3, 1, 0xf0ffb0, (1 - f) * a); } }
      }
      const last = q.s >= STEPS - 1 || t < 0, turn = t >= 0 && q.s >= STEPS - 1 && q.r < z.n - 1, N = turn ? heapHigh(z, q.r + 1) : null;
      for (let i = 0; i < 12; i++) {
        const rise = t < 0 ? clamp(pop(i * 0.5), 0, 1.1) : turn ? 1 - clamp(q.f * 1.6 - 0.1, 0, 1) : q.r && q.s === 0 ? 1 : 1 - gone;
        heap(...heapAt(z, q.r, i), H[i], rise, H[i] < L, !last && H[i] < next && H[i] >= L);
        if (N && q.f > 0.5) heap(...heapAt(z, q.r + 1, i), N[i], clamp((q.f - 0.5) * 2.4, 0, 1), false, false);
      }
      return;
    }
    case PUDDLE: {
      if (t < 0) {
        const u = k, x = lerp(z.n, z.x, u), y = lerp(z.v - 14, z.y, u), h = Math.sin(u * Math.PI) * 34;
        if (!top) { g.ellipse(z.x, z.y + 2, 14 * ease.outCubic(k), 10 * ease.outCubic(k), 0x8ac82a, 0.26, true); g.ring(z.x, z.y + 2, 14, 1.4, k > 0.7 && blink ? 0xffffff : LIME, 0.9, 0.74); g.ellipse(x, y + 6, 4, 2, 0x120e22, 0.4, true); }
        else { for (let i = 1; i < 5; i++) { const v = Math.max(0, u - i * 0.035); g.disc(lerp(z.n, z.x, v), lerp(z.v - 14, z.y, v) - Math.sin(v * Math.PI) * 34, 4.4 - i * 0.8, 0xa0dc3a, 0.7 - i * 0.13, true); } g.disc(x, y - h, 6, 0x4c7a1c); g.disc(x, y - h, 5, LIME); g.poly([x - 3, y - h - 1, x - 1, y - h - 4, x + 1.4, y - h - 3.6, x - 1.6, y - h], 0xffffff); g.glow(x, y - h, 18, LIME, 0.4); }
        return;
      }
      if (top) return;
      const r = puddleR(z), a = clamp((z.d - t) / 0.5, 0, 1);
      if (r <= 0 || a <= 0) return;
      for (const [d, c, q] of [[1.4, 0x34541c, 0.9], [0, 0x86c02c, 0.92], [-3, 0xb0e84a, 0.7]] as const) for (let i = 0; i < 6; i++) { const b = i * 1.05 + z.x, s = 0.5 + hash2(i, R(z.x)) * 0.2; g.ellipse(z.x + Math.cos(b) * r * 0.42, z.y + 3 + Math.sin(b) * r * 0.3, Math.max(0.5, r * s + d), Math.max(0.5, (r * s + d) * 0.7), c, q * a, a < 1); }
      for (let i = 0; i < 4; i++) { const f = (clock * 0.9 + i * 0.27) % 1, b = i * 2.3 + z.y; g.ring(z.x + Math.cos(b) * r * 0.5, z.y + 3 + Math.sin(b) * r * 0.36, 1 + f * 3, 1, 0xf4ffc0, (1 - f) * a, 0.8); }
      g.glow(z.x, z.y, r * 1.9, LIME, 0.2 * a);
      return;
    }
    case SPORE: {
      if (!top || !m || m[2]) return;
      const x = m[0], y = m[1] + Math.sin(clock * 4 + z.a * 3) * 1.6 - 4, s = 0.5 + 0.5 * k, left = z.d - t, soon = left < 0.9 && blink, r = 6 * s + Math.sin(clock * 9 + z.a) * 0.4;
      g.ellipse(m[0], m[1] + 7, 5 * s, 2 * s, 0x120e22, 0.4, true);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + clock * 0.7, l = r + 3.4 * s; g.beam(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, x + Math.cos(a) * l, y + Math.sin(a) * l, 1.2, 0xffd0f0); g.px(R(x + Math.cos(a) * l), R(y + Math.sin(a) * l), 0xffffff); }
      g.disc(x, y, r + 1, 0x8a3a80); g.disc(x, y, r, soon ? 0xffffff : 0xff9ad8); g.poly([x - r * 0.6, y - r * 0.3, x - r * 0.2, y - r * 0.7, x + r * 0.4, y - r * 0.6, x - r * 0.4, y], 0xffe0f4);
      g.glow(x, y, 20, 0xff9ad8, 0.35);
      return;
    }
  }
  /** a heap of rubble, one storey to each step the acid can climb */
  function heap(x: number, y: number, n: number, up: number, under: boolean, soon: boolean) {
    if (up <= 0.02) return;
    const w = HEAP - 1, flash = soon && Math.sin(clock * 16) > 0;
    g.rectBlend(x - w - 1, y - 11, w * 2 + 4, 25, 0x141026, 0.4 * up);
    for (let i = 0; i < n; i++) {
      const s = w - i * 1.6, Y = R(y + 6 - (i * 5 + 5) * up), c = [0x6a7090, 0x808aa8, 0x98a4bc, 0xb8c4d0][i], j = (hash2(x, i) - 0.5) * 3;
      g.rect(R(x - s + j), Y, R(s * 2), 14, mix(c, INK, 0.4)); g.rect(R(x - s + j) + 1, Y, R(s * 2) - 2, 9, under ? mix(c, 0x6ab02c, 0.55) : c); g.rect(R(x - s + j) + 1, Y, R(s * 2) - 2, 1, under ? 0xc8f07a : 0xe0e8f0);
      for (let q = 0; q < 2; q++) g.rect(R(x - s + j + 3 + hash2(i + q * 5, y) * (s * 2 - 8)), Y + 3 + q * 2, 3, 2, mix(c, INK, 0.3));
    }
    const top = R(y + 6 - n * 5 * up);
    if (flash) g.rectBlend(x - w, top, w * 2, 9, RED, 0.6);
    // its height in strokes
    for (let i = 0; i < n; i++) g.rect(x - n * 3 + i * 6 + 1, top + 3, 4, 3, under ? 0x3c6a1c : soon ? 0xffe0e0 : 0x2a2450);
  }
}
