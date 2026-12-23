// The title: PARRY stacked out of falling-block pieces, cut in two by the blade that is still lying in
// the cut, over the four cubes of CUBE. Drawn pixel by pixel; one logo pixel is one UI pixel.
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
const INK = 0x0b0915, SLASH = 1, DONE = 2.1, SLOPE = -0.17;
const ease = (k: number) => 1 - (1 - clamp(k, 0, 1)) ** 3;

/** `cell` is the side of one block of a letter, in logo pixels */
export const logoSize = (cell: number) => ({ w: Math.round(cell * 47), h: Math.round(cell * 15.4) });

export function paintLogo(ctx: CanvasRenderingContext2D, cell: number, t: number) {
  const { w: W, h: H } = logoSize(cell), N = W * H;
  const col = new Int32Array(N).fill(-1);
  const set = (x: number, y: number, c: number) => {
    x = Math.round(x), y = Math.round(y);
    if (x >= 0 && y >= 0 && x < W && y < H) col[y * W + x] = c;
  };
  const box = (x: number, y: number, w: number, h: number, c: number) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c);
  };
  const lw = cell * 6, gap = cell, wide = lw * 5 + gap * 4, lh = cell * 7;
  const x0 = Math.round((W - wide) / 2), y0 = Math.round(cell * 1.3), mx = W / 2;
  const cutY = (x: number) => y0 + lh * 0.56 + (x - mx) * SLOPE;
  const open = Math.round(ease((t - SLASH - 0.06) / 0.16) * cell * 0.55), slip = Math.round(open * 1.3);
  const idle = t > DONE ? (t - DONE) % 4.6 : -1;

  // ---- PARRY ----
  const face = new Int32Array(N).fill(-1);
  const put = (x: number, y: number, c: number) => {
    if (x >= 0 && y >= 0 && x < W && y < H) face[y * W + x] = c;
  };
  PARRY.forEach((rows, li) => {
    const at = (cx: number, cy: number) => rows[cy]?.[cx] ?? '.';
    const low: Record<string, number> = {};
    rows.forEach((r, cy) => [...r].forEach((p) => (low[p] = cy)));
    for (let cy = 0; cy < 7; cy++)
      for (let cx = 0; cx < 6; cx++) {
        const p = at(cx, cy);
        if (p === '.') continue;
        // pieces come down bottom first, letter by letter
        const k = (t - li * 0.06 - (6 - low[p]) * 0.055) / 0.2;
        if (k <= 0) continue;
        const drop = -Math.round((1 - Math.min(1, k)) * 9) * cell;
        const shade = (hash2(li * 7 + 3, p.charCodeAt(0)) - 0.5) * 0.16;
        const L = at(cx - 1, cy) !== p, R = at(cx + 1, cy) !== p, T = at(cx, cy - 1) !== p, B = at(cx, cy + 1) !== p;
        for (let j = 0; j < cell; j++)
          for (let i = 0; i < cell; i++) {
            const gx = x0 + li * (lw + gap) + cx * cell + i, gy = y0 + cy * cell + j;
            const v = (cy * cell + j) / lh;
            let c = v < 0.29 ? 0xffffff : v < 0.57 ? 0xf0ecff : v < 0.79 ? 0xd2c8fb : 0xb2a4f0;
            c = shade < 0 ? mix(c, 0x6a58c0, -shade * 2) : mix(c, 0xffffff, shade * 2);
            if ((B && j === cell - 1) || (R && i === cell - 1)) c = mix(c, 0x5a48b8, 0.42);
            else if ((T && j === 0) || (L && i === 0)) c = mix(c, 0xffffff, 0.75);
            if (k < 1.5) c = mix(c, 0xffffff, 0.6); // lands bright
            const under = gy + 0.5 > cutY(gx);
            // the freshly cut faces catch the light of the blade
            const d = Math.abs(gy + 0.5 - cutY(gx));
            if (open && d < 1.2) c = under ? 0xffd75a : 0xfff6cf;
            put(gx + (under ? slip : 0), gy + drop + (under ? open : 0), c);
          }
      }
  });
  // extrusion and outline first, faces on top
  const deep = Math.max(2, Math.round(cell * 0.55));
  const stamp = (r: number, dx: number, dy: number, c: number) => {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (face[y * W + x] >= 0) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.abs(i) + Math.abs(j) <= r) set(x + dx + i, y + dy + j, c);
  };
  for (let d = deep; d >= 0; d--) stamp(1, d >> 1, d, INK);
  for (let d = deep; d >= 1; d--) stamp(0, d >> 1, d, d === deep ? 0x1d1350 : 0x36277f);
  for (let i = 0; i < N; i++) if (face[i] >= 0) col[i] = face[i];

  // ---- the blade, still in the cut ----
  const sw = clamp((t - SLASH) / 0.12, 0, 1);
  if (sw > 0) {
    const a = cell * 7.2, b = W - cell * 1.2, tip = a + (b - a) * sw, th = Math.max(1, Math.round(cell * 0.32));
    const mid = (x: number) => Math.round(cutY(x) + open / 2);
    const glint = idle >= 0 ? a + (b - a) * (idle / 0.55) : -99;
    for (let x = Math.round(a); x <= tip; x++) {
      const near = Math.min(1, (b - x) / (cell * 2.4)), y = mid(x), up = Math.ceil(th * near), dn = Math.floor(th * 0.7 * near);
      for (let j = -up - 1; j <= dn + 1; j++) set(x, y + j, INK);
      for (let j = -up; j <= dn; j++) set(x, y + j, Math.abs(x - glint) < cell * 0.8 || t < SLASH + 0.2 ? 0xffffff : j === -up ? 0xffffff : j < dn ? 0xbfeaff : 0x5fa8e0);
    }
    if (sw >= 1 && idle >= 0.45 && idle < 0.75) {
      const s = Math.round(cell * (idle < 0.6 ? 1.1 : 0.6)), y = mid(b);
      for (let i = -s; i <= s; i++) set(b + i, y, 0xffffff), set(b, y + i, 0xffffff);
    }
    // hilt: a gold guard block and a wrapped grip
    const hx = Math.round(a), len = Math.round(cell * 5), g = Math.round(cell * 1.15);
    for (let pass = 1; pass >= 0; pass--) {
      for (let i = 1; i <= len; i++) {
        const y = mid(hx - i), c = i > len - Math.max(2, cell * 0.5) ? 0xffd23f : (i >> 1) % 3 === 0 ? 0xf0e6ff : 0x7a4fd6;
        box(hx - i - pass, y - th - pass, 1 + pass * 2, th * 2 + 1 + pass * 2, pass ? INK : c);
      }
      const y = mid(hx), gw = Math.max(2, Math.round(cell * 0.5));
      box(hx - gw - pass, y - g - pass, gw + pass * 2, g * 2 + 1 + pass * 2, pass ? INK : 0xffd23f);
      if (!pass) box(hx - gw, y - g, gw, 1, 0xfff2a8), box(hx - gw, y + g, gw, 1, 0xa86c10);
    }
  }

  // ---- CUBE ----
  const ts = Math.round(cell * 4), tg = Math.max(2, Math.round(cell * 0.5)), tw = ts * 4 + tg * 3;
  const ty = y0 + lh + Math.round(cell * 1.5), tx = Math.round((W - tw) / 2) + Math.round(cell * 0.6), u = Math.max(1, Math.round((ts - 4) / 5.6));
  CUBE.forEach((rows, i) => {
    const k = (t - 0.5 - i * 0.07) / 0.16;
    if (k <= 0) return;
    const x = tx + i * (ts + tg), y = ty - Math.round((1 - Math.min(1, k)) * 5) * cell, lift = Math.round(cell * 0.6);
    const hot = k < 1.8 || (idle > 0.5 + i * 0.09 && idle < 0.62 + i * 0.09);
    box(x - 1, y - 1, ts + 2, ts + lift + 2, INK);
    box(x, y + lift, ts, ts, 0x8a560c);
    box(x, y, ts, ts, hot ? 0xfff2b0 : 0xffc933);
    box(x, y, ts, 1, 0xfff6c8), box(x, y, 1, ts, 0xffe68a), box(x, y + ts - 1, ts, 1, 0xd8941a), box(x + ts - 1, y, 1, ts, 0xd8941a);
    const ox = x + Math.round((ts - u * 4) / 2), oy = y + Math.round((ts - u * 5) / 2);
    rows.forEach((r, j) => [...r].forEach((c, q) => c === '1' && box(ox + q * u, oy + j * u, u, u, 0x2a1606)));
  });

  // ---- sparks off the cut, then a few embers ----
  if (t > SLASH && t < SLASH + 0.8)
    for (let i = 0; i < 34; i++) {
      const q = (t - SLASH - hash2(i, 1) * 0.1) / (0.3 + hash2(i, 2) * 0.35);
      if (q <= 0 || q >= 1) continue;
      const sx = mx + (hash2(i, 3) - 0.35) * wide * 0.9, dir = (i & 1 ? 1 : -1) * (0.4 + hash2(i, 4)), r = ease(q) * cell * 5;
      box(sx + r * (0.6 + hash2(i, 5)), cutY(sx) + dir * r * 0.7 + q * q * cell * 2, q < 0.5 ? 2 : 1, q < 0.5 ? 2 : 1, q < 0.35 ? 0xffffff : i % 3 ? 0xffd23f : 0xbfeaff);
    }
  else if (t > DONE)
    for (let i = 0; i < 9; i++) {
      const q = (t * (0.13 + hash2(i, 7) * 0.08) + hash2(i, 8)) % 1, x = hash2(i, 9) * W + Math.sin(t + i) * 3, y = H - q * H;
      const p = Math.round(y) * W + Math.round(x);
      if (q < 0.85 && col[p] === -1) set(x, y, i % 3 ? 0xc8902a : 0x8a78d8);
    }

  const im = ctx.createImageData(W, H), px = new Uint32Array(im.data.buffer);
  for (let i = 0; i < N; i++) if (col[i] >= 0) px[i] = 0xff000000 | ((col[i] & 255) << 16) | (col[i] & 0xff00) | (col[i] >> 16);
  ctx.putImageData(im, 0, 0);
}

let seen = false;

/** fills `host` with the living logo; the full entrance plays once per visit */
export function mountLogo(host: HTMLElement) {
  const cell = innerHeight <= 500 ? 4 : innerWidth >= 1700 && innerHeight >= 900 ? 7 : 5;
  const { w, h } = logoSize(cell), cv = document.createElement('canvas');
  cv.width = w, cv.height = h, cv.style.width = `${w * 2}px`, cv.style.height = `${h * 2}px`;
  cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);
  const ctx = cv.getContext('2d')!, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now() - (seen ? SLASH - 0.12 : -0.15) * 1000;
  seen = true;
  if (still) return paintLogo(ctx, cell, DONE - 0.01);
  let last = -1;
  const step = (now: number) => {
    if (!cv.isConnected) return;
    requestAnimationFrame(step);
    // the entrance runs at 30 frames a second, the resting logo at 15
    const t = (now - t0) / 1000, f = Math.floor(t * (t < DONE ? 30 : 15));
    if (f === last) return;
    last = f;
    paintLogo(ctx, cell, Math.max(0, t));
  };
  requestAnimationFrame(step);
}
