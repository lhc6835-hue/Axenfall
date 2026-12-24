// The deep furnace: iron plates, grates and treads over a sea of metal. Where the plates have gone the slag has
// crusted over, and it is still running underneath.
import { DEEP, eCell, eD, eId, eLit, ln, noise, pack, plate, rnd, S, sD, sH, sKey, slab, sLit, step, sU, sV, sW, toChunk, type Chunk } from './common';

/** the top byte: up to here it is warmth falling on the spot, above it the spot itself is molten */
export const MOLTEN = 64;

// ---------------- the casting floor ----------------
const CAST = 82;
function castAt(i: number, j: number): [number, number, number] | null {
  if (i === 0 && j === 0) return [0, 6, 0];
  if (rnd(i, j, 230) > 0.5) return null;
  return [(i + (rnd(i, j, 231) - 0.5) * 0.5) * 640, (j + (rnd(i, j, 232) - 0.5) * 0.5) * 480, rnd(i, j, 233) * 1.05];
}
/** distance from the nearest gutter (cG) and strength of the raised work (cR) */
let cG = 0, cR = 0;
function cast(dx: number, dy: number, turn: number) {
  const r = Math.hypot(dx, dy), an = Math.atan2(dy, dx) + turn;
  const at = (n: number, o = 0) => {
    const q = (an * n) / (Math.PI * 2) + o, f = q - Math.round(q);
    return (f * Math.PI * 2 * r) / n;
  };
  const tooth = Math.abs(at(18)) < 5 - (r - 72) * 0.18 ? 80 : 73;
  cR = Math.max(ln(r - tooth, 0.5), ln(r - 66, 0.4), ln(r - 13, 0.6), r > 66 && r < 73 ? ln(Math.hypot(at(18), r - 69.5) - 1, 0.6) : 0);
  if (tooth === 80 && r > 73 && r < 80) cR = Math.max(cR, ln(Math.abs(at(18)) - (5 - (r - 72) * 0.18), 0.5));
  // gutters: a ring, six runs in to a hexagon
  const six = Math.PI / 3, a = Math.abs((((an % six) + six * 1.5) % six) - six / 2);
  const hex = Math.abs(r * Math.cos(six / 2 - a) - 25), run = r > 27 && r < 56 ? Math.abs(r * Math.sin(a)) : 99;
  cG = Math.min(Math.abs(r - 56), hex, run + 0.5);
  if (r < 66 && r > 27) cR = Math.max(cR, ln(Math.hypot(at(6, 0.5), r - 41) - 6, 0.4) * 0.8);
}

export function castsNear(X: number, Y: number) {
  const casts: [number, number, number][] = [];
  for (let j = Math.round(Y / 480) - 1; j <= Math.round(Y / 480) + 1; j++)
    for (let i = Math.round(X / 640) - 1; i <= Math.round(X / 640) + 1; i++) {
      const q = castAt(i, j);
      if (q && q[0] > X - 140 && q[0] < X + S + 140 && q[1] > Y - 140 && q[1] < Y + S + 140) casts.push(q);
    }
  return casts;
}
/** above 0 the plates are gone */
export function gone0(x: number, y: number, casts: [number, number, number][]) {
  let v = noise(x / 175, y / 135, 202) + 0.4 * noise(x / 47, y / 41, 203) + 0.13 * noise(x / 13, y / 12, 204) - 0.19;
  for (const [qx, qy] of casts) v -= (1 - step(Math.hypot(x - qx, y - qy), 84, 128)) * 1.2;
  return v;
}

export function bakeForge(cx: number, cy: number): Chunk {
  const px = new Uint32Array(S * S), grain: number[] = [], X = cx * S, Y = cy * S;
  const casts = castsNear(X, Y);
  const goneAt = (x: number, y: number) => gone0(x, y, casts);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const wx = X + x, wy = Y + y, dot = rnd(wx, wy, 201);
      const gone = goneAt(wx, wy), soot = noise(wx / 88, wy / 70, 205) + 0.5 * noise(wx / 27, wy / 23, 206);
      let r = 0, g = 0, b = 0, heat = 0;
      if (gone > 0) {
        // slag: thick crust in broken rafts, the metal showing between them
        const jx = noise(wx / 17, wy / 17, 207) * 9, jy = noise(wx / 17, wy / 17, 208) * 9, rough = noise(wx / 4, wy / 3.4, 209);
        plate((wx + jx) / 38, (wy + jy) / 30, 210);
        const d = eD * 33 - rough * 0.8, open = eId < 0.24 ? 0 : 0.35 + (eId - 0.24) * 1.5, pool = step(noise(wx / 58, wy / 50, 211), 0.12, 0.5);
        const w = open * (1 + pool * 2.6) * step(gone, 0.01, 0.1);
        let t = 0.9 + (eCell - 0.5) * 0.4 + rough * 0.3 + noise(wx / 11, wy / 9, 212) * 0.4 + (dot - 0.5) * 0.12;
        if (w > 0.25 && d < w) {
          heat = MOLTEN + 60 + 115 * step(w - d, 0, 2.4);
          if (dot > 0.985) grain.push(wx, wy, rnd(wx, wy, 213) * 9);
        } else {
          const e = d - w;
          if (open > 0) heat = 44 * Math.exp(-e / 3.4) * Math.min(1, w * 1.6);
          if (e < 1.3) t *= eLit > 0 ? 0.7 : 1.45;
          // finer cracks, barely alive
          plate((wx + jx) / 13, (wy + jy) / 11, 214);
          if (eD * 12 < 0.5 && eId > 0.42) {
            const alive = step(noise(wx / 30, wy / 30, 215), 0, 0.35) * (1 - step(e, 4, 13));
            if (alive > 0.25) heat = MOLTEN + 34 * alive;
            else t *= 0.55;
          } else if (eD * 12 < 1.5 && eLit < 0) t *= 1.16;
        }
        // the broken rim of the plates stands above it
        if (goneAt(wx - 2, wy - 3) < 0) t *= 0.45;
        r = 27 * t;
        g = 21 * t;
        b = 20 * t;
      } else {
        slab(wx, wy, 216, 88, 62);
        const id = rnd(sKey, 0, 217), id2 = rnd(sKey, 1, 217), id3 = rnd(sKey, 2, 217);
        const u = sU, v = sV, W = sW, H = sH, d = sD;
        const brush = id2 > 0.5 ? noise(wx / 26, wy / 1.7, 218) : noise(wx / 1.7, wy / 26, 218);
        let t = 1 + (id - 0.5) * 0.26 + brush * 0.13 + (dot - 0.5) * 0.05 + soot * 0.16;
        r = 31 + id2 * 3;
        g = 27;
        b = 27 - id2 * 3 + (id3 > 0.7 ? 4 : 0);
        let lum = 0;
        const rust = noise(wx / 34, wy / 30, 219) + 0.6 * noise(wx / 9, wy / 8, 220) + (d < 5 ? 0.12 : 0);
        if (rust > 0.26) {
          const k = step(rust, 0.26, 0.5) * 0.75;
          r += (47 - r) * k;
          g += (27 - g) * k;
          b += (20 - b) * k;
          t += (dot - 0.5) * 0.22 * k;
        }
        const inside = casts.some(([qx, qy]) => Math.hypot(wx - qx, wy - qy) < 83);
        if (!inside) {
          if (d < 1) t *= 0.4;
          else if (d < 2) t *= sLit ? 1.42 : 0.72;
          if (id < 0.2 && W > 20 && H > 20 && d >= 3) {
            // a grate, with the furnace below it
            const across = W >= H, p = across ? u : v, q = across ? v : u, len = across ? H : W;
            const slot = (p - 4) % 5, rib = (q - 3) % 17, end = Math.min(q, len - 1 - q) < 4;
            if (d >= 4 && slot < 3 && slot >= 0 && rib >= 2 && !end) {
              const lit = noise(wx / 66, wy / 58, 221) + (id2 - 0.5) * 0.5;
              t = 0.3;
              if (lit > -0.02 && rib > 4) heat = MOLTEN + 60 * step(lit, -0.02, 0.45);
            } else {
              t *= slot === 3 ? 1.3 : 0.92;
              if (noise(wx / 66, wy / 58, 221) + (id2 - 0.5) * 0.5 > 0.06) heat = 20;
            }
          } else if (id < 0.48 && d >= 4) {
            // tread plate: short bars laid crosswise
            const a = u & 7, c = v & 7, odd = ((u >> 3) + (v >> 3)) & 1, on = (p: number, q: number) => p > 1 && p < 6 && (odd ? p === q : p + q === 7);
            if (on(a, c)) t *= 1.38;
            else if (on(a, c - 1)) t *= 0.68;
          } else if (d >= 3 && d < 6) {
            // rivets, evenly spaced along every side
            const side = Math.min(u, W - 1 - u) <= Math.min(v, H - 1 - v), p = side ? v : u, len = side ? H : W, e = side ? Math.min(u, W - 1 - u) : Math.min(v, H - 1 - v);
            const n = Math.max(1, Math.round((len - 8) / 12)), gap = (len - 8) / n, f = p - 3 - Math.round(((p - 4) / gap) | 0) * gap, m = Math.floor(((f % gap) + gap) % gap);
            const inner = side ? (u < W / 2 ? e - 3 : 5 - e) : v < H / 2 ? e - 3 : 5 - e;
            if (m < 2 && e >= 3 && e < 5) lum = m === 0 && inner <= 1 ? 26 : 9;
            else if (m < 3 && e >= 3 && e < 6) t *= 0.78;
          }
          // worn warning paint on a few of them
          if (id3 < 0.07 && id >= 0.48 && v > 6 && v < 14 && u > 6 && u < W - 7 && W > 30) {
            const wear = noise(wx / 6, wy / 5, 222) + 0.2;
            if (wear > 0) {
              const k = Math.min(1, wear * 3) * 0.7;
              if (((u + v) >> 2) & 1) { r += (92 - r) * k; g += (66 - g) * k; b += (28 - b) * k; } else t *= 1 - 0.35 * k;
            }
          }
          if (id3 > 0.42 && id3 < 0.6 && d > 2) {
            // a long scratch or two
            const e = Math.abs((u - W * id2) * 0.8 + (v - H * id) * (id2 - 0.5) * 2.4), f = noise(wx / 13, wy / 13, 223);
            if (e < 0.6 && f > -0.05) t *= 1.3;
          }
        }
        for (const [qx, qy, turn] of casts) {
          const dx = wx - qx, dy = wy - qy, rr = Math.hypot(dx, dy);
          if (rr > CAST + 2) continue;
          cast(dx, dy, turn);
          const G = cG, R = cR;
          cast(dx - 1, dy - 1, turn);
          t *= 1 - 0.5 * Math.max(0, cR - R);
          lum += R * 26;
          if (rr < 66) {
            // it runs only in stretches: most of the pour has set
            const flow = step(noise(wx / 34, wy / 34, 224) + 0.35 * noise(wx / 9, wy / 9, 227), -0.08, 0.32);
            if (G < 1.5) {
              t = 0.4;
              heat = flow > 0.12 ? MOLTEN + (112 - G * 40) * flow : 0;
            } else if (G < 2.6) t *= dx * (rr < 56 ? 1 : -1) + dy * (rr < 56 ? 1 : -1) > 0 ? 0.6 : 1.4;
            if (G >= 1.5) heat = Math.max(heat, 30 * flow * Math.exp(-(G - 1.5) / 3.6));
          }
        }
        // near the edge the plate is scorched, blued and bent
        const edge = -gone;
        if (edge < 0.12) {
          const k = 1 - edge / 0.12;
          if (edge > 0.05) { b += 11 * (1 - Math.abs(edge - 0.08) / 0.04 > 0 ? 1 - Math.abs(edge - 0.08) / 0.04 : 0); g += 2; }
          t *= 1 - 0.42 * k;
          heat = Math.max(heat, heat > MOLTEN ? heat : 26 * k * k);
          if (goneAt(wx + 1.3, wy + 1.8) > 0) lum += 7;
          else if (goneAt(wx - 1.3, wy - 1.8) > 0) lum += 22;
        }
        r = r * t + lum;
        g = g * t + lum * 0.84;
        b = b * t + lum * 0.76;
      }
      // drifts of ash
      const ash = noise(wx / 52, wy / 40, 225) + 0.45 * noise(wx / 14, wy / 12, 226) - 0.34;
      if (heat < MOLTEN && ash > -0.08 && dot < step(ash, -0.08, 0.2) * 0.62) {
        r += (54 - r) * 0.5;
        g += (49 - g) * 0.5;
        b += (50 - b) * 0.5;
      }
      px[y * S + x] = pack(r, g, b, heat);
    }
  return toChunk(px, [], grain);
}

/** the metal's own currents: bright skeins on a duller melt, seamless every DEEP */
export function bakeMelt() {
  const d = new Uint8Array(DEEP * DEEP);
  for (let y = 0; y < DEEP; y++)
    for (let x = 0; x < DEEP; x++) {
      const a = noise(x / 32, y / 32, 240, 8), v = 0.5 + 0.8 * noise(x / 16 + a, y / 16, 241, 16) + 0.35 * noise(x / 8, y / 8 + a, 242, 32);
      d[y * DEEP + x] = Math.max(0, Math.min(255, v * 255));
    }
  return d;
}
