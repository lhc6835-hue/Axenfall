// The title. Blocks rush in and fuse into PARRY, a sword drives through behind the word and jolts it, and a
// bar of gold is struck into the four cubes of CUBE. Drawn pixel by pixel; one logo pixel is one UI pixel.
// Everything is a function of time, so motion is as smooth as the screen allows.
import { clamp, hash2, mix } from '../engine/math';

/** every letter is 6x7 cells; the same letter means the same piece */
const PARRY = [
  ['fffbb.', 'dddbbc', 'ed..cc', 'eeehhc', 'ggggh.', 'aa....', 'aa....'],
  ['..hh..', '.ghhc.', 'fg..ca', 'fg..ca', 'fbbbba', 'fe..da', 'ee..dd'],
  ['ddbaa.', 'dbbbac', 'de..ac', 'feegcc', 'fhegg.', 'fh.gii', 'fh..ii'],
  ['dddbb.', 'debbaa', 'ee..aa', 'fecccc', 'fggii.', 'fg.ihh', 'fg..hh'],
  ['bb..cc', 'bb..dc', 'aaaddc', '.aeed.', '..ef..', '..ef..', '..ff..'],
];
const CUBE = [
  ['1111', '1100', '1100', '1100', '1111'],
  ['1101', '1101', '1101', '1101', '1111'],
  ['1110', '1101', '1110', '1101', '1111'],
  ['1111', '1100', '1110', '1100', '1111'],
];
const INK = 0x0b0915;
/** the beats, in seconds */
const FUSE = 0.62, THRUST = 0.7, HIT = 0.8, STRIKE = 0.98, REST = 2.1, EVERY = 5;
const SLOPE = -0.155, LEAN = 0.2;
const sat = (k: number) => clamp(k, 0, 1);
const out3 = (k: number) => 1 - (1 - sat(k)) ** 3, out5 = (k: number) => 1 - (1 - sat(k)) ** 5;

/** `cell` is the side of one block of a letter, in logo pixels: the room the resting logo takes */
export const logoSize = (cell: number) => ({ w: Math.round(cell * 46), h: Math.round(cell * 14.6) });

interface Dot { x: number; y: number; c: number; seam: number; p: number }
interface Piece { dx: number; dy: number; at: number }
interface Word { dots: Dot[]; pieces: Piece[]; w: number; h: number }
const words = new Map<number, Word>();

/** the word as loose pixels, each knowing its piece, its fused colour and its colour while still a piece */
function word(cell: number): Word {
  const had = words.get(cell);
  if (had) return had;
  const lw = cell * 6, gap = cell, w = lw * 5 + gap * 4, h = cell * 7, dots: Dot[] = [], pieces: Piece[] = [];
  const nip = Math.max(1, Math.round(cell * 0.35)), rim = cell >= 7 ? 2 : 1;
  PARRY.forEach((rows, li) => {
    const at = (cx: number, cy: number) => rows[cy]?.[cx] ?? '.';
    const solid = (x: number, y: number) => at(Math.floor(x / cell), Math.floor(y / cell)) !== '.';
    const ids: Record<string, number> = {};
    for (let y = 0; y < h; y++)
      for (let x = 0; x < lw; x++) {
        const cx = Math.floor(x / cell), cy = Math.floor(y / cell), q = at(cx, cy), i = x % cell, j = y % cell;
        if (q === '.') continue;
        const L = at(cx - 1, cy) === '.', R = at(cx + 1, cy) === '.', T = at(cx, cy - 1) === '.', B = at(cx, cy + 1) === '.';
        const ri = cell - 1 - i, rj = cell - 1 - j;
        // nip the outer corners so the letters read as cast, not as a grid
        if ((L && T && i + j < nip) || (R && T && ri + j < nip) || (L && B && i + rj < nip) || (R && B && ri + rj < nip)) continue;
        if (!(q in ids)) {
          const n = pieces.length, a = -Math.PI / 2 + (hash2(n, 3) - 0.5) * 2.3, d = cell * (24 + hash2(n, 5) * 26);
          ids[q] = n;
          pieces.push({ dx: Math.cos(a) * d * 1.5, dy: Math.sin(a) * d, at: li * 0.035 + hash2(n, 7) * 0.09 });
        }
        const v = y / h;
        let c = v < 0.2 ? 0xffffff : v < 0.42 ? 0xf3efff : v < 0.6 ? 0xddd5ff : v < 0.8 ? 0xbfb2fa : 0xa392ee;
        if (!solid(x, y - rim) || !solid(x - 1, y)) c = mix(c, 0xffffff, 0.8);
        else if (!solid(x, y + rim) || !solid(x + 1, y)) c = mix(c, 0x5b45bd, 0.55);
        const edge = (at(cx + 1, cy) !== q && ri === 0) || (at(cx, cy + 1) !== q && rj === 0);
        dots.push({ x: li * (lw + gap) + x, y, c, seam: edge ? mix(c, 0x4a37a0, 0.6) : c, p: ids[q] });
      }
  });
  const made = { dots, pieces, w, h };
  words.set(cell, made);
  return made;
}

/** paints into a canvas of any size, with the resting logo's box at (bx, by) */
export function paintLogo(ctx: CanvasRenderingContext2D, cell: number, t: number, bx = 0, by = 0) {
  const W = ctx.canvas.width, H = ctx.canvas.height, box0 = logoSize(cell), wd = word(cell);
  const im = ctx.createImageData(W, H), px = new Uint32Array(im.data.buffer);
  const abgr = (c: number, a = 255) => ((a << 24) | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255)) >>> 0;
  const set = (x: number, y: number, c: number) => {
    x = Math.round(x), y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = abgr(c);
  };
  /** see-through, and only where nothing is drawn yet */
  const veil = (x: number, y: number, c: number, a: number) => {
    x = Math.round(x), y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H && px[y * W + x] >>> 24 < a * 255) px[y * W + x] = abgr(c, Math.round(a * 255));
  };
  const box = (x: number, y: number, w: number, h: number, c: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  const midX = bx + box0.w / 2, x0 = Math.round(midX - wd.w / 2), y0 = by + Math.round(cell * 1.6);
  // light runs over the resting logo now and then
  const gleam = t < STRIKE ? -1 : t < REST ? (t - STRIKE - 0.12) / 0.75 : ((t - REST) % EVERY) / 0.9;
  const sheenX = gleam >= 0 && gleam <= 1 ? bx - cell * 6 + (box0.w + cell * 14) * gleam : -1e6;
  const sheen = (x: number, y: number) => {
    const d = Math.abs(x + (y - y0) * 0.5 - sheenX) / (cell * 2.2);
    return d < 1 ? (1 - d) * 0.85 : 0;
  };

  // ---- the sword, behind the word ----
  if (t > THRUST) {
    const len = cell * 45.5, k = out5((t - THRUST) / 0.42), away = (1 - k) * (x0 + len + cell * 6);
    const sx = midX - len / 2 - cell * 0.9 - away, sy = y0 + wd.h * 0.5 - (SLOPE * len) / 2 - away * SLOPE;
    const grip = cell * 5.6, blade = len - grip, bow = cell * 1.1;
    const yAt = (d: number) => sy + d * SLOPE + bow * 4 * (d / len) * (1 - d / len) - bow * 0.5;
    // the wind of the thrust: thin lines that trail and thin out
    if (k < 0.995)
      for (let i = 0; i < 7; i++) {
        const off = (hash2(i, 21) - 0.5) * cell * 5, a0 = sx - cell * (4 + hash2(i, 22) * 30), n = cell * (10 + hash2(i, 23) * 26);
        for (let q = 0; q < n; q++) veil(a0 + q, yAt(a0 + q - sx) + off, i % 3 ? 0xbfeaff : 0xffffff, (q / n) * (1 - k) ** 0.5 * 0.8);
      }
    const half = (d: number) => {
      const q = (d - grip) / blade;
      return cell * (0.62 - q * 0.12) * Math.min(1, Math.sqrt(Math.max(0, (1 - q) / 0.13)));
    };
    for (let pass = 1; pass >= 0; pass--)
      for (let x = Math.floor(sx) - 1; x <= sx + len + 1; x++) {
        const d = x - sx, y = Math.round(yAt(d));
        if (d >= grip - 1 && d <= len + pass) {
          const r = half(Math.min(d, len)), up = Math.round(r), dn = Math.round(r * 0.9);
          for (let j = -up - pass; j <= dn + pass; j++) {
            if (pass) { set(x, y + j, INK); continue; }
            const v = (j + up) / Math.max(1, up + dn);
            // dark spine, grey flat, a wavy bright edge
            const c = v < 0.2 ? 0x5a7fc0 : v < 0.55 + Math.sin(d * 0.55) * 0.07 ? 0xa8c8f0 : 0xf2fbff;
            set(x, y + j, mix(c, 0xffffff, Math.max(sheen(x, y + j), k < 1 ? 1 - k : 0)));
          }
        } else if (d >= -pass && d < grip) {
          const r = Math.round(cell * 0.5), cap = d < cell * 0.8;
          for (let j = -r - pass; j <= r + pass; j++) {
            const wrap = (Math.floor(d) + Math.abs(j)) % Math.max(4, cell) < Math.max(2, cell >> 1);
            set(x, y + j, pass ? INK : cap ? 0xffc933 : mix(wrap ? 0x7a4fd6 : 0x3a2478, 0xffffff, j === -r ? 0.3 : 0));
          }
        }
      }
    const gx = sx + grip, gr = Math.round(cell * 1.35), gw = Math.max(2, Math.round(cell * 0.6));
    for (let pass = 1; pass >= 0; pass--)
      for (let i = -pass; i < gw + pass; i++)
        for (let j = -gr - pass; j <= gr + pass; j++) set(gx - gw + i, yAt(grip) + j - i * 0.2, pass ? INK : j < -gr + 2 ? 0xfff2a8 : j > gr - 2 ? 0xb87a14 : 0xffc933);
    // a star at the point when the light gets there
    const tw = gleam > 0.72 && gleam < 1.05 ? Math.sin(((gleam - 0.72) / 0.33) * Math.PI) : 0;
    if (tw > 0.05) {
      const r = Math.round(cell * 1.7 * tw), cx = sx + len - 1, cy = yAt(len);
      for (let i = -r; i <= r; i++) set(cx + i, cy, 0xffffff), set(cx, cy + i, 0xffffff);
      for (let i = -(r >> 1); i <= r >> 1; i++) set(cx + i, cy + 1, 0xdff4ff), set(cx + 1, cy + i, 0xdff4ff);
    }
  }

  // ---- PARRY ----
  // the blade jolts the word along: a shove that dies away without wobbling
  const jolt = (at: number) => { const q = (t - at) * 13; return q > 0 ? q * Math.exp(1 - q) : 0; };
  const fused = out3((t - FUSE) / 0.16), hot = t > FUSE - 0.06 ? 1 - sat((t - FUSE + 0.06) / 0.4) : 0;
  const N = wd.dots.length, X = new Int16Array(N), Y = new Int16Array(N), on = new Uint8Array(N);
  const pos = wd.pieces.map((p) => {
    const k = (t - p.at) / 0.52, r = 1 - out5(k);
    return { on: k > 0, x: p.dx * r, y: p.dy * r, r };
  });
  const lean = LEAN + jolt(HIT) * 0.1;
  wd.dots.forEach((d, n) => {
    const p = pos[d.p];
    if (!p.on) return;
    const j = jolt(HIT + (d.x / wd.w) * 0.07);
    X[n] = Math.round(x0 + d.x + (wd.h / 2 - d.y) * lean + p.x + j * cell * 0.75), Y[n] = Math.round(y0 + d.y + p.y - j * cell * 0.22), on[n] = 1;
    // pieces in flight drag a short tail
    if (p.r > 0.012) for (let q = 1; q <= 5; q++) veil(X[n] + p.x * 0.055 * q, Y[n] + p.y * 0.055 * q, 0x9a86f0, 0.42 - q * 0.07);
  });
  const deep = Math.max(2, Math.round(cell * 0.6));
  for (let n = 0; n < N; n++) if (on[n]) for (let d = deep; d >= 0; d -= 2) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) set(X[n] + i, Y[n] + d + j, INK);
  for (let q = deep; q >= 1; q--) for (let n = 0; n < N; n++) if (on[n]) set(X[n], Y[n] + q, q === deep ? 0x2a1c70 : 0x4a37a8);
  for (let n = 0; n < N; n++) {
    if (!on[n]) continue;
    const d = wd.dots[n], c = fused < 1 ? mix(d.seam, d.c, fused) : d.c;
    set(X[n], Y[n], mix(c, 0xffffff, Math.max(hot, sheen(X[n], Y[n]))));
  }

  // ---- CUBE: one bar of gold, struck into four ----
  const grow = out5((t - HIT - 0.02) / 0.24);
  if (grow > 0) {
    const ts = Math.round(cell * 3.8), split = out5((t - STRIKE) / 0.4), tg = cell * 0.65, u = Math.max(1, Math.round((ts - 4) / 5.6));
    const lift = Math.round(cell * 0.55), ty = y0 + wd.h + Math.round(cell * 1.45), flash = t > STRIKE ? 1 - sat((t - STRIKE) / 0.32) : 1 - grow * 0.7;
    const cx = midX + cell * 0.2, span = (ts * 4) * grow;
    const slab = (x: number, w: number, y: number) => {
      box(x - 1, y - 1, w + 2, ts + lift + 2, INK);
      box(x, y + lift, w, ts, 0x8a560c);
      for (let j = 0; j < ts; j++)
        for (let i = 0; i < w; i++) {
          const c = j === 0 || i === 0 ? 0xfff0a8 : j === ts - 1 || i === w - 1 ? 0xd08a14 : j < ts * 0.45 ? 0xffd34a : 0xffc02a;
          set(x + i, y + j, mix(c, 0xffffff, Math.max(flash, sheen(x + i, y + j))));
        }
    };
    if (split <= 0) slab(Math.round(cx - span / 2), Math.round(span), ty);
    else
      CUBE.forEach((rows, i) => {
        // each cube is knocked out from the middle, the outer ones a little further and back
        const kick = jolt(STRIKE) * cell * 0.5 * (i - 1.5), x = Math.round(cx - ts * 2 + i * ts + (i - 1.5) * tg * split + kick), y = Math.round(ty + jolt(STRIKE + Math.abs(i - 1.5) * 0.02) * cell * 0.35);
        slab(x, ts, y);
        const ox = x + Math.round((ts - u * 4) / 2), oy = y + Math.round((ts - u * 5) / 2), ink = mix(0xffc933, 0x2a1606, out3((t - STRIKE - 0.04) / 0.2));
        rows.forEach((r, j) => [...r].forEach((c, q) => c === '1' && box(ox + q * u, oy + j * u, u, u, mix(ink, 0xffe9a0, sheen(ox + q * u, oy + j * u) * 0.5))));
      });
  }

  // ---- sparks: off the letters as the point comes through, and off the gold ----
  const spray = (at: number, n: number, sx: number, sy: number, wide: number, dir: number, seed: number, gold: boolean) => {
    const age = t - at;
    if (age <= 0 || age > 0.75) return;
    for (let i = 0; i < n; i++) {
      const life = 0.3 + hash2(i, seed) * 0.42, q = age / life;
      if (q >= 1) continue;
      const a = dir + (hash2(i, seed + 1) - 0.5) * 2.2, v = cell * (24 + hash2(i, seed + 2) * 46), reach = (v * (1 - Math.exp(-age * 5))) / 5;
      const x = sx + (hash2(i, seed + 3) - 0.5) * wide + Math.cos(a) * reach, y = sy + Math.sin(a) * reach + age * age * cell * 16;
      const c = q < 0.3 ? 0xffffff : gold || i % 3 === 0 ? 0xffd23f : 0xbfeaff, tail = Math.round((1 - q) * cell * 0.7);
      for (let j = 0; j <= tail; j++) set(x - Math.cos(a) * j, y - Math.sin(a) * j, mix(c, 0x6a58c0, (j / (tail + 1)) * 0.5));
    }
  };
  spray(HIT + 0.03, 26, x0 + wd.w + cell, y0 + wd.h * 0.2, cell * 2, -0.35, 31, false);
  spray(HIT, 12, x0, y0 + wd.h * 0.7, cell * 2, Math.PI - 0.5, 41, false);
  spray(STRIKE, 18, midX, y0 + wd.h + cell * 3.2, cell * 14, -Math.PI / 2, 51, true);
  ctx.putImageData(im, 0, 0);
}

let seen = false;

/** fills `host` with the living logo; the entrance plays once per visit */
export function mountLogo(host: HTMLElement) {
  const cell = innerWidth < 740 ? 3 : innerHeight <= 500 ? 4 : innerWidth >= 1700 && innerHeight >= 900 ? 7 : 5;
  const { w, h } = logoSize(cell), cv = document.createElement('canvas');
  // the canvas spans the screen so things can rush in from its edges; the host keeps the size of the logo
  const side = Math.max(0, Math.ceil((innerWidth / 2 - w) / 2)), top = 6, low = cell * 5;
  cv.width = w + side * 2, cv.height = h + top + low;
  host.style.cssText = `position:relative;width:${w * 2}px;height:${h * 2}px`;
  cv.style.cssText = `position:absolute;left:${-side * 2}px;top:${-top * 2}px;width:${cv.width * 2}px;height:${cv.height * 2}px`;
  cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);
  const ctx = cv.getContext('2d')!, paint = (t: number) => paintLogo(ctx, cell, t, side, top);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return paint(REST - 0.01);
  // coming back to the lobby: the logo is simply there, and the light passes over it
  let t = seen ? REST - 0.25 : -0.12, last = 0, still = false;
  const step = (now: number) => {
    if (!cv.isConnected) return;
    requestAnimationFrame(step);
    // the entrance waits for the sign-in window, and a hitch while loading delays it instead of skipping part of it
    const dt = last ? Math.min((now - last) / 1000, t < REST ? 1 / 30 : 1) : 0;
    last = now;
    if (!seen && document.querySelector('.modal')) return;
    seen = seen || t > FUSE;
    t += dt;
    const rest = t > REST && (t - REST) % EVERY > 1.1;
    if (rest && still) return;
    still = rest;
    paint(Math.max(0, t));
  };
  requestAnimationFrame(step);
}
