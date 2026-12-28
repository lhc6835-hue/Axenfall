import { clamp, ease } from '../engine/math';
import type { Enemy } from '../game/enemies';
import type { Run } from '../game/run';
import { bossInfo } from '../game/worlds';

// How the boss's bar and the player's own move. The health itself drops in steps; what is drawn runs after it: the bright
// part slides down at once, the pale part behind it waits a moment and then drains, and the bar
// fills when a boss arrives and empties before it goes.

/** seconds the boss's bar takes to fill as it arrives, to empty once it is beaten, and to fade */
const FILL = 0.9, EMPTY = 0.6, FADE = 0.35;
/** a heavy blow makes the pale part hold still for a breath */
const HOLD = 0.26;

/** something drawn running after a number between 0 and 1 */
export class Chaser {
  front = 0; back = 0; glow = 0;
  private was = 0; private speed = 0; private hold = 0;
  /** heavy: a single loss this large counts as a heavy blow */
  constructor(private heavy: number) {}
  set(v: number, shown = v) { this.front = this.back = shown; this.was = v; this.glow = this.speed = this.hold = 0; }
  step(v: number, dt: number, down = 15, up = 6) {
    if (this.was - v > this.heavy) {
      this.glow = 1;
      // a rain of heavy blows must not keep it waiting for ever
      if (this.back - this.front < Math.max(0.12, this.heavy * 6)) { this.hold = HOLD; this.speed = 0; }
    }
    this.was = v;
    this.glow *= Math.exp(-dt * 7);
    this.front += (v - this.front) * (1 - Math.exp(-dt * (v > this.front ? up : down)));
    if ((this.hold -= dt) <= 0) {
      // it gathers speed and then settles, rather than starting and stopping dead
      this.speed += ((this.back - this.front) * 4.2 + 0.015 - this.speed) * (1 - Math.exp(-dt * 9));
      this.back -= this.speed * dt;
    }
    if (this.back < this.front) { this.back = this.front; this.speed = 0; }
  }
}
export interface BarLook { bar: string; front: number; back: number; glow: number }
export interface BarView extends BarLook { name: string; color: string; boss: Enemy; alpha: number }

/** seconds since the bars were last worked out; one run's never carry over into the next */
let run0: Run | null = null, clock = 0, boss: Enemy | null = null, age = 0, gone = 0;
const foe = new Chaser(0.008), mine = new Chaser(0.03);
export function stepBars(run: Run) {
  const hp = clamp(run.player.hp / run.mods.maxHp, 0, 1);
  if (run !== run0) { run0 = run; boss = null; clock = run.clock; mine.set(hp); }
  const dt = clamp(run.clock - clock, 0, 0.1);
  clock = run.clock;
  mine.step(hp, dt, 15, 8);
  const now = run.boss && !run.boss.dead ? run.boss : null;
  if (now && now !== boss) { boss = now; age = gone = 0; foe.set(now.hp / now.max, 0); }
  if (!boss) return;
  const k = now ? clamp(now.hp / now.max, 0, 1) : 0;
  age += dt;
  if (!now && (gone += dt) > EMPTY + FADE) { boss = null; return; }
  if (now && age < FILL) foe.set(k, k * ease.outCubic(age / FILL));
  else foe.step(k, dt, gone ? 9 : 15, 5);
}
export const myBar = (bar: string): BarLook => ({ bar, front: mine.front, back: mine.back, glow: mine.glow });
/** the boss's bar as it should look now, or null when there is none */
export function bossBar(run: Run): BarView | null {
  if (!boss) return null;
  const info = bossInfo(run.world, boss.type);
  return { name: info.name, color: info.color, bar: info.bar, boss, front: foe.front, back: foe.back, glow: foe.glow, alpha: gone > EMPTY ? 1 - (gone - EMPTY) / FADE : 1 };
}

/** a run of pixels from a to b (in pixels, fractions allowed): the odd bit at each end is a fainter column, so it glides */
function strip(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, a: number, b: number) {
  if (b <= a) return;
  const A = ctx.globalAlpha, a0 = Math.floor(a), b0 = Math.floor(b);
  if (a0 === b0) { ctx.globalAlpha = A * (b - a); ctx.fillRect(x + a0, y, 1, h); ctx.globalAlpha = A; return; }
  if (a > a0) { ctx.globalAlpha = A * (a0 + 1 - a); ctx.fillRect(x + a0, y, 1, h); }
  ctx.globalAlpha = A;
  const s = Math.ceil(a);
  if (b0 > s) ctx.fillRect(x + s, y, b0 - s, h);
  if (b > b0) { ctx.globalAlpha = A * (b - b0); ctx.fillRect(x + b0, y, 1, h); }
  ctx.globalAlpha = A;
}

/** the bar itself; the frame and whatever is written on it are the HUD's */
export function drawBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, v: BarLook) {
  const A = ctx.globalAlpha, f = w * v.front, b = w * v.back;
  ctx.fillStyle = '#07050e';
  ctx.fillRect(x, y, w, h);
  // whole pixels under the bright part, so nothing dark shows between the two
  const under = Math.floor(f);
  // what was just lost: its own colour gone pale, whiter for a moment after a heavy blow
  ctx.fillStyle = v.bar;
  strip(ctx, x, y, h, under, b);
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = A * (0.5 + 0.4 * v.glow);
  strip(ctx, x, y, h, under, b);
  ctx.globalAlpha = A;
  ctx.fillStyle = v.bar;
  strip(ctx, x, y, h, 0, f);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  strip(ctx, x, y, 1, 0, f);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  strip(ctx, x, y + h - 2, 2, 0, b);
  // the edge being eaten away stays lit while it is
  const lit = clamp(v.glow * 0.8 + (v.back - v.front) * 9, 0, 0.8);
  if (lit > 0.03 && f > 1) {
    ctx.globalAlpha = A * lit;
    ctx.fillStyle = '#ffffff';
    strip(ctx, x, y, h, Math.max(0, f - 1.5), f);
    ctx.globalAlpha = A;
  }
}
