// Parry Cube II, first try-out: the weapons. Every one of them is made to be torn out of somebody's hand
// and worn as a block of one's own body.
import { Gfx } from '../engine/gfx';
import { TAU, mix } from '../engine/math';

export type Kind = 'gun' | 'twin' | 'cannon' | 'laser' | 'axe' | 'blade' | 'spear' | 'great' | 'hammer' | 'scythe';
type Part = [number[], number];
export interface ArmDef {
  name: string;
  /** what follows the name: 을/를 */
  eul: string;
  len: number;
  tint: number;
  /** the cube that carries it */
  foe: number;
  dmg: number;
  rate: number;
  range: number;
  melee?: boolean;
  boss?: boolean;
  parts: Part[];
}

const STEEL = 0xc4cede, DARK = 0x4c5470, WHITE = 0xf4f9ff, BLUE = 0xb4c4e0;
/** convex shapes along x, the hand end at 0 */
const box = (x: number, y: number, w: number, h: number, c: number): Part => [[x, y, x + w, y, x + w, y + h, x, y + h], c];

export const ARMS: Record<Kind, ArmDef> = {
  gun: { name: '권총', eul: '을', len: 11, tint: 0xffd86a, foe: 0x9a6af0, dmg: 3, rate: 0.5, range: 150, parts: [box(0, -2, 8, 4, STEEL), box(0, -2, 8, 1.3, 0xf2f6ff), box(7, -2.6, 4, 5.2, DARK), box(9.6, -1, 1.4, 2, 0xffd86a)] },
  twin: { name: '기관총', eul: '을', len: 13, tint: 0xffe08a, foe: 0x6a7af0, dmg: 1.3, rate: 0.17, range: 128, parts: [box(0, -3.6, 11, 2.8, STEEL), box(0, 0.8, 11, 2.8, STEEL), box(0, -3.6, 11, 1, 0xf2f6ff), box(0, 0.8, 11, 1, 0xf2f6ff), box(5, -4.4, 2.4, 8.8, DARK), box(11, -3.2, 1.6, 2, 0xffd86a), box(11, 1.2, 1.6, 2, 0xffd86a)] },
  cannon: { name: '대포', eul: '를', len: 12, tint: 0xff9a4a, foe: 0xf08a40, dmg: 7, rate: 1.35, range: 165, parts: [box(0, -3.6, 9, 7.2, 0xe8843a), box(0, -3.6, 9, 2, 0xffb870), box(8, -4.6, 4, 9.2, 0x8a4422), box(11, -2.4, 1.2, 4.8, 0x2a120c)] },
  laser: { name: '레이저', eul: '를', len: 13, tint: 0x5af0ff, foe: 0x3a9af0, dmg: 5, rate: 1, range: 190, parts: [box(0, -2.4, 5, 4.8, DARK), [[4, -3.4, 9, -3.4, 13, 0, 9, 3.4, 4, 3.4], 0x3ac8f0], [[5, -1.6, 9, -1.6, 11.6, 0, 5, 0], 0xd8fbff]] },
  axe: { name: '도끼', eul: '를', len: 18, tint: 0xff8a7a, foe: 0xe0506a, dmg: 9, rate: 0.9, range: 34, melee: true, parts: [box(0, -1.1, 17, 2.2, 0x8a5636), box(10, -2, 5, 5, 0xb83a48), [[10.4, -2, 7, -8.4, 12.5, -10.4, 18.6, -8.2, 14.8, -2], 0xaebad4], [[7, -8.4, 12.5, -10.4, 18.6, -8.2, 17.6, -6.6, 12.5, -8.6, 7.9, -6.8], 0xffffff]] },
  blade: { name: '칼', eul: '을', len: 20, tint: 0xdfe8ff, foe: 0xd860c0, dmg: 5, rate: 0.46, range: 36, melee: true, parts: [box(0, -1.2, 4, 2.4, 0x7a4a34), box(3.4, -3.8, 2.2, 7.6, 0xf0b848), [[5.6, -2.2, 16, -2.2, 20, 0, 16, 2.2, 5.6, 2.2], BLUE], [[5.6, -2.2, 16, -2.2, 20, 0, 5.6, 0], WHITE]] },
  spear: { name: '창', eul: '을', len: 23, tint: 0x8af0c8, foe: 0x3ab888, dmg: 8, rate: 0.75, range: 48, melee: true, parts: [box(0, -0.9, 17, 1.8, 0x7a5a44), box(13, -2, 3, 4, 0x3ab088), [[16, -2.6, 23, 0, 16, 2.6, 14.6, 0], BLUE], [[16, -2.6, 23, 0, 14.6, 0], WHITE]] },
  great: { name: '보스의 대검', eul: '을', len: 62, tint: 0xff5a6a, foe: 0xc02c48, dmg: 20, rate: 1.15, range: 84, melee: true, boss: true, parts: [box(0, -2.4, 11, 4.8, 0x5a2a34), box(9, -10, 5, 20, 0xe8a040), box(9, -10, 5, 3, 0xffd890), [[14, -6.5, 52, -6.5, 63, 0, 52, 6.5, 14, 6.5], 0x7a2438], [[14, -6.5, 52, -6.5, 63, 0, 14, -1.4], 0xff7a80], [[18, 1, 50, 1, 54, 0, 18, -0.6], 0xffd0c0]] },
  hammer: { name: '보스의 망치', eul: '를', len: 58, tint: 0xffb84a, foe: 0xc8782c, dmg: 26, rate: 1.5, range: 82, melee: true, boss: true, parts: [box(0, -2.2, 46, 4.4, 0x6a4a3c), box(0, -2.2, 46, 1.5, 0xa87a5a), box(38, -14, 20, 28, 0x8a5a2a), box(38, -14, 20, 6, 0xffd68a), box(38, -14, 4, 28, 0xe0983c), box(54, -14, 4, 28, 0xe0983c), box(44, -4, 8, 8, 0xfff0c0)] },
  scythe: { name: '보스의 낫', eul: '을', len: 62, tint: 0xb07aff, foe: 0x7a3ad0, dmg: 17, rate: 1, range: 84, melee: true, boss: true, parts: [box(0, -2, 58, 4, 0x4a3460), box(0, -2, 58, 1.3, 0x8a6ab0), box(50, -4, 7, 8, 0xe0b0ff), [[52, -3, 58, -3, 55, -17, 45, -28], 0x9a5af0], [[52, -3, 45, -28, 30, -32, 40, -20], 0x9a5af0], [[57, -4, 59, -9, 53, -23, 45, -29, 51, -17], 0xf0e0ff], [[45, -29, 53, -23, 41, -31, 26, -32], 0xf0e0ff]] },
};
export const COMMON: Kind[] = ['gun', 'twin', 'cannon', 'laser', 'axe', 'blade', 'spear'];
export const BOSS_ARMS: Kind[] = ['great', 'hammer', 'scythe'];

/** how large a weapon is drawn once three of a kind have become one */
export const SIZE = [1, 1, 1.5, 2.1, 2.7, 3.2];
export const sizeOf = (kind: Kind, g: number) => (ARMS[kind].boss ? 0.85 + 0.2 * g : SIZE[Math.min(g, 5)]);
/** every step up is worth a little more than the three that went into it */
export const might = (lv: number) => Math.pow(3.6, lv - 1);
export const nameOf = (kind: Kind, g: number) => ['', '', '큰 ', '거대 ', '초거대 ', '전설의 '][Math.min(g, 5)] + ARMS[kind].name;

/** the shape itself, drawn piece by piece */
function raw(g: Gfx, kind: Kind, ang: number, s: number) {
  const A = ARMS[kind], cs = Math.cos(ang), sn = Math.sin(ang), fy = cs < 0 ? -1 : 1, rim = mix(A.tint, 0x0c0a18, 0.82);
  const at = (p: number[], dx: number, dy: number) => {
    const q: number[] = [];
    for (let i = 0; i < p.length; i += 2) { const u = p[i] * s, v = p[i + 1] * s * fy; q.push(u * cs - v * sn + dx, u * sn + v * cs + dy); }
    return q;
  };
  for (const [p] of A.parts) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.poly(at(p, dx, dy), rim);
  for (const [p, c] of A.parts) g.poly(at(p, 0, 0), c);
}

// Turned pictures are kept: a grown cube shows twenty weapons at once, and each is up to forty polygons.
interface Pic { x: Int16Array; y: Int16Array; c: Uint32Array }
const TURNS = 80, NONE = 0xff00fe, pics = new Map<string, Pic>();
let pad: Gfx | null = null;
function picture(kind: Kind, s: number, turn: number): Pic {
  const id = `${kind}${s}/${turn}`, had = pics.get(id);
  if (had) return had;
  const R = Math.ceil(ARMS[kind].len * s * 1.12 + 6), D = R * 2;
  if (!pad || pad.w !== D) pad = new Gfx(D, D);
  pad.ox = pad.oy = R;
  pad.col.fill(NONE);
  raw(pad, kind, (turn / TURNS) * TAU, s);
  const x: number[] = [], y: number[] = [], c: number[] = [];
  for (let j = 0; j < D; j++) for (let i = 0; i < D; i++) { const v = pad.col[j * D + i]; if (v !== NONE) { x.push(i - R); y.push(j - R); c.push(v); } }
  const p = { x: Int16Array.from(x), y: Int16Array.from(y), c: Uint32Array.from(c) };
  pics.set(id, p);
  return p;
}

export interface ArmLook { s?: number; kick?: number; white?: number; hot?: number; glow?: number; tint?: number }
export function drawArm(g: Gfx, kind: Kind, x: number, y: number, ang: number, o: ArmLook = {}) {
  const A = ARMS[kind], s = Math.round((o.s ?? 1) * 20) / 20, kick = (o.kick ?? 0) * (kind === 'cannon' ? 4 : 2.4) * s;
  const turn = ((Math.round((ang / TAU) * TURNS) % TURNS) + TURNS) % TURNS, p = picture(kind, s, turn), cs = Math.cos(ang), sn = Math.sin(ang);
  x -= kick * cs; y -= kick * sn;
  const X = Math.round(x + g.ox), Y = Math.round(y + g.oy), W = g.w, H = g.h, col = g.col, n = p.c.length, white = Math.min(1, o.white ?? 0), hot = Math.min(1, o.hot ?? 0);
  for (let i = 0; i < n; i++) {
    const u = X + p.x[i], v = Y + p.y[i];
    if (u < 0 || v < 0 || u >= W || v >= H) continue;
    let c = p.c[i];
    if (hot > 0.02) c = mix(c, o.tint ?? 0xff2a4a, hot);
    if (white > 0.02) c = mix(c, 0xffffff, white);
    col[v * W + u] = c;
  }
  if (kind === 'laser') g.glow(x + 9 * cs * s, y + 9 * sn * s, 9 * s, 0x5af0ff, 0.3 + (o.kick ?? 0) * 0.8);
  if (A.boss) g.glowLine(x + A.len * 0.3 * cs * s, y + A.len * 0.3 * sn * s, x + A.len * 0.95 * cs * s, y + A.len * 0.95 * sn * s, 8 * s, A.tint, 0.24 + hot * 0.4 + (o.glow ?? 0));
  else if (o.glow) g.glow(x + A.len * 0.55 * cs * s, y + A.len * 0.55 * sn * s, A.len * 0.8 * s, A.tint, o.glow);
}
