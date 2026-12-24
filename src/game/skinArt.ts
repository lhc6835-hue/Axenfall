// Cube faces that are little pictures. Each is asked for one cell of an 11x11 grid at a time: 0 and 10 are
// the frame, 1..9 the picture. Flat, like everything in this game; the life comes from what moves on it.
import { hash2, hsv, mix } from '../engine/math';
import type { SkinDef, SkinKind } from './data';

const PIECE: Record<string, number> = { I: 0x4ae0ff, J: 0x5a78ff, L: 0xff9a3a, O: 0xffd83a, S: 0x5af07a, T: 0xc06aff, Z: 0xff5468 };
/** a well of 9x4 that fills up piece by piece: letter, then the four cells as xy */
const FILL = ['J02031323', 'I53637383', 'L62728182', 'S33424352', 'T12212232', 'O00011011', 'Z20303141', 'Z40505161', 'T60707180'].map((s) => ({
  c: PIECE[s[0]], cells: [0, 1, 2, 3].map((i) => [+s[1 + i * 2], +s[2 + i * 2]]),
}));
const DROP = 0.42, FULL = FILL.length * DROP, LOOP = FULL + 1.3;
export const lineFlash = (time: number) => { const q = (time % LOOP) - FULL; return q > 0.1 && q < 0.7 ? 1 - (q - 0.1) / 0.6 : 0; };

/** where three colours of piece interlock, one digit a block; turned a quarter every beat */
const LOCK = ['aab', 'acb', 'ccb'];
const TRACE = ['..#...#..', '..#...#..', '###...###', '...xxx...', '...xxx...', '...xxx...', '###...###', '..#...#..', '..#...#..'];
const FLAKE = ['....#....', '.#..#..#.', '..#.#.#..', '...###...', '#########', '...###...', '..#.#.#..', '.#..#..#.', '....#....'];
const BOLTS = [[5, 5, 4, 3, 4, 5, 4, 3, 3], [3, 4, 4, 5, 6, 5, 5, 6, 7], [6, 5, 5, 6, 5, 4, 3, 4, 3]];
const BEAT = 1.7;
/** 0..1: how bright the storm skin's lightning is right now (two quick strokes) */
export const strike = (time: number) => { const q = time % BEAT; return q < 0.09 ? 1 : q < 0.15 ? 0.15 : q < 0.36 ? 1 - (q - 0.15) / 0.21 : 0; };

/** the present: how far its wrapping stands open (0..1), and which wrapping it wears this time round */
const GIFT = 4.2, WRAPS = [[0xe03a4a, 0xffd05a], [0x2aa05c, 0xfff0dc], [0x3a78e0, 0xffffff], [0xf0b83a, 0xd8304a]];
export function lid(time: number) {
  const q = (Math.max(0, time) % GIFT) - 2.5;
  // it stirs twice, springs open, hangs, and drops shut
  return q < 0 ? 0 : q < 0.09 || (q > 0.2 && q < 0.29) ? 0.34 : q < 0.45 ? 0 : q < 1.45 ? 1 : q < 1.52 ? 0.5 : 0;
}
const BOW = ['.###...###.', '#oo##.##oo#', '#ooo###ooo#', '.####.####.', '...##.##...', '..##...##..', '...........'].map((r) => r.padEnd(12, '.'));
const wrapOf = (time: number) => WRAPS[Math.floor((Math.max(0, time) + 0.15) / GIFT) % WRAPS.length];
/** what flies out: for the n-th star its place in units of the cube's half side, colour and strength, or null */
const STAR = [0xff5a6a, 0xffe07a, 0x6af09a, 0x7ac8ff, 0xffffff, 0xff9ad8];
export function giftStar(n: number, time: number): [number, number, number, number] | null {
  const k = Math.floor(time / GIFT), t = (time % GIFT) - 2.97 - n * 0.045;
  if (t < 0 || t > 0.75) return null;
  const a = (n * Math.PI * 2) / 7 + k * 0.7 + (hash2(k, n) - 0.5) * 0.4, v = 2.4 + hash2(n, k + 3) * 1.3, r = v * Math.sqrt(t);
  return [Math.cos(a) * r, Math.sin(a) * r + 0.9 * t * t, STAR[(n + k) % STAR.length], 1 - (t / 0.75) ** 2];
}

/**
 * `level` is the height of this pixel above the cube's middle on the screen, -1..1 downwards: liquids stay
 * level when the cube leans.
 */
export function faceColor(s: SkinDef, x: number, y: number, level: number, side: number, time: number): number {
  // a run's clock can start a hair below zero
  time = Math.max(0, time);
  const A = s.a, B = s.b, frame = x < 1 || y < 1 || x > 9 || y > 9, i = x - 1, j = y - 1;
  switch (s.kind) {
    case 'grass': {
      const turf = 2.4 + (hash2(x, 5) > 0.55 ? 1 : 0) + (hash2(x, 9) > 0.8 ? 1 : 0);
      if (y < turf) return frame ? mix(A, 0x000000, 0.4) : y === 1 ? mix(A, 0xffffff, 0.4) : (x + y) & 1 ? A : mix(A, 0x000000, 0.14);
      if (frame) return mix(B, 0x000000, 0.5);
      const h = hash2(x * 3, y * 5);
      return h > 0.86 ? 0xc8b09a : h > 0.66 ? mix(B, 0x000000, 0.25) : h < 0.14 ? mix(B, 0xffffff, 0.2) : B;
    }
    case 'brick': {
      if (frame) return mix(B, 0x000000, 0.35);
      const row = Math.floor(j / 3), off = row & 1 ? 2 : 0, bx = (i + off) % 5;
      if (j % 3 === 2 || bx === 4) return B;
      const id = Math.floor((i + off) / 5) + row * 3, lit = Math.floor(time * 1.6) % 11 === id;
      const c = mix(A, id & 1 ? 0x000000 : 0xffffff, id & 1 ? 0.14 : 0.08);
      return lit ? mix(c, 0xffe0b0, 0.5) : j % 3 === 0 ? mix(c, 0xffffff, 0.28) : c;
    }
    case 'tetro': {
      if (frame) return 0x15101f;
      let cx = Math.floor(i / 3), cy = Math.floor(j / 3);
      for (let k = Math.floor(time / 1.4) % 4; k > 0; k--) [cx, cy] = [cy, 2 - cx];
      const c = { a: A, b: B, c: 0xffd83a }[LOCK[cy][cx]]!, u = i % 3, v = j % 3;
      const q = (time % 1.4) / 0.14;
      return q < 1 ? mix(c, 0xffffff, 0.8 * (1 - q)) : u === 0 && v === 0 ? mix(c, 0xffffff, 0.75) : v === 0 || u === 0 ? mix(c, 0xffffff, 0.35) : u === 2 || v === 2 ? mix(c, 0x000000, 0.3) : c;
    }
    case 'circuit': {
      if (frame) return mix(B, A, 0.35);
      const t = TRACE[j][i];
      // the whole chip lights when a pulse gets there
      if (t === 'x') return mix(i === 3 && j === 3 ? 0xffd86a : 0x9fb4c4, 0xffffff, Math.max(0, 0.8 - ((time * 1.8) % 1) * 3));
      if (t !== '#') return B;
      // a pulse runs in from the pads to the chip, a different pad each time
      const d = Math.abs(i - 4) + Math.abs(j - 4), arm = (i < 4 ? 0 : 1) + (j < 4 ? 0 : 2);
      const k = time * 1.8, on = Math.floor(k) % 4 === arm || Math.floor(k + 2) % 4 === arm, at = 7 - (k % 1) * 7;
      return on && Math.abs(d - at) < 1.1 ? 0xffffff : on && d > at ? mix(A, 0xffffff, 0.35) : mix(B, A, 0.55);
    }
    case 'frost': {
      if (frame) return mix(A, B, 0.7);
      const d = Math.max(Math.abs(i - 4), Math.abs(j - 4)), wave = (time * 3) % 9;
      if (FLAKE[j][i] === '#') return Math.abs(d - wave) < 0.8 ? 0xffffff : mix(A, 0xffffff, 0.55);
      const tw = Math.sin(time * 3 + hash2(x, y) * 40);
      return tw > 0.93 ? 0xffffff : mix(B, A, 0.18 + 0.05 * (8 - i - j < 0 ? 0 : 2));
    }
    case 'rain': {
      if (frame) return mix(B, A, 0.4);
      const sp = 5 + hash2(i, 3) * 6, head = (time * sp + hash2(i, 8) * 16) % 16, d = head - j;
      const code = hash2(i + Math.floor(time * 7) * 3, j * 7);
      return d >= 0 && d < 1 ? 0xf0fff4 : d >= 1 && d < 7 ? mix(B, A, (1 - d / 7.5) * (code > 0.25 ? 1 : 0.45)) : B;
    }
    case 'glass': {
      if (frame) return 0x14101c;
      const dx = i - 4, dy = j - 4, m = Math.abs(dx) + Math.abs(dy);
      if (m === 5 || (dx === 0 && m > 2) || (dy === 0 && m > 2) || m === 2) return 0x1c1626;
      const pane = m < 2 ? 8 : (dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0) + (m > 5 ? 4 : 0);
      const lit = Math.max(0, Math.sin(time * 1.6 - pane * 0.9)) ** 3;
      return mix(mix(hsv(0.02 + pane * 0.113, 0.72, 0.86), 0x000000, 0.18), 0xffffff, 0.08 + lit * 0.62);
    }
    case 'abyss': {
      if (frame) return mix(B, 0xffffff, 0.22);
      const top = -0.32 + Math.sin(time * 2.2 + side * 2.6) * 0.09 + Math.sin(time * 3.7 - side * 4) * 0.05;
      if (level < top) return mix(0x0c1524, 0xffffff, level < -0.68 && side < -0.2 ? 0.2 : 0.04);
      if (level < top + 0.2) return mix(A, 0xffffff, 0.65);
      for (let b = 0; b < 4; b++) {
        const q = (time * (0.32 + hash2(b, 2) * 0.25) + hash2(b, 4)) % 1;
        if (Math.round(1 + hash2(b, 6) * 6 + Math.sin(time * 3 + b) * 0.8) === i && Math.round(8 - q * 7) === j) return 0xe8ffff;
      }
      const ray = Math.sin(side * 5 - level * 2 + time * 0.8) > 0.72 ? 0.18 : 0;
      return mix(mix(A, B, Math.min(1, (level - top) * 0.75)), 0xffffff, ray * (1 - level));
    }
    case 'storm': {
      const f = strike(time), n = Math.floor(time / BEAT);
      if (frame) return mix(0x1a1430, A, 0.35 + f * 0.65);
      const at = BOLTS[n % 3][j] + (n % 2 ? 0 : -1) * ((n >> 1) & 1);
      if (f > 0 && i === at) return mix(A, 0xffffff, 0.6 + f * 0.4);
      const cl = Math.sin(i * 0.9 + time * 0.8) + Math.sin(j * 1.3 - time * 0.5) + Math.sin((i + j) * 0.7 + time);
      const c = cl > 0.9 ? mix(B, 0xffffff, 0.22) : cl > -0.4 ? B : mix(B, 0x000000, 0.4);
      return mix(c, A, f * (Math.abs(i - at) === 1 ? 0.7 : 0.35));
    }
    case 'blocks': {
      const q = time % LOOP, n = Math.floor(q / DROP), fl = lineFlash(time);
      if (frame) return mix(0x8a7ad0, 0xffffff, fl);
      const py = j - 5;
      for (let k = 0; k < FILL.length && k <= n; k++) {
        const fall = k === n ? Math.round((1 - Math.min(1, (q - n * DROP) / (DROP * 0.8))) * 7) : 0;
        if (!FILL[k].cells.some(([cx, cy]) => cx === i && cy - fall === py)) continue;
        if (q < FULL + 0.1) return FILL[k].c;
        // the full rows wipe out from the middle
        const w = (q - FULL - 0.1) / 0.35;
        return Math.abs(i - 4) / 4.5 < w ? B : 0xffffff;
      }
      return fl > 0.5 ? mix(B, 0xffe08a, fl * 0.5) : (i + j) & 1 ? B : mix(B, 0xffffff, 0.05);
    }
    case 'gift': {
      const [paper, tie] = wrapOf(time), up = Math.round(lid(time) * 2), dx = x - 5, dy = y - 5;
      // seen from above: the four quarters of the wrapping slide apart and light stands in between
      const c = Math.abs(dx) - up, d = Math.abs(dy) - up;
      if (up && (c < 0 || d < 0)) {
        // a star turns where the bow was
        const a = Math.abs(dx), e = Math.abs(dy), f = Math.floor(time * 7), pt = f & 1 ? a + e < 2 || (a === e && a < 3) : a + e < 2 || (a * e === 0 && a + e < 4);
        if (pt && up > 1) return a + e < 1 ? 0xffffff : 0xfff2b0;
        return hash2(x + f * 3, y + f * 5) > 0.88 ? STAR[Math.floor(hash2(x + f, y) * 6)] : a + e > 5 ? 0xd08a2a : 0xe8a83a;
      }
      const b = !up && dy >= -3 && dy <= 3 ? BOW[dy + 3][x] : '.';
      if (b === '#') return y < 5 ? mix(tie, 0xffffff, 0.45) : tie;
      if (b === 'o') return mix(tie, 0x000000, 0.5);
      const band = c === 0 || d === 0, gleam = Math.abs(x + y - ((time * 16) % 44)) < 1;
      // the bow's shadow, one down and to the right
      const under = !up && dy >= -2 && dy <= 4 && x > 0 && BOW[dy + 2][x - 1] !== '.';
      const q = band ? mix(tie, 0x000000, 0.12) : c === 3 && d === 3 ? mix(paper, tie, 0.55) : paper;
      if (frame || (up && (c === 5 - up || d === 5 - up))) return mix(q, 0x000000, band ? 0.32 : 0.42);
      return gleam ? mix(q, 0xffffff, 0.5) : under ? mix(q, 0x000000, 0.34) : up && (c === 0 || d === 0) ? mix(q, 0xffffff, 0.4) : q;
    }
  }
  return A;
}

/** light a picture skin throws around itself: colour and strength */
export function faceGlow(s: SkinDef, time: number): [number, number] {
  switch (s.kind) {
    case 'circuit': return [s.a, 0.1];
    case 'frost': return [s.a, 0.12];
    case 'rain': return [s.a, 0.2];
    case 'glass': return [hsv(0.02 + ((time * 0.28) % 1), 0.6, 1), 0.2];
    case 'abyss': return [s.a, 0.16];
    case 'storm': return [s.a, 0.14 + strike(time) * 0.4];
    case 'gift': return [lid(time) > 0.9 ? 0xffd86a : wrapOf(time)[0], 0.1 + (lid(time) > 0.9 ? 0.2 : 0)];
    case 'blocks': return [0xffe08a, 0.12 + lineFlash(time) * 0.45];
  }
  return [0, 0];
}

const BLOCK_TRAIL = Object.values(PIECE);
/** the finest skins leave an afterimage when they move: its colour, or null for none */
export function trailOf(s: SkinDef, time: number): number | null {
  switch (s.kind) {
    case 'prism': return hsv(time * 0.25, 0.6, 1);
    case 'glass': return hsv(Math.floor(time * 6) * 0.113, 0.6, 1);
    case 'abyss': return mix(s.a, 0xffffff, 0.2);
    case 'storm': return strike(time) > 0.2 ? 0xffffff : s.a;
    case 'gift': return [0xff4a5a, 0x4ae08a, 0xffd86a][Math.floor(time * 8) % 3];
    case 'blocks': return BLOCK_TRAIL[Math.floor(time * 9) % BLOCK_TRAIL.length];
  }
  return null;
}

const PICTURES = new Set<SkinKind>(['grass', 'brick', 'tetro', 'circuit', 'frost', 'rain', 'glass', 'abyss', 'storm', 'blocks', 'gift']);
export const isPicture = (k: SkinKind) => PICTURES.has(k);
