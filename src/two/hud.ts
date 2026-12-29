// Letters and gauges, drawn at the screen's own resolution so they stay crisp.
import { TAU, clamp, ease, mix, hex } from '../engine/math';
import { Gfx } from '../engine/gfx';
import { ARMS, drawArm, type Kind } from './arms';
import { GAUGE, LAST } from './team';
import type { View } from './view';
import type { World } from './world';

const FACES = [[10, 'Galmuri9'], [12, 'Galmuri11'], [15, 'Galmuri14']] as const;
let K = 3;
function font(ctx: CanvasRenderingContext2D, size: number) {
  let best = 1e9, em = 12, name = 'Galmuri11';
  for (const [e, n] of FACES) { const m = Math.max(1, Math.round((size * K) / e)), d = Math.abs(m * e - size * K); if (d < best) [best, em, name] = [d, m * e, n]; }
  ctx.font = `${em}px '${name}', monospace`;
}
/** x and y in the picture's own pixels */
function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', a = 1) {
  font(ctx, size);
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.globalAlpha = a;
  const X = Math.round(x * K), Y = Math.round(y * K), o = Math.max(1, Math.round(K * 0.8));
  ctx.fillStyle = '#0c0818';
  for (const [i, j] of [[-o, 0], [o, 0], [0, -o], [0, o], [o, o], [0, o * 2]]) ctx.fillText(s, X + i, Y + j);
  ctx.fillStyle = color; ctx.fillText(s, X, Y);
  ctx.globalAlpha = 1;
}
const box = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string, a = 1) => { ctx.globalAlpha = a; ctx.fillStyle = c; ctx.fillRect(Math.round(x * K), Math.round(y * K), Math.round(w * K), Math.round(h * K)); ctx.globalAlpha = 1; };

/** a weapon's picture for cards, and for the row on the screen */
export function icon(kind: Kind, g: number, w = 48, h = 36): HTMLCanvasElement {
  const p = new Gfx(w, h), c = document.createElement('canvas'), A = ARMS[kind], s = Math.min((w - 8) / (A.len + 4), 1.5 + g * 0.22) * (A.boss ? 1 : 0.94);
  p.vignette = 0; p.resize(w, h); p.clear(0xff00fe);
  const a = -0.5, L = A.len * s; drawArm(p, kind, w / 2 - Math.cos(a) * L * 0.5, h / 2 - Math.sin(a) * L * 0.5 + (kind === 'scythe' ? 5 : 0), a, { s });
  c.width = w; c.height = h;
  const x = c.getContext('2d')!, im = x.createImageData(w, h);
  for (let i = 0; i < w * h; i++) { const v = p.col[i]; if (v === 0xff00fe) continue; im.data[i * 4] = v >> 16; im.data[i * 4 + 1] = (v >> 8) & 255; im.data[i * 4 + 2] = v & 255; im.data[i * 4 + 3] = 255; }
  x.putImageData(im, 0, 0);
  return c;
}
/** the frame tells how large a weapon has become */
const RANK = ['', '#5a5478', '#3a8af0', '#a45af0', '#ffb02e', '#ff4a66'];
const small = new Map<string, HTMLCanvasElement>();
const shown = (kind: Kind, g: number) => { const id = kind + g; let c = small.get(id); if (!c) small.set(id, (c = icon(kind, g, 26, 18))); return c; };

export function hud(ctx: CanvasRenderingContext2D, w: World, v: View, k: number, touch: boolean, best: number, time: number) {
  K = k;
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.imageSmoothingEnabled = false;
  const W = v.g.w, H = v.g.h, sx = (x: number) => x + v.g.ox, sy = (y: number) => y + v.g.oy, me = w.me;
  // who is worth robbing: whoever carries the third of a kind
  const have = new Map<string, number>();
  for (const q of me.cells) if (q.kind) have.set(q.kind + q.g, (have.get(q.kind + q.g) ?? 0) + 1);
  for (const f of w.flies) have.set(f.kind + f.g, (have.get(f.kind + f.g) ?? 0) + 1);
  if (!w.team.robot) for (const e of w.foes) if (!e.robbed && have.get(e.kind + e.g) === 2) { const x = sx(e.x), y = sy(e.y) - e.s - 9 + Math.sin(time * 7) * 1.2; for (let i = 0; i < 3; i++) { box(ctx, x - 7 + i * 5, y - 1, 4, 4, '#0c0818'); box(ctx, x - 6.5 + i * 5, y - 0.5, 3, 3, i < 2 || Math.sin(time * 9) > 0 ? '#ffd45e' : '#5a4a80'); } }
  for (const m of w.team.mates) if (!w.team.robot) text(ctx, m.name, sx(m.f.x), sy(m.f.y) - 26, 7, hex(mix(m.c, 0xffffff, 0.35)), 'center', 0.9);
  for (const q of w.words) { const t = q.t, s = t < 0.15 ? ease.outCubic(t / 0.15) : 1; text(ctx, q.text, clamp(sx(q.x), 40, W - 40), clamp(sy(q.y) - 14 * ease.outCubic(t), 14, H - 14), q.size * (0.6 + 0.4 * s), q.c, 'center', t > 0.7 ? (1 - t) / 0.3 : 1); }

  if (w.lesson >= 2 || w.floor > 1) {
    text(ctx, `${w.floor}층`, 8, 13, 13, '#ffffff');
    if (!w.boss) { const p = clamp(w.kills / w.need, 0, 1); box(ctx, 8, 22, 58, 4, '#0c0818', 0.8); box(ctx, 9, 23, 56 * p, 2, '#ffd45e'); }
    if (best) { font(ctx, 13); const x = 14 + ctx.measureText(`${w.floor}층`).width / K; text(ctx, `최고 ${best}층`, x, 14, 7, '#b8aee0'); }
  }
  for (let i = 0; i < 3; i++) { const x = 8 + i * 11, y = 30, on = i < w.hearts, c = on ? '#ff4a66' : '#3a2f50'; box(ctx, x - 0.7, y - 0.7, 9.4, 6.4, '#0c0818'); box(ctx, x + 1.3, y + 5, 5.4, 3, '#0c0818'); box(ctx, x, y, 3, 5, c); box(ctx, x + 5, y, 3, 5, c); box(ctx, x, y + 1, 8, 4, c); box(ctx, x + 2, y + 5, 4, 2, c); if (on) box(ctx, x + 1, y + 1, 2, 1, '#ffd0d8'); }
  // what I wear, and how far each is from becoming a larger one
  const rows = [...have].map(([id, n]) => ({ kind: id.slice(0, -1) as Kind, g: +id.slice(-1), n })).sort((a, b) => b.n - a.n || b.g - a.g).slice(0, 5);
  rows.forEach(({ kind, g, n }, i) => {
    const x = 7, y = 44 + i * 19;
    box(ctx, x - 1, y - 1, 44, 18, RANK[g]); box(ctx, x, y, 42, 16, '#130e26');
    ctx.drawImage(shown(kind, g), Math.round((x + 1) * K), Math.round((y + 0.5) * K), Math.round(22 * K), Math.round(15 * K));
    if (!ARMS[kind].boss) for (let j = 0; j < 3; j++) box(ctx, x + 25 + j * 5, y + 6, 4, 4, j < n ? '#ffd45e' : '#3a3160');
  });
  if (w.boss) {
    const b = w.boss, L = Math.min(190, W * 0.5), x = W / 2 - L / 2;
    text(ctx, b.name, W / 2, 11, 10, '#ffb0ba', 'center');
    box(ctx, x - 1, 18, L + 2, 7, '#0c0818'); box(ctx, x, 19, L, 5, '#3a1424'); box(ctx, x, 19, L * clamp(b.shown, 0, 1), 5, '#ffd0c0'); box(ctx, x, 19, L * clamp(b.hp / b.max, 0, 1), 5, '#ff3a5a'); box(ctx, x, 19, L * clamp(b.hp / b.max, 0, 1), 1.4, '#ff98a4');
  }
  if (w.team.mates.length && !w.team.robot && !w.dead) {
    const L = 92, x = W / 2 - L / 2, y = H - 15, full = w.team.gauge >= GAUGE, blink = full && Math.sin(time * 9) > 0;
    box(ctx, x - 1, y - 1, L + 2, 8, '#0c0818'); box(ctx, x, y, L, 6, '#2a1c3a'); box(ctx, x, y, (L * w.team.gauge) / GAUGE, 6, blink ? '#ffffff' : '#ff8ac0');
    text(ctx, full ? (touch ? '합체 버튼을 누르세요!' : 'E 키를 눌러 합체하세요!') : '합체', W / 2, y - 7, full ? 10 : 7, full ? '#ffd0e4' : '#d8b0d0', 'center');
  }
  if (w.team.robot && w.team.locked) { const L = 92, x = W / 2 - L / 2, y = H - 15, t = clamp(1 - (w.team.rt - 0.72) / LAST, 0, 1); box(ctx, x - 1, y - 1, L + 2, 8, '#0c0818'); box(ctx, x, y, L * t, 6, '#ffe08a'); }
  if (w.banner > 0) { const t = 1.8 - w.banner, a = t < 0.2 ? t / 0.2 : Math.min(1, w.banner / 0.4); text(ctx, w.bannerText, W / 2, H * 0.27 - (1 - ease.outCubic(Math.min(1, t / 0.25))) * 14, 24, '#fff0b8', 'center', a); }
  if (w.tipT > 0 && !w.ask && !w.dead) { const a = Math.min(1, w.tipT / 0.4, (4.2 - w.tipT) / 0.2); font(ctx, 9); const L = ctx.measureText(w.tip).width / K + 16, y = H - 42, x = touch ? Math.min(W / 2, W - (210 * Math.min(2, devicePixelRatio || 1)) / K - L / 2) : W / 2; box(ctx, x - L / 2, y - 9, L, 18, '#0c0818', 0.78 * a); text(ctx, w.tip, x, y, 9, '#ffffff', 'center', a); }
  if (w.ask) {
    const y = Math.min(H - 40, H / 2 + 44), p = 0.5 + 0.5 * Math.sin(time * 8);
    ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 2 * K; ctx.beginPath(); ctx.arc(sx(me.x) * K, sy(me.y) * K, (15 + 5 * p) * K, 0, TAU); ctx.stroke();
    text(ctx, '지금 쳐내세요!', W / 2, y, 20, p > 0.5 ? '#ffe08a' : '#ffffff', 'center');
    text(ctx, touch ? '쳐내기 버튼' : '클릭 또는 스페이스', W / 2, y + 18, 10, '#d8d0f4', 'center');
  }
}
