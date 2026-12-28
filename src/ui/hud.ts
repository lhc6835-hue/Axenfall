import { LASTS } from '../game/mutate';
import { EVENT_WORLD, isOpen } from '../game/xmas';
import { poiseOf } from '../game/kings';
import { clamp, ease, hex } from '../engine/math';
import { mix } from '../engine/math';
import { SEAT_COLORS } from '../net/coop/protocol';
import type { Run } from '../game/run';
import { fallen } from '../game/worlds';
import type { Castle } from '../game/castle';
import { Core, HEATING } from '../game/core';
import type { Meltdown } from '../game/meltdown';
import type { Finale } from '../game/finale';
import { isLast } from '../game/last';
import type { Overtime } from '../game/overtime';
import type { WhiteDuel } from '../game/whiteDuel';
import { bossBar, drawBar, myBar, stepBars } from './bars';
import { drawCoin, drawIcon } from './icons';

// Everything here is laid out in whole HUD pixels; one HUD pixel is PX device pixels.
let PX = 3;
/** height of one teammate's line in the player card */
const MATE_H = 12;
/** the pixel fonts and the size (in device pixels) each one was drawn for */
const FACES = [[10, 'Galmuri9'], [12, 'Galmuri11'], [15, 'Galmuri14']] as const;

interface Face { css: string; /** from the middle of a line down to its baseline */ drop: number; px: number }
const faces = new Map<number, Face>();
/** the crisp face nearest to a wanted size: pixel fonts only look right at whole multiples */
function face(ctx: CanvasRenderingContext2D, size: number): Face {
  const want = Math.round(size * PX);
  const key = want * 16 + PX;
  let f = faces.get(key);
  if (f) return f;
  let best = 1e9, em = 12, name = 'Galmuri11';
  for (const [e, n] of FACES) {
    const m = Math.max(1, Math.round(want / e)), d = Math.abs(m * e - want) + m * 0.01;
    if (d < best) [best, em, name] = [d, m * e, n];
  }
  const css = `${em / PX}px '${name}', monospace`;
  ctx.font = css;
  const b = ctx.measureText('가0');
  f = { css, drop: (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2, px: em };
  // measured before the font had loaded: ask again next time
  if (document.fonts.check(`${em}px '${name}'`)) faces.set(key, f);
  return f;
}
const snap = (v: number) => Math.round(v * PX) / PX;

export interface Banner {
  /** seconds it was given, noted when first drawn */
  full?: number;
  text: string;
  sub: string;
  color: string;
  t: number;
}

function txt(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', outline = true) {
  const f = face(ctx, size);
  ctx.font = f.css;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const w = align === 'left' ? 0 : ctx.measureText(s).width;
  const x0 = snap(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x), y0 = snap(y + f.drop);
  if (outline) {
    // a hard edge one letter-pixel wide, not a soft stroke
    const o = Math.max(1, Math.floor(f.px / 11)) / PX;
    ctx.fillStyle = '#08060f';
    for (const [a, b] of [[-o, 0], [o, 0], [0, -o], [0, o], [o, o]]) ctx.fillText(s, x0 + a, y0 + b);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x0, y0);
}
function textW(ctx: CanvasRenderingContext2D, s: string, size: number) {
  ctx.font = face(ctx, size).css;
  return Math.ceil(ctx.measureText(s).width);
}

/** cut into lines no wider than w, at spaces where there are any */
function lines(ctx: CanvasRenderingContext2D, s: string, size: number, w: number) {
  const out: string[] = [];
  let l = '';
  for (const c of s) {
    if (l && textW(ctx, l + c, size) > w) {
      const cut = l.lastIndexOf(' ');
      if (cut > l.length * 0.45) out.push(l.slice(0, cut)), (l = l.slice(cut + 1) + c);
      else out.push(l), (l = c.trim());
    } else l += c;
  }
  return l ? [...out, l] : out;
}
/** how long a line of talk stays, by its length (s) */
const stays = (x: string) => 4 + x.length * 0.08;
/** what the team says: a bubble over the one who says it, and the last few under the player card */
function teamTalk(ctx: CanvasRenderingContext2D, run: Run, toS: (x: number, y: number) => [number, number], y0: number, W: number, touch: boolean) {
  const co = run.coop!, L = co.link, now = performance.now();
  const age = (q: (typeof L.talk)[number]) => (now - q.at) / 1000;
  const log = L.talk.filter((q) => age(q) < stays(q.x) + 3).slice(-4);
  let y = y0 + 6;
  for (const q of log) {
    const name = L.roster[q.s]?.name ?? '동료', nw = textW(ctx, name, 4.6), rows = lines(ctx, q.x, 4.6, Math.min(150, W * 0.4) - nw);
    ctx.globalAlpha = Math.min(1, (stays(q.x) + 3 - age(q)) / 0.5);
    txt(ctx, name, 6, y, 4.6, hex(mix(SEAT_COLORS[q.s], 0xffffff, 0.2)));
    for (const r of rows) txt(ctx, r, 10 + nw, y, 4.6, '#ffffff'), (y += 8);
    y += 1;
  }
  if (!log.length && !touch && !L.local && run.clock < 14 && !L.talk.length) txt(ctx, 'Enter 팀 채팅', 6, y, 4.6, '#aca2d2');
  ctx.globalAlpha = 1;
  // the newest word of each teammate, over their head (mine would only cover what I have to parry)
  const up: [number, number, number, number][] = [];
  for (let s = 0; s < co.mates.length; s++) {
    const q = [...L.talk].reverse().find((t) => t.s === s), m = co.mates[s];
    if (!q || !m || age(q) > stays(q.x)) continue;
    const rows = lines(ctx, q.x, 4.6, 78), w = Math.max(...rows.map((r) => textW(ctx, r, 4.6))) + 8, h = rows.length * 7 + 4;
    const [sx, sy] = toS(m.x, m.y - 18), pop = Math.round((1 - ease.outCubic(Math.min(1, age(q) / 0.14))) * 4);
    const x = Math.round(sx - w / 2), c = hex(SEAT_COLORS[s]);
    let top = Math.round(sy - h - 3) + pop;
    // side by side: the later one sits on top of the other
    for (const [ux, uy, uw, uh] of up) if (x < ux + uw + 2 && ux < x + w + 2 && top < uy + uh + 3 && uy < top + h + 3) top = uy - h - 4;
    up.push([x, top, w, h]);
    ctx.globalAlpha = Math.min(1, (stays(q.x) - age(q)) / 0.3);
    panel(ctx, x, top, w, h, c, 'rgba(11,9,21,0.9)');
    // its tail: two steps down to the one who speaks
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(sx) - 2, top + h, 4, 1);
    ctx.fillRect(Math.round(sx) - 1, top + h + 1, 2, 1);
    rows.forEach((r, i) => txt(ctx, r, x + w / 2, top + 5.5 + i * 7, 4.6, '#ffffff', 'center', false));
    ctx.globalAlpha = 1;
  }
}

const EDGE = '#453a78';
/** the HUD's card: a dark plate with a one-pixel edge whose corners are left out */
function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, edge = EDGE, bg = 'rgba(11,9,21,0.8)') {
  ctx.fillStyle = bg;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = edge;
  ctx.fillRect(x + 1, y, w - 2, 1);
  ctx.fillRect(x + 1, y + h - 1, w - 2, 1);
  ctx.fillRect(x, y + 1, 1, h - 2);
  ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
}

/** a gauge of whole pixels: lit along the top, shaded along the bottom */
function gauge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, fg: string, bg = '#07050e') {
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  const c = clamp(k, 0, 1), fw = c > 0 ? Math.max(1, Math.round(w * c)) : 0;
  if (!fw) return;
  ctx.fillStyle = fg;
  ctx.fillRect(x, y, fw, h);
  if (h > 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(x, y, fw, 1);
  }
  if (h > 4) {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, y + h - 2, fw, 2);
  }
}

/** minimap: a square around the player, enemies as dots, boss/teammate pinned to the rim when out of range */
const MM = 58;
const MM_RANGE = 460; // world units from the centre to the edge
function drawMinimap(ctx: CanvasRenderingContext2D, run: Run, x0: number, y0: number) {
  const p = run.player;
  const half = MM / 2, cx = x0 + half, cy = y0 + half;
  const k = half / MM_RANGE;
  const t = run.clock;
  panel(ctx, x0, y0, MM, MM);
  // the part of the world the screen shows, marked by its corners
  {
    const g = run.g, a = Math.round(cx + (run.camX - p.x) * k - (g.w * k) / 2), b = Math.round(cy + (run.camY - p.y) * k - (g.h * k) / 2);
    const w = Math.round(g.w * k), h = Math.round(g.h * k);
    ctx.fillStyle = '#4c4378';
    for (const [x, y, sx, sy] of [[a, b, 1, 1], [a + w - 1, b, -1, 1], [a, b + h - 1, 1, -1], [a + w - 1, b + h - 1, -1, -1]]) {
      ctx.fillRect(sx > 0 ? x : x - 2, y, 3, 1);
      ctx.fillRect(x, sy > 0 ? y : y - 2, 1, 3);
    }
  }
  /** `r` keeps a mark of that reach inside the frame */
  const at = (wx: number, wy: number, r: number): [number, number, boolean] => {
    const dx = (wx - p.x) * k, dy = (wy - p.y) * k, lim = half - 2 - r;
    return [Math.round(cx + clamp(dx, -lim, lim)), Math.round(cy + clamp(dy, -lim, lim)), Math.abs(dx) < lim && Math.abs(dy) < lim];
  };
  for (const d of run.drops) {
    if (d.kind !== 'heal') continue;
    const [x, y, ins] = at(d.x, d.y, 1);
    if (!ins) continue;
    ctx.fillStyle = '#6affa8';
    ctx.fillRect(x - 1, y, 3, 1);
    ctx.fillRect(x, y - 1, 1, 3);
  }
  for (const e of run.enemies) {
    if (e.dead || e.boss) continue;
    const [x, y, ins] = at(e.x, e.y, 1);
    if (!ins) continue;
    ctx.fillStyle = e.elite ? '#ffc05a' : '#ff5a6e';
    const r = e.elite ? 2 : 1;
    ctx.fillRect(x, y, r, r);
  }
  const co = run.coop;
  if (co)
    for (let s = 0; s < co.mates.length; s++) {
      const m = co.mates[s], info = co.mateInfo[s];
      if (!m || !info) continue;
      const [x, y] = at(m.x, m.y, 2);
      const down = info.down || !info.online;
      if (down && Math.sin(t * 10) < -0.3) continue;
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(x - 2, y - 2, 5, 5);
      ctx.fillStyle = down ? '#ff8a9a' : hex(SEAT_COLORS[s]);
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }
  // the boss: a diamond that swells, pinned to the rim when far away
  const b = run.boss;
  if (b && !b.dead) {
    const [x, y] = at(b.x, b.y, 4);
    const r = Math.sin(t * 6) > 0 ? 3 : 2;
    for (const [q, c] of [[r + 1, '#1a0b10'], [r, '#ff4a5a']] as const) {
      ctx.fillStyle = c;
      for (let j = -q; j <= q; j++) ctx.fillRect(x - q + Math.abs(j), y + j, (q - Math.abs(j)) * 2 + 1, 1);
    }
  }
  // me, with a tick toward where I'm aiming
  const a = p.swordAim;
  ctx.fillStyle = '#a8a0c8';
  for (let i = 2; i < 5; i++) ctx.fillRect(Math.round(cx + Math.cos(a) * i), Math.round(cy + Math.sin(a) * i), 1, 1);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 1, cy - 1, 2, 2);
}

/** a king's emblem in small: empty until that king has fallen */
const PIPS = [
  ['.......', '.#####.', '.#####.', '.#####.', '.#####.', '.#####.', '.......'],
  ['...#...', '..###..', '.#####.', '.#####.', '.#####.', '..###..', '...#...'],
  ['..#.#..', '.#####.', '#######', '.#####.', '#######', '.#####.', '..#.#..'],
  // the arcade's: a piece, a way in, a seven
  ['.......', '..###..', '..###..', '#######', '#######', '.......', '.......'],
  ['#######', '......#', '#####.#', '#...#.#', '#.###.#', '#.....#', '#######'],
  ['#######', '#######', '....##.', '...##..', '..##...', '..##...', '..##...'],
  // the duelling ground's: two feathers and a sword
  ['....##.', '...###.', '..####.', '..###..', '.###...', '.#.....', '#......'],
  ['.##....', '.###...', '.####..', '..###..', '...###.', '.....#.', '......#'],
  ['...#...', '...#...', '...#...', '...#...', '.#####.', '...#...', '...#...'],
  // the castle's: a helm, a book, a crown with horns
  ['...#...', '.#####.', '#######', '###.###', '###.###', '.##.##.', '..#.#..'],
  ['.##.##.', '###.###', '###.###', '###.###', '###.###', '.##.##.', '...#...'],
  ['#.....#', '#..#..#', '##.#.##', '#######', '#######', '.#####.', '.......'],
  // the reactor's: a rod, a hand, a heart with its vessels
  ['..###..', '..###..', '.#####.', '..###..', '..###..', '..###..', '..###..'],
  ['.#.#.#.', '.#.#.#.', '.#.#.#.', '######.', '#######', '.#####.', '..###..'],
  ['..#.#..', '.##.##.', '#######', '#######', '.#####.', '..####.', '...##..'],
];
function pip(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number, on: boolean) {
  const c = on ? ['#ff5a6e', '#b08aff', '#9ae4ff', '#b08aff', '#5af0c0', '#ffc840', '#dce8ff', '#a8c4ff', '#ffdc8a', '#b07aff', '#5af0c8', '#ff5a7a'][kind] : '#3a3160';
  PIPS[kind].forEach((row, j) => {
    for (let i = 0; i < 7; i++) {
      if (row[i] !== '#') continue;
      ctx.fillStyle = on && j < 3 && i < 3 ? '#ffffff' : c;
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  });
}

/** black bars and the titles written between them */
function drawScene(ctx: CanvasRenderingContext2D, f: Finale | Overtime | WhiteDuel | Castle | Meltdown, W: number, H: number) {
  const h = 26 * ease.inOutSine(f.bars);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, h);
  ctx.fillRect(0, H - h, W, h);
  const T = f.title;
  if (!T) return;
  const inn = ease.outCubic(clamp(T.t / 0.5, 0, 1)), a = Math.min(inn, clamp((T.life - T.t) / 0.5, 0, 1));
  const size = T.big ? 25 : 12, y = T.big ? H * 0.865 : H - 17, gap = (T.big ? 7 : 3) * (1 + (1 - inn) * 2.5);
  ctx.globalAlpha = a;
  ctx.font = face(ctx, size).css;
  const ch = [...T.text], ws = ch.map((c) => ctx.measureText(c).width), full = ws.reduce((q, w) => q + w + gap, -gap);
  let x = W / 2 - full / 2;
  ch.forEach((c, i) => {
    txt(ctx, c, x + ws[i] / 2, y, size, f.tint[0], 'center');
    x += ws[i] + gap;
  });
  // a rule on either side, drawn outward
  const len = 46 * inn;
  ctx.fillStyle = f.tint[1];
  if (T.big) {
    ctx.fillRect(W / 2 - full / 2 - 12 - len, y - 0.5, len, 1);
    ctx.fillRect(W / 2 + full / 2 + 12, y - 0.5, len, 1);
  }
  if (T.t > 0.3) {
    ctx.globalAlpha = Math.min(a, (T.t - 0.3) / 0.4);
    txt(ctx, T.sub, W / 2, T.big ? H * 0.952 : H - 6, T.big ? 7 : 6, '#ffffff', 'center');
  }
  ctx.globalAlpha = 1;
}

const mmss = (t: number) => {
  t = Math.max(0, Math.floor(t));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export function drawHud(ctx: CanvasRenderingContext2D, run: Run, fullW: number, fullH: number, px: number, k: number, banner: Banner | null, showStats: boolean, touch = false) {
  PX = px;
  const W = Math.floor(fullW), H = Math.floor(fullH);
  const toS = (x: number, y: number): [number, number] => {
    const [sx, sy] = run.toScreen(x, y);
    return [sx * k, sy * k];
  };
  // world-anchored pops (damage numbers, PARRY!)
  for (const p of run.fx.pops) {
    const [sx, sy] = toS(p.x, p.y);
    const lk = p.life / p.max;
    const appear = 1 - clamp((p.max - p.life) / 0.08, 0, 1);
    const size = (p.big ? 9 : 6) * p.size * (1 + appear * 0.6) * (p.big ? 1 + ease.outBack(1 - Math.min(1, (p.max - p.life) / 0.2)) * 0.2 : 1);
    ctx.globalAlpha = Math.min(1, lk * 2.5);
    txt(ctx, p.text, sx, sy, size, p.color, 'center');
    ctx.globalAlpha = 1;
  }
  if (run.demo) return;
  stepBars(run);
  // cinematic capture: only the in-world pops (damage numbers, PERFECT!) stay
  if (import.meta.env.DEV && (globalThis as any).__cine) return;
  // a scene of the last world has the screen to itself
  if (run.finale && run.finale.bars > 0.02) {
    drawScene(ctx, run.finale, fullW, fullH);
    if (run.finale.bars > 0.5) return;
  }
  const p = run.player;
  const m = run.mods;

  // reload bar under the cube
  if (p.gun.reloading) {
    const [px, py] = toS(p.x, p.y);
    const x = Math.round(px) - 10, y = Math.round(py) + 13;
    ctx.fillStyle = '#07050e';
    ctx.fillRect(x - 1, y - 1, 22, 4);
    gauge(ctx, x, y, 20, 2, p.gun.rt / p.gun.rdur, '#ffd25a');
  }

  // what stands about on the stage and has a name
  if (run.finale && 'labels' in run.finale) for (const q of run.finale.labels()) {
    const [x, y] = toS(q.x, q.y);
    ctx.globalAlpha = q.a;
    txt(ctx, q.text, x, y, 's' in q && typeof q.s === 'number' ? q.s : 6, q.c, 'center');
    ctx.globalAlpha = 1;
  }

  // XP strip across the very top, notched every tenth
  ctx.fillStyle = '#07050e';
  ctx.fillRect(0, 0, W + 1, 4);
  gauge(ctx, 0, 0, W + 1, 3, run.xp / run.xpNeed, '#4aa8ff', '#1c1836');
  ctx.fillStyle = '#07050e';
  for (let i = 1; i < 10; i++) ctx.fillRect(Math.round((W * i) / 10), 0, 1, 3);

  const co = run.coop;
  // player card: level plate + HP (and the teammates underneath in co-op)
  panel(ctx, 3, 7, 94, 15 + (co ? co.mates.filter(Boolean).length * MATE_H + 1 : 0));
  ctx.fillStyle = '#2b4f86';
  ctx.fillRect(6, 10, 21, 9);
  ctx.fillStyle = '#4a7cc0';
  ctx.fillRect(6, 10, 21, 1);
  txt(ctx, `Lv${run.level}`, 16.5, 15, 5, '#e2f4ff', 'center', false);
  const hk = p.hp / m.maxHp, low = hk < 0.3;
  drawIcon(ctx, 'heart', 30, 12, low && Math.sin(run.clock * 10) > 0 ? '#ffffff' : '#ff5f73');
  drawBar(ctx, 39, 10, 55, 9, myBar(low ? '#ff3a4c' : '#f0506a'));
  txt(ctx, `${Math.ceil(p.hp)} / ${m.maxHp}`, 66.5, 14.7, 5, '#ffffff', 'center');

  // timer + next event, centred
  const mid = Math.round(W / 2);
  // a lesson has its own card up here instead
  if (!run.tutorial) {
    let next = '';
    const W0 = run.world, n = fallen(run.bossDone), B = W0.bosses[n], H0 = run.halls, left = H0 ? H0.left() : B ? B.at - run.time : 0;
    if (run.climb) next = run.boss ? '' : run.climb.note();
    else if (H0) next = run.boss || left <= 0 ? '' : H0.at === 0 ? '' : H0.at < 4 ? `보스까지 ${mmss(left)}` : '';
    else if (B && !run.boss && left > 0) next = `${n === W0.bosses.length - 1 ? '최종 보스' : '보스'}까지 ${mmss(left)}`;
    const soon = !!next && left < 10 && !run.climb;
    const cw = next ? Math.max(56, textW(ctx, next, 4.6) + 12) : 56, ch = next ? 23 : 15;
    panel(ctx, mid - (cw >> 1), 7, cw, ch, soon ? '#ff6a7a' : undefined);
    txt(ctx, mmss(run.time), mid, 14.5, 9, '#ffffff', 'center', false);
    if (next && run.climb instanceof Core) {
      // the core's own gauge: blue, then amber, then red
      const h = run.climb.heat / 100, c = h < 0.5 ? '#5ad0ff' : h < 0.8 ? '#ffb84a' : '#ff5464';
      gauge(ctx, mid - (cw >> 1) + 3, 19, cw - 6, 2, h, c, '#1c1836');
      txt(ctx, next, mid, 25, 4.6, run.climb.part === HEATING && h < 0.8 ? '#d8e4ff' : '#ffb0b0', 'center', false);
    } else if (next) txt(ctx, next, mid, 24, 4.6, soon ? '#ff9aa8' : '#aca2d2', 'center', false);
    // (in the hall the machines themselves show which are done)
    if (run.finale && H0?.at !== 0) {
      // the kings' emblems, set one by one
      const y = 7 + ch + 1;
      panel(ctx, mid - 18, y, 36, 11);
      run.finale.pips().forEach((on, i) => pip(ctx, mid - 14 + i * 10 + (i ? i - 1 : 0), y + 2, i + run.finale!.pipSet, on));
    }
    // World Apocalypse: what the body is just now, what that does, and how long it stays so
    const mu = p.mut;
    if (mu && !p.dead) {
      const y = 7 + ch + 1, q = mu.gene;
      if (q) {
        const c = q.mood > 0 ? '#9affb8' : q.mood < 0 ? '#ff9ab0' : '#ffe08a', w = Math.ceil(Math.max(textW(ctx, q.name, 6), textW(ctx, q.line, 4.6)) + 14), l = mid - (w >> 1);
        panel(ctx, l, y, w, 23, mu.t < 0.7 && Math.floor(mu.t * 12) % 2 === 0 ? '#ffffff' : c);
        txt(ctx, q.name, mid, y + 7, 6, c, 'center', false);
        txt(ctx, q.line, mid, y + 14.6, 4.6, '#e6e0ff', 'center', false);
        ctx.fillStyle = '#2a2448';
        ctx.fillRect(l + 5, y + 18, w - 10, 2);
        ctx.fillStyle = mu.left < 2.5 && Math.sin(run.clock * 16) > 0 ? '#ffffff' : c;
        ctx.fillRect(l + 5, y + 18, Math.round((w - 10) * Math.max(0, mu.left / LASTS)), 2);
      } else {
        const s = Math.ceil(mu.wait), t = `변이까지 ${s}초`, w = Math.ceil(textW(ctx, '변이까지 88초', 4.6) + 10), near = s <= 2;
        panel(ctx, mid - (w >> 1), y, w, 11, near ? '#ff9ad0' : undefined);
        txt(ctx, t, mid, y + 5.6, 4.6, near ? '#ffc0e0' : '#aca2d2', 'center', false);
      }
    }
  }

  // gold & kills, top-right
  const rx = W - 3 - MM;
  const sweet = run.world.id === EVENT_WORLD || run.candy > 0 || isOpen(), hx = sweet && !run.tutorial ? 9 : 0;
  panel(ctx, rx, 7, MM, 20 + hx);
  if (hx) {
    drawIcon(ctx, 'candy', rx + 5, 26, '#ff8f8f');
    txt(ctx, `${run.candy}`, W - 8, 29.5, 5, '#ffc4c4', 'right', false);
  }
  drawCoin(ctx, rx + 5, 11);
  txt(ctx, `${run.gold}`, W - 8, 13.5, 5, '#ffe08a', 'right', false);
  txt(ctx, '처치', rx + 5, 21.5, 4.6, '#aca2d2', 'left', false);
  txt(ctx, `${run.kills}`, W - 8, 21.5, 5, '#f0ecff', 'right', false);
  if (!run.tutorial) drawMinimap(ctx, run, rx, (co ? 39 : 29) + hx);

  // weapons card, bottom-left
  const g = p.gun, s = p.sword;
  const by = H - 36;
  panel(ctx, 3, by, 101, 33);
  const only = run.bladeOnly;
  drawIcon(ctx, 'gun', 7, by + 5, only ? '#4a4468' : '#ffcf7a');
  txt(ctx, g.def.name, 20, by + 7, 5, only ? '#6a6488' : '#ffe9a8', 'left', false);
  const mag = g.magSize();
  if (only) {
    // cut in two: a line right through it, and where its strength went
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 12; i++) ctx.fillRect(6 + i, by + 13 - Math.round(i * 0.75), 1, 1);
    txt(ctx, '검에 깃들었습니다', 20, by + 13.5, 4.6, '#ffe08a', 'left', false);
  } else if (g.reloading) gauge(ctx, 20, by + 12, 80, 3, g.rt / g.rdur, '#9a7a30');
  else if (mag <= 16) for (let i = 0; i < mag; i++) gauge(ctx, 20 + i * 5, by + 12, 4, 3, i < g.ammo ? 1 : 0, '#ffd25a', '#2a2440');
  else {
    const t = `${Math.floor(g.ammo + 1e-6)}`, tw = textW(ctx, `${mag}`, 4.6) + 3;
    gauge(ctx, 20, by + 12, 80 - tw, 3, g.ammo / mag, '#ffd25a', '#2a2440');
    txt(ctx, t, 100, by + 13.5, 4.6, '#ffe9a8', 'right', false);
  }
  drawIcon(ctx, 'sword', 7, by + 19, '#9fd4ff');
  txt(ctx, s.def.name, 20, by + 22, 5, '#d8e4ff', 'left', false);
  const cdk = 1 - clamp(s.cd / (s.def.cooldown * Math.max(0.35, m.swordCd)), 0, 1);
  gauge(ctx, 20, by + 27, 40, 3, cdk, cdk >= 1 ? '#bfe8ff' : '#5a6a9a', '#2a2440');
  const dk = 1 - clamp(p.dashCd / (1.1 * Math.max(0.3, m.dashCd)), 0, 1);
  txt(ctx, '대시', 63, by + 28.5, 4.6, dk >= 1 ? '#6affa8' : '#5a7a6a', 'left', false);
  gauge(ctx, 78, by + 27, 22, 3, dk, dk >= 1 ? '#6affa8' : '#3f7a5c', '#2a2440');

  // job skills, beside the weapons (on touch the buttons themselves show this)
  const job = p.job;
  if (!touch)
    for (let i = 0; i < 2; i++) {
      const sk = job.def.skills[i], left = Math.max(0, job.cds[i]), ready = left <= 0 && !only;
      const S = 24, sx = 106 + i * (S + 2), sy = H - 3 - S;
      const col = hex(job.def.a);
      panel(ctx, sx, sy, S, S, ready ? col : undefined);
      if (ready) {
        // lit like a block that is ready to be placed
        ctx.fillStyle = col;
        ctx.globalAlpha = Math.sin(run.clock * 5) > 0 ? 0.34 : 0.24;
        ctx.fillRect(sx + 1, sy + 1, S - 2, S - 2);
        ctx.globalAlpha = 0.6;
        ctx.fillRect(sx + 1, sy + 1, S - 2, 1);
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(sx + 1, sy + S - 3, S - 2, 2);
      }
      txt(ctx, sk.icon, sx + S / 2, sy + S / 2 + 1, 10, ready ? '#ffffff' : '#5a5180', 'center', ready);
      if (only) {
        ctx.fillStyle = '#8a9cd8';
        for (let i = 0; i < 16; i++) ctx.fillRect(sx + 4 + i, sy + 19 - i, 2, 1);
      } else if (!ready) {
        // the shade drains downwards, a row at a time
        ctx.fillStyle = 'rgba(6,4,14,0.62)';
        const h = Math.ceil((S - 2) * clamp(left / job.cdOf(i), 0, 1));
        ctx.fillRect(sx + 1, sy + 1, S - 2, h);
        txt(ctx, left >= 1 ? String(Math.ceil(left)) : left.toFixed(1), sx + S / 2, sy + S / 2 + 1, 8, '#ffffff', 'center');
      }
      // its key, on a cap standing on the top edge
      ctx.fillStyle = ready ? '#ffffff' : '#8379ad';
      ctx.fillRect(sx + 2, sy - 3, 8, 7);
      txt(ctx, i ? 'E' : 'Q', sx + 6, sy + 0.6, 4, '#0b0915', 'center', false);
    }
  if (job.def.id === 'j_necro') txt(ctx, `영혼 ${job.souls}/${job.soulCap}`, touch ? 5 : 106, touch ? by - 5 : H - 37, 4.6, '#8affc0', 'left');

  // parry count, bottom-right
  let statW = 0;
  if (showStats) {
    const label = `패리 ${run.parries} · 퍼펙트 ${run.perfects}`;
    const tw = textW(ctx, label, 4.6);
    statW = tw + 10;
    panel(ctx, W - 3 - statW, H - 14, statW, 11);
    txt(ctx, label, W - 8, H - 8.3, 4.6, '#c8c0e8', 'right', false);
  }

  // boss bar, in what is left between the two
  const bar = bossBar(run);
  if (bar) {
    const b = bar.boss;
    const l = touch ? 108 : 160, r = touch ? W - 128 : W - 6 - statW;
    const w = Math.min(230, r - l) & ~1;
    const x = Math.round(clamp(W / 2 - w / 2, l, r - w)), y = H - 27;
    ctx.globalAlpha = bar.alpha;
    panel(ctx, x, y, w, 24, '#8a2f48');
    if (b.risen) {
      // its stance: parries left until it breaks
      const n = poiseOf(b.phase), broken = b.state === 'stun';
      txt(ctx, bar.name, x + 5, y + 7.5, 5, bar.color, 'left', false);
      for (let i = 0; i < n; i++) gauge(ctx, x + w - 5 - (n - i) * 6 + 1, y + 5, 5, 5, i < b.poise && !broken ? 1 : 0, '#ffd878', '#3a3044');
      txt(ctx, broken ? '무너짐' : '자세', x + w - 7 - n * 6, y + 7.5, 4.6, broken ? '#ffe46a' : '#c8b898', 'right', false);
    } else txt(ctx, bar.name, x + w / 2, y + 7.5, 5, bar.color, 'center', false);
    drawBar(ctx, x + 4, y + 14, w - 8, 7, bar);
    ctx.fillStyle = '#0c0a18';
    if (isLast(b.type) || b.risen) for (const q of b.risen ? [0.5] : [0.34, 0.67]) ctx.fillRect(Math.round(x + 4 + (w - 8) * q), y + 13, 1, 9);
    ctx.globalAlpha = 1;
  }

  // co-op: the connection, the teammate, and being down
  if (co) {
    const ping = co.latency;
    const col = ping < 120 ? '#8affb8' : ping < 200 ? '#ffe08a' : '#ff8a9a';
    txt(ctx, co.link.local ? '연습 · 내 기기' : `핑 ${ping}ms · 체감 ${co.feltDelay}ms · ${co.link.colo}`, W - 4, 33 + (run.world.id === EVENT_WORLD || run.candy > 0 || isOpen() ? 9 : 0), 4.6, col, 'right');
    // the teammates' lines under my HP
    let row = 0;
    for (let s = 0; s < co.mates.length; s++) {
      const m = co.mates[s];
      const info = co.mateInfo[s];
      const name = co.link.roster[s]?.name ?? '동료';
      if (!m || !info) continue;
      const hue = hex(SEAT_COLORS[s]), pale = hex(mix(SEAT_COLORS[s], 0xffffff, 0.55)), ry0 = 25 + row++ * MATE_H;
      txt(ctx, name, 6, ry0, 4.6, pale, 'left', false);
      const state = !info.online ? '연결 끊김' : info.down ? '쓰러짐' : '';
      if (state) txt(ctx, state, 94, ry0, 4.6, '#ff8a9a', 'right', false);
      gauge(ctx, 6, ry0 + 4, 88, 3, info.hp / Math.max(1, info.mx), info.down ? '#5a5070' : hue);
      // a name tag over their cube
      const [sx, sy] = toS(m.x, m.y - 14);
      txt(ctx, name, sx, sy, 4.6, info.down ? '#ff8a9a' : pale, 'center');
      if (info.down) {
        const [rx, ry] = toS(m.x, m.y + 20);
        txt(ctx, info.rv > 0 ? `부활 중 ${Math.round(info.rv * 100)}%` : '곁에 서서 일으키세요', rx, ry, 4.6, '#6affa8', 'center');
      }
    }
    // names beside the edge badges of teammates who are off screen
    for (const ptr of run.matePointers) {
      const name = co.link.roster[ptr.s]?.name ?? '동료';
      const label = ptr.down ? `${name} · 쓰러짐` : name;
      // write on the inward side of the badge, nudged so it never hangs off the edge
      const [bx, by] = toS(ptr.x - ptr.ca * 9, ptr.y - ptr.sa * 9);
      const align: CanvasTextAlign = ptr.ca > 0.4 ? 'right' : ptr.ca < -0.4 ? 'left' : 'center';
      const ty = by + (ptr.sa > 0.4 ? -3 : ptr.sa < -0.4 ? 6 : 2);
      txt(ctx, label, bx, ty, 4.6, ptr.down ? '#ff8a9a' : hex(mix(SEAT_COLORS[ptr.s], 0xffffff, 0.55)), align);
    }
    teamTalk(ctx, run, toS, 26 + row * MATE_H, W, touch);
    if (p.dead && !run.over) {
      txt(ctx, '쓰러졌습니다', mid, H * 0.36, 12, '#ff8a9a', 'center');
      txt(ctx, co.myRevive > 0 ? `동료가 일으키는 중 ${Math.round(co.myRevive * 100)}%` : '동료가 곁에 3초 서 있으면 일어납니다', mid, H * 0.36 + 14, 5, '#ffffff', 'center');
    }
  }

  // upgrades the player's list has just taken, one line each above the bottom edge
  run.taken.forEach((q, i) => {
    const age = run.clock - q.at;
    if (age > 3) return;
    const c = q.u.tag === '총' ? '#ffb35a' : q.u.tag === '검' ? '#6ee7ff' : q.u.tag === '술' ? '#c8a8ff' : '#7affb0';
    const label = `자동 · ${q.u.name}`, lv = `${q.lv}/${q.u.max}`;
    const w = Math.round(textW(ctx, label, 5) + textW(ctx, lv, 4.6) + 18), y = H - 24 - i * 14 + Math.round(ease.outCubic(Math.min(1, age / 0.18)) * -6 + 6);
    ctx.globalAlpha = Math.min(1, (3 - age) / 0.4);
    panel(ctx, mid - (w >> 1), y, w, 12, c);
    txt(ctx, label, mid - (w >> 1) + 6, y + 6.5, 5, '#ffffff', 'left', false);
    txt(ctx, lv, mid + (w >> 1) - 6, y + 6.5, 4.6, c, 'right', false);
    ctx.globalAlpha = 1;
  });

  // banner: a ribbon that snaps open across the screen, the words on it
  if (banner && banner.t > 0) {
    const life = (banner.full ??= banner.t) - banner.t;
    const open = Math.min(1, life / 0.14) * Math.min(1, banner.t / 0.18);
    const y = Math.round(H * 0.32), h = Math.round((banner.sub ? 21 : 14) * open), cy = y + (banner.sub ? 6 : 0);
    if (h > 0) {
      ctx.fillStyle = 'rgba(8,6,15,0.78)';
      ctx.fillRect(0, cy - h, W + 1, h * 2);
      ctx.fillStyle = banner.color;
      ctx.fillRect(0, cy - h, W + 1, 1);
      ctx.fillRect(0, cy + h - 1, W + 1, 1);
    }
    if (open >= 1) {
      txt(ctx, banner.text, mid, y, 16, banner.color, 'center');
      if (banner.sub) txt(ctx, banner.sub, mid, y + 16, 5, '#ffffff', 'center');
    }
  }
}
