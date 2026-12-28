// How a changed body looks (mutate.ts): limbs, tentacles, plates and lumps that grow out of the cube itself, in its own
// colour run through with the colour of what it is turning into. Flat like everything else; no faces, no dark outlines.
import { Xf, type Gfx } from '../engine/gfx';
import { TAU, clamp, ease, hash2, mix } from '../engine/math';
import { drawCube, handColor } from './art';
import type { SkinDef } from './data';
import { LASH_T, NOTICE, POOL_T, partsOf, type Mutation } from './mutate';
import type { Player } from './player';

type P2 = [number, number];
/** a living limb: thick at the root, thinner at the end, bent to one side; lit along its upper edge */
export function limb(g: Gfx, a: P2, b: P2, bend: number, w0: number, w1: number, c: number, n = 9, wave = 0, time = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, pts: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, q = Math.sin(u * Math.PI) * bend + Math.sin(u * 5 - time * 6) * wave * u;
    pts.push([a[0] + dx * u + nx * q, a[1] + dy * u + ny * q]);
  }
  const lo = mix(c, 0x2a1838, 0.42), hi = mix(c, 0xffffff, 0.32), w = (i: number) => w0 + (w1 - w0) * (i / n);
  for (let i = 0; i < n; i++) g.beam(...pts[i], ...pts[i + 1], w(i) + 1.6, lo);
  for (let i = 0; i < n; i++) g.beam(...pts[i], ...pts[i + 1], w(i), c);
  for (let i = 0; i < n; i++) if (w(i) > 2.2) g.line(pts[i][0], pts[i][1] - w(i) * 0.28, pts[i + 1][0], pts[i + 1][1] - w(i + 1) * 0.28, hi, 0.75);
  return pts;
}
const blob = (g: Gfx, x: number, y: number, r: number, c: number) => {
  g.disc(x, y, r + 0.8, mix(c, 0x2a1838, 0.42));
  g.disc(x, y, r, c);
  if (r > 2) g.disc(x - r * 0.28, y - r * 0.34, r * 0.45, mix(c, 0xffffff, 0.3));
};
/** the skin where it has turned */
const flesh = (skin: SkinDef, c: number) => mix(mix(handColor(skin), 0xffffff, 0.12), c, 0.76);

/** what lies on the ground: under everybody's feet */
export function drawPools(g: Gfx, m: Mutation, time: number) {
  for (const q of m.pools) {
    const k = Math.min(1, q.t / 0.18) * clamp((POOL_T - q.t) / 0.7, 0, 1), R = q.r * (0.5 + 0.5 * k);
    g.ellipse(q.x, q.y, R, R * 0.62, 0x4a8a1e, 0.62 * k, true);
    g.ellipse(q.x - 1, q.y - 1, R * 0.72, R * 0.4, 0xa8e83a, 0.7 * k, true);
    const b = (time * 1.4 + hash2(q.x | 0, q.y | 0)) % 1;
    g.disc(q.x + Math.sin(q.x) * R * 0.5, q.y - b * 3, 1.6 * (1 - b), 0xe8ff9a, 0.9 * k, true);
  }
}

/** the way one really goes while the nerves are crossed */
function chevrons(g: Gfx, p: Player, c: number, k: number, time: number) {
  const v = Math.hypot(p.vx, p.vy);
  if (v < 16) return;
  const a = Math.atan2(p.vy, p.vx);
  for (let i = 0; i < 3; i++) {
    const u = (time * 2.2 + i / 3) % 1, d = 15 + u * 17, x = p.x + Math.cos(a) * d, y = p.y + 5 + Math.sin(a) * d * 0.9, f = Math.sin(u * Math.PI) * k;
    for (const s of [-1, 1]) g.beam(x, y, x - Math.cos(a + s * 0.75) * 6, y - Math.sin(a + s * 0.75) * 6, 2, c, f);
  }
}

/** behind the body */
export function drawMutBack(g: Gfx, m: Mutation, p: Player, bx: number, by: number, rot: number, time: number) {
  const q = m.gene ?? m.last;
  if (!q) return;
  const k = ease.outBack(m.k), H = (p.size * m.size) / 2, c = flesh(p.skin, q.c), face = p.sword.faceK >= 0 ? 1 : -1, X = new Xf(g, bx, by, rot, 1);
  g.glow(bx, by, H * 3, q.c, 0.22 * m.k);
  for (const id of partsOf(q)) switch (id) {
    case 'lash':
      for (let i = 0; i < 3; i++) {
        const root = X.pt(-face * H * 0.7, -H * 0.5 + i * H * 0.5), a = (face > 0 ? Math.PI : 0) + face * (0.75 - i * 0.6) + Math.sin(time * 2.3 + i * 2) * 0.28, L = (21 - i * 2) * k;
        limb(g, root, [root[0] + Math.cos(a) * L, root[1] + Math.sin(a) * L], Math.sin(time * 3 + i * 1.7) * 5, 3.6, 1, c, 9, 2.2, time + i);
      }
      break;
    case 'giant':
      for (const s of [-1, 1]) { blob(g, ...X.pt(s * H * 0.86, -H * 0.62 + Math.sin(time * 4 + s) * 0.5), 6.4 * k, c); blob(g, ...X.pt(s * H * 0.4, -H * 1.02 + Math.sin(time * 4 + s * 2) * 0.4), 4.2 * k, mix(c, 0xffffff, 0.12)); }
      break;
    case 'lump': {
      const w = clamp(-p.vx * 0.02, -3, 3), y = clamp(-p.vy * 0.02, -2, 2), s = 1 + Math.sin(time * 3) * 0.05;
      blob(g, ...X.pt(-face * H * 0.75 + w, -H * 0.75 + y), 6.6 * k * s, c);
      blob(g, ...X.pt(-face * H * 1.5 + w * 1.3, -H * 0.1 + y), 4 * k * s, mix(c, 0x3a2040, 0.12));
      break;
    }
    case 'spring': {
      // coiled legs: they stretch as it goes up and fold as it comes down
      const up = p.lift, L = 8 + Math.min(9, up * 0.6), n = 4;
      for (const s of [-1, 1]) {
        const x0 = bx + s * H * 0.55, y0 = by + H - 1;
        for (let i = 0; i < n; i++) g.beam(x0 + (i & 1 ? 2 : -2), y0 + (i / n) * L * k, x0 + (i & 1 ? -2 : 2), y0 + ((i + 1) / n) * L * k, 1.7, i & 1 ? c : mix(c, 0x2a1838, 0.25));
        g.quad(x0, y0 + L * k, 0, -2.6, -0.4, 5.2, 1.8, c);
      }
      break;
    }
    case 'magnet':
      for (let i = 0; i < 3; i++) { const u = 1 - ((time * 0.9 + i / 3) % 1); g.ring(p.x, by, 10 + u * 26, 1.4, q.c, 0.55 * Math.sin(u * Math.PI) * m.k); }
      break;
    case 'reverse':
      chevrons(g, p, q.c, m.k, time);
      drawGhost(g, p, bx - p.vx * 0.05 + Math.sin(time * 9) * 1.5, by - p.vy * 0.05, -rot, H, q.c, 0.34 * m.k);
      break;
    case 'jelly':
      drawGhost(g, p, bx + Math.sin(time * 6) * 0.8, by + 1, rot, H + 2.4 + Math.sin(time * 7) * 0.7, mix(q.c, 0xffffff, 0.2), 0.5 * m.k);
  }
}
function drawGhost(g: Gfx, _p: Player, x: number, y: number, rot: number, H: number, c: number, a: number) { g.quad(x, y, rot, -H, -H, H * 2, H * 2, c, a, 1, true); }

/** over the body: where the skin has turned, and what grows there */
export function drawMutFront(g: Gfx, m: Mutation, p: Player, bx: number, by: number, rot: number, time: number) {
  const q = m.gene ?? m.last;
  if (!q) {
    // it itches: the skin crawls before it turns
    if (m.wait < NOTICE && !p.dead) { const f = 1 - m.wait / NOTICE; for (let i = 0; i < 4; i++) { const a = i * 1.7 + time * 3; g.disc(bx + Math.cos(a) * 4, by + Math.sin(a * 1.3) * 4, 1 + f, 0xd8a0ff, 0.6 * f, true); } }
    return;
  }
  const k = clamp(m.k, 0, 1), H = (p.size * m.size) / 2, c = flesh(p.skin, q.c), X = new Xf(g, bx, by, rot, 1), face = p.sword.faceK >= 0 ? 1 : -1;
  // one stain of the other flesh creeping up from a lower corner, its edge in steps like everything here
  const n = Math.max(5, Math.round(H)), z = (H * 2 - 1) / n, dir = m.i & 1 ? -1 : 1;
  for (let i = 0; i < n; i++) {
    const h = Math.min(n, Math.round((n * (0.86 - (i / n) * 0.95) + (hash2(i, m.i + 3) - 0.5) * 2.4 + Math.sin(time * 2.2 + i * 1.3) * 0.4) * k));
    if (h <= 0) continue;
    const u = dir > 0 ? -H + 0.5 + i * z : H - 0.5 - (i + 1) * z;
    X.q(u, H - 0.5 - h * z, z + 0.2, h * z, c, 0.95);
    X.q(u, H - 0.5 - h * z, z + 0.2, 1, mix(c, 0xffffff, 0.5), 0.95);
  }
  for (const id of partsOf(q)) switch (id) {
    case 'acid':
      for (let i = 0; i < 4; i++) { const u = (time * 0.9 + i * 0.27) % 1, x = bx - H + 1.5 + i * ((H * 2 - 3) / 3); g.beam(x, by + H - 1, x, by + H + 1 + u * 3.5, 1.8, 0xb8f04a, k); if (u > 0.75) g.disc(x, by + H + 3 + (u - 0.75) * 12, 1.2, 0xe0ff8a, k); }
      break;
    case 'regen':
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.4, s = 1 + Math.sin(time * 5 + i * 1.4) * 0.25; blob(g, bx + Math.cos(a) * H * 1.02, by + Math.sin(a) * H * 0.98, 1.9 * k * s, c); }
      break;
    case 'shell':
      // plates laid over one another from the brow down
      for (let i = 2; i >= 0; i--) {
        const w = H + 2.6 - i * 0.7, v0 = -H - 2.4 + i * (H * 0.62), d = H * 0.78, L = mix(c, 0xffffff, 0.22 - i * 0.1), y = v0 - (1 - k) * 8;
        X.poly2([-w, y + d * 0.55, -w * 0.7, y, w * 0.7, y, w, y + d * 0.55, w * 0.72, y + d, -w * 0.72, y + d], mix(L, 0x4a3040, 0.5), k);
        X.poly2([-w + 1, y + d * 0.55, -w * 0.66, y + 1, w * 0.66, y + 1, w - 1, y + d * 0.55, w * 0.66, y + d - 1, -w * 0.66, y + d - 1], L, k);
      }
      break;
    case 'twitch':
      for (let i = 0; i < 3; i++) {
        if (hash2(Math.floor(time * 14), i) < 0.45) continue;
        let a = hash2(Math.floor(time * 14), i + 9) * TAU, x = bx + Math.cos(a) * H, y = by + Math.sin(a) * H;
        for (let j = 0; j < 3; j++) { a += (hash2(Math.floor(time * 14) + j, i + 20) - 0.5) * 2; const u = x + Math.cos(a) * 5, v = y + Math.sin(a) * 5; g.line(x, y, u, v, 0xfff0a0, k); g.glowLine(x, y, u, v, 4, q.c, 0.4 * k); x = u; y = v; }
      }
      break;
    case 'jelly': for (let i = 0; i < 3; i++) { const x = bx + (i - 1) * H * 0.75, u = Math.sin(time * 4 + i * 2) * 1.2; g.beam(x, by + H, x, by + H + 2.6 + u, 2.6, mix(q.c, 0xffffff, 0.2), 0.7 * k); }
  }
  for (const l of m.lashes) {
    // out like a whip, home again softer
    const u = l.t / LASH_T, f = u < 0.35 ? ease.outCubic(u / 0.35) : 1 - ease.inOutSine((u - 0.35) / 0.65) * 0.85, r = X.pt(-face * H * 0.5, -H * 0.6);
    limb(g, r, [r[0] + (l.x - r[0]) * f, r[1] + (l.y - r[1]) * f], l.side * 20 * (1 - f * 0.65), 4, 1.4, c, 12);
  }
}

/** an arm from the body to whatever its hand holds */
export function drawArm(g: Gfx, m: Mutation, p: Player, from: P2, hand: P2, bend: number, w = 2.6) {
  const q = m.gene ?? m.last;
  if (q) limb(g, from, hand, bend, w + 1, w, flesh(p.skin, q.c), 7);
}

/** the gun hand has turned into blades */
export function drawClaw(g: Gfx, m: Mutation, p: Player, x: number, y: number, a: number, time: number) {
  const q = m.gene ?? m.last;
  if (!q) return;
  const k = m.k, c = flesh(p.skin, q.c), hx = x + Math.cos(a) * 9, hy = y + Math.sin(a) * 9 + 1, open = 0.34 + Math.sin(time * 4) * 0.07 + (p.sword.cutting ? 0.2 : 0);
  limb(g, [x, y + 1], [hx, hy], 3, 3.6, 3.2, c, 6);
  for (let i = -1; i <= 1; i++) {
    const b = a + i * open, L = (13 - Math.abs(i) * 2) * k, m1: P2 = [hx + Math.cos(b + i * 0.25) * L * 0.55, hy + Math.sin(b + i * 0.25) * L * 0.55], tip: P2 = [hx + Math.cos(b) * L, hy + Math.sin(b) * L], nx = -Math.sin(b) * 1.7, ny = Math.cos(b) * 1.7;
    g.tri(hx + nx, hy + ny, hx - nx, hy - ny, m1[0] + nx, m1[1] + ny, mix(0xffe8dc, q.c, 0.4));
    g.tri(hx - nx, hy - ny, m1[0] + nx, m1[1] + ny, m1[0] - nx * 0.6, m1[1] - ny * 0.6, mix(0xffe8dc, q.c, 0.25));
    g.tri(m1[0] + nx, m1[1] + ny, m1[0] - nx * 0.6, m1[1] - ny * 0.6, ...tip, 0xfff4ec);
  }
  blob(g, hx, hy, 2.6, c);
}
