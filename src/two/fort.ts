// A cube made of blocks. The core in the middle, and round it whatever has been taken.
import { Gfx } from '../engine/gfx';
import { clamp, mix } from '../engine/math';
import { ARMS, drawArm, might, sizeOf, type Kind } from './arms';

export const S = 11;
export interface Cell {
  gx: number; gy: number;
  /** where it is right now, seen from the core: blocks glide to their place */
  x: number; y: number;
  c: number;
  kind: Kind | null;
  /** how often three have become one */
  g: number;
  /** its strength, counted in the same steps */
  lv: number;
  /** seconds since it snapped on */
  t: number;
  a: number; rest?: number; s?: number;
  kick: number; cd: number;
  /** struck a moment ago */
  hit?: number;
  /** a swing under way: 0..1, the angle it is aimed at and the side it comes from */
  st: number; sa: number; side: number;
  core?: boolean;
}

/** where blocks go: the nearest places first, a little wider than high */
export const SPOTS: [number, number][] = [];
for (let y = -5; y <= 5; y++) for (let x = -6; x <= 6; x++) if (x || y) SPOTS.push([x, y]);
const far = ([x, y]: [number, number]) => Math.hypot(x * 0.92, y) + (x < 0 ? 0.04 : 0) + (y > 0 ? 0.03 : 0) + (x && y ? 0.02 : 0);
SPOTS.sort((a, b) => far(a) - far(b));

const back = (t: number) => { t = clamp(t, 0, 1); return 1 + 2.9 * Math.pow(t - 1, 3) + 1.9 * Math.pow(t - 1, 2); };
export const newCell = (kind: Kind | null, g: number, lv: number, c: number): Cell => ({ gx: 0, gy: 0, x: 0, y: 0, c, kind, g, lv, t: 0, a: 0, kick: 0, cd: Math.random() * 0.3, st: 2, sa: 0, side: 1 });

export class Fort {
  cells: Cell[] = [];
  /** squeeze, a push that dies away, and a white flash */
  sq = 0; sqv = 0; px = 0; py = 0; white = 0;
  /** height above the floor */
  z = 0;
  constructor(public x: number, public y: number, public c: number) {
    const k = newCell(null, 0, 0, c);
    k.core = true; k.t = 9;
    this.cells.push(k);
  }
  get arms() { return this.cells.length - 1; }
  /** what all of it does in a second, if everything hits */
  get power() { return this.cells.reduce((s, q) => s + (q.kind ? (ARMS[q.kind].dmg / ARMS[q.kind].rate) * might(q.lv) : 0), 0); }
  pos(q: Cell): [number, number] { return [this.x + this.px + q.x * (1 + this.sq * 0.5), this.y - this.z + this.py + q.y * (1 - this.sq * 0.5)]; }
  /** the place the next block will take */
  next(k = 0): [number, number] { const [gx, gy] = SPOTS[Math.min(SPOTS.length - 1, this.cells.length - 1 + k)]; return [this.x + gx * S, this.y + gy * S]; }
  add(kind: Kind, g: number, lv: number, quiet = false) {
    const q = newCell(kind, g, lv, this.c), [gx, gy] = SPOTS[Math.min(SPOTS.length - 1, this.cells.length - 1)];
    q.gx = gx; q.gy = gy; q.x = gx * S; q.y = gy * S; q.a = Math.atan2(gy, gx);
    this.cells.push(q);
    if (!quiet) { this.sqv += 4 + g; this.px -= gx * 2; this.py -= gy * 2; }
    this.pack();
    return q;
  }
  drop(q: Cell) { this.cells = this.cells.filter((o) => o !== q); }
  /** no holes: the strongest sit inside, the small ones round them like a coat */
  pack() {
    const spot = (q: Cell) => SPOTS.findIndex(([x, y]) => x === q.gx && y === q.gy);
    const list = this.cells.filter((q) => !q.core).map((q) => ({ q, k: spot(q) })).sort((a, b) => b.q.g - a.q.g || a.k - b.k);
    list.forEach(({ q }, i) => { [q.gx, q.gy] = SPOTS[Math.min(i, SPOTS.length - 1)]; });
  }
  step(dt: number) {
    for (const q of this.cells) {
      q.t += dt; q.kick = Math.max(0, q.kick - dt * 9); if (q.hit) q.hit = Math.max(0, q.hit - dt * 7);
      const k = 1 - Math.exp(-13 * dt);
      q.x += (q.gx * S - q.x) * k; q.y += (q.gy * S - q.y) * k;
    }
    this.sqv += (-this.sq * 260 - this.sqv * 15) * dt;
    this.sq = clamp(this.sq + this.sqv * dt, -0.5, 0.5);
    this.white = Math.max(0, this.white - dt * 5);
    const p = Math.exp(-14 * dt);
    this.px *= p; this.py *= p;
  }
  body(g: Gfx, time: number, alpha = 1) {
    const taken = new Set(this.cells.map((q) => q.gx * 100 + q.gy)), sx = 1 + this.sq * 0.5, sy = 1 - this.sq * 0.5;
    const rects = this.cells.map((q) => { const [x, y] = this.pos(q), h = (S / 2) * (q.core ? 1 : Math.max(0.2, back(q.t / 0.2))); return { x: x - h * sx, y: y - h * sy, w: h * 2 * sx, h: h * 2 * sy, q }; });
    if (alpha < 1) { for (const r of rects) g.rectBlend(r.x, r.y, r.w, r.h, r.q.c, alpha); return; }
    const lift = this.z, dim = 0.3 * clamp(1 - lift / 240, 0.2, 1);
    for (const r of rects) g.rectBlend(r.x + 1, r.y + 5 + lift, r.w + 2, r.h, 0x000000, dim);
    for (const r of rects) g.rect(r.x - 1, r.y - 1, r.w + 2, r.h + 2, mix(r.q.c, 0x0a0818, 0.72));
    for (const { x, y, w, h, q } of rects) {
      const W = Math.max(this.white, clamp(1 - q.t / 0.22, 0, 1), (q.hit ?? 0) * 0.55), c = W > 0 ? mix(q.c, 0xffffff, Math.min(1, W)) : q.c, at = (dx: number, dy: number) => taken.has((q.gx + dx) * 100 + q.gy + dy);
      g.rect(x, y, w, h, c);
      g.rect(x + w - 1, y, 1, h, mix(c, 0x0a0818, at(1, 0) ? 0.22 : 0.3));
      if (at(0, 1)) g.rect(x, y + h - 1, w, 1, mix(c, 0x0a0818, 0.22)); else g.rect(x, y + h - 2, w, 2, mix(c, 0x0a0818, 0.34));
      if (!at(0, -1)) g.rect(x, y, w, 2, mix(c, 0xffffff, 0.55));
      if (!at(-1, 0)) g.rect(x, y, 1, h, mix(c, 0xffffff, 0.35));
      const mx = x + w / 2, my = y + h / 2;
      if (q.core) this.heart(g, time); else g.rect(mx - 3, my - 3, 6, 6, mix(c, 0x0a0818, q.kind ? 0.4 : 0.14));
    }
  }
  /** the core shines through whatever lies over it */
  heart(g: Gfx, time: number) {
    const q = this.cells[0], [x, y] = this.pos(q), c = this.white > 0 ? mix(q.c, 0xffffff, Math.min(1, this.white)) : q.c;
    g.rect(x - 3.5, y - 3.5, 7, 7, mix(c, 0x0a0818, 0.6)); g.rect(x - 2.5, y - 2.5, 5, 5, 0xffffff);
    g.glow(x, y, 13, mix(q.c, 0xffffff, 0.4), 0.45 + 0.12 * Math.sin(time * 6));
  }
  weapons(g: Gfx, time: number) {
    for (const q of this.cells.filter((o) => o.kind).sort((a, b) => sizeOf(a.kind!, a.g) - sizeOf(b.kind!, b.g))) {
      const [x, y] = this.pos(q);
      drawArm(g, q.kind!, x, y, q.a, { s: q.s ?? sizeOf(q.kind!, q.g), kick: q.kick, white: Math.max(clamp(1 - q.t / 0.25, 0, 1), this.white * 0.8), glow: q.g > 2 ? 0.16 + 0.08 * Math.sin(time * 5 + q.gx) : 0 });
    }
    if (this.cells.length > 5) this.heart(g, time);
  }
}
