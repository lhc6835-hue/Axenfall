import { clamp, ease } from '../engine/math';
import { BOSS1_AT, BOSS2_AT, type Run } from '../game/run';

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
  ctx.fillStyle = 'rgba(8,6,16,0.62)';
  ctx.fillRect(x0, y0, MM, MM);
  ctx.strokeStyle = 'rgba(191,232,255,0.28)';
  ctx.lineWidth = 0.6;
  ctx.strokeRect(x0 + 0.3, y0 + 0.3, MM - 0.6, MM - 0.6);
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
}

const mmss = (t: number) => {
  t = Math.max(0, Math.floor(t));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

export function drawHud(ctx: CanvasRenderingContext2D, run: Run, W: number, H: number, k: number, banner: Banner | null, showStats: boolean) {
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
  const p = run.player;
  const m = run.mods;

  // reload / charge bar under the cube
  const [px, py] = toS(p.x, p.y);
  if (p.gun.reloading) {
    bar(ctx, px - 10, py + 13, 20, 2, p.gun.rt / p.gun.rdur, '#ffd25a');
  }

  // XP strip across the very top
  bar(ctx, 0, 0, W, 3, run.xp / run.xpNeed, '#5ac8ff', '#0f0c1c', '#0f0c1c');
  txt(ctx, `Lv ${run.level}`, 4, 9, 7, '#bfe8ff');

  // HP
  bar(ctx, 4, 16, 74, 6, p.hp / m.maxHp, p.hp / m.maxHp < 0.3 ? '#ff4a5a' : '#ff6a7a');
  txt(ctx, `${Math.ceil(p.hp)} / ${m.maxHp}`, 41, 19.5, 5.5, '#ffffff', 'center');

  // timer + next event
  if (run.tutorial) {
    // the lesson card sits at the top; no clock or boss countdown
    txt(ctx, '튜토리얼', W / 2, 11, 7, '#8ff3ff', 'center');
  } else txt(ctx, mmss(run.time), W / 2, 11, 10, '#ffffff', 'center');
  let next = '';
  if (!run.bossDone[0] && run.time < BOSS1_AT) next = `보스까지 ${mmss(BOSS1_AT - run.time)}`;
  else if (!run.bossDone[1] && run.time < BOSS2_AT && !run.boss) next = `최종 보스까지 ${mmss(BOSS2_AT - run.time)}`;
  if (next && !run.tutorial) txt(ctx, next, W / 2, 21, 5.5, '#a89ccf', 'center');

  // gold & kills
  ctx.fillStyle = '#ffc23a';
  ctx.beginPath();
  ctx.arc(W - 46, 10, 3, 0, Math.PI * 2);
  ctx.fill();
  txt(ctx, `${run.gold}`, W - 40, 10.5, 7, '#ffe08a');
  txt(ctx, `처치 ${run.kills}`, W - 4, 21, 5.5, '#c8c0e0', 'right');

  if (!run.tutorial) drawMinimap(ctx, run, W - 4 - MM, 37);

  // weapons panel bottom-left
  const g = p.gun, s = p.sword;
  const by = H - 30;
  ctx.fillStyle = 'rgba(10,8,20,0.6)';
  ctx.fillRect(3, by - 3, 96, 30);
  txt(ctx, g.def.name, 7, by + 3, 5.5, '#ffe9a8');
  const mag = g.magSize();
  if (mag <= 12) {
    for (let i = 0; i < mag; i++) {
      ctx.fillStyle = i < g.ammo ? '#ffd25a' : '#3a3050';
      ctx.fillRect(7 + i * 4, by + 7, 3, 4);
    }
  } else {
    bar(ctx, 7, by + 8, 50, 3, g.ammo / mag, '#ffd25a');
    txt(ctx, `${g.ammo}/${mag}`, 60, by + 9.5, 5, '#ffe9a8');
  }
  if (g.reloading) txt(ctx, '장전 중', 95, by + 3, 5, '#ffd25a', 'right');
  txt(ctx, s.def.name, 7, by + 16, 5.5, '#d8e4ff');
  const cdk = 1 - clamp(s.cd / (s.def.cooldown * Math.max(0.35, m.swordCd)), 0, 1);
  bar(ctx, 7, by + 21, 50, 2, cdk, cdk >= 1 ? '#bfe8ff' : '#5a6a9a');
  const dk = 1 - clamp(p.dashCd / (1.1 * Math.max(0.3, m.dashCd)), 0, 1);
  txt(ctx, '대시', 62, by + 21.5, 4.5, dk >= 1 ? '#bfffd8' : '#5a7a6a');
  bar(ctx, 75, by + 21, 20, 2, dk, '#6affa8');

  // boss bar
  if (run.boss && !run.boss.dead) {
    const b = run.boss;
    const w = Math.min(220, W - 120);
    const info = b.type === run.world.boss1.type ? run.world.boss1 : run.world.boss2;
    txt(ctx, info.name, W / 2, H - 22, 6.5, info.color, 'center');
    bar(ctx, W / 2 - w / 2, H - 15, w, 5, b.hp / b.max, info.bar);
  }

  // co-op: the connection, the teammate, and being down
  const co = run.coop;
  if (co) {
    const ping = co.latency;
    const col = ping < 120 ? '#8affb8' : ping < 200 ? '#ffe08a' : '#ff8a9a';
    txt(ctx, co.link.local ? '연습 · 내 기기' : `핑 ${ping}ms · 체감 ${co.feltDelay}ms · ${co.link.colo}`, W - 4, 31, 5, col, 'right');
    // teammate panel under my HP
    for (let s = 0; s < co.mates.length; s++) {
      const m = co.mates[s];
      const info = co.mateInfo[s];
      const name = co.link.roster[s]?.name ?? '동료';
      if (!m || !info) continue;
      txt(ctx, name, 4, 29, 5, '#bfe8ff');
      const state = !info.online ? '연결 끊김' : info.down ? '쓰러짐' : '';
      if (state) txt(ctx, state, 78, 29, 5, '#ff8a9a', 'right');
      bar(ctx, 4, 33, 74, 3, info.hp / Math.max(1, info.mx), info.down ? '#5a5070' : '#6ac8ff');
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
  if (showStats) txt(ctx, `패리 ${run.parries}  퍼펙트 ${run.perfects}`, W - 4, H - 6, 5, '#9a90c0', 'right');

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
