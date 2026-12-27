// The staging of World Arcade's last stage, played out on this screen: the marks of the three machines, the coin they
// become, the counter being put together, its two changes, and the picture going out. As in finale.ts all of it is read
// off the boss's own scene clock, so a room sees it together.
import type { Gfx } from '../engine/gfx';
import { TAU, clamp, ease, mix, rand } from '../engine/math';
import { sfx } from '../engine/audio';
import { digit } from './digits';
import type { Enemy } from './enemies';
import type { Mood, Title } from './finale';
import { PK } from './fx';
import { floorOf, prewarm } from './floor/draw';
import { HOLD, LAST_WAIT, MACHINES, PICK, type Halls } from './halls';
import { cabinet } from './cabinetArt';
import type { Run } from './run';
import { BARS, BIRTH, CLOSE, COIN, CYAN, DOT_T, DROP_IN, FALL, GOLD, HOT, LAST, LINE_T, OPENS, PINK, POPS, ROLL, SHIFT, SHUT, VIOLET, hueAt } from './zero';
import { MARK_C, drawMark } from './zeroArt';

/** the curtain: closing, shut */
const SHUT_T = 0.42, STAY = 0.3;
const FLY = 1.7, MASTERS = ['tetra', 'laby', 'jackpot'];
const ACTS = [['제2막 · 컨티뉴', '틀이 깨졌지만 숫자는 아직 남아 있습니다'], ['제3막 · 마지막 동전', '이제 이어 할 동전이 없습니다']];
/** how each of its games is won, told once */
const ASK = [
  '고리에 닿는 순간 그쪽을 베세요', '선이 닫히기 전에 밖으로 나가세요', '벽돌을 베어 길을 내세요', '화살표 방향으로 박자에 맞춰 움직이세요', '거울 큐브도 함께 틈을 지나야 합니다',
  '초록 칸에서 저장하고 곧바로 비키세요', '내가 움직일 때만 돕니다 · 밖으로 나가세요', '0이 될 때까지 베세요', '벽을 베어 밀어내세요',
];

interface Flight { kind: number; x: number; y: number; t: number }

export class Overtime {
  mood: Mood = { act: 0, dark: 0, dawn: 0, heat: 0 };
  bars = 0;
  title: Title | null = null;
  readonly tint = ['#c8f4ff', '#4ae4ff'];
  readonly pipSet = 3;
  private flights: Flight[] = [];
  private boss: Enemy | null = null;
  private foes: Enemy[] = [];
  private key = '';
  private last = -1;
  private ended = -1;
  private ex = 0;
  private ey = 0;
  private told = new Set<number>();
  /** where this screen is: the hall, inside a machine or at the last one; a curtain of squares falls between them */
  private shown = -1;
  private wipe = -1;
  private to = 0;
  private ticked = 99;

  constructor(private run: Run) {}

  // ---------------- what the rest of the game asks ----------------
  scene() {
    return this.boss && !this.boss.dead ? this.boss.scene() : 0;
  }
  holding() {
    return this.scene() === BIRTH && this.boss!.t < OPENS + 0.5;
  }
  look() {
    const b = this.boss, sc = this.scene(), p = this.run.player;
    if (this.ended >= 0) return this.ended < 2.4 ? { x: this.ex, y: this.ey } : null;
    if (!b || !sc) return null;
    if (sc === SHIFT) return { x: (b.x * 2 + p.x) / 3, y: (b.y * 2 + p.y) / 3 };
    return { x: b.x, y: b.y + 8 };
  }
  silent() {
    const sc = this.scene();
    return this.ended >= 0 || (sc === BIRTH && this.boss!.t < OPENS - 0.05) || sc === FALL;
  }
  pips() {
    return [0, 1, 2].map((i) => this.run.bossDone[i] && !this.flights.some((f) => f.kind === i && f.t < FLY));
  }

  // ---------------- things that happen ----------------
  fell(e: Enemy) {
    const run = this.run, kind = MASTERS.indexOf(e.type), fx = run.fx;
    if (kind >= 0) {
      this.flights.push({ kind, x: e.x, y: e.y, t: 0 });
      this.sweep();
      return;
    }
    if (this.ended >= 0) return;
    this.ended = 0;
    this.ex = e.x;
    this.ey = e.y - 6;
    this.mood.dark = 0;
    run.enemies.forEach((o) => o !== e && !o.dead && this.shatter(o));
    run.flash(1, 0xe8fbff);
    run.shake(12, true);
    for (let i = 0; i < 5; i++) fx.ring(this.ex, this.ey, 4 + i * 6, 130 + i * 60, 0.9 + i * 0.3, [0xffffff, CYAN, PINK, GOLD, 0x6affa8][i], 4 - i * 0.6);
    for (const c of [CYAN, PINK, GOLD, 0x6affa8]) fx.sparks(this.ex, this.ey, 0, Math.PI, 18, 340, c, 0xffffff, 0.9);
    fx.light(this.ex, this.ey, 240, 0xb8f0ff, 1.2, 1);
    sfx.cue('ov_clear');
  }
  open(b: Enemy) {
    this.boss = b;
    this.key = '';
    this.told.clear();
    this.sweep();
    this.run.fx.ring(b.x, b.y, 8, 300, 0.9, CYAN, 3);
    sfx.cue('fin_hush');
  }
  private sweep() {
    for (const e of new Set([...this.foes, ...this.run.enemies])) {
      if (e.boss || e.dead) continue;
      this.shatter(e);
      if (!this.run.coop) e.dead = true;
    }
    this.run.clearSky();
  }
  private shatter(e: Enemy) {
    this.run.fx.shards(e.x, e.y, 6, mix(e.spec.color, 0xffffff, 0.3), mix(e.spec.color, 0x000000, 0.5), 1.1);
    this.run.fx.sparks(e.x, e.y, 0, Math.PI, 4, 120, e.spec.color, 0xffffff, 0.3);
  }
  private say(text: string, sub: string, life: number, big = false) {
    this.title = { text, sub, t: 0, life, big };
  }

  /** which stage's floor lies underfoot */
  stage() {
    return this.shown > 0 && this.shown < 4 ? MACHINES[this.shown - 1].stage : 14;
  }
  /** the machines' names, for the HUD to write */
  labels() {
    const H = this.run.halls, a = this.hallK();
    if (!H || a <= 0) return [];
    return MACHINES.map((M, i) => {
      const [x, y] = H.spot(i), done = this.run.bossDone[i];
      return { x, y: y + 12.5, a: H.who === i ? 0 : a, text: done ? '클리어' : M.name, c: done ? '#8a86a8' : H.who === i ? '#ffffff' : ['#d8c4ff', '#b8ffe6', '#ffe490'][i] };
    });
  }
  /** how solid the hall's machines stand */
  private hallK() {
    const H = this.run.halls;
    return !H || this.scene() || this.boss || this.ended >= 0 ? 0 : this.shown === 0 ? 1 : this.shown === 4 ? clamp((LAST_WAIT - 1.4 - H.t) / 0.8, 0, 1) : 0;
  }
  private hall(H: Halls, dt: number) {
    const run = this.run, n = H.coins();
    if (this.shown < 0) this.shown = this.to = H.at;
    if (H.at !== this.to) {
      this.to = H.at;
      this.wipe = 0;
      // nothing earned in there is left behind
      for (const d of run.drops) d.pull = true;
      const M = MACHINES[H.at - 1];
      if (M) {
        sfx.cue('ov_slot');
        run.hooks?.banner(`라운드 ${n + 1} · ${M.name}`, n ? '앞서 깬 기계의 적도 섞여 나옵니다' : '80초를 버티면 기계의 주인이 나옵니다', `#${M.c.toString(16).padStart(6, '0')}`);
      } else {
        sfx.cue('ov_glitch', 0.7);
        run.hooks?.banner(H.at ? '코인 3 / 3' : `코인 ${n} / 3`, H.at ? '마지막 기계가 켜집니다' : '다음 기계를 고르세요', '#ffd060');
      }
    }
    if (this.wipe >= 0) {
      const was = this.wipe;
      this.wipe += dt;
      if (was < SHUT_T && this.wipe >= SHUT_T) {
        this.shown = this.to;
        run.shake(5, true);
        sfx.cue('ct_load', 0.8);
      }
      if (this.wipe > SHUT_T + STAY + SHUT_T) this.wipe = -1;
    }
    if (this.shown === 0 && H.at === 0) {
      const s = Math.ceil(PICK - H.t);
      if (s < this.ticked && s <= 5 && s > 0) sfx.cue('ct_tick', 0.8, 1 + (5 - s) * 0.08);
      this.ticked = s;
      if (H.who >= 0 && Math.random() < dt * 40) {
        const [x, y] = H.spot(H.who);
        run.fx.spawn(PK.Star, x + rand(-18, 18), y + 12 + rand(-8, 8), 0, rand(-60, -30), 0.5, MACHINES[H.who].c, { s: 2 });
      }
      if (H.who >= 0 && !this.wasAt) sfx.cue('ct_save', 0.8);
      this.wasAt = H.who >= 0;
    }
  }
  private wasAt = false;

  update(dt: number) {
    const run = this.run, m = this.mood;
    if (run.halls) this.hall(run.halls, dt);
    this.foes = run.enemies;
    const b = (this.boss = run.boss?.type === 'zero' ? run.boss : null), sc = this.scene();
    for (const f of this.flights) {
      const was = f.t;
      f.t += dt;
      if (was < FLY && f.t >= FLY) sfx.cue('ov_mark', 0.9, 1 + f.kind * 0.12);
    }
    this.flights = this.flights.filter((f) => f.t < FLY + 0.1);
    if (b) this.show(b);
    if (this.title) {
      this.title.t += dt;
      if (this.title.t > this.title.life) this.title = null;
    }
    if (this.ended >= 0) {
      const was = this.ended;
      this.ended += dt;
      if (was < 1.3 && this.ended >= 1.3) this.say('게임 클리어', '기계가 모두 멈추고 불빛만 남았습니다', 9, true);
      if (Math.random() < dt * 40) run.fx.spawn(PK.Star, run.camX + rand(-220, 220), run.camY + rand(-90, 110), rand(-6, 6), rand(-40, -16), rand(1, 2), [CYAN, PINK, GOLD, 0x6affa8][Math.floor(rand(0, 4))], { s: 2 });
    }
    const near = (k: 'act' | 'dark' | 'dawn' | 'heat', to: number, v: number) => (m[k] += (to - m[k]) * Math.min(1, dt * v));
    near('act', run.bossDone.slice(0, 3).filter(Boolean).length, 1.4);
    near('dawn', this.ended >= 0 ? 1 : 0, 1.2);
    near('heat', b ? (b.phase + (sc === BIRTH ? 0 : 1)) / 3 : 0, 1.5);
    const t = b?.t ?? 0;
    near('dark', this.ended >= 0 ? 0 : sc === BIRTH ? (t < OPENS ? 0.8 : 0.1) : sc === SHIFT ? 0.5 : sc === FALL ? 0.7 : b?.phase === 2 ? 0.25 : 0, sc === BIRTH && t > OPENS ? 9 : 3);
    const want = sc || this.ended >= 0 ? 1 : 0;
    this.bars += (want - this.bars) * Math.min(1, dt * 5);
    if (Math.abs(want - this.bars) < 0.004) this.bars = want;
  }

  // ---------------- cues ----------------
  private show(b: Enemy) {
    const run = this.run, fx = run.fx, p = run.player, sc = b.scene(), key = `${b.state}${b.pattern}${b.phase}`, x = b.x, y = b.y - 6;
    const fresh = key !== this.key;
    if (fresh) {
      this.key = key;
      this.last = -1;
      if (sc) this.sweep();
    }
    const now = b.t, at = (T: number) => this.last < T && now >= T;
    // joining late: do not replay what has long passed
    if (fresh && now > 0.6) this.last = now - 0.05;
    if (sc === BIRTH) {
      if (at(COIN)) {
        run.flash(0.35, 0xffe8a0);
        fx.ring(x, y, 34, 3, 0.3, GOLD, 3);
        fx.ring(x, y, 4, 60, 0.45, 0xffffff, 2);
        sfx.cue('ov_coin');
      }
      if (at(DROP_IN)) {
        run.shake(6, true);
        fx.sparks(x, y + 46, -Math.PI / 2, 0.9, 18, 190, GOLD, 0xffffff, 0.4);
        fx.light(x, y + 40, 90, GOLD, 1.1, 0.4);
        sfx.cue('ov_slot');
      }
      BARS.forEach((T, i) => {
        if (!at(T)) return;
        fx.ring(x, y, 20, 56, 0.25, CYAN, 2);
        fx.light(x, y, 110, i & 1 ? PINK : CYAN, 0.9, 0.25);
        run.shake(4 + i * 0.4, true);
        sfx.cue('ov_bar', 0.9, 0.8 + BARS.filter((q) => q < T).length * 0.09);
      });
      if (at(SHUT)) {
        run.shake(9, true);
        run.flash(0.35, 0xc0b0ff);
        fx.dust(x, y + 44, 20);
        for (const s of [-1, 1]) fx.sparks(x + s * 34, y, s > 0 ? 0 : Math.PI, 0.8, 12, 200, VIOLET, 0xffffff, 0.35);
        sfx.cue('ov_shut');
      }
      for (let i = 0; i < 10; i++) if (at(ROLL + (i * (OPENS - ROLL)) / 10)) { sfx.cue('ov_count', 0.9, 0.8 + i * 0.08); run.shake(1 + i * 0.35, true); }
      if (at(OPENS)) {
        run.flash(0.9, 0xd8f8ff);
        run.shake(12, true);
        for (let i = 0; i < 4; i++) fx.ring(x, y, 10 + i * 10, 150 + i * 55, 0.7 + i * 0.2, [0xffffff, CYAN, PINK, VIOLET][i], 4 - i * 0.8);
        fx.sparks(x, y, 0, Math.PI, 44, 300, CYAN, 0xffffff, 0.6);
        fx.light(x, y, 240, CYAN, 1.5, 0.8);
        sfx.bossAppear('zero');
        this.say('카운트 제로', '아홉에서 시작해 아무것도 남지 않을 때까지', 2.6, true);
      }
    } else if (sc === SHIFT) {
      if (at(0)) {
        run.flash(0.5);
        run.hitstop(0.16, true);
        run.shake(8, true);
        sfx.cue('ov_glitch');
      }
      if (at(POPS)) {
        const c = hueAt(b.phase);
        run.flash(0.6, mix(c, 0xffffff, 0.6));
        run.shake(12, true);
        fx.ring(x, y, 12, 180, 0.6, c, 4);
        fx.ring(x, y, 6, 110, 0.45, 0xffffff, 2);
        for (let i = 0; i < 10; i++) fx.shards(x + Math.cos(i * 0.63) * 34, y + Math.sin(i * 0.63) * 40, 4, VIOLET, 0x201050, 1.8, i * 0.63, 0.5);
        fx.light(x, y, 180, c, 1.3, 0.6);
        sfx.cue('ov_burst', 1, b.phase === 1 ? 1 : 0.85);
        this.say(ACTS[b.phase - 1][0], ACTS[b.phase - 1][1], 2.2);
        const d = Math.hypot(p.x - b.x, p.y - b.y) || 1;
        if (d < 110 && !p.dead) {
          p.vx += ((p.x - b.x) / d) * 420;
          p.vy += ((p.y - b.y) / d) * 420;
        }
      }
    } else if (sc === FALL) {
      if (at(0)) {
        run.flash(0.9);
        run.hitstop(0.28, true);
        run.slowmo(0.7, 0.35);
        run.shake(12, true);
        fx.ring(x, y, 10, 130, 0.6, 0xffffff, 3);
        sfx.cue('ov_glitch', 1, 0.8);
      }
      LAST.forEach((T, i) => {
        if (!at(T)) return;
        run.shake(6 + i * 2, true);
        run.flash(0.2 + i * 0.08, i === 3 ? 0xffffff : HOT);
        fx.ring(x, y, 16, 100 + i * 30, 0.5, i === 3 ? 0xffffff : GOLD, 4);
        fx.shards(x, y, 10, HOT, 0x5a1020, 2);
        fx.light(x, y, 150, GOLD, 1, 0.3);
        sfx.cue('ov_last', 1, [1, 0.94, 0.88, 0.7][i]);
      });
      if (at(CLOSE)) sfx.cue('ov_off');
    } else {
      if (b.state === 'windup' && at(0)) {
        sfx.cue('warn_zero', 0.9, [1, 1.05, 0.9, 1.1, 1.15, 1.2, 0.95, 0.85, 0.75][b.pattern] ?? 1);
        if (!this.told.has(b.pattern)) {
          this.told.add(b.pattern);
          fx.pop(p.x, p.y - 34, ASK[b.pattern], '#ffffff', 1.2, true);
        }
      }
      if (b.state === 'strike' && at(0)) {
        const c = hueAt(b.phase);
        fx.light(x, y, 110, c, 0.9, 0.2);
        fx.ring(x, y, 34, 70, 0.3, c, 3);
        sfx.cue('shot_zero', 0.9, 1 + b.phase * 0.08);
      }
    }
    this.last = now;
  }

  // ---------------- drawing ----------------
  drawFloor(g: Gfx) {
    const m = this.mood, b = this.boss, sc = this.scene(), H = this.run.halls, hk = this.hallK();
    if (H && hk > 0) {
      const t = this.run.clock;
      MACHINES.forEach((M, i) => {
        const [x, y] = H.spot(i);
        cabinet(g, i, x, y, t, this.run.bossDone[i], H.who === i ? clamp(H.held / HOLD, 0, 1) : -1, hk);
        // the floor it will be is made ready while the coin is still in the hand
        if (H.who === i) prewarm(g, floorOf(M.stage));
      });
      if (H.at === 0 && H.t > 1) {
        const s = Math.ceil(PICK - H.t), hot = s <= 5, c = hot ? HOT : 0xa898ff, a = hot ? 1 : 0.85;
        g.rect(H.x - 25, H.y + 28, 50, 34, 0x07060e, 0.85);
        for (const [X, Y, w, h] of [[-25, 28, 50, 1], [-25, 61, 50, 1], [-25, 28, 1, 34], [24, 28, 1, 34]]) g.rect(H.x + X, H.y + Y, w, h, c, a * 0.8);
        digit(g, H.x - 11, H.y + 45, Math.floor(s / 10), 13, 2, c, a);
        digit(g, H.x + 11, H.y + 45, s % 10, 13, 2, c, a);
      }
    }
    if (m.dark > 0.01) {
      const k = 1 - m.dark * 0.86, q = (k * 256) | 0, { col, L } = g;
      for (let i = 0; i < col.length; i++) {
        const c = col[i];
        col[i] = ((((c & 0xff00ff) * q) >>> 8) & 0xff00ff) | ((((c & 0xff00) * q) >>> 8) & 0xff00);
      }
      for (let i = 0; i < L.length; i++) L[i] *= k;
    }
    if (!b || sc !== BIRTH) return;
    const t = b.t, x = Math.round(b.x), y = Math.round(b.y - 6), a = clamp(1 - (t - OPENS) / 0.7, 0, 1);
    if (a <= 0) return;
    // squares drawn one outside the other, each side running out from its corner
    for (let i = 0; i < 4; i++) {
      const f = ease.outCubic(clamp((t - 0.15 - i * 0.22) / 0.7, 0, 1)), R = 66 + i * 15, c = [CYAN, PINK, VIOLET, CYAN][i], q = Math.round(R * 2 * f);
      if (f <= 0) continue;
      g.rect(x - R, y - R, q, 1, c, a * (0.9 - i * 0.18)); g.rect(x + R - q, y + R, q, 1, c, a * (0.9 - i * 0.18));
      g.rect(x + R, y - R, 1, q, c, a * (0.9 - i * 0.18)); g.rect(x - R, y + R - q, 1, q, c, a * (0.9 - i * 0.18));
    }
    g.glow(x, y, 120, CYAN, 0.18 * a * clamp(t, 0, 1));
    // the slot
    const s = clamp((t - 0.5) / 0.4, 0, 1) * clamp((SHUT - t) / 0.3, 0, 1);
    if (s > 0) {
      g.rect(x - Math.round(17 * s), y + 40, Math.round(34 * s), 9, 0x07060e); g.rect(x - Math.round(15 * s), y + 42, Math.round(30 * s), 5, t > DROP_IN ? 0xffffff : VIOLET); g.rect(x - Math.round(13 * s), y + 44, Math.round(26 * s), 1, 0x07060e);
      g.glow(x, y + 44, 34, t > DROP_IN ? GOLD : VIOLET, 0.6 * s);
    }
    if (t < COIN) {
      const f = ease.inCubic(clamp((t - 0.35) / (COIN - 0.35), 0, 1)), R = 46 * (1 - f);
      for (let i = 0; i < 3; i++) { const q = -TAU / 4 + (i * TAU) / 3 + f * 5; drawMark(g, i, x + Math.cos(q) * R, y + Math.sin(q) * R, 8 * clamp(t / 0.3, 0, 1), 0, 0.5); }
    } else if (t < DROP_IN) {
      const f = (t - COIN) / (DROP_IN - COIN), h = f < 0.45 ? -Math.sin((f / 0.45) * Math.PI * 0.5) * 34 : -34 + ((f - 0.45) / 0.55) ** 2 * 76, w = Math.max(0.15, Math.abs(Math.cos(t * 22)));
      g.glow(x, y + h, 34, GOLD, 0.8);
      g.quad(x, y + h, 0, -10 * w - 1, -11, 20 * w + 2, 22, 0x07060e); g.quad(x, y + h, 0, -10 * w, -8, 20 * w, 16, GOLD); g.quad(x, y + h, 0, -7 * w, -10, 14 * w, 20, GOLD); g.quad(x, y + h, 0, -4 * w, -5, 8 * w, 10, 0xfff4c0);
    }
  }

  drawOver(g: Gfx) {
    if (this.wipe >= 0) {
      // squares fall into place from the middle outward until nothing is left of the picture, then let go again
      const C = 20, w = this.wipe, f = w < SHUT_T ? w / SHUT_T : w < SHUT_T + STAY ? 1 : 1 - (w - SHUT_T - STAY) / SHUT_T, c = this.to > 0 && this.to < 4 ? MARK_C[this.to - 1] : CYAN, X = -Math.round(g.ox), Y = -Math.round(g.oy), far = Math.hypot(g.w, g.h) / 2;
      for (let j = 0; j * C < g.h; j++) for (let i = 0; i * C < g.w; i++) {
        const d = Math.hypot((i + 0.5) * C - g.w / 2, (j + 0.5) * C - g.h / 2) / far, k = clamp((f * 1.7 - d) / 0.7, 0, 1), s = Math.round((C / 2) * k);
        if (!s) continue;
        const x = X + i * C + C / 2, y = Y + j * C + C / 2;
        g.rect(x - s, y - s, s * 2, s * 2, (i + j) & 1 ? 0x0c0a1c : 0x110e28);
        if (k < 1) { g.rect(x - s, y - s, s * 2, 1, c); g.rect(x - s, y - s, 1, s * 2, c); }
      }
    }
    for (const f of this.flights) {
      const up = ease.outCubic(clamp(f.t / 0.7, 0, 1)), go = ease.inCubic(clamp((f.t - 0.8) / (FLY - 0.8), 0, 1));
      const tx = g.w / 2 - g.ox + (f.kind - 1) * 8, ty = 24 - g.oy, x = f.x + (tx - f.x) * go, y = f.y - up * 26 + (ty - f.y + 26) * go;
      drawMark(g, f.kind, x, y, 3 + up * 7 - go * 7, 0, 0.6);
      if (go > 0.02 && Math.random() < 0.7) this.run.fx.spawn(PK.Star, x, y, rand(-14, 14), rand(-14, 14), 0.35, MARK_C[f.kind], { s: 2 });
    }
    const b = this.boss;
    if (b && this.scene() === FALL) {
      const t = b.t, L = -Math.round(g.ox), T = -Math.round(g.oy), cx = b.x, cy = Math.round(b.y - 6);
      // each number once more, as large as the picture
      LAST.forEach((q, i) => { const f = (t - q) / 0.6; if (f >= 0 && f < 1) digit(g, cx, cy, 3 - i, 40 + ease.outCubic(f) * 60, 6 + f * 8, i === 3 ? 0xffffff : HOT, (1 - f) * 0.45); });
      if (t > CLOSE) {
        // the tube goes out: a band, a line, a point
        const f = ease.inCubic(clamp((t - CLOSE) / (LINE_T - CLOSE), 0, 1)), h = Math.round((1 - f) * g.h) + 2, w = Math.round(g.w * 1.2 * (1 - ease.inCubic(clamp((t - LINE_T) / (DOT_T - LINE_T), 0, 1)))) + 3, a = clamp((t - CLOSE) / 0.15, 0, 1), out = clamp((4.6 - t) / 0.3, 0, 1);
        const y0 = cy - (h >> 1), x0 = Math.round(cx) - (w >> 1);
        g.rect(L, T, g.w + 2, Math.max(0, y0 - T), 0); g.rect(L, y0 + h, g.w + 2, Math.max(0, T + g.h + 2 - y0 - h), 0);
        g.rect(L, y0, Math.max(0, x0 - L), h, 0); g.rect(x0 + w, y0, Math.max(0, L + g.w + 2 - x0 - w), h, 0);
        g.rectBlend(Math.max(L, x0), y0, Math.min(w, g.w + 2), h, 0xffffff, a * (0.35 + f * 0.65) * out);
        if (f > 0.8) { g.glowLine(cx - w / 2, cy, cx + w / 2, cy, 16, CYAN, 0.9 * out); g.glow(cx, cy, 40, 0xffffff, 0.9 * out); }
      }
    }
  }
}
