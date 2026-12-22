import { poiseOf } from '../game/kings';
import { clamp, ease, hex } from '../engine/math';
import type { Run } from '../game/run';
import { bossInfo, fallen } from '../game/worlds';
import type { Finale } from '../game/finale';

const FONT = "'Galmuri11', 'Galmuri9', monospace";

export interface Banner {
  text: string;
  sub: string;
  color: string;
  t: number;
}

function txt(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', outline = true) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineWidth = Math.max(1.5, size * 0.28);
    ctx.strokeStyle = 'rgba(8,6,16,0.95)';
    ctx.lineJoin = 'round';
    ctx.strokeText(s, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** the HUD's card: translucent, rounded, a hairline edge and a faint top highlight */
function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 4, edge = 'rgba(122,106,210,0.32)') {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fillStyle = 'rgba(12,10,24,0.66)';
  ctx.fill();
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.fillRect(x + r, y + 0.6, w - r * 2, 0.6);
}

/** a rounded bar with a dark track and a soft sheen */
function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, fg: string, bg = 'rgba(0,0,0,0.55)') {
  const r = Math.min(h / 2, 2);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fillStyle = bg;
  ctx.fill();
  const fw = w * clamp(k, 0, 1);
  if (fw > 0.3) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, fw, h, r);
    else ctx.rect(x, y, fw, h);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + 0.5, y + 0.4, Math.max(0, fw - 1), Math.max(0.6, h * 0.28));
  }
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, k: number, fg: string, bg = '#1a1426', edge = '#06040c') {
  ctx.fillStyle = edge;
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fg;
  ctx.fillRect(x, y, Math.round(w * clamp(k, 0, 1)), h);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(x, y, Math.round(w * clamp(k, 0, 1)), 1);
}

/** minimap: a square around the player, enemies as dots, boss/teammate pinned to the rim when out of range */
const MM = 58;
const MM_RANGE = 460; // world units from the centre to the edge
function drawMinimap(ctx: CanvasRenderingContext2D, run: Run, x0: number, y0: number) {
  const p = run.player;
  const half = MM / 2, cx = x0 + half, cy = y0 + half;
  const k = half / MM_RANGE;
  const t = run.clock;
  // frame
  panel(ctx, x0, y0, MM, MM, 4);
  ctx.save();
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x0, y0, MM, MM, 4);
  else ctx.rect(x0, y0, MM, MM);
  ctx.clip();
  // faint crosshair through the player
  ctx.fillStyle = 'rgba(122,106,210,0.12)';
  ctx.fillRect(x0 + MM / 2 - 0.25, y0 + 2, 0.5, MM - 4);
  ctx.fillRect(x0 + 2, y0 + MM / 2 - 0.25, MM - 4, 0.5);
  // the part of the world the screen shows
  {
    const g = run.g;
    const vw = g.w * k, vh = g.h * k;
    const vx = cx + (run.camX - p.x) * k - vw / 2, vy = cy + (run.camY - p.y) * k - vh / 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.strokeRect(vx, vy, vw, vh);
  }
  const at = (wx: number, wy: number): [number, number, boolean] => {
    const dx = (wx - p.x) * k, dy = (wy - p.y) * k;
    const inside = Math.abs(dx) < half - 1.5 && Math.abs(dy) < half - 1.5;
    return [cx + clamp(dx, -half + 1.5, half - 1.5), cy + clamp(dy, -half + 1.5, half - 1.5), inside];
  };
  const dot = (x: number, y: number, r: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  // pickups that matter: healing
  for (const d of run.drops) {
    if (d.kind !== 'heal') continue;
    const [x, y, ins] = at(d.x, d.y);
    if (ins) dot(x, y, 0.9, '#6affa8');
  }
  // enemies
  for (const e of run.enemies) {
    if (e.dead || e.boss) continue;
    const [x, y, ins] = at(e.x, e.y);
    if (!ins) continue;
    dot(x, y, e.elite ? 1.1 : 0.7, e.elite ? '#ffb85a' : '#ff5a6e');
  }
  // teammates
  const co = run.coop;
  if (co) {
    for (let s = 0; s < co.mates.length; s++) {
      const m = co.mates[s], info = co.mateInfo[s];
      if (!m || !info) continue;
      const [x, y] = at(m.x, m.y);
      const down = info.down || !info.online;
      const blink = !down || Math.sin(t * 10) > -0.3;
      if (blink) {
        ctx.fillStyle = '#0b1220';
        ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = down ? '#ff8a9a' : '#6ac8ff';
        ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // the boss: a bigger pulsing diamond, pinned to the rim when far away
  const b = run.boss;
  if (b && !b.dead) {
    const [x, y] = at(b.x, b.y);
    const r = 2.4 + Math.sin(t * 6) * 0.5;
    ctx.fillStyle = '#1a0b10';
    ctx.beginPath(); ctx.moveTo(x, y - r - 0.8); ctx.lineTo(x + r + 0.8, y); ctx.lineTo(x, y + r + 0.8); ctx.lineTo(x - r - 0.8, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff4a5a';
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
  }
  // me, with a tick toward where I'm aiming
  const a = p.swordAim;
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 3.6, cy + Math.sin(a) * 3.6); ctx.stroke();
  dot(cx, cy, 1.3, '#ffffff');
  ctx.restore();
}

/** a king's emblem in small: empty until that king has fallen */
function pip(ctx: CanvasRenderingContext2D, x: number, y: number, kind: number, on: boolean) {
  const r = 2.6, pts = kind === 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : kind === 1 ? [[0, -1.5], [0.85, 0], [0, 1.5], [-0.85, 0]] : [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [Math.cos((i * Math.PI) / 4) * 1.2, Math.sin((i * Math.PI) / 4) * 1.2]);
  ctx.beginPath();
  pts.forEach(([a, b], i) => (i ? ctx.lineTo(x + a * r, y + b * r) : ctx.moveTo(x + a * r, y + b * r)));
  ctx.closePath();
  ctx.fillStyle = on ? ['#ff5a6e', '#b08aff', '#9ae4ff'][kind] : 'rgba(60,52,92,0.6)';
  ctx.fill();
  ctx.lineWidth = 0.6;
  ctx.strokeStyle = on ? '#ffffff' : 'rgba(140,126,190,0.6)';
  ctx.stroke();
}

/** black bars and the titles written between them */
function drawScene(ctx: CanvasRenderingContext2D, f: Finale, W: number, H: number) {
  const h = 26 * ease.inOutSine(f.bars);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, h);
  ctx.fillRect(0, H - h, W, h);
  const T = f.title;
  if (!T) return;
  const inn = ease.outCubic(clamp(T.t / 0.5, 0, 1)), a = Math.min(inn, clamp((T.life - T.t) / 0.5, 0, 1));
  const size = T.big ? 25 : 12, y = T.big ? H * 0.865 : H - 17, gap = (T.big ? 7 : 3) * (1 + (1 - inn) * 2.5);
  ctx.globalAlpha = a;
  ctx.font = `${size}px ${FONT}`;
  const ch = [...T.text], ws = ch.map((c) => ctx.measureText(c).width), full = ws.reduce((q, w) => q + w + gap, -gap);
  let x = W / 2 - full / 2;
  ch.forEach((c, i) => {
    txt(ctx, c, x + ws[i] / 2, y, size, '#ffe2a0', 'center');
    x += ws[i] + gap;
  });
  // a rule on either side, drawn outward
  const len = 46 * inn;
  ctx.fillStyle = '#e0a848';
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

export function drawHud(ctx: CanvasRenderingContext2D, run: Run, W: number, H: number, k: number, banner: Banner | null, showStats: boolean, touch = false) {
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
  // cinematic capture: only the in-world pops (damage numbers, PERFECT!) stay
  if (import.meta.env.DEV && (globalThis as any).__cine) return;
  // a scene of the last world has the screen to itself
  if (run.finale && run.finale.bars > 0.02) {
    drawScene(ctx, run.finale, W, H);
    if (run.finale.bars > 0.5) return;
  }
  const p = run.player;
  const m = run.mods;

  // reload / charge bar under the cube
  const [px, py] = toS(p.x, p.y);
  if (p.gun.reloading) {
    bar(ctx, px - 10, py + 13, 20, 2, p.gun.rt / p.gun.rdur, '#ffd25a');
  }

  // XP strip across the very top
  ctx.fillStyle = 'rgba(8,6,16,0.85)';
  ctx.fillRect(0, 0, W, 2.6);
  const xk = clamp(run.xp / run.xpNeed, 0, 1);
  if (xk > 0) {
    const xg = ctx.createLinearGradient(0, 0, W * xk, 0);
    xg.addColorStop(0, '#3a8aff');
    xg.addColorStop(1, '#7ae0ff');
    ctx.fillStyle = xg;
    ctx.fillRect(0, 0, W * xk, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, 0, W * xk, 0.6);
  }

  const co = run.coop;
  // player card: level badge + HP (and the teammate underneath in co-op)
  panel(ctx, 3, 5, 86, co ? 31 : 20);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(6, 8, 19, 10, 2.5);
  else ctx.rect(6, 8, 19, 10);
  ctx.fillStyle = '#1e3a5a';
  ctx.fill();
  txt(ctx, `Lv${run.level}`, 15.5, 13.2, 5.5, '#cfefff', 'center', false);
  const hk = p.hp / m.maxHp;
  pill(ctx, 28, 8.5, 58, 9, hk, hk < 0.3 ? '#ff4a5a' : '#ff5f73');
  txt(ctx, `${Math.ceil(p.hp)} / ${m.maxHp}`, 57, 13.3, 5, '#ffffff', 'center');
  txt(ctx, `경험치 ${Math.floor(xk * 100)}%`, 28, 21, 4, '#7ab8e0', 'left', false);

  // timer + next event, centred
  if (run.tutorial) {
    // the lesson card sits at the top; no clock or boss countdown
    txt(ctx, '튜토리얼', W / 2, 11, 7, '#8ff3ff', 'center');
  } else {
    let next = '';
    const W0 = run.world, n = fallen(run.bossDone), B = W0.bosses[n], left = B ? B.at - run.time : 0;
    if (B && !run.boss && left > 0) next = `${n === W0.bosses.length - 1 ? '최종 보스' : '보스'}까지 ${mmss(left)}`;
    const soon = !!next && left < 10;
    if (run.finale) {
      // the kings' emblems, set one by one
      const y = next ? 33.5 : 25.5;
      panel(ctx, W / 2 - 17, y - 5, 34, 10, 5);
      run.finale.pips().forEach((on, i) => pip(ctx, W / 2 + (i - 1) * 10.5, y, i, on));
    }
    panel(ctx, W / 2 - 30, 5, 60, next ? 23 : 15, 5, soon ? 'rgba(255,106,122,0.55)' : undefined);
    txt(ctx, mmss(run.time), W / 2, 12.5, 9, '#ffffff', 'center', false);
    if (next) txt(ctx, next, W / 2, 22.5, 4.6, soon ? '#ff9aa8' : '#a89ccf', 'center', false);
  }

  // gold & kills, top-right
  panel(ctx, W - 62, 5, 59, 20);
  ctx.fillStyle = '#ffc23a';
  ctx.beginPath();
  ctx.arc(W - 55, 11.5, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(W - 56.2, 10.3, 1, 1);
  txt(ctx, `${run.gold}`, W - 6, 11.8, 6.5, '#ffe08a', 'right', false);
  txt(ctx, '처치', W - 58, 20.4, 4.6, '#7a70a0', 'left', false);
  txt(ctx, `${run.kills}`, W - 6, 20.4, 5.2, '#e0d8f8', 'right', false);

  if (!run.tutorial) drawMinimap(ctx, run, W - 3 - MM, co ? 37 : 29);

  // weapons card, bottom-left
  const g = p.gun, s = p.sword;
  const by = H - 31;
  panel(ctx, 3, by - 2, 98, 30);
  ctx.fillStyle = '#ffcf7a';
  ctx.fillRect(6, by + 1.5, 1.4, 6);
  txt(ctx, g.def.name, 10, by + 3.6, 5.2, '#ffe9a8', 'left', false);
  const mag = g.magSize();
  if (mag <= 12) {
    for (let i = 0; i < mag; i++) {
      ctx.fillStyle = i < g.ammo ? '#ffd25a' : 'rgba(80,70,110,0.7)';
      ctx.fillRect(10 + i * 4, by + 8, 2.6, 3.4);
    }
  } else {
    pill(ctx, 10, by + 8.4, 50, 2.6, g.ammo / mag, '#ffd25a');
    txt(ctx, `${g.ammo}/${mag}`, 63, by + 9.8, 4.6, '#ffe9a8', 'left', false);
  }
  if (g.reloading) txt(ctx, '장전 중', 97, by + 3.6, 4.6, '#ffd25a', 'right', false);
  ctx.fillStyle = '#9fd4ff';
  ctx.fillRect(6, by + 14.5, 1.4, 6);
  txt(ctx, s.def.name, 10, by + 16.6, 5.2, '#d8e4ff', 'left', false);
  const cdk = 1 - clamp(s.cd / (s.def.cooldown * Math.max(0.35, m.swordCd)), 0, 1);
  pill(ctx, 10, by + 21.6, 48, 2.2, cdk, cdk >= 1 ? '#bfe8ff' : '#5a6a9a');
  const dk = 1 - clamp(p.dashCd / (1.1 * Math.max(0.3, m.dashCd)), 0, 1);
  txt(ctx, '대시', 64, by + 22.8, 4.3, dk >= 1 ? '#bfffd8' : '#5a7a6a', 'left', false);
  pill(ctx, 76, by + 21.6, 21, 2.2, dk, '#6affa8');

  // job skills, beside the weapons (on touch the buttons themselves show this)
  const job = p.job;
  if (!touch)
    for (let i = 0; i < 2; i++) {
      const sk = job.def.skills[i], left = Math.max(0, job.cds[i]), ready = left <= 0;
      const S = 22, sx = 105 + i * (S + 4), sy = H - 28;
      const col = hex(job.def.a);
      panel(ctx, sx, sy, S, S, 5, ready ? col : undefined);
      if (ready) {
        ctx.globalAlpha = 0.16 + 0.08 * Math.sin(run.clock * 5);
        ctx.fillStyle = col;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(sx, sy, S, S, 5);
        else ctx.rect(sx, sy, S, S);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      txt(ctx, sk.icon, sx + S / 2, sy + S / 2 + 0.5, 10, ready ? '#ffffff' : '#5a5478', 'center', false);
      if (!ready) {
        // the shade sweeps round like a clock
        ctx.save();
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(sx, sy, S, S, 5);
        else ctx.rect(sx, sy, S, S);
        ctx.clip();
        ctx.fillStyle = 'rgba(6,4,14,0.6)';
        ctx.beginPath();
        ctx.moveTo(sx + S / 2, sy + S / 2);
        ctx.arc(sx + S / 2, sy + S / 2, S, -Math.PI / 2 - (left / job.cdOf(i)) * Math.PI * 2, -Math.PI / 2);
        ctx.fill();
        ctx.restore();
        txt(ctx, left >= 1 ? String(Math.ceil(left)) : left.toFixed(1), sx + S / 2, sy + S / 2 + 0.5, 8, '#ffffff', 'center');
      }
      txt(ctx, i ? 'E' : 'Q', sx + 1.5, sy + 1, 5, ready ? '#ffffff' : '#8a80b0', 'left');
    }
  if (job.def.id === 'j_necro') txt(ctx, `영혼 ${job.souls}/12`, touch ? 6 : 105, touch ? H - 38 : H - 33.5, 4.8, '#8affc0', 'left');

  // boss bar
  if (run.boss && !run.boss.dead) {
    const b = run.boss;
    const w = Math.min(220, W - 120, touch ? 999 : W - 330);
    // slid over when the skill slots would touch it
    const bcx = touch ? W / 2 : Math.max(W / 2, 163 + w / 2);
    const info = bossInfo(run.world, b.type);
    panel(ctx, bcx - w / 2 - 5, H - 27, w + 10, 22, 5, 'rgba(255,106,122,0.35)');
    txt(ctx, info.name, bcx, H - 20.5, 6, info.color, 'center', false);
    pill(ctx, bcx - w / 2, H - 14, w, 5, b.hp / b.max, info.bar);
    if (b.risen) {
      // its stance: parries left until it breaks
      const n = poiseOf(b.phase);
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = i < b.poise && b.state !== 'stun' ? '#ffd878' : '#3a3044';
        ctx.fillRect(bcx + w / 2 - (n - i) * 5 + 1, H - 22, 3.6, 3.6);
      }
      txt(ctx, b.state === 'stun' ? '무너짐' : '자세', bcx + w / 2 - n * 5 - 1, H - 20.2, 4.6, b.state === 'stun' ? '#ffe46a' : '#b8a888', 'right', false);
    }
    if (b.type === 'origin' || b.risen)
      for (const q of b.risen ? [0.5] : [0.34, 0.67]) {
        ctx.fillStyle = '#0c0a18';
        ctx.fillRect(bcx - w / 2 + w * q - 0.5, H - 14.5, 1, 6);
      }
  }

  // co-op: the connection, the teammate, and being down
  if (co) {
    const ping = co.latency;
    const col = ping < 120 ? '#8affb8' : ping < 200 ? '#ffe08a' : '#ff8a9a';
    txt(ctx, co.link.local ? '연습 · 내 기기' : `핑 ${ping}ms · 체감 ${co.feltDelay}ms · ${co.link.colo}`, W - 4, 31, 4.6, col, 'right');
    // teammate panel under my HP
    for (let s = 0; s < co.mates.length; s++) {
      const m = co.mates[s];
      const info = co.mateInfo[s];
      const name = co.link.roster[s]?.name ?? '동료';
      if (!m || !info) continue;
      ctx.fillStyle = 'rgba(122,106,210,0.25)';
      ctx.fillRect(6, 25, 80, 0.5);
      txt(ctx, name, 6, 29, 4.6, '#bfe8ff', 'left', false);
      const state = !info.online ? '연결 끊김' : info.down ? '쓰러짐' : '';
      if (state) txt(ctx, state, 86, 29, 4.4, '#ff8a9a', 'right', false);
      pill(ctx, 6, 32, 80, 2.2, info.hp / Math.max(1, info.mx), info.down ? '#5a5070' : '#6ac8ff');
      // a name tag over their cube
      const [sx, sy] = toS(m.x, m.y - 14);
      txt(ctx, name, sx, sy, 4.5, info.down ? '#ff8a9a' : '#bfe8ff', 'center');
      if (info.down) {
        const [rx, ry] = toS(m.x, m.y + 20);
        txt(ctx, info.rv > 0 ? `부활 중 ${Math.round(info.rv * 100)}%` : '곁에 서서 일으키자', rx, ry, 4.5, '#6affa8', 'center');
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
      txt(ctx, label, bx, ty, 4.5, ptr.down ? '#ff8a9a' : '#bfe8ff', align);
    }
    if (p.dead && !run.over) {
      txt(ctx, '쓰러졌다', W / 2, H * 0.36, 12, '#ff8a9a', 'center');
      txt(ctx, co.myRevive > 0 ? `동료가 일으키는 중 ${Math.round(co.myRevive * 100)}%` : '동료가 곁에 3초 서 있으면 일어난다', W / 2, H * 0.36 + 13, 6, '#ffffff', 'center');
    }
  }

  // parry stats
  if (showStats) {
    const label = `패리 ${run.parries} · 퍼펙트 ${run.perfects}`;
    ctx.font = `4.6px ${FONT}`;
    const tw = ctx.measureText(label).width;
    panel(ctx, W - tw - 13, H - 13, tw + 10, 10, 5);
    txt(ctx, label, W - 8, H - 7.8, 4.6, '#b8aee0', 'right', false);
  }

  // banner
  if (banner && banner.t > 0) {
    const life = 2.4 - banner.t;
    const kk = Math.min(1, life / 0.18);
    const fade = Math.min(1, banner.t / 0.4);
    ctx.globalAlpha = fade;
    const sc = 1 + (1 - ease.outBack(kk)) * 0.6;
    txt(ctx, banner.text, W / 2, H * 0.32, 18 * sc, banner.color, 'center');
    if (banner.sub) txt(ctx, banner.sub, W / 2, H * 0.32 + 15, 7, '#ffffff', 'center');
    ctx.globalAlpha = 1;
  }
}
