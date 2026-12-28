// What the neon maze's foes and bosses look like: corners, frames and lanes in flat colour. They turn by quarters only,
// like someone walking a maze, and what moves in them is light.
import { soft } from './supple';
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix } from '../engine/math';
import { drawPiece } from './arcadeArt';
import { crack, paint, pulse, shown, solid, type Body, type Look } from './boss';
import type { Enemy } from './enemies';
import { stance } from './kingsArt';
import { AWAKE } from './kings';
import { LIME, ROOM, ROSE, TINT, doorsShow, mazeWind } from './mazers';

type Cell = [number, number];
const DARK = 0x0a0a18;

// ---------------- the lesser foes ----------------
export function drawMazer(g: Gfx, e: Enemy, x: number, y: number, r: number, k: number, time: number, look: Look) {
  const a = e.state === 'chase' || e.state === 'recover' ? e.face : e.atk, wink = k > 0 && Math.sin(time * 30) > 0.3, f = r / e.spec.r, col = (c: number) => shown(wink ? mix(c, 0xffffff, 0.5) : c, look);
  const q = (rot: number, u: number, v: number, w: number, h: number, c: number) => g.quad(x, y, rot, u * f, v * f, w * f, h * f, c);
  const ca = Math.cos(a), sa = Math.sin(a);
  switch (e.type) {
    case 'pip': {
      // a crumb of light: a small square in a square, and one more running after it
      const c = TINT.pip, s = e.state === 'strike' ? 1 : 0;
      q(0, -5.5, -5.5, 11, 11, look.outline);
      q(0, -4.5, -4.5, 9, 9, col(c));
      q(0, -3.5, -3.5, 8, 8, col(mix(c, 0x000000, 0.35)));
      q(0, -3.5, -3.5, 7, 7, col(c));
      q(0, -1.5, -1.5, 3, 3, shown(0xffffff, look));
      const b = 9 + (s ? 2 : Math.sin(e.bob) * 1);
      g.rect(Math.round(x - ca * b) - 2, Math.round(y - sa * b) - 2, 4, 4, look.outline);
      g.rect(Math.round(x - ca * b) - 1, Math.round(y - sa * b) - 1, 3, 3, shown(c, look));
      break;
    }
    case 'elbow': {
      // three squares round a corner: it points both ways it will go
      const turn = Math.round(Math.atan2(sa, ca) / (TAU / 4)), side = Math.round(Math.sin(e.face - e.atk)) || 1, cells: Cell[] = [[1, 0], [0, 0], [0, side]];
      const lit = e.state === 'strike' ? 3 : Math.floor(k * 3.9);
      drawPiece(g, x - ca * (k * 3), y - sa * (k * 3), cells, 7 * f, (turn * TAU) / 4, (i) => (2 - i < lit ? 0xffffff : TINT.elbow), look, k > 0.5 ? 0.8 : 0);
      break;
    }
    case 'racer': {
      // two bent bars, one behind the other, open between them
      const c = TINT.racer, go = e.state === 'air' || e.state === 'strike', d = TAU / 8;
      if (go) g.glow(x, y, 22, c, 0.4);
      for (const w of [1.5, 0]) for (const [o, m] of [[-5 - (go ? 2 : 0) - k * 2, 1], [4, 0]] as const) for (const s of [-1, 1]) {
        const X = x + o * f * ca, Y = y + o * f * sa, u = -9 - w, q = w ? look.outline : col(m ? mix(c, 0x0a2060, 0.45) : c);
        g.quad(X, Y, a + d * s, u * f, (-1.8 - w) * f, (10.8 + w * 2) * f, (3.6 + w * 2) * f, q);
        if (!w && !m) g.quad(X, Y, a + d * s, u * f, -0.5 * f, 10 * f, 1, shown(0xffffff, look));
      }
      break;
    }
    case 'lamp': {
      // a frame stood on its corner with a light in it
      const c = TINT.lamp, d = TAU / 8, on = 0.4 + 0.6 * k;
      q(d, -8, -8, 16, 16, look.outline);
      q(d, -7, -7, 14, 14, col(c));
      q(d, -5, -5, 10, 10, DARK);
      const s = 2.4 + k * 2.4 + Math.sin(e.bob) * 0.3;
      q(d, -s, -s, s * 2, s * 2, shown(mix(c, 0xffffff, on), look));
      g.glow(x, y, 24, c, 0.2 + k * 0.5);
      // four small feet along the lanes
      for (let i = 0; i < 4; i++) { const p = Math.round(Math.cos((i * TAU) / 4)), t = Math.round(Math.sin((i * TAU) / 4)); g.rect(Math.round(x + p * 11 * f) - 1, Math.round(y + t * 11 * f) - 1, 3, 3, col(c)); }
      break;
    }
    case 'post': {
      // a tall post of five lights, lit from the bottom up
      const c = TINT.post, n = e.state === 'strike' ? 5 : Math.floor(k * 5.9);
      q(0, -6, -10, 12, 20, look.outline);
      q(0, -5, -9, 10, 18, col(c));
      q(0, -4, -8, 9, 17, col(mix(c, 0x000000, 0.4)));
      q(0, -4, -8, 8, 16, col(mix(c, 0x201040, 0.35)));
      for (let i = 0; i < 5; i++) q(0, -2, 5 - i * 3, 4, 2, shown(i < n ? 0xffffff : mix(c, 0x000000, 0.55), look));
      if (k > 0) g.glow(x, y, 26, c, k * 0.5);
      break;
    }
    case 'vault': {
      // four plates that part before it strikes; the pair that will burn first is the bright one
      const c = TINT.vault, open = e.state === 'strike' ? 3 : k * 3;
      q(0, -13 - open, -13 - open, 26 + open * 2, 26 + open * 2, look.outline);
      for (const s of [-1, 1]) for (const o of [-1, 1]) {
        const h = s * o > 0, u = s < 0 ? -12 - open : 0.5 + open, v = o < 0 ? -12 - open : 0.5 + open, m = mix(c, 0x000000, h ? 0 : 0.28);
        q(0, u, v, 11.5, 11.5, col(mix(m, 0xffffff, 0.35)));
        q(0, u + 1, v + 1, 10.5, 10.5, col(mix(m, 0x000000, 0.45)));
        q(0, u + 1, v + 1, 9.5, 9.5, col(m));
        q(0, u + 4, v + 4, 4, 4, col(mix(m, 0x000000, 0.5)));
      }
      q(TAU / 8, -4, -4, 8, 8, look.outline);
      q(TAU / 8, -3, -3, 6, 6, shown(k > 0.6 && wink ? 0xffffff : 0xf4ffd0, look));
      break;
    }
  }
}

// ---------------- the bosses ----------------
const waking = (e: Enemy) => (e.scene() === AWAKE ? clamp(e.t / 0.95, 0, 1) : 0);
/** quarter turns that snap: `n` turns so far, the last one still under way */
const snap = (v: number) => ((Math.floor(v) + ease.outCubic(clamp((v % 1) * 2.6, 0, 1))) * TAU) / 4;

/** 1. the triple bolt: three square rings, each with one gap, turning in and out of line round a bright slot */
export const lock: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const show = doorsShow(e);
  if (show < 0.08) return;
  const woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 7 : 4), way = woke ? -1 : 1;
  const sig = e.state === 'strike' && e.pattern === 0 ? (e.t < e.ty / 100 ? 1 : 2) : 0, keys = e.state === 'strike' && e.pattern === 1, run = e.state === 'strike' && e.pattern === 3;
  const base = sig === 1 ? 0x62f09a : sig === 2 ? 0xff4a5e : woke ? 0xffa83a : LIME, hue = mix(base, 0xffffff, k * 0.25);
  // while the light is red all three gaps stand in line and nothing moves
  const v = time * (keys ? 2.4 : woke ? 1.15 : 0.8), turn = sig === 2 ? [0, 0, 0] : [snap(v), snap(-v * 1.3 + 0.4), snap(v * 1.7 + 0.7)], R = r * show, open = k * 2.5 + wake * 7 + (woke ? 1 + beat * 0.8 : 0);
  const rings = [[R + open * 2, 5], [R * 0.66 + open, 4], [R * 0.36, 3.4]].map(([o, w], i) => ({ o, w, c: Math.cos(turn[i] * way), s: Math.sin(turn[i] * way) }));
  g.glow(x, y, r * 2.6 * show, hue, 0.18 + beat * 0.07 + k * 0.35 + wake * 0.5);
  const X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.2), Y = Math.round(y), core = R * 0.15 + 1.5;
  // the plate everything turns on
  solid(g, X, Y, (rings[0].o + 3) * 1.45, 0, look, (u, q) => {
    if (Math.max(Math.abs(u), Math.abs(q)) < core + 1.2) return paint(Math.abs(u) < 1.2 && q > -core * 0.4 ? DARK : 0xffffff, 0.3 + k * 0.4, hue);
    for (let i = 2; i >= 0; i--) {
      const { o, w, c, s } = rings[i], a = u * c + q * s, b = q * c - u * s, m = Math.max(Math.abs(a), Math.abs(b)), d = o - m, gap = i === 0 ? 5 : i === 1 ? 4 : 2.6;
      if (d < -1.8 || d > w + 1.8) continue;
      const slot = a > 0 && Math.abs(b) < gap && Math.abs(a) >= Math.abs(b);
      if (slot && Math.abs(b) < gap - 1.6) continue;
      if (d < 0 || d > w || slot) return paint(look.outline);
      if (crack(a + i * 21, b, hurt)) return paint(0xffffff, 0.2, hue);
      const f = i === 1 ? mix(hue, 0xffffff, 0.42) : i === 2 ? mix(hue, 0x0a2a3a, 0.2) : hue;
      if (d < 1) return paint(mix(f, 0xffffff, 0.6), 0.08, hue);
      if (d > w - 1) return paint(mix(f, 0x000000, 0.5));
      // light runs round each ring, the other way in each
      const t = Math.abs(a) > Math.abs(b) ? b * Math.sign(a) : -a * Math.sign(b), p = (((t * 0.5 + time * (i & 1 ? -9 : 9) * way * (sig === 2 ? 0 : 1)) % 12) + 12) % 12;
      return p < 1.6 + k * 5 ? paint(0xffffff, 0.2 + k * 0.4, hue) : paint(mix(f, 0x000000, 0.14));
    }
    return Math.max(Math.abs(u), Math.abs(q)) < rings[0].o - 5 ? paint(woke ? 0x2a1420 : 0x141a30) : false;
  });
  // four small bolts standing off its corners; they lean the way it runs
  if (show > 0.6) for (let i = 0; i < 4; i++) {
    const o = rings[0].o + 6 + beat, cx = X + (i & 1 ? o : -o) - (run ? Math.cos(e.atk) * 5 : 0), cy = Y + (i & 2 ? o : -o) - (run ? Math.sin(e.atk) * 5 : 0);
    drawPiece(g, cx, cy, [[0, 0]], 6, 0, woke ? 0xff6a4a : mix(hue, 0xffffff, 0.3), look);
    if (woke) for (const s of [0, 1]) drawPiece(g, cx + (s ? 0 : (i & 1 ? -1 : 1) * 7), cy + (s ? (i & 2 ? -1 : 1) * 7 : 0), [[0, 0]], 4, 0, 0xffc860, look);
  }
  if (show > 0.6) stance(g, e, x, y, r + 26);
};

/** walls and lanes of the labyrinth, eleven squares by eleven; `s` slides the openings of its rings */
function plan(i: number, j: number, s: number) {
  const m = Math.max(Math.abs(i), Math.abs(j)), side = i === m && j > -m ? 0 : j === m && i < m ? 1 : i === -m && j < m ? 2 : 3, along = [j, -i, -j, i][side];
  if (m === 5) return along === ((s % 7) + 7) % 7 - 3 ? 0 : 1;
  if (m === 3) return along === 2 - (((s * 2) % 5) + 5) % 5 ? 0 : 1;
  if (m === 4) return along === ((s * 3 + 2) % 7) - 3 && (side + s) & 1 ? 1 : 0;
  if (m === 2) return along === 0 && (side + s) & 1 ? 1 : 0;
  return m === 1 ? 2 : 3;
}
/** 2. the labyrinth itself: a walled square whose openings keep shifting, with light walking its lanes */
export const laby: Body = (g, e, { x, y, r, k, time }, look, hurt) => {
  const woke = e.phase > 0 && !e.scene(), wake = waking(e), beat = pulse(time, woke ? 7 : 4), live = e.state === 'strike';
  const room = live && e.pattern === 3, wall = soft(e, 'wall', room ? 1 : 0, time, 22), size = r * (1 - wall * 0.48), C = (size * 2) / 11 + k * 0.35 + wake * 1.2, H = C * 5.5, hue = woke ? 0xff9a4a : ROSE;
  const shift = Math.floor(time * (live && !room ? 3.4 : woke ? 1.8 : 1.1)), X = Math.round(x + (k + wake) * Math.sin(time * 44) * 1.2), Y = Math.round(y);
  g.glow(x, y, r * 2.8, hue, 0.18 + beat * 0.07 + k * 0.35 + wake * 0.5);
  if (wall > 0.04) {
    // thrown out from its own rim and drawn in again: its outer walls stand round whoever it has caught
    const R = Math.round(size + 3 + (ROOM - size - 3) * wall), W = 5, hot = Math.sin(time * 20) > 0;
    for (const s of [-1, 1]) for (const v of [0, 1]) {
      const bar = (o: number, w: number, c: number, more: number) => (v ? g.rect(X - R - more, Y + s * R + (s > 0 ? -o : o - w + 1) , R * 2 + 1 + more * 2, w, c) : g.rect(X + s * R + (s > 0 ? -o : o - w + 1), Y - R - more, w, R * 2 + 1 + more * 2, c));
      bar(1, W + 3, look.outline, 6);
      bar(0, W, shown(hue, look), 4);
      bar(0, 1, shown(0xffffff, look), 0);
      for (let q = -R + 4; q < R; q += 9) if (hot !== ((q + 900) % 18 < 9)) { const c = shown(mix(hue, 0xffffff, 0.6), look); if (v) g.rect(X + q, Y + s * R + (s > 0 ? 1 : -3), 4, 2, c); else g.rect(X + s * R + (s > 0 ? 1 : -3), Y + q, 2, 4, c); }
      g.glowLine(v ? X - R : X + s * R, v ? Y + s * R : Y - R, v ? X + R : X + s * R, v ? Y + s * R : Y + R, 12, hue, 0.35);
    }
  }
  solid(g, X, Y, H * 1.02 + 3, 0, look, (u, v) => {
    const m = Math.max(Math.abs(u), Math.abs(v));
    if (m > H) return m < H + 1.8 ? paint(look.outline) : false;
    const i = Math.round(u / C), j = Math.round(v / C), w = plan(i, j, shift), lu = u / C - i, lv = v / C - j, me = Math.max(Math.abs(i), Math.abs(j));
    if (w === 3 || w === 2) {
      // the heart: a square of light in a pale frame
      const q = m / (C * 1.5);
      return q > 0.72 ? paint(0xfff0c8, 0.1, hue) : q > 0.5 ? paint(0x3a1440) : paint(k > 0.7 && Math.sin(time * 40) > 0 ? 0xffffff : mix(0xffd070, 0xffffff, beat * 0.5), 0.4 + k * 0.4, 0xffd070);
    }
    if (w === 1) {
      if (crack(u, v, hurt)) return paint(0xffffff, 0.2, hue);
      const f = me === 5 ? hue : woke ? 0xffd05a : mix(hue, 0xffffff, 0.34);
      if (lu < -0.5 + 1 / C || lv < -0.5 + 1 / C) return paint(mix(f, 0xffffff, 0.4), 0.05, hue);
      if (lu > 0.5 - 1 / C || lv > 0.5 - 1 / C) return paint(mix(f, 0x20002a, 0.42));
      return paint(f);
    }
    // a light walks each lane round and round
    const a = Math.atan2(j, i) / TAU + 0.5, p = (((a * (me > 3 ? 1 : -1) + time * (woke ? 0.6 : 0.35)) % 0.5) + 0.5) % 0.5;
    return p < 0.07 + k * 0.4 ? paint(0x8af0ff, 0.25 + k * 0.3, 0x6ad8ff) : paint(woke ? 0x3a1428 : 0x2a1040);
  });
  if (room) stance(g, e, x, y, ROOM + 16);
  if (wall > 0.35) return;
  // four corners stand off it and step round it by quarters; awake there are eight
  const n = woke ? 8 : 4, o = (H + 9 + beat * 2 + k * 5 + wake * 14) * (1 - wall), step = snap(time * 0.7);
  for (let i = 0; i < n; i++) {
    const a = step + ((i + (woke ? 0 : 0.5)) * TAU) / n, big = woke && i % 2 === 0, R = big ? o + 5 : o * 1.38, cx = x + Math.cos(a) * R, cy = y + Math.sin(a) * R;
    const s: Cell[] = big ? [[0, 0]] : [[0, 0], [-1, 0], [0, -1]], t = Math.atan2(cy - y, cx - x) - TAU / 8;
    drawPiece(g, cx, cy, s, big ? 5 : 4, t, i & 1 ? 0x5ad8ff : hue, look);
  }
  if (!room) stance(g, e, x, y, r + 28);
};
