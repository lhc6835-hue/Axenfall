// The block factory: steel plates cut and fitted like falling pieces, conveyor belts that run on for ever, and one great
// pad marked with warning stripes where the cube starts. Dark and even, so that whatever moves on it is seen at once.
import { noise, pack, rnd, S, toChunk, type Chunk } from './common';

/** ways to fill four by four squares with four pieces, one letter a piece */
const FILLS = [
  'AABBAABBCCDDCCDD', 'AAAABBBBCCCCDDDD', 'AAABACBBCCDBCDDD', 'AAAABBCCBBCCDDDD', 'ABBCABBCADDCADDC', 'AAABCABBCCDBCDDD',
];
/** the faint tint of each piece's steel */
const TINT = [[21, 40, 62], [31, 31, 56], [37, 28, 62], [21, 37, 55], [38, 28, 54], [24, 33, 65], [32, 33, 58]];
const LIT = [[58, 216, 244], [255, 190, 58], [192, 106, 255], [86, 230, 120], [255, 90, 140], [90, 140, 255], [255, 150, 60]];
const C = 16, PAD = 72;

/** is there a belt along this row (or column) of squares, and which way it runs: 0 none, 1, -1 */
export const beltAt = (i: number, down: number) => (Math.abs(i) < 2 || rnd(i, down, 740) > 0.3 ? 0 : rnd(i, down, 741) > 0.5 ? 1 : -1);

/** which piece covers this small square: a number for the piece */
function pieceAt(cx: number, cy: number) {
  const bx = Math.floor(cx / 4), by = Math.floor(cy / 4), h = rnd(bx, by, 742);
  let x = cx - bx * 4, y = cy - by * 4;
  if (h * 8 % 1 > 0.5) x = 3 - x;
  if (h * 16 % 1 > 0.5) y = 3 - y;
  if (h * 32 % 1 > 0.5) [x, y] = [y, x];
  const f = FILLS[Math.floor(rnd(bx, by, 743) * FILLS.length)];
  return ((bx & 4095) * 4096 + (by & 4095)) * 4 + f.charCodeAt(y * 4 + x) - 65;
}

export function bakeFactory(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], X = cx * S, Y = cy * S;
  const across = beltAt(cy, 0), down = beltAt(cx, 1);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 744), rough = noise(wx / 6, wy / 5, 745), stain = noise(wx / 90, wy / 80, 746) + 0.5 * noise(wx / 30, wy / 34, 747);
      let r = 0, g = 0, b = 0, t = 1 + stain * 0.2 + rough * 0.07 + (dot - 0.5) * 0.05, light = 0;
      const pad = Math.max(Math.abs(wx + 0.5), Math.abs(wy + 0.5 - 6));
      const hor = across && y >= 14 && y < 50, ver = !hor && down && x >= 14 && x < 50;
      if (pad < PAD) {
        // the pad: a frame of stripes, then rings of plates round a great square piece
        if (pad > PAD - 9) {
          const s = ((wx + wy) % 14 + 14) % 14 < 7;
          [r, g, b] = pad > PAD - 1.5 || pad < PAD - 7.5 ? [12, 13, 24] : s ? [92, 70, 30] : [22, 21, 34];
        } else {
          const q = Math.floor(pad / 16), lx = ((wx % 16) + 16) % 16, ly = (((wy - 6) % 16) + 16) % 16, edge = Math.min(lx, ly, 15 - lx, 15 - ly);
          [r, g, b] = q === 0 ? [44, 46, 78] : q & 1 ? [26, 29, 52] : [32, 34, 60];
          if (edge < 1) t *= lx < 1 || ly < 1 ? 1.35 : 0.6;
          if (q === 2 && Math.abs(pad - 40) < 1) { [r, g, b] = [58, 170, 200]; t *= 0.5; light = 150; }
          if (q < 2 && Math.max(Math.abs(lx - 7.5), Math.abs(ly - 7.5)) < 2.6) t *= 1.3;
        }
      } else if (hor || ver) {
        // a belt: rails, rubber ribs, and chevrons that light runs along
        const q = hor ? y - 14 : x - 14, along = hor ? wx : wy, way = hor ? across : down, m = Math.min(q, 35 - q);
        if (m < 4) {
          [r, g, b] = m === 0 ? [10, 11, 20] : m === 1 ? [70, 78, 112] : [38, 42, 66];
          if (m >= 2 && ((along % 32) + 32) % 32 < 2) t *= 0.55;
        } else {
          [r, g, b] = [17, 19, 32];
          if (((along % 8) + 8) % 8 < 1) t *= 0.62;
          const c = Math.abs(q - 17.5), u = (((way * along + c) % 32) + 32) % 32;
          if (c < 9 && u < 3.2) {
            [r, g, b] = [30, 62, 84];
            veins.push(i, way * along * 0.098);
          }
        }
      } else {
        const sx = Math.floor(wx / C), sy = Math.floor(wy / C), lx = wx - sx * C, ly = wy - sy * C, id = pieceAt(sx, sy), n = rnd(id % 65521, Math.floor(id / 65521), 748), kind = Math.floor(n * 7);
        [r, g, b] = TINT[kind];
        t *= 0.92 + ((n * 53) % 1) * 0.2;
        // only the outline of a whole piece is cut into the floor
        const L = lx < 2 && pieceAt(sx - 1, sy) !== id, R = lx > 13 && pieceAt(sx + 1, sy) !== id, U = ly < 2 && pieceAt(sx, sy - 1) !== id, D = ly > 13 && pieceAt(sx, sy + 1) !== id;
        const rim = Math.min(L ? lx : 9, R ? 15 - lx : 9, U ? ly : 9, D ? 15 - ly : 9), lit = (n * 131) % 1 < 0.085;
        if (rim === 0) t = 0.42;
        else if (rim === 1) t *= L || U ? 1.42 : 0.68;
        // inside corners of the outline
        else if ((lx < 1 || ly < 1) && !lit) t *= 0.9;
        if (lit && rim === 1) {
          const q = LIT[kind];
          [r, g, b] = [q[0] * 0.42, q[1] * 0.42, q[2] * 0.42];
          t = 1;
          light = 170;
        }
        // screws, and plates with a tread
        const m = Math.max(Math.abs(lx - 7.5), Math.abs(ly - 7.5));
        if ((n * 17) % 1 < 0.2 && m < 5.5) { if ((lx + ly) % 4 < 1) t *= 1.24; } else if (m < 1.1) t *= 0.66;
        if (dot > 0.996) t *= 0.7;
      }
      px[i] = pack(r * t, g * t, b * t, light);
    }
  return toChunk(px, veins, []);
}
