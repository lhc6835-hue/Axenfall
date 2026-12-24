// The square of a toy town on Christmas night: brick laid in patterns under trodden snow, warm window light lying across
// it, sled tracks, and a string of coloured lamps that somebody dropped and nobody picked up.
import { ln, noise, pack, rnd, S, step, toChunk, type Chunk } from './common';

// ---------------- windows ----------------
/** light 0..1 from a window of six panes, slanting over the ground */
function pane(dx: number, dy: number) {
  const u = dx + dy * 0.45, soft = 1 + (dy + 40) * 0.02;
  let k = step(27 - Math.abs(u), 0, soft * 1.8) * step(42 - Math.abs(dy), 0, 2.5);
  if (k <= 0) return 0;
  k *= 1 - 0.85 * ln(u, 0.7 * soft);
  k *= 1 - 0.85 * ln(((((dy + 42) % 28) + 28) % 28) - 0.5, 0.7 * soft);
  return k;
}
function windowAt(i: number, j: number): [number, number, number, number] | null {
  if (rnd(i, j, 420) > 0.56) return null;
  return [(i + 0.5 + (rnd(i, j, 421) - 0.5) * 0.5) * 250, (j + 0.5 + (rnd(i, j, 422) - 0.5) * 0.5) * 200, 0.6 + rnd(i, j, 423) * 0.4, 0.8 + rnd(i, j, 424) * 0.4];
}

// ---------------- the great star let into the square ----------------
const ROSE = 78;
function roseAt(i: number, j: number): [number, number] | null {
  if (!i && !j) return [0, 6];
  return rnd(i, j, 430) > 0.45 ? null : [(i + (rnd(i, j, 431) - 0.5) * 0.5) * 640, (j + (rnd(i, j, 432) - 0.5) * 0.5) * 480];
}
/** 0 nothing, 1 cream, 2 red, 3 green, 4 gold */
function rose(dx: number, dy: number) {
  const r = Math.hypot(dx, dy);
  if (r > ROSE) return 0;
  const an = Math.atan2(dy, dx) + Math.PI / 2, fold = (n: number) => { const q = (an * n) / (Math.PI * 2); return Math.abs(q - Math.round(q)) * ((Math.PI * 2) / n); };
  // a rim striped like candy
  if (r > 69) return r > 76.6 || r < 70.4 ? 4 : ((((an * 18) / (Math.PI * 2) + r * 0.09) % 1) + 1) % 1 < 0.5 ? 2 : 1;
  if (r > 65) return 0;
  // a snow crystal of six arms with side branches
  const a = fold(6), u = r * Math.cos(a), v = r * Math.sin(a);
  if (v < 1.5 && r > 9 && u < 62) return 1;
  for (const [at, len] of [[22, 11], [36, 13], [49, 8]]) {
    const along = (u - at) * 0.62 + v * 0.785, off = Math.abs((u - at) * 0.785 - v * 0.62);
    if (off < 1.15 && along > 0 && along < len) return 1;
  }
  if (Math.abs(u - 14 + v * 0.58) < 1.2) return 4;
  if (r < 7) return Math.abs(dx) + Math.abs(dy) < 6 ? 4 : 0;
  // small diamonds in the spaces between
  const b = Math.abs(a - Math.PI / 6) * r, c = Math.abs(r - 52);
  if (b * 1.2 + c < 7) return b * 1.2 + c < 3.4 ? 4 : 3;
  return 0;
}
const TINT = [[0, 0, 0], [150, 146, 168], [128, 30, 42], [30, 92, 62], [150, 112, 44]];

// ---------------- lines that wander across the whole town ----------------
/** signed distance in pixels to a line without end */
function wander(x: number, y: number, seed: number, s: number) {
  const f = (a: number, b: number) => noise(a / s, b / (s * 0.8), seed) + 0.12 * noise(a / (s * 0.3), b / (s * 0.3), seed + 1), v = f(x, y);
  if (Math.abs(v) > 0.12) return 99;
  const gx = f(x + 1, y) - v, gy = f(x, y + 1) - v;
  return v / Math.max(0.0022, Math.hypot(gx, gy));
}
const LAMP = 11;

const BRICK = [[50, 27, 33], [58, 32, 35], [44, 25, 36], [54, 36, 42]];
const SNOW = [[48, 60, 94], [66, 82, 118], [84, 102, 138], [118, 138, 170]];

export function bakeYule(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), grain: number[] = [], X = cx * S, Y = cy * S;
  const wins: [number, number, number, number][] = [], roses: [number, number][] = [];
  for (let j = Math.floor(Y / 200) - 1; j <= Math.floor(Y / 200) + 1; j++)
    for (let i = Math.floor(X / 250) - 1; i <= Math.floor(X / 250) + 1; i++) {
      const q = windowAt(i, j);
      if (q) wins.push(q);
    }
  for (let j = Math.round(Y / 480) - 1; j <= Math.round(Y / 480) + 1; j++)
    for (let i = Math.round(X / 640) - 1; i <= Math.round(X / 640) + 1; i++) {
      const q = roseAt(i, j);
      if (q && Math.abs(q[0] - X - S / 2) < ROSE + S && Math.abs(q[1] - Y - S / 2) < ROSE + S) roses.push(q);
    }
  const snowAt = (x: number, y: number) => {
    let s = noise(x / 118, y / 92, 401) + 0.42 * noise(x / 36, y / 29, 402) + 0.13 * noise(x / 8, y / 7, 403);
    // the great star has been swept
    for (const [rx, ry] of roses) s -= 0.75 * step(ROSE + 12 - Math.hypot(x - rx, y - ry), 0, 24);
    return s;
  };
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, dot = rnd(wx, wy, 400), rough = noise(wx / 5, wy / 4, 404), stain = noise(wx / 110, wy / 90, 405) + 0.5 * noise(wx / 38, wy / 34, 406);
      // bricks in pairs, each pair at right angles to the next
      const B = 16, qx = Math.floor(wx / B), qy = Math.floor(wy / B), lx = wx - qx * B, ly = wy - qy * B, up = (qx + qy) & 1;
      const a = up ? lx : ly, b = up ? ly : lx, half = a < 8 ? 0 : 1, m = a - half * 8, id = rnd(qx * 2 + half, qy, 407), edge = Math.min(m, 7 - m, b, 15 - b);
      const c = BRICK[Math.floor(id * 4)];
      let t = 0.86 + (id - 0.5) * 0.24 + stain * 0.3 + rough * 0.12 + (dot - 0.5) * 0.08, wet = 1;
      if (edge < 1) (t *= 0.5 + rough * 0.1), (wet = 0.5);
      else if (edge < 2) t *= m < 3 || b < 3 ? 1.22 : 0.84;
      if (edge > 1 && dot > 0.985) t *= 0.7;
      let r = c[0] * t, g = c[1] * t, bl = c[2] * t;
      for (const [rx, ry] of roses) {
        const dx = wx - rx, dy = wy - ry, rr = Math.hypot(dx, dy);
        if (rr > ROSE) continue;
        const kind = rose(dx, dy), under = rose(dx - 1, dy - 1), wear = 0.7 + 0.5 * noise(wx / 13, wy / 13, 408) + 0.3 * noise(wx / 44, wy / 44, 409);
        if (rr < 69) (r = r * 0.55 + 7), (g = g * 0.55 + 9), (bl = bl * 0.55 + 20);
        if (!kind) {
          if (under) (r *= 0.62), (g *= 0.62), (bl *= 0.62);
          continue;
        }
        const k = Math.max(0.25, Math.min(0.86, wear)) * (edge < 1 ? 0.7 : 1), q = TINT[kind];
        r += (q[0] - r) * k;
        g += (q[1] - g) * k;
        bl += (q[2] - bl) * k;
      }
      // snow, trodden thin in places
      const s = snowAt(wx, wy), lie = s + 0.02 + (edge < 1 ? 0.07 : 0);
      if (lie > 0) {
        const near = snowAt(wx - 1.6, wy - 2) + 0.02, far = snowAt(wx + 1.4, wy + 1.8) + 0.02, deep = step(lie, 0.02, 0.3);
        let f = 1.15 + (s - snowAt(wx - 5, wy - 6)) * 4 + deep * 0.75;
        const tr = lie > 0.09 ? wander(wx, wy, 440, 210) : 99, side = Math.abs(Math.abs(tr) - 5);
        // two runners and what they threw up beside them
        if (side < 1.3) f = 0;
        else if (side < 2.4) f += 0.9;
        else if (near < 0) f = 2.8;
        else if (far < 0) f = 0.2;
        const lv = Math.max(0, Math.min(3, Math.floor(f + (dot - 0.5) * 0.36))), thin = lie < 0.05 && dot > 0.66 ? 0.4 : 0.94;
        r += (SNOW[lv][0] - r) * thin;
        g += (SNOW[lv][1] - g) * thin;
        bl += (SNOW[lv][2] - bl) * thin;
        wet = 1.15;
      } else if (snowAt(wx - 2.4, wy - 3) > 0) (r *= 0.72), (g *= 0.72), (bl *= 0.8);
      else if (dot < step(lie, -0.16, 0.01) * 0.28) (r += (SNOW[1][0] - r) * 0.7), (g += (SNOW[1][1] - g) * 0.7), (bl += (SNOW[1][2] - bl) * 0.7);
      // the cord of the dropped string
      const cord = Math.abs(wander(wx, wy, 450, 260));
      if (cord < 0.8) (r = 12), (g = 34), (bl = 28);
      else if (cord < 1.8) (r *= 0.8), (g *= 0.8), (bl *= 0.85);
      let light = 0;
      for (const [qx2, qy2, k, sc] of wins) light = Math.max(light, pane((wx - qx2) / sc, (wy - qy2) / sc) * k);
      light *= (0.86 + rough * 0.2 + stain * 0.1) * wet;
      px[y * S + x] = pack(r, g, bl, Math.min(1, light) * 255);
    }
  // one lamp to every short stretch of cord
  for (let j = Math.ceil(Y / LAMP); j * LAMP < Y + S; j++)
    for (let i = Math.ceil(X / LAMP); i * LAMP < X + S; i++) {
      let best = 1.2, bx = 0, by = 0;
      for (let v = 1; v < LAMP; v += 2)
        for (let u = 1; u < LAMP; u += 2) {
          const d = Math.abs(wander(i * LAMP + u, j * LAMP + v, 450, 260));
          if (d < best) (best = d), (bx = i * LAMP + u), (by = j * LAMP + v);
        }
      if (best < 1.2) grain.push(bx, by + (rnd(i, j, 452) > 0.5 ? 2 : -2), Math.floor(rnd(i, j, 453) * 1000));
    }
  return toChunk(px, [], grain);
}
