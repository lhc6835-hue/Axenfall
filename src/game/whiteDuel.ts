// The staging of World Heaven's last stage, played out on this screen: two visits from the white swordsman, then the third
// time, when he opens his wings, cuts the player's gun in two and leaves the two of them with nothing but swords. As in
// finale.ts and overtime.ts all of it is read off the boss's own scene clock, so a room sees it together.
import type { Gfx } from '../engine/gfx';
import { TAU, angDiff, clamp, ease, hash2, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { DOWNCUT, ROUND, UPCUT, view } from './blades';
import { hand, handColor } from './art';
import { Gfx as Sheet, Xf } from '../engine/gfx';
import { gunLook } from './data';
import { drawn } from './hyeonGun';
import { APART, BEAM, BREAKS, CUT, DOWN, DRAWS, FEATHER, FLICK, GONE, LAND, LAND_T, LATE, PAST, POUR, SHEATHED, SHOTS, SPLITS, TOUCH, UNFOLD } from './duel';
import { isDuelist } from './last';
import { quill, stage } from './duelArt';
import type { Enemy } from './enemies';
import type { Mood, Title } from './finale';
import { PK } from './fx';
import { BIRTH, FALL, SHIFT } from './origin';
import type { Run } from './run';

const SKYC = 0xbcd4ff, GOLD = 0xffdc8a, Q = Math.PI / 2;
const ACTS = [['제2막 · 갈라지는 하늘', '날개를 펼치고 땅까지 베어 냅니다'], ['제3막 · 하늘 위의 결투', '발밑의 바닥마저 사라졌습니다']];
/** how each of his exchanges is won, told once */
const ASK = [
  '흰 표시는 베어 막고, 금빛 표시는 대시로 뚫으세요', '검을 들지 않은 쪽, 초록빛으로 비켜서세요', '검이 맞물리면 공격 버튼을 연타하세요', '땅이 갈라집니다 · 그가 서 있는 쪽으로 건너가세요',
  '떨어진 검을 주워서 마지막 공격을 막으세요', '꽂힌 검 앞에서 베면 하늘로 던집니다', '그의 등 뒤로 돌아가세요', '베어서 검을 밀어 올리며 밖으로 나가세요',
];
const STEELY = 0xdce8ff;
const COLORS = [0xe8f0ff, 0xa8c4ff, GOLD];

interface Feather { x: number; y: number; vx: number; vy: number; a: number; s: number; t: number; life: number; size: number }
interface Flight { kind: number; x: number; y: number; t: number }
const FLY = 1.7;
/** half of the player's own gun, lifted off the picture pixel by pixel: held in the hand, sliding, falling, lying */
interface Half { x: number; y: number; vx: number; vy: number; a: number; s: number; t: number; back: boolean; held: number; floor: number; hits: number }
const SHEET = 84, NONE = 0x010203;
/** the cut goes through the gun at this slant, off the way it points */
const SLANT = 1.05;

export class WhiteDuel {
  mood: Mood = { act: 0, dark: 0, dawn: 0, heat: 0 };
  bars = 0;
  title: Title | null = null;
  readonly tint = ['#ffffff', '#a8c4ff'];
  readonly pipSet = 6;
  /** what the gun was worth has gone into the blade: added to every cut */
  gift = 0;
  private boss: Enemy | null = null;
  private feathers: Feather[] = [];
  private flights: Flight[] = [];
  private key = '';
  private last = -1;
  private ended = -1;
  private ex = 0;
  private ey = 0;
  private told = new Set<number>();
  /** where the duel is held, and how far its ring has closed */
  private ring: { x: number; y: number; k: number } | null = null;
  /** the two halves of the gun */
  private halves: Half[] = [];
  private sheet: { px: Uint32Array; n: number } | null = null;
  private cutT = -1;
  /** the way he went past, and where the gun points meanwhile */
  private line = { x: 0, y: 0, a: 0, d: 0 };
  private held = 0;
  /** the way the gun pointed when it was cut */
  private cutA = 0;
  /** the last draw: pressed when, and how it went (0 waiting, 1 clean, -1 cut) */
  private pressed = -1;
  private result = 0;
  private seen: Enemy | null = null;

  constructor(private run: Run) {}

  // ---------------- what the rest of the game asks ----------------
  scene() {
    return this.boss && !this.boss.dead ? this.boss.scene() : 0;
  }
  /** nothing but swords from the moment he has cut the gun */
  get gunless() {
    const b = this.boss;
    return this.ended >= 0 || (!!b && (b.scene() !== BIRTH || b.t >= SPLITS));
  }
  holding() {
    const sc = this.scene();
    return (sc === BIRTH && this.boss!.t < POUR + 1.1) || sc === FALL;
  }
  look() {
    const b = this.boss, sc = this.scene(), p = this.run.player;
    if (this.ended >= 0) return this.ended < 2.4 ? { x: this.ex, y: this.ey } : null;
    if (b && sc) {
      if (sc === FALL) return { x: b.x + stage.from * 31, y: b.y - 2 };
      if (sc === SHIFT || b.t > DRAWS) return { x: (b.x + p.x) / 2, y: (b.y + p.y) / 2 - 8 };
      // the name is written on empty ground; then the camera comes down to the two of them
      return { x: b.x, y: b.y + (sc === BIRTH && b.t > DOWN[1] - 0.5 && b.t < UNFOLD + 1.9 ? -18 : 4) };
    }
    const e = this.run.boss;
    if (!e || e.dead || !isDuelist(e.type)) return null;
    if (e.scene() === LAND) return { x: (e.x * 3 + p.x) / 4, y: (e.y * 3 + p.y) / 4 - 12 };
    // while he hangs in the sky both he and the ground stay in the picture
    return e.z > 8 ? { x: (p.x + e.x) / 2, y: (p.y + e.y - 62) / 2 } : null;
  }
  silent() {
    const sc = this.scene();
    return this.ended >= 0 || (sc === BIRTH && this.boss!.t < UNFOLD - 0.05) || sc === FALL;
  }
  pips() {
    return [0, 1, 2].map((i) => this.run.bossDone[i] && !this.flights.some((f) => f.kind === i && f.t < FLY));
  }

  // ---------------- things that happen ----------------
  fell(e: Enemy) {
    const run = this.run, kind = ['herald', 'rival'].indexOf(e.type), fx = run.fx;
    if (kind >= 0) {
      // he was only trying the blade: light takes him back up
      this.flights.push({ kind, x: e.x, y: e.y, t: 0 });
      this.shed(e.x, e.y - 8, 46, 150, true);
      fx.tracer(e.x, e.y - 230, e.x, e.y, 0xffffff, 16, 0.5);
      fx.light(e.x, e.y, 170, SKYC, 1.2, 0.7);
      run.hooks?.banner(kind ? '하얀 검객이 물러났습니다' : '하얀 방문자가 물러났습니다', kind ? '"다음에는 검으로만 겨루겠습니다"' : '"그 검이 어디까지 닿는지 보겠습니다"', '#dce8ff');
      sfx.cue('dl_leave');
      this.sweep();
      return;
    }
    if (this.ended >= 0) return;
    this.ended = 0;
    this.ex = e.x + stage.from * 40;
    this.ey = e.y - 6;
    this.mood.dark = 0;
    run.flash(1, 0xf4f8ff);
    run.shake(9, true);
    for (let i = 0; i < 4; i++) fx.ring(this.ex, this.ey, 4 + i * 8, 150 + i * 60, 1 + i * 0.3, [0xffffff, SKYC, GOLD, 0xffffff][i], 4 - i * 0.7);
    fx.light(this.ex, this.ey, 260, 0xeaf2ff, 1.3, 1.2);
    this.shed(this.ex, this.ey, 60, 170, true);
    sfx.cue('dl_clear');
  }
  open(b: Enemy) {
    this.boss = b;
    this.key = '';
    this.told.clear();
    this.pressed = -1;
    this.result = 0;
    this.cutT = -1;
    this.sweep();
    this.ring = { x: b.x, y: b.y + 30, k: 0 };
    sfx.cue('fin_hush');
  }
  private sweep() {
    for (const e of this.run.enemies) {
      if (e.boss || e.dead) continue;
      this.run.fx.shards(e.x, e.y, 5, mix(e.spec.color, 0xffffff, 0.5), 0x5a6cb0, 1.1);
      this.run.fx.light(e.x, e.y, 30, 0xffffff, 0.8, 0.3);
      if (!this.run.coop) e.dead = true;
    }
    this.run.clearSky();
  }
  private say(text: string, sub: string, life: number, big = false) {
    this.title = { text, sub, t: 0, life, big };
  }
  /** feathers let go into the air */
  shed(x: number, y: number, n: number, v: number, up = false) {
    for (let i = 0; i < n && this.feathers.length < 260; i++) {
      const a = up ? rand(-Math.PI, 0) : rand(0, TAU), q = rand(0.25, 1) * v;
      this.feathers.push({ x: x + rand(-14, 14), y: y + rand(-14, 14), vx: Math.cos(a) * q, vy: Math.sin(a) * q * 0.75, a: rand(0, TAU), s: rand(-3, 3), t: 0, life: rand(1.8, 4), size: rand(0.7, 1.35) });
    }
  }

  /** the gun is in two, and what it could do is the blade's from now on */
  private sever() {
    const p = this.run.player, g = p.gun, d = g.def;
    if (this.cutT >= 0) return;
    this.cutT = 0;
    const dps = g.dmg() * g.rate() * (d.pellets ?? 1);
    this.gift = dps * p.sword.def.cooldown * 1;
    g.reloading = false;
    if (p.dead) return;
    const a = g.drawAng, [x, y] = this.gunAt(), s = Math.cos(a) >= 0 ? 1 : -1;
    this.cutA = a;
    this.sheet = this.lift(x, y);
    // the front slides down along the cut and drops; the rear stays in the hand a moment longer
    this.halves = [
      { x, y, vx: 0, vy: 0, a, s: 0, t: 0, back: false, held: 0.34, floor: p.y + 11, hits: 0 },
      { x, y, vx: 0, vy: 0, a, s: 0, t: 0, back: true, held: 0.72, floor: p.y + 8, hits: 0 },
    ];
    this.halves[0].vx = s * 26; this.halves[1].vx = -s * 9;
  }

  /** the middle of the gun, where the cut goes through */
  private gunAt(): [number, number] {
    const g = this.run.player.gun, a = g.drawAng;
    return [g.hx + Math.cos(a) * 8, g.hy + Math.sin(a) * 8];
  }
  /** the gun as it is held this moment, by itself */
  private lift(x: number, y: number) {
    const S = new Sheet(SHEET, SHEET), g = this.run.player.gun;
    S.clear(NONE);
    S.ox = SHEET / 2 - x; S.oy = SHEET / 2 - y;
    drawn.on = true;
    g.draw(S, 0, false, this.run.clock, 'gun');
    drawn.on = false;
    let n = 0;
    for (const c of S.col) if (c !== NONE) n++;
    return { px: S.col.slice(), n };
  }
  /** what becomes of the two halves */
  private fall(dt: number) {
    const p = this.run.player, fx = this.run.fx, gone = this.boss?.scene() === BIRTH ? this.boss.t - POUR : 9;
    for (const h of this.halves) {
      const was = h.t;
      h.t += dt;
      if (h.t < h.held) {
        // hardly moving at first
        if (!h.back) { const v = 3 + 46 * (h.t / h.held) ** 2, q = h.a + SLANT, d = Math.sin(q) >= 0 ? 1 : -1; h.x += Math.cos(q) * d * v * dt; h.y += Math.sin(q) * d * v * dt; h.a += dt * 0.5 * (h.vx > 0 ? 1 : -1) * (h.t / h.held); }
        else p.gun.kick = 0;
        continue;
      }
      if (was < h.held) { h.vy = h.back ? -12 : 24; h.s = (h.vx > 0 ? 1 : -1) * (h.back ? 2.4 : 5); }
      h.vy += 380 * dt;
      h.x += h.vx * dt; h.y += h.vy * dt; h.a += h.s * dt;
      if (h.y < h.floor || h.vy < 0) continue;
      h.y = h.floor;
      if (h.hits < 3) {
        fx.sparks(h.x, h.y, -Q, 1, 5 - h.hits, 90, 0xffffff, GOLD, 0.22); fx.dust(h.x, h.y + 1, 3);
        sfx.cue('dl_stuck', 0.75 / (1 + h.hits), (h.back ? 0.95 : 1.25) + h.hits * 0.15);
      }
      h.hits++;
      h.vy = h.hits < 3 ? -h.vy * 0.4 : 0; h.vx *= 0.55; h.s *= -0.45;
      if (h.hits > 3) h.s = h.vx = 0;
    }
    // then they go up in light
    if (gone > 0.1 && gone < 0.8 && this.halves.length) for (let i = 0; i < 2; i++) {
      const h = this.halves[(Math.random() * this.halves.length) | 0], x = h.x + rand(-9, 9), y = h.y + rand(-4, 3), T = 0.45;
      fx.spawn(PK.Star, x, y, (p.x - x) / T, (p.y - 6 - y) / T, T, Math.random() < 0.6 ? GOLD : 0xffffff, { s: 2 });
    }
    if (gone > 0.85) this.halves = [];
  }
  private drawHalves(g: Gfx) {
    const S = this.sheet, p = this.run.player, gone = this.boss?.scene() === BIRTH ? clamp((this.boss.t - POUR) / 0.8, 0, 1) : 0;
    for (const h of this.halves) {
      if (S && S.n > 12) {
        const a0 = this.cutA, r = h.a - a0, c = Math.cos(r), s = Math.sin(r), nx = Math.sin(a0 + SLANT), ny = -Math.cos(a0 + SLANT), R = 34, front = nx * Math.cos(a0) + ny * Math.sin(a0) > 0 ? 1 : -1;
        const X = Math.round(h.x), Y = Math.round(h.y);
        for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
          const u = Math.round(i * c + j * s), v = Math.round(-i * s + j * c), d = (u * nx + v * ny) * front;
          if (h.back ? d > 0 : d <= 0) continue;
          const px = u + SHEET / 2, py = v + SHEET / 2;
          if (px < 0 || py < 0 || px >= SHEET || py >= SHEET) continue;
          const q = S.px[py * SHEET + px];
          if (q === NONE || hash2(u + 90, v + 90) < gone) continue;
          // the fresh cut still glows
          g.rect(X + i, Y + j, 1, 1, Math.abs(d) < 1.2 ? mix(GOLD, 0xffffff, clamp(1 - h.t, 0, 1)) : gone > 0 ? mix(q, 0xffffff, gone) : q);
        }
      } else {
        const k = 1 - gone, c = 0x8a94b8;
        g.quad(h.x, h.y, h.a, h.back ? -9 : 0, -3, 10, 6, 0x0c0a14, k); g.quad(h.x, h.y, h.a, h.back ? -8 : 0, -2, 9, 4, c, k); g.quad(h.x, h.y, h.a, h.back ? -8 : 0, -2, 9, 1, 0xffffff, k * 0.7);
      }
      if (h.t < 0.6) g.glow(h.x, h.y, 12, 0xffffff, 0.5 * (1 - h.t / 0.6));
      if (h.back && h.t < h.held && !p.dead) hand(new Xf(g, p.gun.hx, p.gun.hy, p.gun.drawAng, 1), 0, 0.5, handColor(p.skin));
    }
  }
  /** one of the three bullets meant for him, and where he sends it */
  private turned(b: Enemy, i: number) {
    const run = this.run, fx = run.fx, p = run.player, g = p.gun, a = Math.atan2(b.y - p.y, b.x - p.x), ca = Math.cos(a), sa = Math.sin(a), x = b.x - ca * 17, y = b.y - 4 - sa * 17, mx = p.x + ca * 22, my = p.y + sa * 20 - 1;
    view.at = run.clock; view.a = a + Math.PI; view.gold = false; view.gap = 0; view.kind = [UPCUT, DOWNCUT, ROUND][i];
    const away = a + Math.PI + [0.9, -1.1, 0.5][i];
    fx.flare(mx, my, 8, GOLD, 0.08); fx.light(mx, my, 40, GOLD, 0.9, 0.1);
    fx.tracer(mx, my, x, y, 0xffe8a8, 2, 0.1);
    fx.tracer(x, y, x + Math.cos(away) * 210, y + Math.sin(away) * 210, 0xfff4d0, 2, 0.18);
    fx.sparks(x, y, away, 0.6, 9, 220, 0xffffff, GOLD, 0.28);
    fx.ring(x, y, 2, 13, 0.14, 0xffffff, 2);
    if (!p.dead) { g.kick = Math.max(g.kick, 3.4); sfx.shot(gunLook(g.def)); }
    sfx.cue('dl_block', 0.95, [1, 1.12, 0.94][i]);
    run.camKick(a + Math.PI, 2);
    run.shake(3, true);
  }

  update(dt: number) {
    const run = this.run, m = this.mood, who = run.boss;
    run.fx.lamp = !who || who.dead || !isDuelist(who.type) ? 1 : !who.scene() ? 0.07 : who.scene() === BIRTH && who.t > DRAWS - 0.1 ? 0.2 : 1;
    if (who) stage.near += ((Math.hypot(who.x - run.player.x, (who.y - who.z - run.player.y) * 1.3) < 62 ? 0.62 : 0) - stage.near) * Math.min(1, dt * 7);
    const b = (this.boss = run.boss?.type === 'seraph' ? run.boss : null), sc = this.scene();
    for (const f of this.flights) {
      const was = f.t;
      f.t += dt;
      if (was < FLY && f.t >= FLY) sfx.cue('dl_mark', 0.9, 1 + f.kind * 0.12);
    }
    this.flights = this.flights.filter((f) => f.t < FLY + 0.1);
    for (const f of this.feathers) {
      f.t += dt;
      f.vx *= Math.exp(-dt * 2.2);
      f.vy += (16 - f.vy) * Math.min(1, dt * 1.9);
      f.x += (f.vx + Math.sin(f.t * 2.4 + f.size * 9) * 15) * dt;
      f.y += f.vy * dt;
      f.a += f.s * dt * Math.exp(-f.t * 0.6) + Math.cos(f.t * 2.4 + f.size * 9) * dt * 0.7;
    }
    this.feathers = this.feathers.filter((f) => f.t < f.life);
    this.fall(dt);
    if (this.cutT >= 0) this.cutT += dt;
    if (b) this.show(b);
    else if (run.boss && isDuelist(run.boss.type)) this.visit(run.boss);
    if (this.gunless && this.cutT < 0) this.sever();
    // the last exchange listens for one press only
    if (b && sc === FALL) {
      const hit = !!run.input?.take('slash');
      if (hit && this.pressed < 0 && b.t > FEATHER && !run.player.dead) {
        this.pressed = b.t;
        if (b.t < TOUCH) { run.fx.pop(run.player.x, run.player.y - 24, '너무 빨랐습니다', '#ffb0b8', 1.4, true); sfx.cue('dl_early'); }
      }
    }
    if (this.title) {
      this.title.t += dt;
      if (this.title.t > this.title.life) this.title = null;
    }
    if (this.ended >= 0) {
      const was = this.ended;
      this.ended += dt;
      if (was < 1.3 && this.ended >= 1.3) this.say('월드 헤븐 클리어', '하늘의 마지막 검이 길을 열었습니다', 9, true);
      if (Math.random() < dt * 14) this.feathers.push({ x: run.camX + rand(-230, 230), y: run.camY - 115, vx: rand(-20, 20), vy: 30, a: rand(0, TAU), s: rand(-2, 2), t: 0, life: 7, size: rand(0.7, 1.4) });
      if (Math.random() < dt * 30) run.fx.spawn(PK.Star, run.camX + rand(-220, 220), run.camY + rand(-90, 110), rand(-6, 6), rand(-30, -12), rand(1, 2), Math.random() < 0.5 ? 0xffffff : GOLD, { s: 2 });
    } else if (b && b.phase === 2 && !sc && Math.random() < dt * 3) this.feathers.push({ x: run.camX + rand(-230, 230), y: run.camY - 115, vx: rand(-20, 20), vy: 30, a: rand(0, TAU), s: rand(-2, 2), t: 0, life: 6, size: rand(0.7, 1.2) });
    if (this.ring) this.ring.k += ((b && !this.holding() ? 1 : 0) - this.ring.k) * Math.min(1, dt * 2.4);
    const near = (k: 'act' | 'dark' | 'dawn' | 'heat', to: number, v: number) => (m[k] += (to - m[k]) * Math.min(1, dt * v));
    near('act', run.bossDone.slice(0, 2).filter(Boolean).length, 1.2);
    near('dawn', this.ended >= 0 ? 1 : 0, 1.1);
    // the ground dissolves into open sky for the last act
    near('heat', this.ended >= 0 || (b && b.phase === 2 && !(sc === SHIFT && b.t < 1.2)) ? 1 : 0, 1.6);
    near('dark', this.ended >= 0 ? 0 : sc === BIRTH ? (b!.t < UNFOLD ? 0.72 : 0.22) : sc === SHIFT ? 0.35 : sc === FALL ? (b!.t < PAST ? 0.88 : 0.55) : 0, sc === BIRTH && b!.t > UNFOLD ? 8 : 3);
    const want = sc || this.ended >= 0 ? 1 : 0;
    this.bars += (want - this.bars) * Math.min(1, dt * 5);
    if (Math.abs(want - this.bars) < 0.004) this.bars = want;
  }

  // ---------------- cues ----------------
  private clockOf(b: Enemy) {
    const key = `${b.id}${b.state}${b.pattern}${b.phase}`, fresh = key !== this.key;
    if (fresh) { this.key = key; this.last = -1; }
    const now = b.t;
    // joining late: do not replay what has long passed
    if (fresh && now > 0.6) this.last = now - 0.05;
    const last = this.last;
    this.last = now;
    return { fresh, now, at: (T: number) => last < T && now >= T };
  }
  /** his first two visits, and what every exchange of his begins with */
  private visit(b: Enemy) {
    const run = this.run, fx = run.fx, { at } = this.clockOf(b);
    if (this.seen !== b) { this.seen = b; this.told.clear(); }
    if (b.scene() === LAND) {
      const T = LAND_T - 0.5;
      if (at(0)) { sfx.cue('dl_descend'); fx.light(b.x, b.y, 120, SKYC, 1, 1.2); }
      if (Math.random() < 0.25 && b.t < T) this.shed(b.x, b.y - 60, 1, 40);
      if (at(T)) this.touchdown(b.x, b.y, 1);
      return;
    }
    this.begin(b, at);
  }
  private touchdown(x: number, y: number, k: number) {
    const run = this.run, fx = run.fx;
    run.shake(6 * k, true);
    fx.dust(x, y + 8, 14);
    fx.ring(x, y + 8, 6, 70 * k, 0.45, 0xffffff, 3);
    fx.light(x, y, 120 * k, SKYC, 1.1, 0.4);
    this.shed(x, y, Math.round(12 * k), 110);
    sfx.cue('dl_land');
  }
  private begin(b: Enemy, at: (T: number) => boolean) {
    const run = this.run, fx = run.fx, p = run.player;
    if (b.state === 'windup' && at(0)) {
      sfx.cue('warn_seraph', 0.9, [1, 1.12, 0.9, 0.84, 1.06, 1.2, 0.94, 0.78][b.pattern] ?? 1);
      fx.light(b.x, b.y, 80, 0xffffff, 0.7, 0.25);
      if (!this.told.has(b.pattern)) {
        this.told.add(b.pattern);
        fx.pop(p.x, p.y - 38, ASK[b.pattern], '#ffffff', 1.2, true);
      }
    }
    if (b.state === 'recover' && at(0)) { sfx.cue('dl_open', 0.8); fx.pop(b.x, b.y - 34, '빈틈!', '#ffe08a', 1.3, true); fx.ring(b.x, b.y, 34, 12, 0.3, GOLD, 2); }
    if (b.state === 'strike' && b.pattern === 5) {
      if (at(0.25)) { this.shed(b.x, b.y, 16, 130); fx.dust(b.x, b.y + 8, 12); fx.ring(b.x, b.y + 8, 8, 80, 0.35, 0xffffff, 3); }
    }
  }
  private show(b: Enemy) {
    const run = this.run, fx = run.fx, p = run.player, sc = b.scene(), x = b.x, y = b.y - 6, { fresh, at, now } = this.clockOf(b);
    if (fresh && sc) this.sweep();
    if (sc === BIRTH) {
      if (at(BEAM)) { sfx.cue('dl_descend', 1, 0.9); run.flash(0.25, 0xdfeaff); fx.light(x, y, 200, SKYC, 1, 1.6); }
      if (now > BEAM && now < DOWN[1] && Math.random() < 0.5) this.shed(x + rand(-50, 50), y - 110, 1, 30);
      if (at(DOWN[1] - 0.25)) this.touchdown(x, b.y, 1.3);
      if (at(UNFOLD)) {
        run.flash(0.85, 0xf0f6ff);
        run.shake(12, true);
        run.hitstop(0.1, true);
        for (let i = 0; i < 4; i++) fx.ring(x, y, 10 + i * 12, 170 + i * 55, 0.7 + i * 0.2, [0xffffff, SKYC, GOLD, 0xffffff][i], 5 - i);
        fx.light(x, y, 260, 0xeaf2ff, 1.5, 0.9);
        this.shed(x, y, 110, 340);
        sfx.bossAppear('seraph');
        this.say('세라프', '하늘의 마지막 검', 1.7, true);
      }
      if (at(DRAWS)) { sfx.cue('dl_draw'); }
      if (at(DRAWS + 0.62)) { fx.flare(x, y - 30, 16, 0xffffff, 0.2); fx.light(x, y - 24, 110, 0xffffff, 1.1, 0.3); sfx.cue('dl_glint'); }
      SHOTS.forEach((T, i) => { if (at(T)) this.turned(b, i); });
      // the gun is held on him until it is no more
      if (now > DRAWS - 0.4 && now < SPLITS && !p.dead) { const a = now < CUT ? Math.atan2(b.y - p.y, b.x - p.x) : this.held; this.held = a; p.moveAng = a; p.gun.aim += angDiff(p.gun.aim, a) * (now < CUT ? 0.22 : 1); }
      if (at(FLICK)) { sfx.cue('dl_crouch'); this.shed(b.x, b.y, 4, 40); }
      if (at(CUT - 0.18)) { fx.flare(b.x - Math.cos(b.face - 0.2) * 24, b.y - Math.sin(b.face - 0.2) * 24, 10, 0xffffff, 0.16); sfx.cue('dl_glint'); }
      if (at(CUT)) {
        // past him in one breath, and nothing to be heard but that
        const a = Math.atan2(p.y - b.y, p.x - b.x), d = Math.hypot(p.x - b.x, p.y - b.y);
        this.line = { x: b.x, y: b.y - 3, a, d: d + 62 };
        fx.dust(b.x, b.y + 7, 14, a + Math.PI, 0.7);
        sfx.cue('dl_dash');
        run.shake(5, true);
      }
      if (at(CUT + 0.07)) { run.g.mono = 1; run.hitstop(0.16, true); fx.sparks(p.x, p.y - 2, this.line.a, 0.5, 10, 260, 0xffffff, STEELY, 0.3); }
      if (now > CUT + 0.07 && now < SPLITS) run.g.mono = Math.max(run.g.mono, 0.55 * clamp((SPLITS - now) / 0.3, 0, 1));
      if (at(SPLITS)) {
        this.sever();
        run.flash(0.25, 0xffffff);
        run.shake(5, true);
        const [x, y] = this.gunAt();
        fx.sparks(x, y, p.gun.drawAng + SLANT, 0.4, 9, 190, 0xffffff, GOLD, 0.35); fx.sparks(x, y, p.gun.drawAng + SLANT + Math.PI, 0.4, 9, 190, 0xffffff, GOLD, 0.35);
        sfx.cue('dl_sever');
      }
      if (at(SPLITS + 0.75)) this.say('검으로만 겨룹니다', '총에 담긴 힘은 검으로 옮겨 갑니다', 2.4);
      if (now > POUR + 0.1 && now < POUR + 0.9 && Math.random() < 0.4) { const a = rand(0, TAU), q = rand(26, 60); fx.spawn(PK.Star, p.x + Math.cos(a) * q, p.y + Math.sin(a) * q, -Math.cos(a) * q * 2.2, -Math.sin(a) * q * 2.2, 0.42, Math.random() < 0.6 ? GOLD : 0xffffff, { s: 2, drag: 0.4 }); }
      if (at(POUR)) sfx.cue('dl_pour');
      if (at(POUR + 0.9)) { fx.ring(p.x, p.y, 6, 60, 0.4, GOLD, 4); fx.light(p.x, p.y, 110, GOLD, 1.2, 0.4); fx.pop(p.x, p.y - 22, '검에 힘이 깃듭니다', '#ffe08a', 1.5, true); run.flash(0.3, 0xfff2cc); sfx.cue('dl_win'); }
    } else if (sc === SHIFT) {
      if (at(0)) { run.flash(0.6); run.hitstop(0.16, true); run.shake(9, true); fx.ring(x, y, 10, 120, 0.5, 0xffffff, 4); sfx.cue('dl_rise'); }
      if (at(1.15)) {
        run.flash(0.7, 0xeaf2ff);
        run.shake(12, true);
        fx.ring(x, y, 12, 230, 0.7, 0xffffff, 5);
        fx.ring(x, y, 6, 150, 0.55, SKYC, 3);
        fx.light(x, y, 220, 0xeaf2ff, 1.3, 0.7);
        this.shed(x, y, 80, 300);
        sfx.cue('dl_wings', 1, b.phase === 1 ? 1 : 0.86);
        this.say(ACTS[b.phase - 1][0], ACTS[b.phase - 1][1], 2.2);
        const d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
        if (d < 120 && !p.dead) { p.vx += ((p.x - b.x) / d) * 420; p.vy += ((p.y - b.y) / d) * 420; }
      }
      if (at(1.9)) sfx.cue('dl_wide', 0.7);
    } else if (sc === FALL) this.lastDraw(b, at, fresh);
    else this.begin(b, at);
  }
  /** they stand apart in the dark; a feather comes down; when it touches the ground both draw */
  private lastDraw(b: Enemy, at: (T: number) => boolean, fresh: boolean) {
    const run = this.run, fx = run.fx, p = run.player, t = b.t, F = stage.from, y = b.y - 6;
    if (fresh) {
      stage.from = p.x >= b.x ? 1 : -1;
      this.pressed = -1;
      this.result = 0;
      run.flash(0.8);
      run.hitstop(0.22, true);
      run.shake(10, true);
      sfx.cue('dl_hush');
    }
    if (at(APART)) this.say('마지막 일격', '깃털이 땅에 닿는 순간 베세요', TOUCH - APART);
    if (at(FEATHER)) sfx.cue('dl_heart', 0.8);
    if (at(FEATHER + 0.9)) sfx.cue('dl_heart', 0.9);
    if (at(FEATHER + 1.7)) sfx.cue('dl_heart', 1);
    if (!p.dead) {
      // each is put on their own spot, and goes past the other once
      const X = t < PAST ? b.x + F * 62 : b.x + F * 62 - F * 93 * ease.outExpo(clamp((t - PAST) / 0.2, 0, 1)), q = t < PAST ? clamp(t / APART, 0, 1) * 0.16 : 1;
      p.x += (X - p.x) * q;
      p.y += (b.y - p.y) * q;
      p.vx = p.vy = 0;
      p.hopping = 2;
      p.moveAng = F > 0 ? Math.PI : 0;
    }
    if (at(TOUCH)) { fx.ring(b.x + F * 31, b.y + 9, 2, 54, 0.4, 0xffffff, 2); fx.light(b.x + F * 31, b.y, 70, 0xffffff, 1, 0.3); run.flash(0.25); sfx.cue('dl_touch'); }
    if (at(PAST)) {
      this.result = !p.dead && this.pressed >= TOUCH - 0.02 && this.pressed <= TOUCH + LATE ? 1 : -1;
      const a = F > 0 ? Math.PI : 0;
      run.g.mono = 1;
      run.hitstop(0.28, true);
      run.slowmo(1, 0.3);
      run.flash(1);
      run.shake(12, true);
      if (!p.dead) p.sword.attack(a);
      fx.tracer(b.x - F * 190, y, b.x + F * 250, y, 0xffffff, 8, 0.5);
      fx.sparks(b.x + F * 31, y, 0, Math.PI, 40, 320, 0xffffff, GOLD, 0.6);
      sfx.cue('dl_final');
    }
    if (t > PAST && t < SHEATHED) run.g.mono = Math.max(run.g.mono, 0.95 * clamp((SHEATHED - t) / 0.4, 0, 1));
    const bx = b.x + F * 93;
    if (at(PAST + 0.75) && !p.dead) {
      if (this.result > 0) { fx.pop(p.x, p.y - 24, '완벽한 일격!', '#ffe08a', 1.7, true); p.hp = Math.min(run.mods.maxHp, p.hp + run.mods.maxHp * 0.5); }
      else { p.hp = Math.max(1, p.hp * 0.5); p.hurtFlash = 0.25; run.g.hurt = 0.8; fx.pop(p.x, p.y - 24, '깊이 베였지만 먼저 닿았습니다', '#ffc0c8', 1.5, true); }
    }
    if (at(SHEATHED)) { sfx.cue('dl_sheath'); fx.crescent(bx, y, 22, -2.4, 0.4, 3, 0xffffff, 0.3); run.shake(4, true); }
    if (at(BREAKS)) {
      run.flash(0.8, 0xf4f8ff);
      run.shake(11, true);
      fx.shards(bx, y - 4, 16, 0xffffff, 0x7a8cd0, 1.6);
      for (let i = 0; i < 3; i++) fx.ring(bx, y, 6 + i * 8, 120 + i * 60, 0.7 + i * 0.2, i & 1 ? SKYC : 0xffffff, 4 - i);
      this.shed(bx, y, 150, 330);
      sfx.cue('dl_break');
    }
    if (t > BREAKS && t < BREAKS + 1.2 && Math.random() < 0.8) this.shed(bx + rand(-50, 50), y - rand(0, 40), 1, 120, true);
    if (t > BREAKS + 0.8 && t < GONE && Math.random() < 0.7) fx.spawn(PK.Star, bx + rand(-14, 14), y + rand(-10, 12), rand(-8, 8), rand(-70, -30), rand(0.6, 1.1), Math.random() < 0.4 ? GOLD : 0xffffff, { s: 2 });
    if (at(GONE)) { fx.light(bx, y, 160, 0xffffff, 1.4, 0.7); fx.ring(bx, y, 40, 4, 0.5, 0xffffff, 3); sfx.cue('dl_leave'); }
  }

  // ---------------- drawing ----------------
  drawFloor(g: Gfx) {
    const m = this.mood, run = this.run, R = this.ring, t0 = run.clock;
    if (R && R.k > 0.01) {
      // the ring the duel is held in: two lines and a slow procession of marks between them
      const r = 232 + (1 - R.k) * 120, a = R.k * (this.ended >= 0 ? 0 : 1);
      for (const [q, c, k] of [[0, 0xffffff, 0.7], [7, GOLD, 0.5]] as const) for (let i = 0; i < 48; i++) { const b = (i / 48) * TAU, s = ((i + 1) / 48) * TAU; g.line(R.x + Math.cos(b) * (r + q), R.y + Math.sin(b) * (r + q) * 0.92, R.x + Math.cos(s) * (r + q), R.y + Math.sin(s) * (r + q) * 0.92, c, a * k); }
      for (let i = 0; i < 24; i++) { const b = (i / 24) * TAU + t0 * 0.03; g.quad(R.x + Math.cos(b) * (r + 3.5), R.y + Math.sin(b) * (r + 3.5) * 0.92, b, -5, -1, 10, 2, i % 6 ? SKYC : 0xffffff, a * 0.9); }
    }
    if (m.dark > 0.01) {
      const k = 1 - m.dark * 0.9, q = (k * 256) | 0, { col, L } = g;
      for (let i = 0; i < col.length; i++) {
        const c = col[i];
        col[i] = ((((c & 0xff00ff) * q) >>> 8) & 0xff00ff) | ((((c & 0xff00) * q) >>> 8) & 0xff00);
      }
      for (let i = 0; i < L.length; i++) L[i] *= k;
    }
    const e = run.boss;
    if (!e || e.dead || !isDuelist(e.type)) return;
    const sc = e.scene(), t = e.t;
    if (sc === LAND || sc === BIRTH) {
      const a = sc === LAND ? clamp(t / 0.3, 0, 1) * clamp((LAND_T - t) / 0.5, 0, 1) : clamp((t - BEAM) / 0.4, 0, 1) * clamp((UNFOLD + 0.5 - t) / 0.5, 0, 1);
      if (a > 0) {
        const w = (sc === LAND ? 24 : 40) * (0.6 + 0.4 * a), X = Math.round(e.x);
        for (const [q, k] of [[1, 0.1], [0.66, 0.13], [0.3, 0.2]]) g.rectBlend(X - Math.round(w * q), -Math.round(g.oy), Math.round(w * q) * 2, Math.round(e.y + 10 + g.oy), 0xe4eeff, a * k);
        for (let i = 0; i < 9; i++) { const u = ((t0 * 0.5 + i * 0.137) % 1), yy = e.y + 8 - (1 - u) * 190; g.rect(X + Math.round(Math.sin(i * 7.3) * w * 0.8), Math.round(yy), 1, 10, 0xffffff, a * 0.5); }
        for (let y = -5; y <= 5; y++) { const q = Math.round(w * 1.15 * Math.sqrt(1 - (y / 5.6) ** 2) ); g.rectBlend(X - q, Math.round(e.y + 10 + y * w * 0.1), q * 2, Math.max(1, Math.round(w * 0.1)), 0xdfeaff, 0.2 * a); }
        g.ring(e.x, e.y + 10, w * 1.15, 1, 0xffffff, 0.8 * a, 0.55);
        g.glow(e.x, e.y + 4, w * 3, SKYC, 0.4 * a);
      }
    }
    if (sc === FALL) {
      // each stands in a light of their own
      const k = clamp(t / 0.8, 0, 1) * clamp((GONE + 0.4 - t) / 0.5, 0, 1), p = run.player;
      g.glow(e.x + (t > PAST ? stage.from * 93 : 0), e.y, 84, SKYC, 0.5 * k);
      if (!p.dead) g.glow(p.x, p.y, 58, GOLD, 0.4 * k);
      g.rectBlend(-Math.round(g.ox), Math.round(e.y + 9), g.w + 2, 1, 0xdfeaff, 0.35 * k);
    }
  }

  drawOver(g: Gfx) {
    const run = this.run, p = run.player, b = this.boss, sc = this.scene(), t = b?.t ?? 0;
    for (const f of this.feathers) {
      const k = clamp((f.life - f.t) / 0.7, 0, 1);
      quill(g, f.x, f.y, f.a, 11 * f.size, 2.3 * f.size, 0xffffff, k);
    }
    this.drawHalves(g);
    // the blade that took the gun's place
    if (this.gunless && !p.dead && !p.bare && this.ended < 0 && p.sword) g.glow(p.x + Math.cos(p.sword.ang) * 16, p.y + Math.sin(p.sword.ang) * 16, 15 + Math.sin(run.clock * 6) * 2, GOLD, 0.3);
    if (b && sc === BIRTH && t > CUT && t < SPLITS + 0.1) {
      // the way he went, thinning out to nothing
      const L = this.line, u = clamp((t - CUT) / 0.55, 0, 1), c = Math.cos(L.a), s = Math.sin(L.a), f0 = L.d * ease.inCubic(u), f1 = L.d * clamp((t - CUT) / 0.12, 0, 1), w = 4 * (1 - u);
      if (u < 1) { g.glowLine(L.x + c * f0, L.y + s * f0, L.x + c * f1, L.y + s * f1, 18, SKYC, 0.7 * (1 - u)); g.beam(L.x + c * f0, L.y + s * f0, L.x + c * f1, L.y + s * f1, Math.max(1, w), 0xffffff, 1 - u * 0.6); }
      // and through the gun a hair of light, growing
      if (t > CUT + 0.3 && t < SPLITS && !p.dead) { const [x, y] = this.gunAt(), a = p.gun.drawAng + SLANT, q = ease.inOutSine(clamp((t - CUT - 0.3) / 0.4, 0, 1)), l = 9 * q; g.line(x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, 0xffffff); g.glow(x, y, 14 * q, 0xffffff, 0.7 * q); }
    }
    if (b && sc === FALL) {
      const F = stage.from, mx = b.x + F * 31;
      if (t > FEATHER && t < TOUCH + 0.6) {
        const u = clamp((t - FEATHER) / (TOUCH - FEATHER), 0, 1), h = (1 - u) * 118, k = clamp((t - FEATHER) / 0.3, 0, 1) * clamp((TOUCH + 0.6 - t) / 0.4, 0, 1), sw = Math.sin(u * Math.PI * 4.5) * (1 - u) * 24;
        g.glow(mx + sw, b.y + 7 - h, 26, 0xffffff, 0.8 * k);
        quill(g, mx + sw - 11, b.y + 7 - h, Math.cos(u * Math.PI * 4.5) * 0.7 * (1 - u) + 0.05, 23, 4.8, 0xffffff, k);
        // where it will touch, and the light closing on that place
        const r = 6 + (1 - u) * 46;
        g.ring(mx, b.y + 9, r, 1, 0xffffff, (0.25 + u * 0.6) * k, 0.5);
      }
      if (t > PAST && t < PAST + 1.4) { const u = (t - PAST) / 1.4, w = 7 * (1 - ease.outCubic(u)); g.beam(b.x - F * 230, b.y - 6, b.x + F * 290, b.y - 6, w, 0xffffff, 1 - u); g.glowLine(b.x - F * 230, b.y - 6, b.x + F * 290, b.y - 6, 22, 0xffffff, 0.7 * (1 - u)); }
      // black closes in from above and below until the draw
      const q = Math.round(26 * ease.inOutSine(clamp((t - APART) / 2.4, 0, 1)) * clamp((PAST + 0.2 - t) / 0.2, 0, 1));
      if (q > 0) { g.rect(-Math.round(g.ox), -Math.round(g.oy), g.w + 2, 26 + q, 0x04060f, 0.85); g.rect(-Math.round(g.ox), -Math.round(g.oy) + g.h - 26 - q, g.w + 2, 28 + q, 0x04060f, 0.85); }
    }
    for (const f of this.flights) {
      const up = ease.outCubic(clamp(f.t / 0.7, 0, 1)), go = ease.inCubic(clamp((f.t - 0.8) / (FLY - 0.8), 0, 1));
      const tx = g.w / 2 - g.ox + (f.kind - 1) * 8, ty = 24 - g.oy, x = f.x + (tx - f.x) * go, y = f.y - up * 34 + (ty - f.y + 34) * go;
      g.glow(x, y, 30, COLORS[f.kind], 0.7);
      quill(g, x, y + 14 * (1 - go * 0.6), -Q + Math.sin(f.t * 5) * 0.2, 28 * (1 - go * 0.6), 6 * (1 - go * 0.6), COLORS[f.kind], 1);
      if (go > 0.02 && Math.random() < 0.7) run.fx.spawn(PK.Star, x, y, rand(-14, 14), rand(-14, 14), 0.35, 0xffffff, { s: 2 });
    }
  }
}
