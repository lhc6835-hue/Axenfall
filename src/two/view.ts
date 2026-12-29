// Parry Cube II, first try-out: the picture.
import { Gfx } from '../engine/gfx';
import { drawGround, prewarm } from '../game/floor/draw';
import { TAU, clamp, ease, lerp, mix } from '../engine/math';
import { ARMS, drawArm, sizeOf } from './arms';
import { S, type Fort } from './fort';
import { GOLD, RED, VIOLET, type Cut, type Foe, type World } from './world';

/** the tower's storeys: another floor after every boss */
const FLOORS = [21, 6, 22, 7, 23, 24];
const inCubic = (t: number) => t * t * t;

function slash(g: Gfx, q: Cut) {
  let x = q.x, y = q.y;
  if (q.f && q.q && q.q.st < 1) { [x, y] = q.f.pos(q.q); q.x = x; q.y = y; }
  const k = clamp(q.t, 0, 1), W = q.w * (1 - inCubic(clamp((k - 0.35) / 0.65, 0, 1))), span = q.a1 - q.a0, n = Math.min(64, Math.ceil((Math.abs(span) * q.r) / 3));
  q.head = Math.max(q.head ?? 0, q.q ? clamp((q.q.a - q.a0) / span, 0, 1) : ease.outCubic(Math.min(1, k / 0.45)));
  const head = q.head, tail = inCubic(clamp((k - 0.25) / 0.75, 0, 1)) * head;
  if (W < 0.5) return;
  for (let pass = 0; pass < 3; pass++) {
    const f = (u: number) => { const v = (u - tail) / Math.max(0.05, head - tail); return W * Math.pow(clamp(v, 0, 1), 1.3) * (!q.q && v > 0.9 ? Math.sqrt(clamp((1 - v) / 0.1, 0, 1)) : 1) * [1, 0.72, 0.36][pass]; };
    for (let i = 0; i < n; i++) {
      const u0 = i / n, u1 = (i + 1) / n;
      if (u1 > head || u0 < tail) continue;
      const A = lerp(q.a0, q.a1, u0), B = lerp(q.a0, q.a1, u1), c0 = Math.cos(A), s0 = Math.sin(A), c1 = Math.cos(B), s1 = Math.sin(B), w0 = f(u0), w1 = f(u1);
      g.poly([x + c0 * q.r, y + s0 * q.r, x + c1 * q.r, y + s1 * q.r, x + c1 * (q.r - w1), y + s1 * (q.r - w1), x + c0 * (q.r - w0), y + s0 * (q.r - w0)], [mix(q.c, 0x30081c, 0.25), q.c, 0xffffff][pass], pass ? 1 : 0.75, !pass);
    }
  }
}
function foe(g: Gfx, e: Foe, time: number) {
  const s = e.s, x = e.x + (e.robbed ? Math.sin(time * 40) * 0.8 : 0), y = e.y, c = e.white > 0 ? mix(e.c, 0xffffff, Math.min(1, e.white)) : e.c;
  g.rectBlend(x - s + 1, y - s + 5, s * 2 + 1, s * 2, 0x000000, 0.3);
  if (e.rare) g.rect(x - s - 2, y - s - 2, s * 2 + 4, s * 2 + 4, e.rare > 1 ? 0xffe9a8 : 0xc8a24a);
  g.rect(x - s - 1, y - s - 1, s * 2 + 2, s * 2 + 2, mix(e.c, 0x0a0818, 0.74));
  g.rect(x - s, y - s, s * 2, s * 2, c); g.rect(x - s, y - s, s * 2, 1.4, mix(c, 0xffffff, 0.45)); g.rect(x - s, y + s - 2, s * 2, 2, mix(c, 0x0a0818, 0.3));
  g.rect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8, mix(c, 0x0a0818, 0.5));
  if (!e.robbed) drawArm(g, e.kind, x + Math.cos(e.a) * 3, y + Math.sin(e.a) * 3, e.a + e.sw, { s: 0.88 * sizeOf(e.kind, e.g), kick: e.kick, white: e.cued && e.st === 'wind' ? e.white : 0, hot: e.hot, glow: e.st === 'wind' ? 0.25 * e.hot : 0 });
}

export class View {
  g = new Gfx(360, 200);
  cx = 0; cy = 0; h = 200; time = 0; private warm = 0;
  constructor(public low = false) { this.g.vignette = 0.45; }
  /** how much of the floor is seen: more of it the larger the body */
  fit(w: World, aspect: number, dt: number) {
    const n = w.me.cells.length, want = w.team.robot ? 256 : w.boss ? 240 : n > 20 ? 232 : n > 10 ? 216 : 200, goal = this.low ? 200 + (want - 200) * 0.6 : want;
    this.h += clamp(goal - this.h, -40 * dt, 90 * dt);
    const H = Math.round(this.h / 8) * 8, W = Math.round(clamp(H * aspect, H * 1.5, H * 2.3) / 2) * 2, g = this.g;
    if (g.w !== W || g.h !== H) { g.vignette = 0.45; g.resize(W, H); }
    w.view.w = W; w.view.h = H;
  }

  render(w: World, dt: number) {
    const g = this.g, me = w.me, time = (this.time += dt);
    // the camera keeps me in the middle and leans towards a boss
    let tx = me.x, ty = me.y;
    if (w.boss && !w.team.robot) { tx += clamp((w.boss.f.x - me.x) * 0.3, -40, 40); ty += clamp((w.boss.f.y - me.y) * 0.3, -28, 28); }
    if (Math.abs(tx - this.cx) > 300) { this.cx = tx; this.cy = ty; }
    const k = 1 - Math.exp(-9 * dt);
    this.cx += (tx - this.cx) * k; this.cy += (ty - this.cy) * k;
    g.ox = Math.round(g.w / 2 - this.cx + Math.sin(time * 71) * w.shake * 0.5);
    g.oy = Math.round(g.h / 2 - this.cy + Math.cos(time * 83) * w.shake * 0.4);
    g.flash = Math.min(0.6, w.flash * 0.7); g.flashColor = 0xfff4dc; g.mono = w.gray * 0.8; g.hurt = w.hurtK * 0.7;
    g.clear(0x0b0a14);
    const storey = Math.floor((w.floor - 1) / 5);
    drawGround(g, FLOORS[storey % FLOORS.length], w.clock, false);
    // the next one is got ready while the boss still stands
    if (w.floor % 5 === 0 && (this.warm += dt) > 0.4) { this.warm = 0; prewarm(g, FLOORS[(storey + 1) % FLOORS.length]); }
    g.rectBlend(-g.ox, -g.oy, g.w, g.h, 0x080614, w.team.robot && !w.team.locked ? 0.6 : 0.3);
    w.fx.drawBack(g); w.fx.drawFloorFire(g);
    this.warnings(g, w);
    for (const l of w.loot) {
      if (l.t > 4 && Math.sin(l.t * (l.t > 5.4 ? 34 : 18)) < -0.2) continue;
      const y = l.y - l.z, up = Math.sin(time * 5 + l.a) * 1;
      g.rectBlend(l.x - 4, l.y + 3, 9, 4, 0, 0.3);
      g.rect(l.x - 5, y - 5 + up, 10, 10, mix(l.c, 0x0a0818, 0.7)); g.rect(l.x - 4, y - 4 + up, 8, 8, l.c); g.rect(l.x - 4, y - 4 + up, 8, 1, mix(l.c, 0xffffff, 0.5));
      drawArm(g, l.kind, l.x, y + up, l.a, { s: 0.7 * sizeOf(l.kind, l.g) * (ARMS[l.kind].boss ? 0.7 : 1) });
      g.ring(l.x, y + up, 9 + Math.sin(time * 6) * 1.5, 1, 0xffffff, 0.35);
    }
    for (const e of w.foes.slice().sort((a, b) => a.y - b.y)) foe(g, e, time);
    if (w.boss) this.boss(g, w);
    const robot = w.team.robot;
    if (robot) this.robot(g, w, robot, time);
    else {
      for (const m of w.team.mates) { m.f.body(g, time); m.f.weapons(g, time); for (const v of m.flies) drawArm(g, v.kind, v.x, v.y, v.a, { white: 0.3 }); }
      if (!w.dead) {
        const blink = w.safe > 0 && w.dashT <= 0 && Math.sin(time * 44) > 0.3;
        if (w.dashT > 0) { const X = me.x; for (let i = 3; i > 0; i--) { me.x = X - w.dashX * i * 9; me.y -= w.dashY * i * 9; me.body(g, time, 0.16); me.x = X; me.y += w.dashY * i * 9; } }
        if (!blink) { me.body(g, time); me.weapons(g, time); }
      }
    }
    for (const u of w.fuses) {
      const [mx, my] = w.meet(), t = Math.min(1, u.t), s = sizeOf(u.kind, u.g - 1);
      u.from.forEach(([x, y], i) => {
        const a = (i / 3) * TAU + t * 5, r = 16 * (1 - ease.inCubic(t)) * s, q = ease.inOutCubic(Math.min(1, t * 1.8)), X = lerp(x, mx + Math.cos(a) * r, q), Y = lerp(y, my + Math.sin(a) * r, q);
        g.rect(X - 4, Y - 4, 8, 8, mix(GOLD, 0xffffff, t)); drawArm(g, u.kind, X, Y, a + t * 6, { s, white: t * 0.8, glow: 0.2 + t * 0.4 });
      });
      g.glow(mx, my, 10 + 26 * t, ARMS[u.kind].tint, 0.5 * t);
    }
    for (const v of w.flies) { const h = ARMS[v.kind].len * 0.5; g.glow(v.x + Math.cos(v.a) * h, v.y + Math.sin(v.a) * h, v.big ? 44 : 15, ARMS[v.kind].tint, 0.24); drawArm(g, v.kind, v.x, v.y, v.a, { white: 0.12 + 0.4 * Math.max(0, v.t - 0.6), s: sizeOf(v.kind, v.g) }); }
    this.shots(g, w);
    w.fx.draw(g);
    for (const q of w.stars) {
      const t = q.t < 0.25 ? ease.outCubic(q.t / 0.25) : 1 - inCubic((q.t - 0.25) / 0.75), R = q.s * t;
      for (let i = 0; i < 4; i++) { const a = q.a + (i * Math.PI) / 2, L = R * (i % 2 ? 0.62 : 1), W = Math.max(0.8, R * 0.13), c = Math.cos(a), n = Math.sin(a); g.poly([q.x + c * L, q.y + n * L, q.x - n * W, q.y + c * W, q.x, q.y, q.x + n * W, q.y - c * W], 0xffffff); }
      g.glow(q.x, q.y, R * 1.3, q.c, 0.3 * t);
    }
    for (const q of w.cuts) slash(g, q);
    if (w.pulse > 0 && !w.dead && !robot) { const u = 1 - w.pulse, tired = w.rush > 1, r = w.size + 3 + (tired ? 4 : 9) * ease.outCubic(u); g.ring(me.x, me.y, r, tired ? 1 : 1.6, tired ? 0x8a86a8 : 0xffe9a8, (tired ? 0.6 : 0.9) * (1 - u)); }
  }

  /** what is about to come: thin lines for guns, a filling ring for a leap */
  private warnings(g: Gfx, w: World) {
    for (const e of w.foes) {
      if (e.st !== 'wind' || e.robbed || ARMS[e.kind].melee) continue;
      const k = clamp(e.t / e.wind, 0, 1), c = Math.cos(e.a), s = Math.sin(e.a), L = e.kind === 'laser' ? 230 : 46 + 60 * k;
      if (e.kind === 'laser') g.beam(e.x + c * 12, e.y + s * 12, e.x + c * L, e.y + s * L, 1 + 2 * inCubic(k), RED, 0.25 + 0.5 * k); else for (let u = 14; u < L; u += 7) g.rectBlend(e.x + c * u - 1, e.y + s * u - 1, 2, 2, RED, 0.75 * (1 - u / L) * k);
    }
    const M = w.boss?.mark;
    if (M) {
      g.disc(M.x, M.y, M.r, VIOLET, M.fixed ? 0.34 : 0.18, true); g.disc(M.x, M.y, M.r * M.k, VIOLET, 0.3, true);
      g.ring(M.x, M.y, M.r, M.fixed ? 2.4 : 1.4, mix(VIOLET, 0xffffff, M.fixed && Math.sin(this.time * 40) > 0 ? 0.6 : 0.2));
    }
  }
  private shots(g: Gfx, w: World) {
    for (const s of w.shots) {
      const v = Math.hypot(s.vx, s.vy) || 1, nx = s.vx / v, ny = s.vy / v, z = s.z;
      if (s.hostile) {
        // whatever comes at me is round, red, rimmed dark, and larger than anything of mine
        const r = (s.kind === 'cannon' ? 4.4 : 3) * z * 0.85;
        g.disc(s.x - nx * r, s.y - ny * r, r * 0.8, mix(RED, 0x14040c, 0.3)); g.disc(s.x, s.y, r + 1.2, 0x2a0410); g.disc(s.x, s.y, r, RED); g.disc(s.x, s.y, r * 0.48, 0xffe4e4); g.glow(s.x, s.y, r * 3.2, RED, 0.5);
      } else if (s.kind === 'cannon') { g.disc(s.x, s.y, 3 * z + 1, mix(s.c, 0x200808, 0.5)); g.disc(s.x, s.y, 3 * z, s.c); g.disc(s.x - 0.6, s.y - 0.6, 1.4 * z, 0xfff4e0); g.glow(s.x, s.y, 9 * z, s.c, 0.35); }
      else { const L = 6; g.beam(s.x, s.y, s.x - nx * L * z, s.y - ny * L * z, 1.9 * z, s.c); g.beam(s.x, s.y, s.x - nx * L * 0.6 * z, s.y - ny * L * 0.6 * z, 0.9 * z, 0xffffff); g.glow(s.x, s.y, 6 * z, s.c, 0.25); }
    }
  }
  private boss(g: Gfx, w: World) {
    const b = w.boss!, f = b.f, time = this.time;
    f.body(g, time);
    const [x0, y0] = f.pos(f.cells[0]);
    g.glow(x0, y0, 34, mix(b.look.c, 0xffffff, 0.3), 0.45 + 0.2 * Math.sin(time * 7));
    if (b.st === 'ram') { g.glow(f.x, f.y, b.size * 1.7, RED, 0.7 * b.hot); if (b.at < 0.7) for (let u = b.size; u < b.size + 90; u += 8) { const c = Math.cos(b.aim), s = Math.sin(b.aim); for (const n of [-1, 0, 1]) g.rectBlend(f.x + c * u - s * n * 14 - 1.5, f.y + s * u + c * n * 14 - 1.5, 3, 3, RED, 0.8 * b.hot * (1 - (u - b.size) / 90)); } }
    for (const q of f.cells.filter((o) => o.kind).sort((a, c) => +(a === b.big) - +(c === b.big))) { const [x, y] = f.pos(q), h = b.heat(q); drawArm(g, q.kind!, x, y, q.a, { s: q.s, kick: q.kick, hot: h * 0.55, glow: h * 0.5, white: f.white * 0.8 }); if (q !== b.big && h > 0) { const c = Math.cos(q.a), s = Math.sin(q.a); for (let u = 20; u < 90; u += 7) g.rectBlend(x + c * u - 1, y + s * u - 1, 2, 2, RED, 0.8 * (1 - u / 90) * h); } }
  }
  private robot(g: Gfx, w: World, r: Fort, time: number) {
    const [hx, hy] = r.pos({ ...r.cells[0], x: 0, y: -3 * S });
    if (w.team.locked) for (const [a, L] of [[-2.35, 17], [-0.79, 17]]) { const c = Math.cos(a), s = Math.sin(a), x = hx + c * 5, y = hy + s * 5; for (const [k, col] of [[4.4, 0x5a4410], [3, 0xffe08a]] as const) g.poly([x - s * k, y + c * k, x + c * (L + k), y + s * (L + k), x + s * k, y - c * k], col); }
    r.body(g, time);
    if (w.team.locked) r.weapons(g, time);
  }
}
