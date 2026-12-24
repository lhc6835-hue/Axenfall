// The frost spire's floor: one sheet of old ice, worked out pixel by pixel from its world position, so no two
// places look alike. It is baked in small squares, kept, and lit every frame: something drifts far below the
// surface, light runs along the fractures and the sky's glow slides over whatever is smooth enough to hold it.
import { DEEP, eCell, eD, eId, eLit, eSide, ln, noise, pack, plate, rnd, S, step, toChunk, type Chunk } from './common';

// ---------------- the spire's seal, frozen in ----------------
const SEAL = 74;
export function sealAt(i: number, j: number): [number, number, number] | null {
  if (i === 0 && j === 0) return [0, 6, 0];
  if (rnd(i, j, 90) > 0.6) return null;
  return [(i + (rnd(i, j, 91) - 0.5) * 0.5) * 560, (j + (rnd(i, j, 92) - 0.5) * 0.5) * 420, rnd(i, j, 93) * 1.05];
}
/** 0..1: how deep the inlay is cut here */
function seal(dx: number, dy: number, turn: number) {
  const r = Math.hypot(dx, dy);
  if (r > SEAL) return 0;
  let k = Math.max(ln(r - 71, 0.9), ln(r - 64, 0.3), ln(r - 21, 0.5));
  const six = Math.PI / 3;
  let a = Math.atan2(dy, dx) + turn;
  a = Math.abs(((a % six) + six * 1.5) % six - six / 2);
  const u = r * Math.cos(a), v = r * Math.sin(a);
  // short strokes between the two outer rings
  const b = (Math.atan2(dy, dx) + turn) / (Math.PI / 24), f = b - Math.round(b);
  if (r > 65 && r < 70) k = Math.max(k, ln(f * r * (Math.PI / 24), 0.25) * 0.8);
  // a snow crystal: stem, three pairs of branches, a hexagon at its heart
  if (r < 61) {
    if (u > 4) k = Math.max(k, ln(v, 0.45));
    for (const [at, len] of [[24, 9], [35, 13], [46, 9]]) {
      const t = (u - at) * 0.5 + v * 0.866;
      if (t > 0 && t < len) k = Math.max(k, ln((u - at) * 0.866 - v * 0.5, 0.35));
    }
    const hx = r * Math.cos(six / 2 - a);
    k = Math.max(k, ln(hx - 11, 0.4));
  }
  return k;
}

// ---------------- frost flowers ----------------
type Seg = [number, number, number, number, number];
const ferns = new Map<string, Seg[]>();
const FERN = 104;
function fern(i: number, j: number): Seg[] {
  const key = i + ',' + j;
  let out = ferns.get(key);
  if (out) return out;
  if (ferns.size > 400) ferns.clear();
  out = [];
  ferns.set(key, out);
  if (rnd(i, j, 60) > 0.5) return out;
  let n = 0;
  const q = () => rnd(i * 131 + n++, j, 61);
  const x = (i + q()) * FERN, y = (j + q()) * FERN, R = 9 + q() * q() * 26, turn = q() * 6.28;
  // some are whole stars, some only a fan of a few arms
  const arms = q() < 0.45 ? 6 : 2 + Math.floor(q() * 3), gap = 0.36 + q() * 0.16, spread = 0.7 + q() * 0.4, curl = (q() - 0.5) * 0.5;
  for (let a = 0; a < arms; a++) {
    const L = R * (0.6 + q() * 0.4);
    let px = x, py = y, an = turn + (a * Math.PI) / 3;
    const cut = Math.max(3, Math.round(L / 3.4));
    for (let s = 0; s < cut; s++) {
      const k = s / cut, nx = px + Math.cos(an) * (L / cut), ny = py + Math.sin(an) * (L / cut);
      out.push([px, py, nx, ny, 0.5 * (1 - k * 0.6)]);
      const bl = L * gap * (1 - k) * (0.6 + q() * 0.5);
      if (s && bl > 1.6)
        for (const sd of [-1, 1]) out.push([nx, ny, nx + Math.cos(an + sd * spread) * bl, ny + Math.sin(an + sd * spread) * bl, 0.34 * (1 - k * 0.7)]);
      px = nx;
      py = ny;
      an += curl / cut;
    }
  }
  return out;
}

// ---------------- baking ----------------
const SNOW = [[41, 58, 88], [54, 75, 108], [66, 90, 124], [98, 128, 160]];
export function bakeIce(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [];
  const X = cx * S, Y = cy * S;
  const frost = new Float32Array(S * S);
  for (let j = Math.floor((Y - 40) / FERN); j <= Math.floor((Y + S + 40) / FERN); j++)
    for (let i = Math.floor((X - 40) / FERN); i <= Math.floor((X + S + 40) / FERN); i++)
      for (const [ax, ay, bx, by, a] of fern(i, j)) {
        if (Math.max(ax, bx) < X || Math.min(ax, bx) > X + S || Math.max(ay, by) < Y || Math.min(ay, by) > Y + S) continue;
        const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1;
        for (let q = 0; q <= n; q++) {
          const fx = Math.floor(ax + ((bx - ax) * q) / n) - X, fy = Math.floor(ay + ((by - ay) * q) / n) - Y;
          if (fx >= 0 && fy >= 0 && fx < S && fy < S) frost[fy * S + fx] = Math.max(frost[fy * S + fx], a);
        }
      }
  const seals: [number, number, number][] = [];
  for (let j = Math.round(Y / 420) - 1; j <= Math.round(Y / 420) + 1; j++)
    for (let i = Math.round(X / 560) - 1; i <= Math.round(X / 560) + 1; i++) {
      const q = sealAt(i, j);
      if (q && q[0] > X - SEAL && q[0] < X + S + SEAL && q[1] > Y - SEAL && q[1] < Y + S + SEAL) seals.push(q);
    }
  const snowAt = (x: number, y: number) => noise(x / 128, y / 96, 21) + 0.4 * noise(x / 37, y / 30, 22) + 0.13 * noise(x / 9, y / 8, 23);
  // the wind combs what has settled into ridges
  const comb = (x: number, y: number) => {
    const a = (y * 0.94 - x * 0.34 + noise(x / 34, y / 26, 31) * 22 + noise(x / 15, y / 12, 32) * 4) / 15;
    return a - Math.floor(a);
  };

  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, dot = rnd(wx, wy, 1);
      // the body of the ice: slow clouds of depth, a cold green where it is thin
      const big = noise(wx / 210, wy / 170, 2) + 0.5 * noise(wx / 74, wy / 62, 3), thin = step(noise(wx / 150, wy / 130, 4), -0.05, 0.5);
      const grainN = noise((wx + wy * 0.4) / 30, (wy - wx * 0.25) / 7, 5);
      let t = 0.44 + big * 0.62 + grainN * 0.1;
      // fractures bend a little and shiver a little
      const jx = noise(wx / 26, wy / 26, 6) * 9 + noise(wx / 6, wy / 6, 7) * 2, jy = noise(wx / 26, wy / 26, 8) * 9 + noise(wx / 6, wy / 6, 9) * 2;
      plate((wx + jx) / 138, (wy + jy) / 112, 10);
      const d1 = eD * 122, id1 = eId, side1 = eSide, lit1 = eLit;
      t += (eCell - 0.5) * 0.16;
      let r = 13 + 15 * t, g = 21 + 27 * t + 7 * thin, b = 36 + 40 * t + 4 * thin, gloss = 0.75 + 0.25 * grainN;
      let add = 0, dark = 0, vein = -1;
      const open1 = id1 < 0.3 ? 0 : step(noise(wx / 60, wy / 60, 11 + Math.floor(id1 * 8)), -0.42, 0.05);
      if (open1 > 0) {
        const w = 0.35 + (id1 - 0.3) * 1.7 * open1;
        if (d1 < w) {
          dark = 0.75 * open1;
          vein = id1 * 40;
        } else if (d1 < w + 1.05) add += (lit1 > 0 ? 0.3 : 0.62) * open1;
        // the fracture leans: its plane shows through the ice on one side only
        const lean = 5 + id1 * 13;
        if (side1 && d1 < lean) add += (1 - d1 / lean) ** 2 * open1 * (0.2 + 0.18 * noise(wx / 5, wy / 9, 12));
      }
      // where the sheet took a blow it is shattered finer, and finer still
      const hurt = noise(wx / 170, wy / 140, 13) + 0.3 * noise(wx / 40, wy / 40, 14);
      if (hurt > 0.06) {
        plate((wx + jx * 0.6) / 47, (wy + jy * 0.6) / 40, 15);
        const d2 = eD * 43, o2 = eId < 0.34 ? 0 : step(hurt, 0.06, 0.3) * step(noise(wx / 24, wy / 24, 16), -0.4, 0.1);
        if (d2 < 0.62) {
          add += 0.42 * o2;
          if (o2 > 0.5 && vein < 0) vein = eId * 40;
        } else if (eSide && d2 < 6) add += (1 - d2 / 6) ** 2 * 0.13 * o2;
        if (hurt > 0.3) {
          plate(wx / 15, wy / 13, 17);
          if (eD * 14 < 0.5 && eId > 0.45) add += 0.2 * step(hurt, 0.3, 0.46);
        }
      }
      // air caught on its way up
      const airy = noise(wx / 58, wy / 74, 18);
      if (airy > 0.2) {
        const sway = noise(wy / 23, wx / 90, 29) * 9, cw = 15, bi = Math.floor((wx + sway) / cw), bj = Math.floor((wy + rnd(bi, 0, 30) * 40) / 9);
        const big1 = rnd(bi, bj, 20), br = 0.6 + big1 * big1 * 2.9;
        if (rnd(bi, bj, 19) < (airy - 0.12) * 2.2) {
          const ox = wx + sway - (bi + 0.5) * cw - (rnd(bi, bj, 24) - 0.5) * 6, oy = wy + rnd(bi, 0, 30) * 40 - (bj + 0.5) * 9 - (rnd(bi, bj, 25) - 0.5) * 1.6, bd = Math.hypot(ox, oy);
          if (br < 1.2) add += bd < 0.75 ? 0.3 : 0;
          else if (bd < br + 0.4) add += bd > br - 0.75 ? (ox + oy < -br * 0.5 ? 0.46 : ox + oy > br * 0.8 ? 0.1 : 0.2) : 0.05;
        }
      }
      // the seal: a channel cut in the floor long before it froze
      for (const [sx, sy, turn] of seals) {
        const wear = 0.55 + 0.75 * noise(wx / 17, wy / 17, 26) + 0.4 * noise(wx / 50, wy / 50, 27);
        const k = seal(wx - sx, wy - sy, turn), under = seal(wx - sx - 1, wy - sy - 1, turn);
        add += k * 0.62 * Math.max(0.15, wear);
        dark = Math.max(dark, (under - k) * 0.45);
        const rr = Math.hypot(wx - sx, wy - sy);
        if (rr < 68) { r += 2; g += 5 * (1 - rr / 90); b += 9 * (1 - rr / 90); }
        if (k > 0.8 && wear > 0.5) vein = 40 + rr * 0.09;
      }
      add += frost[y * S + x];
      r += (150 - r) * add * 0.62;
      g += (206 - g) * add * 0.62;
      b += (228 - b) * add * 0.62;
      const q = 1 - Math.max(0, dark);
      r = 5 + (r - 5) * q;
      g = 10 + (g - 10) * q;
      b = 20 + (b - 20) * q;
      // snow the wind left: thin and grainy at the rim, soft and shaded where it lies deep
      const s = snowAt(wx, wy), lie = s - 0.17 + (dark > 0.4 ? -0.09 : 0);
      if (lie > -0.1) {
        const near = snowAt(wx - 1.6, wy - 2) - 0.17, far = snowAt(wx + 1.4, wy + 1.8) - 0.17;
        if (lie > 0) {
          const ridge = comb(wx, wy), deepS = step(lie, 0.02, 0.26);
          // 0 shade, 1 body, 2 light, 3 crest
          let f = 1.25 + (s - snowAt(wx - 5, wy - 6)) * 4.2 + deepS * 0.6;
          // a line starts and dies out again, bright along its lip and dim just behind it
          const run = step(noise(wx / 21, wy / 15, 33), 0.02, 0.22) * step(deepS, 0.15, 0.6);
          if (run > 0.3) f += ridge < 0.08 ? 1 : ridge > 0.9 ? -0.8 : 0;
          if (near < 0) f = 2.9;
          else if (far < 0) f = 0.1;
          const lv = Math.max(0, Math.min(3, Math.floor(f + (dot - 0.5) * 0.34)));
          const thinS = lie < 0.035 && dot > 0.72 ? 0.35 : 0.93;
          r += (SNOW[lv][0] - r) * thinS;
          g += (SNOW[lv][1] - g) * thinS;
          b += (SNOW[lv][2] - b) * thinS;
          gloss = 0.14;
          vein = -1;
        } else {
          // the drift's own shadow, then a scatter of grains
          if (near > 0 || snowAt(wx - 2.6, wy - 3.2) > 0.17) {
            r *= 0.7;
            g *= 0.72;
            b *= 0.78;
          }
          if (dot < step(lie, -0.1, 0.01) * 0.3) {
            r += (SNOW[1][0] - r) * 0.7;
            g += (SNOW[1][1] - g) * 0.7;
            b += (SNOW[1][2] - b) * 0.7;
          }
        }
      }
      const i = y * S + x;
      px[i] = pack(r, g, b, gloss * 200);
      if (vein >= 0) veins.push(i, vein + wx * 0.045 + wy * 0.03);
      if (dot > 0.9991) grain.push(wx, wy, rnd(wx, wy, 28) * 6.28);
    }
  return toChunk(px, veins, grain);
}

/** what lies under the ice, seen through it: pale drowned shapes, repeating far apart and never in step with the floor */
export function bakeDeep() {
  const d = new Uint8Array(DEEP * DEEP);
  for (let y = 0; y < DEEP; y++)
    for (let x = 0; x < DEEP; x++) {
      const a = noise(x / 64, y / 64, 40, 4) + 0.5 * noise(x / 32, y / 32, 41, 8) + 0.25 * noise(x / 16, y / 16, 42, 16);
      const ridge = 1 - Math.min(1, Math.abs(noise(x / 64 + a * 0.4, y / 64, 43, 4)) * 9);
      d[y * DEEP + x] = Math.max(0, Math.min(255, 70 * step(a, -0.1, 0.7) + 60 * ridge * ridge * step(a, -0.35, 0.3)));
    }
  return d;
}
