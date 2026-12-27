// How the games of sieges.ts look: iron pipes and what runs in them, braziers, vats, hot plates, the great crossbow;
// the three weapons, the wheel, the wrestlers, the floor of two colours, the file of orcs. Red hurts, green is where to be.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { block, ears, edge, palm, type Rig } from './figures';
import { GOLD, GREEN, RED } from './graces';
import { bar, corners } from './gracesArt';
import {
  ALLOY, BALLISTA, FC, FIRES, FIRE_R, FLIP, FR, FT, HURL, LEAD, METALS, MIXES, PAD, PF, PIPES, PLATE, PR, PT, RAMS, RELOAD, SLAG, SLAG_R, SR, STAMP, STUCK, SUMO, TAIL, TRACE, TRIAD, VAT, WHEEL,
  answer, clear, crewOf, fileOf, fireAt, firesIn, linkAt, metalIn, orderOf, padAt, pipeAt, pipeCols, plateAt, ramAt, ramAngle, shown, sidesOf, slagAt, tileAt, trio, turnOf, vatAt, vatsIn, wayOf, worksOf, wrestlers, yields,
} from './sieges';
import type { Zone } from './zones';

const R = Math.round, Q = Math.PI / 2, WOOD = 0x8a5230, WOODL = 0xc88a50, IRON = 0x7c879e, STEEL = 0xd4dcec, DARK = 0x3e465c, HOT = 0xff9a3a, BRIGHT = 0xfff0a0;
const shade = (g: Gfx, x: number, y: number, w: number, a = 0.42) => g.ellipse(x, y, w, w * 0.38, 0x1c0e10, a, true);
/** kept by the clock of this screen: turns by quarters the short way round, or slides to where it should be */
const kept = new WeakMap<Zone, { clock: number; v: number[] }>();
function eased(z: Zone, clock: number, n: number, want: (i: number) => number, speed: number, round = 0) {
  let s = kept.get(z);
  if (!s) kept.set(z, (s = { clock, v: Array.from({ length: n }, (_, i) => want(i)) }));
  const dt = clamp(clock - s.clock, 0, 0.1);
  s.clock = clock;
  for (let i = 0; i < n; i++) { let d = want(i) - s.v[i]; if (round) d = ((((d + round / 2) % round) + round) % round) - round / 2; s.v[i] += clamp(d, -speed * dt, speed * dt); }
  return s.v;
}
/** a small orc of the rank and file */
function orc(g: Gfx, x: number, y: number, time: number, i: number, a: number, o: { run?: number; arms?: number; helm?: number; sash?: number; lean?: number; low?: number; out?: number; s?: number } = {}) {
  const run = o.run ?? 0, z = o.s ?? 1, hop = run ? Math.abs(Math.sin(time * 9 + i * 1.7)) * 2.6 * run : 0, s = Math.cos(a) >= 0 ? 1 : -1, lean = (o.lean ?? 0) + (run ? Math.cos(a) * 0.16 * run + Math.sin(time * 9 + i * 1.7) * 0.07 : 0), q = (n: number) => n, W = 7.6 * z, H = 7.8 * z * (1 - (o.low ?? 0));
  const X = new Xf(g, x, y - hop + (7.8 * z - H), lean + (o.out ?? 0)), c = [0x9cc4a4, 0x8cb898, 0xa8ccac][i % 3], m = { sqv: Math.sin(time * 18 + i) * run * 3, walk: 0 } as Rig;
  if (!o.out) shade(g, x, y + 8 * z, 9 * z);
  ears(4 * z, mix(c, 0x3a5a50, 0.2))(X, W, H, q, m);
  block(X, W + 1, H + 1, c, 0x547c70);
  X.q(-W, H * 0.24, W * 2, H * 0.7, o.sash ?? 0xc8443c); X.q(-W, H * 0.24, W * 2, 1.4, mix(o.sash ?? 0xc8443c, 0xffffff, 0.4)); X.q(-1.6, H * 0.24, 3.2, H * 0.76, GOLD);
  if (o.helm) { X.poly2([-W - 1, -H * 0.4, -W - 1, -H * 0.9, -W + 3, -H - 4, W - 3, -H - 4, W + 1, -H * 0.9, W + 1, -H * 0.4], edge(o.helm)); X.poly2([-W, -H * 0.46, -W, -H * 0.86, -W + 3.4, -H - 3, W - 3.4, -H - 3, W, -H * 0.86, W, -H * 0.46], o.helm); X.q(-W + 3.4, -H - 3, W * 2 - 6.8, 1.4, mix(o.helm, 0xffffff, 0.5)); }
  else { X.poly2([-2, -H - 1, 2, -H - 1, -s * 3 + 1, -H - 7, -s * 4 - 1, -H - 5], 0x4a3440); X.q(-2.4, -H - 2, 4.8, 2, GOLD); }
  const w = o.arms ?? 0;
  for (const v of [-1, 1]) { const f = run && !w ? Math.sin(time * 9 + i * 1.7 + v * 1.5) * 3 : 0, [hx, hy] = X.pt(v * (W + 2.4 + w * 3), 2 - w * 5 + f); palm(new Xf(g, hx, hy, lean), 2.5 * z, 0xb8dcbc); }
}
const wheelOf = (g: Gfx, x: number, y: number, r: number, a: number) => { g.disc(x, y, r + 1, edge(WOOD)); g.disc(x, y, r, WOOD); g.disc(x, y, r - 1.6, WOODL); const X = new Xf(g, x, y, a); X.q(-r + 1, -0.7, r * 2 - 2, 1.4, WOOD); X.q(-0.7, -r + 1, 1.4, r * 2 - 2, WOOD); g.disc(x, y, 1.4, STEEL); };
/** a sword, an axe, a spear, lying the way of the Xf */
function arm(X: Xf, i: number, z: number, k = 1) {
  const q = (u: number, v: number, w: number, h: number, c: number) => X.q(u * z, v * z, w * z, h * z, c, k), p = (P: number[], c: number) => X.poly2(P.map((n) => n * z), c, k);
  if (i === 0) { q(-11, -1.6, 7, 3.2, edge(0x3a58c8)); q(-10.4, -1, 6, 2, 0x5a7ae8); q(-5, -5, 3, 10, edge(GOLD)); q(-4.4, -4.4, 1.8, 8.8, GOLD); p([-2, -2.8, 9, -2.8, 13, 0, 9, 2.8, -2, 2.8], edge(0xe8f0ff)); p([-2, -2, 9, -2, 12, 0, -2, 0], 0xffffff); p([-2, 0, 12, 0, 9, 2, -2, 2], 0xa8bce4); }
  else if (i === 1) { q(-12, -1.5, 23, 3, edge(WOODL)); q(-11.4, -0.8, 22, 1.6, WOODL); p([3, -1, 1, -8, 6, -11, 12, -7, 9.4, -1], edge(0xa8b2c6)); p([4, -1, 2.4, -7.4, 6, -9.6, 10.6, -6.6, 8.6, -1], 0xa8b2c6); p([2.4, -7, 6, -9.4, 10.6, -6.4, 10, -5, 6, -7.4, 2.8, -5.4], 0xffffff); q(3, -2, 6, 4, DARK); }
  else { q(-14, -1.3, 22, 2.6, edge(WOODL)); q(-13.4, -0.7, 21, 1.4, WOODL); q(3, -2.6, 3, 5.2, RED); p([6, -3.4, 14, 0, 6, 3.4], edge(STEEL)); p([6.6, -2.4, 12.6, 0, 6.6, 0], 0xffffff); p([6.6, 0, 12.6, 0, 6.6, 2.4], 0xa8b2c6); }
}
const heat = (k: number) => (k > 0.66 ? mix(HOT, BRIGHT, (k - 0.66) * 3) : k > 0.33 ? mix(0xd0402c, HOT, (k - 0.33) * 3) : mix(0x4a3440, 0xd0402c, k * 3));

export function drawSiege(g: Gfx, z: Zone, clock: number, top: boolean, px: number, py: number) {
  const t = z.t - z.w, k = clamp(z.t / (z.w || 0.01), 0, 1), blink = Math.sin(clock * 34) > 0, m = z.mem;
  if (z.k !== SLAG && (t > z.d + 0.35 || !m)) return;
  const gone = t > z.d ? clamp(1 - (t - z.d) / 0.35, 0, 1) : 1, left = (y: number, f: number, w = 60) => bar(g, z.x, y, w, f, f < 0.25 && blink ? 0xffffff : f < 0.25 ? RED : GREEN);
  const pop = (i: number, d = 0.04) => ease.outBack(clamp((z.t - i * d) / 0.22, 0, 1)) * gone;
  switch (z.k) {
    case PIPES: {
      const w = worksOf(z), C = pipeCols(z), N = C * PR, F = PF + N, bx = z.x - (C / 2) * PT, by = z.y - (PR / 2) * PT, run = t - LEAD[z.a];
      if (top) { if (t > 0 && run < 0) left(by - 14, -run / LEAD[z.a]); return; }
      const rot = eased(z, clock, N, (i) => m![PF + i], 14, 4);
      g.rect(R(bx) - 5, R(by) - 5, C * PT + 10, R((PR * PT + 10) * k), edge(DARK), 0.96 * gone); g.rect(R(bx) - 4, R(by) - 4, C * PT + 8, R((PR * PT + 8) * k), 0x4e5870, gone);
      // the furnace it comes from and the trough it should come to
      const sy = by + (w.from + 0.5) * PT, ey = by + (w.to + 0.5) * PT, X = new Xf(g, bx - 17, sy, 0), Y = new Xf(g, bx + C * PT + 17, ey, 0), hot = run > -0.7 ? 1 : 0.5 + 0.2 * Math.sin(clock * 6);
      X.q(-13, -15, 25, 30, edge(DARK)); X.q(-12, -14, 23, 28, IRON); X.q(-12, -14, 23, 4, STEEL); X.q(-8, -7, 15, 14, DARK); X.q(-7, -6, 13, 12, mix(0xd0402c, HOT, hot)); X.q(-7, 1, 13, 5, mix(HOT, BRIGHT, hot)); X.q(11, -5, 5, 10, DARK); X.glow(0, 0, 34, HOT, 0.3 + hot * 0.4);
      const won = m![0] === 1; Y.q(-12, -13, 25, 26, edge(won ? 0x2a9a60 : 0x4a80a8)); Y.q(-11, -12, 23, 24, won ? 0x48d088 : 0x6aa8d0); Y.q(-8, -9, 17, 18, won ? HOT : 0x2a5478); Y.q(-8, -9, 17, 3, won ? BRIGHT : 0x8ae0ff); if (!won) for (let i = 0; i < 3; i++) Y.q(-6 + ((i * 6 + clock * 5) % 15), -3 + i * 4, 4, 1, 0x8ae0ff);
      corners(g, bx + C * PT + 17, ey, 17 + Math.sin(clock * 6), GREEN, gone);
      for (let i = 0; i < N; i++) {
        const [x, y] = pipeAt(z, i), on = Math.abs(px - x) < PT / 2 && Math.abs(py - y) < PT / 2, full = m![F + i], next = m![3] === i && !full && !m![0], s = pop(i, 0.02), h = (PT / 2 - 1) * Math.min(1, s);
        g.rect(R(x - h), R(y - h), R(h * 2), R(h * 2), on && !full ? 0x9aa6c4 : (i + Math.floor(i / C)) & 1 ? 0x67738e : 0x5c6781); g.rect(R(x - h), R(y - h), R(h * 2), 2, on && !full ? 0xffffff : 0x8894b0);
        for (const u of [-1, 1]) for (const v of [-1, 1]) g.rect(R(x + u * (h - 3)) - 1, R(y + v * (h - 3)) - 1, 2, 2, 0x3e465c);
        if (s < 0.6) continue;
        const a = rot[i] * Q, arms = w.bend[i] ? [0, Q] : [0, Math.PI];
        for (const e of [[7, edge(0x8a5a30)], [6, 0xe0a050], [3.4, 0x2a2434]] as const) { for (const b of arms) new Xf(g, x, y, a + b).q(e[0] === 3.4 ? -3.4 : -e[0], -e[0], PT / 2 + e[0], e[0] * 2, e[1]); }
        for (const b of arms) { const V = new Xf(g, x, y, a + b); V.q(0, -5, PT / 2, 1.4, 0xffe0a0); V.q(PT / 2 - 5, -7, 4, 14, edge(0xb87838)); V.q(PT / 2 - 4, -6, 2.4, 12, 0xffd080); V.q(PT / 2 - 5, -3.4, 5, 6.8, 0x2a2434); }
        if (next && blink) g.rect(R(x - h), R(y - h), R(h * 2), R(h * 2), 0xff7a3a, 0.35);
        if (on && !full && !m![0]) corners(g, x, y, PT / 2 + 1, 0xffffff);
      }
      // the metal, followed from the furnace mouth
      let c = w.from * C, from = 2;
      if (run > -0.4) { const f = clamp((run + 0.4) / 0.4, 0, 1); g.rect(R(bx - 6), R(sy - 3), R(7 * f), 6, HOT); }
      for (let n = 0; n < m![2] && c >= 0; n++) {
        const [x, y] = pipeAt(z, c), S = sidesOf(w.bend[c], m![PF + c]), out = S[0] === from ? S[1] : S[0], u = clamp((t + 1 - m![F + c]) / z.v, 0, 1), A = new Xf(g, x, y, from * Q), B = new Xf(g, x, y, out * Q), H = PT / 2, f1 = clamp(u * 2, 0, 1), f2 = clamp(u * 2 - 1, 0, 1);
        A.q(H - H * f1, -3.4, H * f1 + (f2 > 0 ? 3 : 0), 6.8, HOT); if (f2 > 0) B.q(-3, -3.4, H * f2 + 3, 6.8, HOT);
        A.q(H - H * f1, -1.4, H * f1, 2.4, BRIGHT); if (f2 > 0) B.q(-1, -1.4, H * f2 + 1, 2.4, BRIGHT);
        g.glow(x, y, 24, HOT, 0.4);
        const cx = c % C, cy = Math.floor(c / C), nx = cx + (out === 0 ? 1 : out === 2 ? -1 : 0), ny = cy + (out === 1 ? 1 : out === 3 ? -1 : 0);
        c = nx < 0 || ny < 0 || nx >= C || ny >= PR ? -1 : ny * C + nx; from = (out + 2) % 4;
      }
      return;
    }
    case FIRES: {
      const N = firesIn(z), b = m![1] - 1;
      if (top) { if (t > 0 && m![0]) left(z.y + 88, 1 - t / z.d); return; }
      let nearest = -1, D = 34;
      for (let i = 0; i < N; i++) { const [x, y] = fireAt(z, i), d = Math.hypot(x - px, y - py); if (d < D) { D = d; nearest = i; } }
      const seen = nearest >= 0 ? trio(z, nearest) : [];
      for (let i = 0; i < N; i++) { const [x, y] = fireAt(z, i), [u, v] = fireAt(z, (i + 1) % N), q = nearest >= 0 && (i === nearest || (i + 1) % N === nearest); g.beam(x, y, u, v, 4, edge(DARK), k * gone); g.beam(x, y, u, v, 2, q ? BRIGHT : IRON, k * gone); }
      for (let i = 0; i < N; i++) {
        const [x, y] = fireAt(z, i), s = pop(i, 0.05), lit = (m![0] >> i) & 1, on = b === i, mark = seen.includes(i);
        if (s < 0.1) continue;
        g.ellipse(x, y + 2, (FIRE_R + 1) * s, (FIRE_R - 2) * s, edge(lit ? 0x8a3a30 : 0x3a6a58)); g.ellipse(x, y + 1, FIRE_R * s, (FIRE_R - 3) * s, lit ? 0xb85a40 : 0x4e9a78); g.ellipse(x, y + 1, (FIRE_R - 3.4) * s, (FIRE_R - 6) * s, on ? 0xffffff : lit ? 0x8a3e34 : 0x3a7a5e);
        if (mark) g.ring(x, y + 1, FIRE_R + 3, 1.6, i === nearest ? 0xffffff : BRIGHT, 0.9, 0.82);
        // the brazier stands behind its step
        const X = new Xf(g, x, y - 15, 0); X.q(-1.6, 2, 3.2, 10, edge(DARK)); X.poly2([-9 * s, -4, 9 * s, -4, 6 * s, 4, -6 * s, 4], edge(DARK)); X.poly2([-8 * s, -3, 8 * s, -3, 5.4 * s, 3, -5.4 * s, 3], IRON); X.q(-8 * s, -4, 16 * s, 2, STEEL);
        if (lit) { for (let j = 0; j < 5; j++) { const f = (1 - Math.abs(j - 2) * 0.28) * (12 + Math.sin(clock * 11 + i + j * 2) * 3); X.tri(-8 + j * 3.2, -3, -4.8 + j * 3.2, -3, -6.4 + j * 3.2 + Math.sin(clock * 8 + j + i) * 1.4, -3 - f, j & 1 ? HOT : 0xf0602c); } X.tri(-3, -3, 3, -3, Math.sin(clock * 9 + i), -10, BRIGHT); g.glow(x, y - 18, 32, HOT, 0.55); }
        else for (let j = 0; j < 2; j++) { const f = (clock * 0.7 + j / 2 + i * 0.3) % 1; X.disc(Math.sin(clock * 3 + i) * 2, -5 - f * 12, 1.4 + f * 1.8, 0xb8c0cc, 0.45 * (1 - f)); }
      }
      return;
    }
    case ALLOY: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), u = t < 0 ? 0 : t - r * z.v, [a, b, c] = MIXES[orderOf(z, r)], made = t > 0 && m![4] === 1, bad = t > 0 && m![4] === 2;
      if (top) {
        if (t < 0) return;
        const s = ease.outBack(clamp(u / 0.22, 0, 1)) * gone, y = z.y - 31, X = new Xf(g, z.x, y, 0);
        // the order hangs over the cauldron on a board
        X.q(-24 * s, -13 * s, 48 * s, 25 * s, edge(WOOD)); X.q(-23 * s, -12 * s, 46 * s, 23 * s, WOODL); X.q(-23 * s, -12 * s, 46 * s, 2, 0xf0c080);
        X.q(-21 * s, -9 * s, 42 * s, 18 * s, 0x3a2430); ingot(g, z.x, y, 13 * s, c);
        if (made) corners(g, z.x, y, 18, GREEN); else if (bad) corners(g, z.x, y, 18, RED);
        // the first time round he shows how
        if (r === 0 && !made && !bad) { const Y = y - 24; g.rect(R(z.x - 25), R(Y - 7), 50, 14, 0x1a1020, 0.7); ingot(g, z.x - 14, Y, 7, METALS[a]); ingot(g, z.x + 14, Y, 7, METALS[b]); g.rect(R(z.x) - 3, R(Y) - 1, 7, 2, 0xffffff); g.rect(R(z.x), R(Y) - 4, 2, 7, 0xffffff); }
        left(z.y + 84, 1 - u / z.v);
        return;
      }
      const s0 = pop(0);
      shade(g, z.x, z.y + 12, 24 * s0); g.disc(z.x, z.y + 1, 19 * s0, edge(DARK)); g.disc(z.x, z.y, 18 * s0, IRON); g.disc(z.x, z.y, 14.5 * s0, 0x2a2434);
      const got = [0, 1, 2, 3].filter((i) => m![1] & (1 << i)), full = made ? c : got.length ? METALS[got[0]] : 0;
      if (got.length && s0 > 0.9) { g.disc(z.x, z.y, 13, edge(full)); g.disc(z.x, z.y, 12, full); g.disc(z.x - 3, z.y - 4, 4, mix(full, 0xffffff, 0.6)); g.glow(z.x, z.y, 36, full, 0.5); }
      for (let i = 0; i < vatsIn(z); i++) {
        const [x, y] = vatAt(z, i), s = pop(i + 1, 0.06), kd = metalIn(z, i), M = METALS[kd], on = Math.hypot(x - px, y - py) < VAT, used = m![1] & (1 << kd);
        if (s < 0.1) continue;
        shade(g, x, y + 12, (VAT + 3) * s); g.disc(x, y + 1, (VAT + 1) * s, edge(WOOD)); g.disc(x, y, VAT * s, WOOD); g.ring(x, y, (VAT - 1.4) * s, 2, WOODL); g.disc(x, y, (VAT - 4) * s, edge(M)); g.disc(x, y, (VAT - 5) * s, M);
        for (let j = 0; j < 3; j++) { const f = (clock * 0.6 + j / 3 + i * 0.2) % 1, b2 = j * 2.1 + i; g.ring(x + Math.cos(b2) * 5, y + Math.sin(b2) * 5, f * 4, 1, mix(M, 0xffffff, 0.7), 0.8 * (1 - f)); }
        g.disc(x - 5 * s, y - 6 * s, 2.4, 0xffffff, 0.8); g.glow(x, y, 32, M, 0.28);
        if (used) corners(g, x, y, VAT + 3, GREEN); else if (on) g.ring(x, y, VAT + 3, 1.6, 0xffffff, 0.9);
      }
      return;
    }
    case TRACE: {
      const W = wayOf(z);
      if (top) { if (t > 0 && m![3] < W.length) left(z.y + 74, 1 - t / z.d); return; }
      const C = 4, r = 3 + z.a, w = C * PLATE + 14, h = r * PLATE + 14, x0 = R(z.x - w / 2), y0 = R(z.y - h / 2);
      // the bed of coals
      g.rect(x0 - 2, y0 - 2, w + 4, R((h + 4) * k), edge(0x5a3a34), gone); g.rect(x0, y0, w, R(h * k), 0x5a2028, gone);
      if (k > 0.9) for (let i = 0; i < 90; i++) { const u = (i * 47) % (w - 4), v = (i * 71 + 13) % (h - 4), f = 0.5 + 0.5 * Math.sin(clock * (1.6 + (i % 5) * 0.4) + i); g.rect(x0 + u, y0 + v, 3 + (i % 3), 2 + (i & 1), mix(0x8a2a28, i % 4 ? 0xe8582c : HOT, f), gone); }
      W.forEach((c, n) => {
        const [x, y] = plateAt(z, c), s = Math.min(1, pop(n, 0.03)), trod = (m![1] >> c) & 1, here = m![0] === c + 1, start = !m![3] && n === 0, H = (PLATE / 2 - 1.5) * s;
        if (s < 0.1) return;
        const col = trod ? (here ? 0xff8a4a : 0xe04a30) : start ? 0x58c890 : 0x8a96b2;
        g.rect(R(x - H) - 1, R(y - H) - 1, R(H * 2) + 2, R(H * 2) + 3, edge(trod ? 0x7a2028 : DARK)); g.rect(R(x - H), R(y - H), R(H * 2), R(H * 2), col); g.rect(R(x - H), R(y - H), R(H * 2), 2, mix(col, 0xffffff, 0.5)); g.rect(R(x - H) + 4, R(y - H) + 4, R(H * 2) - 8, R(H * 2) - 8, mix(col, trod ? 0xffd060 : 0xffffff, trod ? 0.5 : 0.14));
        for (const u of [-1, 1]) for (const v of [-1, 1]) g.rect(R(x + u * (H - 3)) - 1, R(y + v * (H - 3)) - 1, 2, 2, trod ? 0x7a2028 : 0x4e5870);
        if (trod) g.glow(x, y, 22, HOT, here ? 0.25 : 0.5);
        if (start) { corners(g, x, y, PLATE / 2 + 1 + Math.sin(clock * 7), GREEN); const Y = y - 5 + Math.sin(clock * 6) * 2; g.tri(x - 6, Y, x + 6, Y, x, Y + 8, 0xffffff); g.rect(R(x) - 2, R(Y) - 6, 4, 7, 0xffffff); }
      });
      return;
    }
    case BALLISTA: {
      const a = Math.atan2(z.y - py, z.x - px), near = Math.hypot(px - z.x, py - z.y) < 200, wound = t > m![2] || t < 0, f = wound ? 1 : clamp(1 - (m![2] - t) / RELOAD, 0, 1);
      if (!top) {
        g.ring(z.x, z.y, 20 * k, 2, 0xffe0a0, 0.6 * gone, 0.9);
        if (near && t > -0.4) for (let i = 2; i < 15; i++) { const d = i * 10 + ((clock * 30) % 10); g.rect(R(z.x + Math.cos(a) * d) - 1, R(z.y + Math.sin(a) * d) - 1, 3, 3, wound ? GREEN : 0xb8c0cc, 0.85 * (1 - i / 17) * gone); }
        // where the next one comes from
        for (let i = 0; i < z.n; i++) { const u = t - i * z.v; if (m![RAMS + i] || u > 0.7 || u < -0.9) continue; const b = ramAngle(z, i), x = z.x + Math.cos(b) * 116, y = z.y + Math.sin(b) * 104, X = new Xf(g, x, y, b + Math.PI); for (let j = 0; j < 2; j++) X.poly2([-7 + j * 7, -7, -3 + j * 7, -7, 3 + j * 7, 0, -3 + j * 7, 7, -7 + j * 7, 7, -1 + j * 7, 0], blink ? 0xffffff : RED, 0.9); }
        for (let i = 0; i < z.n; i++) {
          const o = !m![RAMS + i] && t < z.d && ramAt(z, i, t);
          if (!o || o[3] >= 1) continue;
          ram(g, o[0], o[1], o[2] + Math.PI, clock, i);
          if (o[3] > 0.7) g.ring(o[0], o[1], 16 + Math.sin(clock * 20) * 1.5, 1.6, blink ? 0xffffff : RED, 0.9);
        }
        return;
      }
      const s = pop(0), X = new Xf(g, z.x, z.y, near ? a : 0), pull = f * 8;
      shade(g, z.x, z.y + 9, 17 * s); g.disc(z.x, z.y + 2, 12 * s, edge(WOOD)); g.disc(z.x, z.y + 1, 11 * s, WOOD); g.ring(z.x, z.y + 1, 9 * s, 2, WOODL);
      X.q(-17 * s, -4, 33 * s, 8, edge(WOOD)); X.q(-16 * s, -3, 31 * s, 6, WOODL); X.q(-16 * s, -3, 31 * s, 1.6, 0xf0c080); X.q(-6, -3, 3, 6, IRON); X.q(6, -3, 3, 6, IRON);
      for (const o of [-1, 1]) { X.poly2([10, 0, 15, 0, 11 - pull * 0.2, o * 12, 5 - pull * 0.5, o * 20, 2 - pull * 0.5, o * 18, 7, o * 9], edge(DARK)); X.poly2([11, 0, 14, 0, 10 - pull * 0.2, o * 11, 5 - pull * 0.5, o * 18, 3.4 - pull * 0.5, o * 17, 8, o * 9], IRON); X.line2(4 - pull * 0.5, o * 17.4, 3 - pull * 1.5, 0, 0xfff4d8); }
      if (wound) { X.q(-8, -1.4, 26, 2.8, edge(STEEL)); X.q(-8, -0.7, 26, 1.4, STEEL); X.tri(17, -4, 25, 0, 17, 4, GOLD); }
      for (let q = RAMS + z.n; q < m!.length; q += 4) if (!m![q + 3]) { const B = new Xf(g, m![q], m![q + 1], m![q + 2]); B.q(-34, -1.4, 26, 2.8, 0xffe0a0, 0.4); B.q(-12, -1.6, 20, 3.2, edge(STEEL)); B.q(-12, -0.8, 20, 1.6, 0xffffff); B.tri(7, -4.4, 16, 0, 7, 4.4, GOLD); for (const o of [-1, 1]) B.tri(-14, o * 4, -8, 0, -13, 0, RED); }
      return;
    }
    case TRIAD: {
      const r = clamp(Math.floor(t / z.v), 0, z.n - 1), u = t < 0 ? 0 : t - r * z.v, after = t > 0 && m![2] > 0 && t - (m![2] * z.v - 0.08) < 0.4, w = after ? answer(z, m![2] - 1) : -1, yes = t >= 0 && yields(z, r);
      if (top) {
        if (t < 0 || t > z.d) return;
        const s = ease.outBack(clamp(u / 0.2, 0, 1)), hit = clamp((u - z.v + 0.25) / 0.2, 0, 1), i = shown(z, r), c = yes ? 0x6ab8ff : 0xff6a5a, X = new Xf(g, z.x, z.y, -0.8 + hit * 1.1);
        g.disc(z.x, z.y + 1, 25 * s, edge(yes ? 0x2a5088 : 0x8a2c34)); g.disc(z.x, z.y, 24 * s, yes ? 0x3a70b8 : 0xb83c40); g.ring(z.x, z.y, 22 * s, 2, c); g.disc(z.x, z.y, 18 * s, yes ? 0x2a5088 : 0x8a2c34);
        arm(X, i, 1.32 * s);
        // how it stands with him: up to win, down to give way
        const y = z.y - 36 + Math.sin(clock * 7) * 1.5, d = yes ? 1 : -1, e = yes ? 0x8ad4ff : GREEN; g.poly([z.x - 9, y - d * 2, z.x + 9, y - d * 2, z.x, y + d * 8], edge(e)); g.poly([z.x - 7, y - d * 1.4, z.x + 7, y - d * 1.4, z.x, y + d * 6.4], e); g.rect(R(z.x) - 3, R(y - d * 5) - 3, 6, 6, e);
        left(z.y + 84, 1 - u / z.v);
        return;
      }
      for (let i = 0; i < 3; i++) {
        // an arrow from each to the one it beats
        const [x, y] = padAt(z, i), [X1, Y1] = padAt(z, (i + 1) % 3), a = Math.atan2(Y1 - y, X1 - x), L = Math.hypot(X1 - x, Y1 - y), X = new Xf(g, x, y, a), o = -15;
        X.q(24, o - 2, (L - 54) * k, 5, edge(0x8a5a30), gone); X.q(25, o - 1, (L - 56) * k, 3, GOLD, gone); if (k > 0.9) { X.tri(L - 32, o - 7.6, L - 19, o + 0.5, L - 32, o + 8.6, edge(0x8a5a30), gone); X.tri(L - 31, o - 5.6, L - 21, o + 0.5, L - 31, o + 6.6, GOLD, gone); }
      }
      for (let i = 0; i < 3; i++) {
        const [x, y] = padAt(z, i), s = pop(i, 0.08), on = Math.hypot(x - px, y - py) < PAD + 1, c = after ? (i === w ? 0x48d088 : 0xd84a48) : on ? 0xf0d8a8 : 0xb08a60;
        shade(g, x, y + 10, (PAD + 4) * s, 0.36); g.disc(x, y + 2, (PAD + 2) * s, edge(WOOD)); g.disc(x, y, (PAD + 1) * s, c); g.ring(x, y, PAD * s, 2, mix(c, 0xffffff, 0.45)); g.disc(x, y, (PAD - 4) * s, mix(c, 0x3a2430, 0.55));
        arm(new Xf(g, x, y, -0.8), i, 1.05 * s);
        if (on && !after) corners(g, x, y, PAD + 4, 0xffffff);
      }
      return;
    }
    case HURL: {
      const near = Math.hypot(px - z.x, py - z.y), a = Math.atan2(py - z.y, px - z.x), T = Math.min(t, z.d), rot = turnOf(z, Math.max(T, -z.w)), sh = t < m![7] ? Math.sin(t * 90) * 1.6 : 0, x = z.x + sh, y = z.y, s = pop(0), W = WHEEL * s;
      if (!top) {
        shade(g, z.x, z.y + W * 0.86, W * 1.05, 0.45);
        if (t > 0 && t < z.d && near > WHEEL + 4 && near < 230) { const ok = clear(z, m!, px, py, t), c = t > m![2] ? (ok ? GREEN : RED) : 0xb8c0cc, n = Math.floor((near - WHEEL) / 8); for (let i = 1; i < n; i++) { const d = WHEEL + i * 8; g.rect(R(z.x + Math.cos(a) * d) - 1, R(z.y + Math.sin(a) * d) - 1, 3, 3, c, 0.85); } g.disc(z.x + Math.cos(a) * (WHEEL + 4), z.y + Math.sin(a) * (WHEEL + 4), 4, c); }
        return;
      }
      for (let i = STUCK; i < m!.length; i++) { const b = m![i] + rot, X = new Xf(g, x + Math.cos(b) * (W + 9), y + Math.sin(b) * (W + 9), b + Math.PI); arm(X, 1, 1.05); }
      g.disc(x, y + 2, W + 1, edge(WOOD)); g.disc(x, y, W, WOOD); g.disc(x, y, W - 3, 0xe0b078); g.ring(x, y, W * 0.72, 3, 0xc04438); g.ring(x, y, W * 0.4, 3, 0xc04438); g.disc(x, y, W * 0.17, 0xc04438);
      // knots and two planks tell that it turns
      for (let i = 0; i < 3; i++) { const X = new Xf(g, x, y, rot + (i * TAU) / 3); X.q(W * 0.2, -0.6, W * 0.7, 1.2, 0xa87848); X.disc(W * 0.56, 5, 1.6, 0xa87848); }
      const go = m![6];
      if (go && t < go) { const f = clamp((t - m![5]) / (go - m![5]), 0, 1), b = Math.atan2(m![4] - z.y, m![3] - z.x), D = Math.hypot(m![4] - z.y, m![3] - z.x), d = D + (WHEEL + 9 - D) * f; for (let j = 2; j >= 0; j--) arm(new Xf(g, z.x + Math.cos(b) * (d + j * 7), z.y + Math.sin(b) * (d + j * 7), b + Math.PI + (1 - f) * 12 - j * 0.5), 1, 1.05, j ? 0.3 : 1); }
      if (t > 0 && t < z.d) { for (let i = 0; i < z.n; i++) { const u = z.x + (i - (z.n - 1) / 2) * 11, v = z.y + 60; if (i < m![0]) { g.rect(R(u) - 3, v - 3, 7, 7, edge(GREEN)); g.rect(R(u) - 2, v - 2, 5, 5, GREEN); } else arm(new Xf(g, u, v, -Q), 1, 0.55); } left(z.y + 72, 1 - t / z.d); }
      return;
    }
    case SUMO: {
      const L = wrestlers(z) ?? [];
      if (!top) {
        const r = SR * ease.outCubic(k);
        g.ellipse(z.x, z.y + 2, r + 7, (r + 7) * 0.86, edge(0x9a6a3c), gone); g.ellipse(z.x, z.y, r + 6, (r + 6) * 0.86, 0x9a6a3c, gone); g.ellipse(z.x, z.y, r, r * 0.86, 0xc89a62, gone); g.ellipse(z.x, z.y, r - 5, (r - 5) * 0.86, 0xbc8c56, gone);
        if (k > 0.95) { for (const o of [-1, 1]) { g.rect(R(z.x + o * 13) - 2, R(z.y) - 9, 4, 18, 0xf4e4c4, gone); } for (let i = 0; i < 40; i++) { const a = (i * TAU) / 40, X = new Xf(g, z.x + Math.cos(a) * (SR + 3), z.y + Math.sin(a) * (SR + 3) * 0.86, Math.atan2(Math.cos(a) * 0.86, -Math.sin(a))); X.q(-6.6, -3.4, 12, 6.8, edge(0xe0c078), gone); X.q(-5.6, -2.4, 10, 4.8, i & 1 ? 0xf0d898 : 0xe0c078, gone); X.q(-3, -2.4, 1.4, 4.8, 0xb88a48, gone); } }
        for (const o of L) if (o.s === 1) { const f = clamp(o.t / STAMP, 0, 1), X = new Xf(g, o.x, o.y, o.a), c = f > 0.7 && blink ? 0xffffff : RED; g.quad(o.x, o.y, o.a, 0, -9, 96, 18, 0xff3040, 0.14 + f * 0.2, 1, true); for (const v of [-9, 9]) X.line2(6, v, 96, v, c); }
        for (const o of L) if (o.s < 4) shade(g, o.x, o.y + 10, 11);
        return;
      }
      for (const o of [...L].sort((a, b) => a.y - b.y)) {
        if (o.s === 4) { const f = o.t / 0.6; if (f < 1) orc(g, o.x + o.vx * 0.12 * f, o.y + o.vy * 0.12 * f - Math.sin(f * Math.PI) * 14, clock, o.i, o.a, { out: f * 9, s: 1.25 * (1 - f * 0.7), sash: 0x4a6ac8 }); continue; }
        const f = clamp(o.t / STAMP, 0, 1), stamp = o.s === 1 ? Math.max(0, Math.sin(f * TAU * 1.5)) : 0;
        orc(g, o.x, o.y - stamp * 3, clock, o.i, o.a, { s: 1.25, sash: 0x4a6ac8, run: o.s === 0 ? 0.7 : 0, arms: o.s === 2 ? 1 : o.s === 1 ? 0.7 * f : 0.3, lean: o.s === 2 ? Math.cos(o.a) * 0.4 : o.s === 1 ? Math.sin(f * TAU * 1.5) * 0.22 : o.s === 3 ? Math.sin(clock * 5) * 0.12 : 0, low: o.s === 1 ? 0.14 : o.s === 3 ? 0.16 : 0 });
        if (o.s === 3) for (let j = 0; j < 2; j++) { const w = (clock * 1.4 + j / 2) % 1; g.rect(R(o.x + (j ? 9 : -10)), R(o.y - 10 - w * 8), 2, 3, 0x8ad8ff, 1 - w); }
      }
      if (t > 0 && t < z.d && m![0] < z.n) { for (let i = 0; i < z.n; i++) { const u = R(z.x + (i - (z.n - 1) / 2) * 11); g.rect(u - 4, R(z.y) + 77, 8, 8, edge(i < m![0] ? GREEN : 0x4a6ac8)); g.rect(u - 3, R(z.y) + 78, 6, 6, i < m![0] ? GREEN : 0x6a8ae8); } left(z.y + 90, 1 - t / z.d); }
      return;
    }
    case FLIP: {
      const N = FC * FR, red = m!.slice(2).reduce((s, v) => s + v, 0), X0 = R(z.x - (FC * FT) / 2), Y0 = R(z.y - (FR * FT) / 2), W = FC * FT;
      if (top) {
        for (const o of [...(crewOf(z) ?? [])].sort((a, b) => a.y - b.y)) {
          const s = t > z.d ? gone : Math.min(1, pop(3, 0.1)), dizzy = o.stun > 0;
          orc(g, o.x, o.y - 3, clock, R(o.x) & 1, o.a, { s: 0.98 * s, run: dizzy || t < 0 ? 0 : 1, sash: 0xd23a3e, helm: 0xd8504a, lean: dizzy ? Math.sin(clock * 9) * 0.2 : 0 });
          if (dizzy) for (let i = 0; i < 3; i++) { const a = clock * 6 + (i * TAU) / 3; g.rect(R(o.x + Math.cos(a) * 9) - 1, R(o.y - 18 + Math.sin(a) * 3) - 1, 3, 3, GOLD); }
        }
        if (t > z.d) return;
        const f = red / N, Y = Y0 - 17; g.rect(X0 - 1, Y - 1, W + 2, 8, edge(DARK)); g.rect(X0, Y, W, 6, 0xe04a48); g.rect(X0, Y, R(W * (1 - f)), 6, GREEN); g.rect(X0, Y, W, 1, 0xffffff, 0.4); g.rect(R(z.x) - 1, Y - 3, 3, 12, 0xffffff);
        if (t > 0 && !m![0]) left(Y0 + FR * FT + 10, 1 - t / (z.d - 0.75));
        return;
      }
      const o = eased(z, clock, N, (i) => m![2 + i], 6);
      g.rect(X0 - 5, Y0 - 5, W + 10, R((FR * FT + 11) * k), edge(WOOD), gone); g.rect(X0 - 4, Y0 - 4, W + 8, R((FR * FT + 8) * k), WOOD, gone); g.rect(X0 - 4, Y0 - 4, W + 8, 2, WOODL, gone);
      for (let i = 0; i < N; i++) {
        const [x, y] = tileAt(z, i), s = Math.min(1, pop(i, 0.012)), f = o[i], c = f > 0.5 ? 0xd84a48 : 0x3fb87c, H = (FT / 2 - 1) * s, h = H * Math.max(0.08, Math.abs(Math.cos(f * Math.PI))), up = Math.sin(f * Math.PI) * 5;
        g.rect(R(x - H), R(y - H), R(H * 2), R(H * 2), 0x4a2c28);
        g.rect(R(x - H), R(y - h - up), R(H * 2), R(h * 2), edge(c)); g.rect(R(x - H) + 1, R(y - h - up) + 1, R(H * 2) - 2, Math.max(1, R(h * 2) - 2), c); g.rect(R(x - H) + 1, R(y - h - up) + 1, R(H * 2) - 2, 2, mix(c, 0xffffff, 0.45));
        // a mark besides the colour: the horde's cross, a ring for one's own
        if (h > 9) { if (f > 0.5) { const X = new Xf(g, x, y, 0.785); X.q(-6, -1.4, 12, 2.8, 0xff9a8a); X.q(-1.4, -6, 2.8, 12, 0xff9a8a); } else g.ring(x, y, 5, 2.4, 0xa0ffd0); }
      }
      return;
    }
    case TAIL: {
      const f = fileOf(z);
      if (!f) return;
      if (!top) { g.ring(z.x, z.y, 118 * k, 1.4, 0xffc070, 0.35 * gone, 0.88); for (let i = 0; i < f.n; i++) shade(g, linkAt(f, i)[0], linkAt(f, i)[1] + 9, 10); return; }
      const over = t > z.d, a = over ? gone : Math.min(1, k * 1.6);
      for (const q of f.lost) { const u = q.t / 0.6; if (u < 1) orc(g, q.x + Math.cos(q.a) * 40 * u, q.y + Math.sin(q.a) * 40 * u - Math.sin(u * Math.PI) * 16, clock, 1, q.a, { out: u * 8, s: 1.1 * (1 - u * 0.7) }); }
      if (a < 0.2 || (over && f.n < 2)) return;
      const P = Array.from({ length: f.n }, (_, i) => linkAt(f, i));
      for (let i = f.n - 1; i > 0; i--) { g.beam(P[i][0], P[i][1] + 1, P[i - 1][0], P[i - 1][1] + 1, 4, edge(WOOD)); g.beam(P[i][0], P[i][1] + 1, P[i - 1][0], P[i - 1][1] + 1, 2, WOODL); }
      for (const i of [...P.keys()].sort((u, v) => P[u][1] - P[v][1])) {
        const [x, y] = P[i], [u, v] = P[Math.max(0, i - 1)], b = i ? Math.atan2(v - y, u - x) : f.a, last = i === f.n - 1 && f.n > 1;
        orc(g, x, y, clock, i, b, { run: t > 0 && !over ? 0.8 : 0, s: (i ? 1.02 : 1.3) * a, helm: i ? undefined : 0xd23a3e, sash: last ? 0x3fb87c : 0xc8443c });
        if (!i) { const X = new Xf(g, x, y - 13, 0); for (const o of [-1, 1]) { X.poly2([o * 6, 0, o * 10, -1, o * 14, -9, o * 9, -5], edge(0xfff0d0)); X.poly2([o * 7, -1, o * 10, -2, o * 13, -7.6, o * 9.6, -4.4], 0xfff0d0); } }
        if (last && t > -0.3 && f.safe <= 0) { corners(g, x, y - 1, 13 + Math.sin(clock * 9), GREEN); const Y = y - 22 + Math.sin(clock * 7) * 1.5; g.tri(x - 5, Y - 5, x + 5, Y - 5, x, Y + 2, GREEN); }
      }
      if (t > 0 && f.n > 1 && !over) left(z.y + 112, 1 - t / z.d);
      return;
    }
    case SLAG: {
      for (let i = 0; i < z.n; i++) {
        const [x, y] = slagAt(z, i);
        if (t < 0) {
          if (!top) { g.ellipse(x, y, SLAG_R, SLAG_R * 0.82, 0xff3040, 0.12 + k * 0.2, true); g.ring(x, y, SLAG_R, 1.4, k > 0.7 && blink ? 0xffffff : 0xff5464, 0.9, 0.82); g.ring(x, y, SLAG_R * k, 1, 0xffffff, 0.5, 0.82); }
          // it comes down in one glowing lump
          else if (t > -0.45) { const f = 1 + t / 0.45, Y = y - (1 - f * f) * 78; for (let j = 3; j > 0; j--) g.disc(x, Y - j * 6, 5 - j, HOT, 0.6 - j * 0.12); g.disc(x, Y, 6, edge(0xe0602a)); g.disc(x, Y, 5, HOT); g.disc(x - 1, Y - 1, 2.6, BRIGHT); g.glow(x, Y, 26, HOT, 0.7); }
          continue;
        }
        if (top || t > z.d) continue;
        // it cools from the rim inwards, goes dark, and is gone
        const f = t / z.d, out = clamp((1 - f) / 0.2, 0, 1), grow = ease.outCubic(clamp(t / 0.12, 0, 1)), r = SLAG_R * (0.6 + 0.4 * grow) * (0.7 + 0.3 * out), c = heat(1 - f * 1.15);
        g.ellipse(x, y + 1, r + 1.6, (r + 1.6) * 0.8, 0x3a2430, out); g.ellipse(x, y, r, r * 0.78, heat(clamp(0.7 - f, 0, 1)), out); g.ellipse(x, y, r * 0.8 * (1 - f * 0.5), r * 0.6 * (1 - f * 0.5), c, out);
        if (f < 0.6) { g.ellipse(x - 2, y - 1, r * 0.44 * (1 - f), r * 0.3 * (1 - f), BRIGHT, out); g.glow(x, y, 32, HOT, 0.5 * (1 - f * 1.5)); for (let j = 0; j < 2; j++) { const u = (clock * 1.3 + j / 2 + i * 0.3) % 1; g.disc(x + Math.cos(j * 3 + i) * 7, y + Math.sin(j * 3) * 4, u * 3, BRIGHT, 1 - u); } }
      }
    }
  }
}
/** a cast bar */
function ingot(g: Gfx, x: number, y: number, s: number, c: number) {
  if (s < 1) return;
  g.poly([x - s, y + s * 0.5, x - s * 0.72, y - s * 0.5, x + s * 0.72, y - s * 0.5, x + s, y + s * 0.5], edge(c)); g.poly([x - s * 0.84, y + s * 0.36, x - s * 0.62, y - s * 0.36, x + s * 0.62, y - s * 0.36, x + s * 0.84, y + s * 0.36], c); g.rect(R(x - s * 0.56), R(y - s * 0.34), R(s * 1.12), Math.max(1, R(s * 0.18)), mix(c, 0xffffff, 0.6));
}
/** a ram on wheels, seen from above, its iron head towards the way it goes */
function ram(g: Gfx, x: number, y: number, a: number, clock: number, i: number) {
  const X = new Xf(g, x, y + Math.sin(clock * 16 + i) * 0.6, a), push = Math.sin(clock * 6 + i) * 1.6;
  shade(g, x, y + 8, 17);
  for (const u of [-10, 6]) for (const o of [-1, 1]) { const [wx, wy] = X.pt(u, o * 9.4); wheelOf(g, wx, wy, 3.6, clock * 5); }
  X.q(-15, -8, 24, 16, edge(WOOD)); X.q(-14, -7, 22, 14, 0xa8683e); for (let j = 0; j < 3; j++) X.q(-14 + j * 8, -7, 1.4, 14, WOOD); X.q(-14, -7, 22, 2, WOODL);
  X.q(-12 + push, -3, 28, 6, edge(WOODL)); X.q(-11 + push, -2, 26, 4, 0xe0a868); X.q(12 + push, -4.6, 6, 9.2, edge(DARK)); X.q(13 + push, -3.6, 4, 7.2, IRON); X.tri(18 + push, -4, 24 + push, 0, 18 + push, 4, edge(STEEL)); X.tri(18 + push, -2.6, 22 + push, 0, 18 + push, 2.6, STEEL);
  for (const o of [-1, 1]) { X.q(-9, o * 7 - 2, 9, 4, RED); X.q(-9, o * 7 - 2, 9, 1.2, 0xff9a8a); }
}
