// A tiny software pixel renderer.
// Two buffers: `col` holds opaque pixel colours, `L` holds additive light (glow).
// Everything is drawn at 1px = 1 game unit and scaled up with nearest-neighbour.

/** a cut-out hung at (x, y): it covers u, v, w, h of the local frame there */
export interface Photo { id: 'gun' | 'mag' | 'face' | 'hand'; x: number; y: number; ang: number; fy: number; u: number; v: number; w: number; h: number; lift: number; c?: number }

export class Gfx {
  w = 0;
  h = 0;
  col!: Uint32Array;
  L!: Float32Array;
  vig!: Float32Array;
  out!: ImageData;
  o32!: Uint32Array;
  /** camera offset: screen = world + o */
  ox = 0;
  oy = 0;
  flash = 0;
  flashColor = 0xffffff;
  /** 0..1 red damage tint */
  hurt = 0;
  /** 0..1 desaturate (used by hit-stop) */
  mono = 0;
  vignette = 0.5;

  constructor(w: number, h: number) {
    this.resize(w, h);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.col = new Uint32Array(w * h);
    this.L = new Float32Array(w * h * 3);
    this.vig = new Float32Array(w * h);
    this.out = new ImageData(w, h);
    this.o32 = new Uint32Array(this.out.data.buffer);
    this.buildVignette();
  }

  buildVignette() {
    const { w, h } = this;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const dx = (x / w - 0.5) * 2, dy = (y / h - 0.5) * 2;
        const d = Math.min(1, Math.sqrt(dx * dx * 0.8 + dy * dy * 1.1) / 1.35);
        this.vig[y * w + x] = 1 - this.vignette * d * d * d;
      }
  }

  /** photographs asked for this frame, in screen units: they go on a sharp layer over the pixels (see hyeonGun.ts) */
  photos: Photo[] = [];

  clear(c: number) {
    this.photos.length = 0;
    this.col.fill(c);
    this.L.fill(0);
  }

  // ---------- primitive pixel writes (screen space) ----------
  private put(ix: number, iy: number, c: number) {
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    this.col[iy * this.w + ix] = c;
  }
  private putA(ix: number, iy: number, c: number, a: number) {
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    if (a >= 1) this.col[iy * this.w + ix] = c;
    else if (a > 0) this.putBlend(ix, iy, c, a);
  }
  private putBlend(ix: number, iy: number, c: number, a: number) {
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const i = iy * this.w + ix, o = this.col[i];
    const r = (o >> 16) & 255, g = (o >> 8) & 255, b = o & 255;
    const r2 = (c >> 16) & 255, g2 = (c >> 8) & 255, b2 = c & 255;
    this.col[i] = ((r + (r2 - r) * a) << 16) | ((g + (g2 - g) * a) << 8) | (b + (b2 - b) * a);
  }

  // ---------- world-space API ----------
  /** a piece of the picture taken aside, to be laid back over whatever is drawn there next: so a thing can stand in the ground */
  keep(x: number, y: number, w: number, h: number) {
    const x0 = Math.max(0, Math.min(this.w, Math.round(x + this.ox))), y0 = Math.max(0, Math.min(this.h, Math.round(y + this.oy))), x1 = Math.max(x0, Math.min(this.w, Math.round(x + this.ox + w))), y1 = Math.max(y0, Math.min(this.h, Math.round(y + this.oy + h))), rows: [Uint32Array, Float32Array][] = [];
    for (let j = y0; j < y1; j++) rows.push([this.col.slice(j * this.w + x0, j * this.w + x1), this.L.slice((j * this.w + x0) * 3, (j * this.w + x1) * 3)]);
    return { x: x0, y: y0, rows };
  }
  lay(k: ReturnType<Gfx['keep']>) {
    k.rows.forEach(([c, l], j) => { this.col.set(c, (k.y + j) * this.w + k.x); this.L.set(l, ((k.y + j) * this.w + k.x) * 3); });
  }

  px(x: number, y: number, c: number, a = 1) {
    this.putA(Math.floor(x + this.ox), Math.floor(y + this.oy), c, a);
  }
  blend(x: number, y: number, c: number, a: number) {
    this.putBlend(Math.floor(x + this.ox), Math.floor(y + this.oy), c, a);
  }

  rect(x: number, y: number, w: number, h: number, c: number, a = 1) {
    const x0 = Math.max(0, Math.round(x + this.ox)), y0 = Math.max(0, Math.round(y + this.oy));
    const x1 = Math.min(this.w, Math.round(x + w + this.ox)), y1 = Math.min(this.h, Math.round(y + h + this.oy));
    if (a >= 1) {
      for (let iy = y0; iy < y1; iy++) this.col.fill(c, iy * this.w + x0, iy * this.w + Math.max(x0, x1));
    } else for (let iy = y0; iy < y1; iy++) for (let ix = x0; ix < x1; ix++) this.putA(ix, iy, c, a);
  }

  /** truly translucent rect */
  rectBlend(x: number, y: number, w: number, h: number, c: number, a: number) {
    const x0 = Math.max(0, Math.round(x + this.ox)), y0 = Math.max(0, Math.round(y + this.oy));
    const x1 = Math.min(this.w, Math.round(x + w + this.ox)), y1 = Math.min(this.h, Math.round(y + h + this.oy));
    const col = this.col, r = ((c >> 16) & 255) * a, gr = ((c >> 8) & 255) * a, b = (c & 255) * a, q = 1 - a;
    for (let iy = y0; iy < y1; iy++)
      for (let i = iy * this.w + x0, e = iy * this.w + x1; i < e; i++) {
        const o = col[i];
        col[i] = ((((o >> 16) & 255) * q + r) << 16) | ((((o >> 8) & 255) * q + gr) << 8) | ((o & 255) * q + b);
      }
  }

  /**
   * A rectangle given in a rotated local frame: pivot (cx,cy), angle ang,
   * local rect (lx,ly,lw,lh), x along the angle. `fy` mirrors local y.
   */
  quad(cx: number, cy: number, ang: number, lx: number, ly: number, lw: number, lh: number, c: number, a = 1, fy = 1, blend = false) {
    if (fy < 0) ly = -(ly + lh);
    const cs = Math.cos(ang), sn = Math.sin(ang);
    let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
    for (let k = 0; k < 4; k++) {
      const u = k & 1 ? lx + lw : lx, v = k & 2 ? ly + lh : ly;
      const wx = cx + u * cs - v * sn, wy = cy + u * sn + v * cs;
      if (wx < minx) minx = wx;
      if (wx > maxx) maxx = wx;
      if (wy < miny) miny = wy;
      if (wy > maxy) maxy = wy;
    }
    const x0 = Math.max(0, Math.floor(minx + this.ox)), x1 = Math.min(this.w - 1, Math.ceil(maxx + this.ox));
    const y0 = Math.max(0, Math.floor(miny + this.oy)), y1 = Math.min(this.h - 1, Math.ceil(maxy + this.oy));
    const ex = lx + lw, ey = ly + lh;
    for (let iy = y0; iy <= y1; iy++) {
      const wy = iy + 0.5 - this.oy - cy;
      for (let ix = x0; ix <= x1; ix++) {
        const wx = ix + 0.5 - this.ox - cx;
        const u = wx * cs + wy * sn, v = -wx * sn + wy * cs;
        if (u >= lx && u < ex && v >= ly && v < ey) {
          if (blend) this.putBlend(ix, iy, c, a);
          else this.putA(ix, iy, c, a);
        }
      }
    }
  }

  tri(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, c: number, a = 1, blend = false) {
    const o = this.ox, p = this.oy;
    ax += o; bx += o; cx += o; ay += p; by += p; cy += p;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(this.w - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(this.h - 1, Math.ceil(Math.max(ay, by, cy)));
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 0.01) return;
    const s = area > 0 ? 1 : -1;
    for (let iy = y0; iy <= y1; iy++) {
      const py = iy + 0.5;
      for (let ix = x0; ix <= x1; ix++) {
        const px = ix + 0.5;
        const w0 = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) * s;
        const w1 = ((cx - bx) * (py - by) - (cy - by) * (px - bx)) * s;
        const w2 = ((ax - cx) * (py - cy) - (ay - cy) * (px - cx)) * s;
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) {
          if (blend) this.putBlend(ix, iy, c, a);
          else this.putA(ix, iy, c, a);
        }
      }
    }
  }

  poly(pts: number[], c: number, a = 1, blend = false) {
    for (let i = 2; i + 3 < pts.length; i += 2) this.tri(pts[0], pts[1], pts[i], pts[i + 1], pts[i + 2], pts[i + 3], c, a, blend);
  }

  disc(x: number, y: number, r: number, c: number, a = 1, blend = false) {
    const cx = x + this.ox, cy = y + this.oy;
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    const r2 = r * r;
    for (let iy = y0; iy <= y1; iy++) {
      const dy = iy + 0.5 - cy;
      const hw = r2 - dy * dy;
      if (hw < 0) continue;
      const s = Math.sqrt(hw);
      const xa = Math.max(0, Math.ceil(cx - s - 0.5)), xb = Math.min(this.w - 1, Math.floor(cx + s - 0.5));
      if (a >= 1 && !blend) { for (let i = iy * this.w + xa, e = iy * this.w + xb; i <= e; i++) this.col[i] = c; continue; }
      for (let ix = xa; ix <= xb; ix++) {
        if (blend) this.putBlend(ix, iy, c, a);
        else this.putA(ix, iy, c, a);
      }
    }
  }

  ellipse(x: number, y: number, rx: number, ry: number, c: number, a = 1, blend = false) {
    const cx = x + this.ox, cy = y + this.oy;
    const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(this.h - 1, Math.ceil(cy + ry));
    for (let iy = y0; iy <= y1; iy++) {
      const dy = (iy + 0.5 - cy) / ry;
      const q = 1 - dy * dy;
      if (q < 0) continue;
      const s = Math.sqrt(q) * rx;
      const xa = Math.max(0, Math.ceil(cx - s - 0.5)), xb = Math.min(this.w - 1, Math.floor(cx + s - 0.5));
      for (let ix = xa; ix <= xb; ix++) {
        if (blend) this.putBlend(ix, iy, c, a);
        else this.putA(ix, iy, c, a);
      }
    }
  }

  ring(x: number, y: number, r: number, th: number, c: number, a = 1, sy = 1) {
    const cx = x + this.ox, cy = y + this.oy;
    const ro = r + th / 2, ri = Math.max(0, r - th / 2);
    const y0 = Math.max(0, Math.floor(cy - ro * sy)), y1 = Math.min(this.h - 1, Math.ceil(cy + ro * sy));
    const x0 = Math.max(0, Math.floor(cx - ro)), x1 = Math.min(this.w - 1, Math.ceil(cx + ro));
    for (let iy = y0; iy <= y1; iy++) {
      const dy = (iy + 0.5 - cy) / sy;
      for (let ix = x0; ix <= x1; ix++) {
        const dx = ix + 0.5 - cx;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d <= ro && d >= ri) this.putA(ix, iy, c, a);
      }
    }
  }

  /** band of a ring between angles a0..a1 (a0<a1), width w */
  arc(x: number, y: number, r: number, w: number, a0: number, a1: number, c: number, a = 1) {
    if (a < 1) {
      const cx = x + this.ox, cy = y + this.oy, ro = r + w / 2, ri = Math.max(0, r - w / 2), span = a1 - a0, T = Math.PI * 2;
      if (span <= 0) return;
      // only the box round this piece of the ring is looked at, and its two edges are told by their sides
      const full = span >= T, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1), slim = span <= Math.PI;
      let x0 = -ro, x1 = ro, y0 = -ro, y1 = ro;
      if (!full) {
        x0 = Math.min(c0 * ri, c0 * ro, c1 * ri, c1 * ro); x1 = Math.max(c0 * ri, c0 * ro, c1 * ri, c1 * ro);
        y0 = Math.min(s0 * ri, s0 * ro, s1 * ri, s1 * ro); y1 = Math.max(s0 * ri, s0 * ro, s1 * ri, s1 * ro);
        for (let k = Math.ceil(a0 / (Math.PI / 2)); k * (Math.PI / 2) <= a1; k++) { const m = ((k % 4) + 4) % 4; if (m === 0) x1 = ro; else if (m === 1) y1 = ro; else if (m === 2) x0 = -ro; else y0 = -ro; }
      }
      const xa = Math.max(0, Math.floor(cx + x0)), xb = Math.min(this.w - 1, Math.ceil(cx + x1));
      const ya = Math.max(0, Math.floor(cy + y0)), yb = Math.min(this.h - 1, Math.ceil(cy + y1)), ro2 = ro * ro, ri2 = ri * ri;
      for (let iy = ya; iy <= yb; iy++)
        for (let ix = xa; ix <= xb; ix++) {
          const dx = ix + 0.5 - cx, dy = iy + 0.5 - cy, d2 = dx * dx + dy * dy;
          if (d2 > ro2 || d2 < ri2) continue;
          if (!full) { const p = c0 * dy - s0 * dx >= 0, q = s1 * dx - c1 * dy >= 0; if (slim ? !(p && q) : !(p || q)) continue; }
          this.putA(ix, iy, c, a);
        }
      return;
    }
    const steps = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r * 0.9));
    for (let i = 0; i < steps; i++) {
      const t0 = a0 + ((a1 - a0) * i) / steps, t1 = a0 + ((a1 - a0) * (i + 1)) / steps;
      const ri = r - w / 2, ro = r + w / 2;
      const ax = x + Math.cos(t0) * ri, ay = y + Math.sin(t0) * ri;
      const bx = x + Math.cos(t0) * ro, by = y + Math.sin(t0) * ro;
      const cx = x + Math.cos(t1) * ro, cy = y + Math.sin(t1) * ro;
      const dx = x + Math.cos(t1) * ri, dy = y + Math.sin(t1) * ri;
      this.tri(ax, ay, bx, by, cx, cy, c, a);
      this.tri(ax, ay, cx, cy, dx, dy, c, a);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number, a = 1) {
    const dx = x1 - x0, dy = y1 - y0;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    let i0 = 0, i1 = n;
    if (n > 600) {
      // only the stretch that crosses the screen, however far away the ends are
      let t0 = 0, t1 = 1;
      for (const [p, d, hi] of [[x0 + this.ox, dx, this.w], [y0 + this.oy, dy, this.h]] as const) {
        if (!d) {
          if (p < 0 || p > hi) return;
          continue;
        }
        const u = -p / d, v = (hi - p) / d;
        t0 = Math.max(t0, Math.min(u, v));
        t1 = Math.min(t1, Math.max(u, v));
      }
      if (!(t0 < t1)) return;
      i0 = Math.floor(t0 * n);
      i1 = Math.min(i0 + 2 * (this.w + this.h), Math.ceil(t1 * n));
    }
    for (let i = i0; i <= i1; i++) this.px(x0 + (dx * i) / n, y0 + (dy * i) / n, c, a);
  }

  /** thick capsule line */
  beam(x0: number, y0: number, x1: number, y1: number, w: number, c: number, a = 1) {
    const r = w / 2;
    const o = this.ox, p = this.oy;
    const ax = x0 + o, ay = y0 + p, bx = x1 + o, by = y1 + p;
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
    const xa = Math.max(0, Math.floor(Math.min(ax, bx) - r)), xb = Math.min(this.w - 1, Math.ceil(Math.max(ax, bx) + r));
    const ya = Math.max(0, Math.floor(Math.min(ay, by) - r)), yb = Math.min(this.h - 1, Math.ceil(Math.max(ay, by) + r));
    for (let iy = ya; iy <= yb; iy++)
      for (let ix = xa; ix <= xb; ix++) {
        const px = ix + 0.5, py = iy + 0.5;
        let t = ((px - ax) * vx + (py - ay) * vy) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ax + vx * t - px, qy = ay + vy * t - py;
        if (qx * qx + qy * qy <= r * r) this.putA(ix, iy, c, a);
      }
  }

  // ---------- light ----------
  glow(x: number, y: number, r: number, c: number, k: number) {
    if (k <= 0 || r <= 0) return;
    const cr = (((c >> 16) & 255) / 255) * k, cg = (((c >> 8) & 255) / 255) * k, cb = ((c & 255) / 255) * k;
    const cx = x + this.ox, cy = y + this.oy;
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(this.w - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(this.h - 1, Math.ceil(cy + r));
    const ir = 1 / r;
    const L = this.L, w = this.w;
    for (let iy = y0; iy <= y1; iy++) {
      const dy = (iy + 0.5 - cy) * ir;
      for (let ix = x0; ix <= x1; ix++) {
        const dx = (ix + 0.5 - cx) * ir;
        const d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        let f = 1 - Math.sqrt(d2);
        f *= f;
        const i = (iy * w + ix) * 3;
        L[i] += cr * f;
        L[i + 1] += cg * f;
        L[i + 2] += cb * f;
      }
    }
  }

  glowLine(x0: number, y0: number, x1: number, y1: number, r: number, c: number, k: number) {
    if (k <= 0) return;
    const cr = (((c >> 16) & 255) / 255) * k, cg = (((c >> 8) & 255) / 255) * k, cb = ((c & 255) / 255) * k;
    const o = this.ox, p = this.oy;
    const ax = x0 + o, ay = y0 + p, bx = x1 + o, by = y1 + p;
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy || 1;
    const xa = Math.max(0, Math.floor(Math.min(ax, bx) - r)), xb = Math.min(this.w - 1, Math.ceil(Math.max(ax, bx) + r));
    const ya = Math.max(0, Math.floor(Math.min(ay, by) - r)), yb = Math.min(this.h - 1, Math.ceil(Math.max(ay, by) + r));
    const L = this.L, w = this.w;
    for (let iy = ya; iy <= yb; iy++)
      for (let ix = xa; ix <= xb; ix++) {
        const px = ix + 0.5, py = iy + 0.5;
        let t = ((px - ax) * vx + (py - ay) * vy) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ax + vx * t - px, qy = ay + vy * t - py;
        const d = Math.sqrt(qx * qx + qy * qy) / r;
        if (d >= 1) continue;
        const f = (1 - d) * (1 - d);
        const i = (iy * w + ix) * 3;
        L[i] += cr * f;
        L[i + 1] += cg * f;
        L[i + 2] += cb * f;
      }
  }

  /** dim the light already gathered on a single pixel */
  shade(x: number, y: number, k: number) {
    const ix = Math.floor(x + this.ox), iy = Math.floor(y + this.oy);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const i = (iy * this.w + ix) * 3;
    this.L[i] *= k;
    this.L[i + 1] *= k;
    this.L[i + 2] *= k;
  }

  /** additive light on a single pixel */
  lit(x: number, y: number, c: number, k: number) {
    const ix = Math.floor(x + this.ox), iy = Math.floor(y + this.oy);
    if (ix < 0 || iy < 0 || ix >= this.w || iy >= this.h) return;
    const i = (iy * this.w + ix) * 3, q = k / 255;
    this.L[i] += ((c >> 16) & 255) * q;
    this.L[i + 1] += ((c >> 8) & 255) * q;
    this.L[i + 2] += (c & 255) * q;
  }

  /** a disc that swallows colour and light alike */
  hole(x: number, y: number, r: number) {
    const cx = x + this.ox, cy = y + this.oy;
    for (let iy = Math.max(0, Math.floor(cy - r)); iy <= Math.min(this.h - 1, Math.ceil(cy + r)); iy++)
      for (let ix = Math.max(0, Math.floor(cx - r)); ix <= Math.min(this.w - 1, Math.ceil(cx + r)); ix++) {
        if ((ix + 0.5 - cx) ** 2 + (iy + 0.5 - cy) ** 2 > r * r) continue;
        const i = iy * this.w + ix;
        this.col[i] = 0;
        this.L[i * 3] = this.L[i * 3 + 1] = this.L[i * 3 + 2] = 0;
      }
  }

  private wc = new Uint32Array(0);
  private wl = new Float32Array(0);
  /**
   * Bend what is already on screen inside R. For a pixel at distance d the map gives
   * [distance to read from (negative: from the far side), twist in radians, brightness].
   */
  warp(x: number, y: number, R: number, map: (d: number, out: number[]) => void) {
    const cx = x + this.ox, cy = y + this.oy, W = this.w;
    const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
    const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(this.h - 1, Math.ceil(cy + R));
    if (x1 < x0 || y1 < y0) return;
    if (this.wc.length !== this.col.length) {
      this.wc = new Uint32Array(this.col.length);
      this.wl = new Float32Array(this.L.length);
    }
    // it never reads further out than it writes, bar a small margin
    const m0 = Math.max(0, y0 - 24) * W, m1 = Math.min(this.h, y1 + 25) * W;
    this.wc.set(this.col.subarray(m0, m1), m0);
    this.wl.set(this.L.subarray(m0 * 3, m1 * 3), m0 * 3);
    // the map only depends on the distance: sample it once per half pixel
    const n = Math.ceil(R * 2) + 2, ks = new Float32Array(n), cs = new Float32Array(n), sn = new Float32Array(n), sh = new Float32Array(n), o = [0, 0, 1];
    for (let i = 0; i < n; i++) {
      const d = Math.max(0.5, i / 2);
      o[0] = d;
      o[1] = 0;
      o[2] = 1;
      map(d, o);
      ks[i] = o[0] / d;
      cs[i] = Math.cos(o[1]);
      sn[i] = Math.sin(o[1]);
      sh[i] = o[2];
    }
    const { col, L, wc, wl } = this, ya = m0 / W, yb = m1 / W - 1;
    for (let iy = y0; iy <= y1; iy++)
      for (let ix = x0; ix <= x1; ix++) {
        const dx = ix + 0.5 - cx, dy = iy + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy);
        if (d >= R) continue;
        const q = Math.round(d * 2), k = ks[q], c = cs[q], s = sn[q], f = sh[q];
        const sx = Math.min(W - 1, Math.max(0, Math.floor(cx + (dx * c - dy * s) * k))), sy = Math.min(yb, Math.max(ya, Math.floor(cy + (dx * s + dy * c) * k)));
        const i = iy * W + ix, j = sy * W + sx, v = wc[j];
        col[i] = f >= 1 ? v : ((((v >> 16) & 255) * f) << 16) | ((((v >> 8) & 255) * f) << 8) | ((v & 255) * f);
        L[i * 3] = wl[j * 3] * f;
        L[i * 3 + 1] = wl[j * 3 + 1] * f;
        L[i * 3 + 2] = wl[j * 3 + 2] * f;
      }
  }

  /** cut the picture along a line through (x, y) and slide the two sides past each other, less and less toward R */
  shear(x: number, y: number, R: number, ang: number, off: number) {
    const cx = x + this.ox, cy = y + this.oy, W = this.w, ca = Math.cos(ang), sa = Math.sin(ang);
    const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R));
    const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(this.h - 1, Math.ceil(cy + R));
    if (x1 < x0 || y1 < y0 || Math.abs(off) < 0.5) return;
    if (this.wc.length !== this.col.length) {
      this.wc = new Uint32Array(this.col.length);
      this.wl = new Float32Array(this.L.length);
    }
    const pad = Math.ceil(Math.abs(off)) + 1, ya = Math.max(0, y0 - pad), yb = Math.min(this.h - 1, y1 + pad);
    this.wc.set(this.col.subarray(ya * W, (yb + 1) * W), ya * W);
    this.wl.set(this.L.subarray(ya * W * 3, (yb + 1) * W * 3), ya * W * 3);
    const { col, L, wc, wl } = this;
    for (let iy = y0; iy <= y1; iy++)
      for (let ix = x0; ix <= x1; ix++) {
        const dx = ix + 0.5 - cx, dy = iy + 0.5 - cy, q = (dx * dx + dy * dy) / (R * R);
        if (q >= 1) continue;
        const o = Math.round(off * (1 - q)) * (dy * ca - dx * sa > 0 ? 1 : -1);
        if (!o) continue;
        const sx = Math.min(W - 1, Math.max(0, Math.round(ix - ca * o))), sy = Math.min(yb, Math.max(ya, Math.round(iy - sa * o))), i = iy * W + ix, j = sy * W + sx;
        col[i] = wc[j];
        L[i * 3] = wl[j * 3];
        L[i * 3 + 1] = wl[j * 3 + 1];
        L[i * 3 + 2] = wl[j * 3 + 2];
      }
  }

  /** the light goes out of everything drawn so far, by k; with a `gap`, only further than that from the line through (x, y) along `ang` */
  dim(k: number, c: number, x = 0, y = 0, ang = 0, gap = 0) {
    if (k <= 0.01) return;
    const { col, L, w, h } = this, sa = Math.sin(ang), ca = Math.cos(ang), cx = x + this.ox, cy = y + this.oy, n = 1 - k;
    const c0 = (c >> 16) & 255, c1 = (c >> 8) & 255, c2 = c & 255;
    for (let iy = 0, i = 0; iy < h; iy++)
      for (let ix = 0; ix < w; ix++, i++) {
        if (gap > 0 && Math.abs((iy + 0.5 - cy) * ca - (ix + 0.5 - cx) * sa) < gap) continue;
        const q = col[i];
        col[i] = ((((q >> 16) & 255) * n + c0 * k) << 16) | ((((q >> 8) & 255) * n + c1 * k) << 8) | ((q & 255) * n + c2 * k);
        L[i * 3] *= n;
        L[i * 3 + 1] *= n;
        L[i * 3 + 2] *= n;
      }
  }

  // ---------- output ----------
  present(ctx: CanvasRenderingContext2D) {
    const { col, L, vig, o32 } = this;
    const n = this.w * this.h;
    const fl = this.flash, fr = (this.flashColor >> 16) & 255, fg = (this.flashColor >> 8) & 255, fb = this.flashColor & 255;
    const hurt = this.hurt, mono = this.mono;
    for (let i = 0, j = 0; i < n; i++, j += 3) {
      const c = col[i];
      let r = ((c >> 16) & 255) + L[j] * 255;
      let g = ((c >> 8) & 255) + L[j + 1] * 255;
      let b = (c & 255) + L[j + 2] * 255;
      const v = vig[i];
      r *= v; g *= v; b *= v;
      if (mono > 0) {
        const l = r * 0.3 + g * 0.55 + b * 0.15;
        r += (l - r) * mono; g += (l - g) * mono; b += (l - b) * mono;
      }
      if (hurt > 0) {
        const ef = hurt * (1 - v + 0.15);
        r += (200 - r) * ef * 0.8; g *= 1 - ef * 0.6; b *= 1 - ef * 0.6;
      }
      if (fl > 0) {
        r += (fr - r) * fl; g += (fg - g) * fl; b += (fb - b) * fl;
      }
      // soft shoulder so bright light blooms toward white instead of clipping hard
      if (r > 255 || g > 255 || b > 255) {
        const over = (Math.max(r, g, b) - 255) * 0.35;
        r += over; g += over; b += over;
      }
      o32[i] = 0xff000000 | ((b > 255 ? 255 : b | 0) << 16) | ((g > 255 ? 255 : g | 0) << 8) | (r > 255 ? 255 : r | 0);
    }
    ctx.putImageData(this.out, 0, 0);
  }
}

/** Helper for drawing parts in a rotated, optionally mirrored local frame. */
export class Xf {
  /** while set, every colour drawn through a local frame goes through it (awakened weapons change their metal) */
  static grade: ((c: number) => number) | null = null;
  constructor(
    public g: Gfx,
    public x: number,
    public y: number,
    public ang: number,
    public fy = 1,
  ) {}
  q(lx: number, ly: number, lw: number, lh: number, c: number, a = 1) {
    this.g.quad(this.x, this.y, this.ang, lx, ly, lw, lh, Xf.grade ? Xf.grade(c) : c, a, this.fy);
  }
  /** local point -> world */
  pt(u: number, v: number): [number, number] {
    v *= this.fy;
    const cs = Math.cos(this.ang), sn = Math.sin(this.ang);
    return [this.x + u * cs - v * sn, this.y + u * sn + v * cs];
  }
  tri(u0: number, v0: number, u1: number, v1: number, u2: number, v2: number, c: number, a = 1) {
    const [ax, ay] = this.pt(u0, v0), [bx, by] = this.pt(u1, v1), [cx, cy] = this.pt(u2, v2);
    this.g.tri(ax, ay, bx, by, cx, cy, Xf.grade ? Xf.grade(c) : c, a);
  }
  /** a convex shape, corner by corner */
  poly2(p: number[], c: number, a = 1) {
    const q: number[] = [];
    for (let i = 0; i < p.length; i += 2) q.push(...this.pt(p[i], p[i + 1]));
    this.g.poly(q, Xf.grade ? Xf.grade(c) : c, a);
  }
  line2(u0: number, v0: number, u1: number, v1: number, c: number) {
    this.g.line(...this.pt(u0, v0), ...this.pt(u1, v1), c);
  }
  disc(u: number, v: number, r: number, c: number, a = 1) {
    const [x, y] = this.pt(u, v);
    this.g.disc(x, y, r, Xf.grade ? Xf.grade(c) : c, a);
  }
  glow(u: number, v: number, r: number, c: number, k: number) {
    const [x, y] = this.pt(u, v);
    this.g.glow(x, y, r, c, k);
  }
}
