import { clamp, ease } from '../engine/math';
import type { Enemy } from '../game/enemies';
import type { Run } from '../game/run';
import { bossInfo } from '../game/worlds';

// How a boss's bar moves. The health itself drops in steps; what is drawn runs after it: the bright
// part slides down at once, the pale part behind it waits a moment and then drains, and the bar
// fills when the boss arrives and empties before it goes.

/** seconds the bar takes to fill as a boss arrives, to empty once it is beaten, and to fade */
const FILL = 0.9, EMPTY = 0.6, FADE = 0.35;
/** a single loss this large is a heavy blow: the pale part holds still for a breath */
const HEAVY = 0.008, HOLD = 0.26;

export interface BarView { name: string; color: string; bar: string; boss: Enemy; front: number; back: number; glow: number; alpha: number }

let run0: Run | null = null, boss: Enemy | null = null, clock = 0;
let front = 0, back = 0, was = 0, speed = 0, hold = 0, glow = 0, age = 0, gone = 0;

/** the bar as it should look now, or null when there is none */
export function bossBar(run: Run): BarView | null {
  if (run !== run0) { run0 = run; boss = null; clock = run.clock; }
  const dt = clamp(run.clock - clock, 0, 0.1);
  clock = run.clock;
  const now = run.boss && !run.boss.dead ? run.boss : null;
  if (now && now !== boss) {
    boss = now;
    front = back = speed = hold = glow = age = gone = 0;
    was = now.hp / now.max;
  }
  if (!boss) return null;
  const hp = now ? clamp(now.hp / now.max, 0, 1) : 0;
  age += dt;
  if (!now && (gone += dt) > EMPTY + FADE) { boss = null; return null; }

  if (was - hp > HEAVY) {
    glow = 1;
    // a rain of heavy blows must not keep it waiting for ever
    if (back - front < 0.12) { hold = HOLD; speed = 0; }
  }
  was = hp;
  glow *= Math.exp(-dt * 7);
  if (now && age < FILL) front = back = hp * ease.outCubic(age / FILL);
  else {
    front += (hp - front) * (1 - Math.exp(-dt * (hp > front ? 5 : gone ? 9 : 15)));
    if ((hold -= dt) <= 0) {
      // it gathers speed and then settles, rather than starting and stopping dead
      speed += ((back - front) * 4.2 + 0.015 - speed) * (1 - Math.exp(-dt * 9));
      back -= speed * dt;
    }
    if (back < front) { back = front; speed = 0; }
  }
  const info = bossInfo(run.world, boss.type);
  return { name: info.name, color: info.color, bar: info.bar, boss, front, back, glow, alpha: gone > EMPTY ? 1 - (gone - EMPTY) / FADE : 1 };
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

/** the bar itself; the frame and the name are the HUD's */
export function drawBossBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, v: BarView) {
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
