// The throne at the end: a polished black floor laid in four-square pieces, the breaks in it filled with gold, and a
// few pieces missing altogether, with nothing but stars beneath. The great seal of the three kings lies at its middle.
import { eD, eId, h32, ln, noise, pack, plate, rnd, S, step, toChunk, type Chunk } from './common';

export const C = 22;
/** every way four pieces fill a square of sixteen cells */
const LAID = '0000111122223333 0000111122332233 0000111123332223 0000111122232333 0000112211223333 0000112211323332 0000111231223332 0000122211231333 0000122211321333 0000112231123332 0000122211123333 0000112213221333 0000112212231333 0000112312231233 0000112213321332 0000111233123322 0000122312231133 0000123312231123 0000122213321133 0000122212331133 0000111213223332 0000111213323322 0000111212223333 0123012301230123 0122012201330133 0122012301230133 0122013201320133 0112011203320332 0112011203220333 0111021302230233 0111021302330223 0122011201320333 0122011203120333 0112013201320332 0112012201320333 0112012201230333 0111022102230333 0111022103220333 0111022102330233 0111023102330223 0122012201130333 0111012203220333 0111012202230333 0111012302230233 0111012203320332 0112031203120332 0012001233123312 0011001122223333 0011001122332233 0011001123332223 0011001122232333 0011001233123322 0012001231123332 0011002122213333 0011002133213322 0001203122312331 0001203123312231 0001201122312333 0001201122213333 0001201123312233 0001201122132333 0111001203223332 0111001203323322 0111001202223333 0111002102223333 0111002103223332 0112001203123332 0111001230223332 0111002130223332 0112001230123332 0011200122312333 0011200122213333 0011200123312233 0111000122223333 0111000122332233 0111000123332223 0111000122232333 0012031203123312 0011021102223333 0011021102332233 0012011203123332 0011011203223332 0011011203323322 0011011202223333 0012011201323332 0012011201223333 0011021302132233 0011022102213333 0011023102312233 0001220122313331 0001220132213331 0001220123312331 0001230123312231 0001220122113333 0001220123112333 0112011200323332 0112011200223333 0122011200123333 0111022100223333 0111012200223333 0111012200323332 0001022132213331 0001022122313331 0001023122312331 0001022133213321 0001021122213333 0001021122312333 0001021122132333 0001022122113333 0001011122223333 0001011122332233 0001011123332223 0001011122232333 0012301230123312 0011201120332233 0011201320132233 0011203120312233'.split(' ');

/** which piece covers cell (i, j) */
export function piece(i: number, j: number) {
  const bj = Math.floor(j / 4), q = i + (h32(bj, 3, 401) & 3), bi = Math.floor(q / 4);
  const plan = LAID[h32(bi, bj, 402) % LAID.length];
  return h32(bi * 4 + +plan[(j - bj * 4) * 4 + (q - bi * 4)], bj, 403);
}

// ---------------- the seal ----------------
export const SEAL = 92;
export function sealAt(i: number, j: number): [number, number, number] | null {
  if (i === 0 && j === 0) return [0, 0, 0];
  if (rnd(i, j, 410) > 0.45) return null;
  return [(i + (rnd(i, j, 411) - 0.5) * 0.4) * 760, (j + (rnd(i, j, 412) - 0.5) * 0.4) * 600, rnd(i, j, 413) * 6.283];
}
const seg = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - dx * t, py - ay - dy * t);
};
const CORNER = [0, 1, 2].map((i) => {
  const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
  return [Math.cos(a) * 56, Math.sin(a) * 56];
});
/** gold 0..1 at a spot of the seal */
export function seal(x: number, y: number) {
  const r = Math.hypot(x, y);
  if (r > SEAL) return 0;
  let k = Math.max(ln(r - 88, 1), ln(r - 81, 0.3), ln(r - 72, 0.55));
  const an = Math.atan2(y, x) / (Math.PI * 2);
  if (r > 74 && r < 80) {
    // a run of small marks between the rings, some left out
    const n = an * 60, f = Math.abs(n - Math.round(n)) * ((r * Math.PI * 2) / 60);
    if (rnd(((Math.round(n) % 60) + 60) % 60, 1, 414) > 0.25) k = Math.max(k, ln(f, 0.7) * 0.9);
  }
  const ds = CORNER.map(([a, b]) => Math.hypot(x - a, y - b)), near = Math.min(...ds);
  // three sockets, joined by lines that stop at their rims
  k = Math.max(k, ln(near - 15, 0.7), ln(near - 11.5, 0.25));
  if (near > 16)
    for (let i = 0; i < 3; i++) {
      const [ax, ay] = CORNER[i], [bx, by] = CORNER[(i + 1) % 3];
      k = Math.max(k, ln(seg(x, y, ax, ay, bx, by), 0.5), ln(seg(x, y, -ax * 1.28, -ay * 1.28, bx * 0.4, by * 0.4), 0.1) * 0.5);
    }
  // each socket holds the mark of its king
  const i = ds.indexOf(near), u = x - CORNER[i][0], v = y - CORNER[i][1];
  if (near < 11) {
    if (i === 0) k = Math.max(k, ln(Math.max(Math.abs(u), Math.abs(v)) - 6, 0.6), Math.max(Math.abs(u), Math.abs(v)) < 2 ? 0.9 : 0);
    else if (i === 1) k = Math.max(k, ln((Math.abs(u) * 1.8 + Math.abs(v) - 9) * 0.6, 0.55), Math.abs(u) * 1.8 + Math.abs(v) < 3.4 ? 0.9 : 0);
    else k = Math.max(k, ln(Math.max(Math.abs(u), Math.abs(v), (Math.abs(u) + Math.abs(v)) * 0.707) - 6.5, 0.6), near < 2 ? 0.9 : 0);
  }
  // the cube at the heart, cut into its cells
  const m = Math.max(Math.abs(x), Math.abs(y));
  k = Math.max(k, ln(m - 19, 0.9));
  if (m < 18) k = Math.max(k, ln((((x + 18.5) % 6) + 6) % 6 - 3, 0.05) * 0.3, ln((((y + 18.5) % 6) + 6) % 6 - 3, 0.05) * 0.3, ln((Math.abs(x) + Math.abs(y) - 9) * 0.7, 0.7));
  return k;
}

export function bakeThrone(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S;
  const seals: [number, number, number][] = [];
  for (let j = Math.round(Y / 600) - 1; j <= Math.round(Y / 600) + 1; j++)
    for (let i = Math.round(X / 760) - 1; i <= Math.round(X / 760) + 1; i++) {
      const q = sealAt(i, j);
      if (q && q[0] > X - SEAL && q[0] < X + S + SEAL && q[1] > Y - SEAL && q[1] < Y + S + SEAL) seals.push(q);
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 420);
      const ci = Math.floor(wx / C), cj = Math.floor(wy / C), u = wx - ci * C, v = wy - cj * C, me = piece(ci, cj);
      // how far to where this piece ends
      let d = 99, lit = 0;
      const sx = u < C / 2 ? -1 : 1, sy = v < C / 2 ? -1 : 1, du = sx < 0 ? u : C - 1 - u, dv = sy < 0 ? v : C - 1 - v;
      const ex = piece(ci + sx, cj) !== me, ey = piece(ci, cj + sy) !== me;
      if (ex) { d = du; lit = sx < 0 ? 1 : 0; }
      if (ey && dv < d) { d = dv; lit = sy < 0 ? 1 : 0; }
      if (!ex && !ey && piece(ci + sx, cj + sy) !== me && Math.max(du, dv) < d) { d = Math.max(du, dv); lit = sx + sy < 0 ? 1 : 0; }
      const home = Math.hypot(wx, wy), id = rnd(me, 0, 421), id2 = rnd(me, 1, 421), id3 = rnd(me, 2, 421);
      const cloud = noise(wx / 150, wy / 130, 422) + 0.5 * noise(wx / 52, wy / 47, 423), fine = noise(wx / 6, wy / 6, 424);

      if (id < 0.05 && home > 120) {
        // the piece is gone: night below, a pale edge where it was
        const neb = Math.max(0, noise(wx / 46, wy / 40, 425) + 0.35 * noise(wx / 15, wy / 15, 426));
        let r = 6 + neb * 46, g = 6 + neb * 26, b = 16 + neb * 74, a = 0;
        if (dot > 0.985) { const s = (dot - 0.985) * 66; r += 170 * s; g += 165 * s; b += 190 * s; a = 90 * s; }
        if (d < 1) { r = 122; g = 90; b = 44; } else if (d < 5 && lit) { const q = 0.35 + d * 0.13; r *= q; g *= q; b *= q; }
        px[i] = pack(r, g, b, a);
        if (dot > 0.9975 && d > 4) grain.push(wx, wy, rnd(wx, wy, 427) * 6.28);
        continue;
      }
      let t = 1 + (id2 - 0.5) * 0.3 + cloud * 0.3 + fine * 0.05 + (dot - 0.5) * 0.05;
      let r = 21, g = 18, b = 29, gloss = 150 + cloud * 60 + fine * 22;
      if (id3 > 0.82) { r = 27; g = 22; b = 30; } else if (id3 < 0.2) { r = 17; g = 18; b = 30; }
      // smoke in the marble, its own in every piece
      const warp = noise(wx / 23 + id * 90, wy / 23 + id2 * 90, 428), w1 = Math.abs(noise(wx / 38 + id3 * 70 + warp, wy / 30 + warp * 1.2, 429)), w2 = Math.abs(noise(wx / 17 + id * 40 - warp, wy / 21 + id * 40, 430));
      const drift = step(noise(wx / 58 + id * 30, wy / 50 + id2 * 30, 437), -0.12, 0.34), smoke = drift * (step(0.05 - w1, 0, 0.05) * 0.3 + step(0.03 - w2, 0, 0.03) * 0.14);
      r += 62 * smoke; g += 58 * smoke; b += 78 * smoke;
      let gold = 0, run = -1;
      if (d < 1) { t *= 0.38; gloss *= 0.2; }
      else if (d < 2) t *= lit ? 1.75 : 0.72;
      else if (id2 < 0.1 && d < 6 && d >= 4) gold = 0.34 * (0.6 + fine);
      // where the floor once broke, gold was poured in
      const bent = noise(wx / 26, wy / 26, 431) * 13, bent2 = noise(wx / 24, wy / 24, 432) * 13;
      plate((wx + bent) / 118, (wy + bent2) / 104, 433);
      if (eId > 0.42) {
        const e = eD * 110, half = (0.35 + eId * 0.85) * (0.55 + 0.9 * Math.max(0, noise(wx / 34, wy / 34, 434) + 0.35));
        if (e < half) { gold = 0.72 + fine * 0.3; run = (wx * 0.7 + wy) * 0.045 + eId * 20; }
        else if (e < half + 1.1) t *= 0.5;
      }
      for (const [kx, ky, turn] of seals) {
        const ax = wx - kx, ay = wy - ky, cs = Math.cos(turn), sn = Math.sin(turn), qx = ax * cs + ay * sn, qy = ay * cs - ax * sn, rr = Math.hypot(ax, ay);
        if (rr > SEAL) continue;
        const k = seal(qx, qy), wear = 0.72 + 0.6 * noise(wx / 17, wy / 17, 435);
        t *= 1 - 0.45 * Math.max(0, seal(qx - 1, qy - 1) - k);
        if (gold > 0 && k < 0.3) gold *= 0.4;
        gold = Math.max(gold, k * 0.8 * Math.max(0.2, Math.min(1, wear)));
        if (k > 0.7) run = rr * 0.07 + Math.atan2(ay, ax) * 2;
        if (rr < 87) { r += 4; g += 2; }
      }
      r *= t; g *= t; b *= t;
      r += (186 - r) * gold; g += (134 - g) * gold; b += (58 - b) * gold;
      px[i] = pack(r, g, b, Math.max(0, Math.min(255, gloss)));
      if (run >= 0) veins.push(i, run);
      if (dot > 0.9995 && d > 2) grain.push(wx, wy, rnd(wx, wy, 436) * 6.28);
    }
  return toChunk(px, veins, grain);
}
