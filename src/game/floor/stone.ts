// The midnight corridor: old violet flagstones, worn and cracked, a clock of tarnished silver let into them, and
// moonlight falling through tall windows nobody can see.
import { eD, eId, ln, noise, pack, plate, rnd, S, sD, sH, sKey, slab, sLit, step, sU, sV, sW, toChunk, type Chunk } from './common';

// ---------------- windows ----------------
/** moonlight 0..1 from the window laid at (0,0): three pointed lights, leaded, slanting across the floor */
export function moon(dx: number, dy: number) {
  if (dy < -58 || dy > 56) return 0;
  const u = dx - dy * 0.52;
  if (u < -48 || u > 48) return 0;
  const n = Math.round(u / 30);
  if (n < -1 || n > 1) return 0;
  const a = Math.abs(u - n * 30), top = n ? -38 : -54;
  // the further from the sill, the softer the edge
  const soft = 1 + (50 - dy) * 0.018;
  const arch = Math.min(12, Math.sqrt(Math.max(0, dy - top)) * 2.9);
  let k = step(arch - a, 0, soft * 1.6) * step(50 - dy, 0, 2.5);
  if (k <= 0) return 0;
  k *= 1 - 0.8 * ln(((((dy + 50) % 19) + 19) % 19) - 9.5, 0.4 * soft);
  k *= 1 - 0.8 * ln(a, 0.35 * soft);
  return k;
}
export function windowAt(i: number, j: number): [number, number, number, number] | null {
  if (rnd(i, j, 120) > 0.62) return null;
  const x = (i + 0.5 + (rnd(i, j, 121) - 0.5) * 0.5) * 270, y = (j + 0.5 + (rnd(i, j, 122) - 0.5) * 0.5) * 210;
  return [x, y, 0.55 + rnd(i, j, 123) * 0.45, 0.85 + rnd(i, j, 124) * 0.35];
}

// ---------------- the clock ----------------
export const CLOCK = 80;
export function clockAt(i: number, j: number): [number, number, number] | null {
  if (i === 0 && j === 0) return [0, 6, 0];
  if (rnd(i, j, 130) > 0.5) return null;
  return [(i + (rnd(i, j, 131) - 0.5) * 0.5) * 620, (j + (rnd(i, j, 132) - 0.5) * 0.5) * 470, Math.floor(rnd(i, j, 133) * 12) * (Math.PI / 6)];
}
export function clock(dx: number, dy: number, turn: number) {
  const r = Math.hypot(dx, dy);
  if (r > CLOCK) return 0;
  let k = Math.max(ln(r - 77, 0.9), ln(r - 69, 0.35), ln(r - 49, 0.5), ln(r - 15, 0.4));
  const an = Math.atan2(dy, dx) + Math.PI / 2 + turn, at = (n: number) => {
    const q = (an * n) / (Math.PI * 2), f = q - Math.round(q);
    return (f * Math.PI * 2 * r) / n;
  };
  if (r > 70 && r < 76) k = Math.max(k, ln(at(60), 0.25) * 0.85);
  // the hours: a tall stroke between two short ones on the quarters, a single one elsewhere
  if (r > 53 && r < 66) {
    const h = ((Math.round((an * 6) / Math.PI) % 12) + 12) % 12, d = at(12);
    k = Math.max(k, ln(d, 0.75));
    if (h % 3 === 0 && r > 55 && r < 64) k = Math.max(k, ln(Math.abs(d) - 4, 0.4));
  }
  // twelve points between the rings, and rays between them
  if (r > 17 && r < 46) {
    const d = Math.abs(at(12)), e = Math.abs(at(4));
    k = Math.max(k, ln(d - (46 - r) * 0.13, 0.25) * 0.75, e < (46 - r) * 0.13 ? 0.42 : 0);
  }
  // the moon at its heart
  if (r < 13) {
    const inner = Math.hypot(dx - 4.5, dy + 2.5);
    if (r < 11 && inner > 9) k = Math.max(k, 0.9);
  }
  // both hands stand at midnight
  const hx = dx * Math.cos(turn) - dy * Math.sin(turn), hy = dx * Math.sin(turn) + dy * Math.cos(turn);
  if (hy < -15 && hy > -62) k = Math.max(k, ln(Math.abs(hx) - Math.max(0, 2.6 - Math.abs(hy + 38) * 0.11), 0.4));
  return k;
}

// ---------------- small carvings ----------------
function carving(u: number, v: number, w: number, h: number, kind: number) {
  const x = u - w / 2 + 0.5, y = v - h / 2 + 0.5, r = Math.hypot(x, y), R = Math.min(w, h) * 0.34;
  let k = ln(Math.max(Math.abs(x) - w / 2, Math.abs(y) - h / 2) + 4.5, 0.2) * 0.7;
  if (kind === 0) {
    k = Math.max(k, ln(r - R, 0.35));
    if (r < R - 2 && Math.hypot(x - R * 0.42, y + R * 0.2) > R * 0.72) k = Math.max(k, 0.8);
  } else if (kind === 1) {
    // a four-pointed star
    const q = Math.sqrt(Math.abs(x)) + Math.sqrt(Math.abs(y));
    k = Math.max(k, ln((q - Math.sqrt(R * 1.2)) * 2.4, 0.45), ln(r - 1, 0.5));
  } else k = Math.max(k, ln(Math.abs(x) + Math.abs(y) - R, 0.4), ln(Math.abs(x) + Math.abs(y) - R * 0.55, 0.3));
  return k;
}

export function bakeStone(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), veins: number[] = [], grain: number[] = [], X = cx * S, Y = cy * S;
  const wins: [number, number, number, number][] = [], clocks: [number, number, number][] = [];
  for (let j = Math.floor(Y / 210) - 1; j <= Math.floor(Y / 210) + 1; j++)
    for (let i = Math.floor(X / 270) - 1; i <= Math.floor(X / 270) + 1; i++) {
      const q = windowAt(i, j);
      if (q) wins.push(q);
    }
  for (let j = Math.round(Y / 470) - 1; j <= Math.round(Y / 470) + 1; j++)
    for (let i = Math.round(X / 620) - 1; i <= Math.round(X / 620) + 1; i++) {
      const q = clockAt(i, j);
      if (q && q[0] > X - CLOCK && q[0] < X + S + CLOCK && q[1] > Y - CLOCK && q[1] < Y + S + CLOCK) clocks.push(q);
    }
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, i = y * S + x, dot = rnd(wx, wy, 101);
      const bx = noise(wx / 19, wy / 19, 102) * 2.4, by = noise(wx / 19, wy / 19, 103) * 2.4;
      slab(wx + bx, wy + by, 104, 66, 46);
      const id = rnd(sKey, 0, 105), id2 = rnd(sKey, 1, 105), id3 = rnd(sKey, 2, 105);
      const stain = noise(wx / 120, wy / 96, 106) + 0.5 * noise(wx / 41, wy / 37, 107), rough = noise(wx / 5, wy / 4, 108);
      let t = 1 + (id - 0.5) * 0.28 + stain * 0.36 + rough * 0.13 + (dot - 0.5) * 0.07;
      // corners and edges have been knocked off here and there
      const bite = Math.max(0, noise(wx / 8, wy / 8, 109) - 0.3) * 12 + Math.max(0, noise(wx / 3, wy / 3, 110) - 0.25) * 1.2;
      const d = sD - bite, sunk = id2 < 0.13;
      // the rest of the face is very slightly domed
      t += Math.min(8, d) * 0.008;
      let r = 27, g = 24, b = 46;
      if (id3 > 0.8) { r = 31; g = 25; b = 48; } else if (id3 > 0.6) { r = 24; g = 26; b = 49; }
      let vein = -1, wet = 1;
      if (sunk) t *= 0.8;
      if (d < 0.5) {
        // the joint: deep, and in damp places something grows in it
        t = 0.5 + rough * 0.16;
        const moss = noise(wx / 70, wy / 60, 111) + noise(wx / 9, wy / 9, 112) * 0.5;
        if (moss > 0.14 && dot > 0.3) { r = 24; g = 47; b = 50; t = 0.7 + dot * 0.35; }
        wet = 0.5;
      } else if (d < 1.5) t *= sunk ? (sLit ? 0.64 : 1.14) : sLit ? 1.3 : 0.76;
      else if (sunk && sLit && d < 4) t *= 0.84;
      if (d > 1.4 && dot > 0.993) t *= 0.62;
      // cracks that end at the joint, as they do in stone
      if (id2 > 0.74 && d > 0.6) {
        plate(wx / 31 + id * 50, wy / 27 + id3 * 50, 113);
        const e = eD * 29 - noise(wx / 5, wy / 5, 114) * 0.9, w = 0.35 + eId * 0.55;
        if (eId > 0.36) {
          if (e < w) t *= 0.42;
          else if (e < w + 0.9) t *= 1.2;
        }
      }
      let inlay = 0;
      if (id3 < 0.11 && sW > 21 && sH > 21 && sW < sH * 2 && sH < sW * 2 && d > 1.5) {
        const kind = Math.floor(id * 3), wear = 0.55 + noise(wx / 9, wy / 9, 115) * 0.8, k = carving(sU, sV, sW, sH, kind);
        t *= 1 - 0.4 * Math.max(0, carving(sU - 1, sV - 1, sW, sH, kind) - k);
        inlay = Math.max(inlay, k * 0.34 * Math.max(0.2, wear));
      }
      for (const [kx, ky, turn] of clocks) {
        const wear = 0.62 + 0.7 * noise(wx / 15, wy / 15, 116) + 0.35 * noise(wx / 48, wy / 48, 117);
        const k = clock(wx - kx, wy - ky, turn), under = clock(wx - kx - 1, wy - ky - 1, turn), rr = Math.hypot(wx - kx, wy - ky);
        t *= 1 - 0.5 * Math.max(0, under - k);
        inlay = Math.max(inlay, k * 0.62 * Math.max(0.12, Math.min(1, wear)));
        if (rr < 77) { g += 2; b += 7 * (1 - rr / 110); }
        if (k > 0.75 && wear > 0.55 && d > 0.5) vein = rr * 0.1 + Math.atan2(wy - ky, wx - kx) * 2;
      }
      r *= t;
      g *= t;
      b *= t;
      r += (146 - r) * inlay;
      g += (136 - g) * inlay;
      b += (190 - b) * inlay;
      let light = 0;
      for (const [qx, qy, k, s] of wins) light = Math.max(light, moon((wx - qx) / s, (wy - qy) / s) * k);
      // dust lies in the light, so it is not quite even
      light *= (0.88 + rough * 0.25 + stain * 0.15) * wet;
      px[i] = pack(r, g, b, light * 255);
      if (vein >= 0) veins.push(i, vein);
      if (dot > 0.9994 && d > 2) grain.push(wx, wy, rnd(wx, wy, 118) * 6.28);
    }
  return toChunk(px, veins, grain);
}
