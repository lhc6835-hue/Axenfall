// Awakened weapons: the weapon's own art recast in a new metal, plus the parts it grew. Flat, like everything held.
import { Xf } from '../engine/gfx';
import { mix } from '../engine/math';
import { drawGun, drawSword, hand, type GunPose } from './art';
import { gunLook, swordLook, type GunDef, type SwordDef } from './data';

type Ramp = readonly [number, number, number, number];
const lum = (c: number) => (((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11) / 255;
/** a colour as the same shade of another metal */
export function onRamp(c: number, r: Ramp) {
  const k = Math.min(0.999, lum(c) * 1.06) * 3, i = Math.floor(k);
  // near-black stays near-black, or the outline is lost
  return k < 0.22 ? mix(c, r[0], 0.35) : mix(r[i], r[i + 1] ?? r[3], k - i);
}
const cache = new Map<Ramp, (c: number) => number>();
function grader(r: Ramp) {
  let f = cache.get(r);
  if (!f) {
    const seen = new Map<number, number>();
    f = (c) => {
      let v = seen.get(c);
      if (v === undefined) {
        if (seen.size > 400) seen.clear();
        seen.set(c, (v = onRamp(c, r)));
      }
      return v;
    };
    cache.set(r, f);
  }
  return f;
}

/** how much longer the barrel got */
export const AW_BARREL: Record<string, number> = { g_heaven: 4, g_legacy: 6, g_pistol: 2.4, g_revolver: 4, g_lever: 3, g_rifle: 3.4, g_flare: 2, g_shotgun: 2, g_sniper: 4, g_dbarrel: 1, g_laser: 3, g_cannon: 3, g_musket: 3, g_nail: 2, g_harpoon: 1, g_blunder: 5, g_slayer: 4, g_minigun: 2, g_railgun: 4, g_launcher: 3, g_tesla: 2, g_drum: 2, g_dragon: 4, g_nova: 3, g_void: 4, g_leech: 3, g_meteor: 3, g_lord: 11, g_dusk: 4, g_rime: 7, g_origin: 5, g_xmas: 4 };

export function drawGunOf(x: Xf, def: GunDef, p: GunPose, time: number) {
  const aw = def.awake;
  if (!aw) return drawGun(x, gunLook(def), p, time);
  const [d, m, l, s] = aw.ramp, h2 = p.hand2;
  p.hand2 = null;
  Xf.grade = grader(aw.ramp);
  drawGun(x, gunLook(def), p, time);
  Xf.grade = null;
  p.hand2 = h2;
  const beat = 0.5 + 0.5 * Math.sin(time * 4);
  switch (def.id) {
    case 'g_pistol': {
      x.q(9, -3.9, 2.6, 1.7, m);
      x.q(9, -3.9, 2.6, 0.7, l);
      // a gear turning in the frame, and the key that winds it
      const sl = -p.slide * 3, n = 6, a0 = time * 3 + p.slide * 2;
      x.disc(3.2, -1.2, 2.6, d);
      for (let i = 0; i < n; i++) x.disc(3.2 + Math.cos(a0 + (i * Math.PI * 2) / n) * 2.5, -1.2 + Math.sin(a0 + (i * Math.PI * 2) / n) * 2.5, 0.75, l);
      x.disc(3.2, -1.2, 1.9, m);
      x.disc(3.2, -1.2, 0.8, s);
      x.q(-4.4 + sl, -3.6, 2.6, 1.3, m);
      x.q(-5.8 + sl, -4.8, 1.7, 3.6, l);
      x.q(-5.2 + sl, -3.4, 0.8, 0.8, d);
      break;
    }
    case 'g_revolver': {
      x.q(13, -4.5, 4, 2, l);
      x.q(13, -4.5, 4, 1, s);
      x.q(12, -5.5, 5, 1, m);
      x.q(15.6, -6.4, 1.2, 1.4, s);
      // the low sun on the frame
      x.disc(-0.6, -5.6, 2.1, 0xff5a2a);
      x.disc(-0.6, -5.6, 1.2, s);
      for (let i = 0; i < 4; i++) x.q(4.4 + i * 2.4, -3.9, 1.2, 0.7, 0xff5a2a);
      x.q(-5, 3.2, 4.4, 1, l);
      x.glow(5, -4, 12, aw.c, 0.08 + 0.06 * beat);
      break;
    }
    case 'g_derringer': {
      // a heart in the grip, a diamond on each barrel
      if (p.tip < 0.2) for (const u of [2.4, 5]) x.tri(u - 1, -3.6, u + 1, -3.6, u, -5, 0xe83a58);
      x.q(-2.2, 0, 1, 1, 0xe83a58);
      x.q(-0.8, 0, 1, 1, 0xe83a58);
      x.q(-1.8, 0.8, 1.6, 1, 0xe83a58);
      break;
    }
    case 'g_smg': {
      for (let i = 0; i < 3; i++) {
        // cells full of honey
        const u = 0.2 + i * 2.7;
        x.disc(u, -2.4, 1.3, d);
        x.disc(u, -2.4, 0.9, mix(0xff9a10, s, i === Math.floor(time * 3) % 3 ? 0.7 : 0.1));
      }
      x.tri(14, -3.9, 14, -0.9, 18, -2.4, s); // the sting
      x.tri(14, -2.4, 14, -0.9, 18, -2.4, l);
      x.tri(-8, -3, -8, 0, -11.5, 1.2, m);
      x.q(-3, -5, 6, 1, d);
      x.q(-1, -5, 1.2, 1, l);
      if (p.mag >= 0) x.glow(4, 3 + p.mag, 7, aw.c, 0.18);
      break;
    }
    case 'g_lever': {
      // the shock cone it wears at the muzzle, and swept fins
      x.q(19, -5, 3, 1.8, l);
      x.tri(16.5, -4.8, 21, -4.8, 16.5, -8, s);
      x.tri(16.5, -3.2, 21, -3.2, 16.5, 0, m);
      for (let i = 0; i < 3; i++) x.tri(6 + i * 3.2, -4.8, 8.4 + i * 3.2, -4.8, 5 + i * 3.2, -7, i === Math.floor(time * 6) % 3 ? s : l);
      x.q(-1.6, -3, 4.6, 0.8, s);
      x.glow(12, -4.4, 12, aw.c, 0.1 + 0.05 * beat);
      break;
    }
    case 'g_rifle': {
      x.q(18, -3.8, 3, 1.4, l);
      // a triangle for a muzzle, a triangle for a sight
      x.tri(16.5, -7.4, 16.5, 1.2, 21.6, -3.1, m);
      x.tri(17.5, -5.4, 17.5, -0.8, 20.2, -3.1, d);
      x.disc(17.9, -3.1, 0.9, s);
      x.tri(0, -6.6, 5.2, -6.6, 2.6, -10, l);
      x.tri(1.5, -7.2, 3.7, -7.2, 2.6, -8.8, 0x0c1a16);
      x.glow(2.6, -8, 5, aw.c, 0.3 + 0.2 * beat);
      x.q(7, -3.2, 7, 0.8, mix(l, s, beat));
      break;
    }
    case 'g_mpistol': {
      const sl = -p.slide * 3;
      x.q(-1 + sl, -6.2, 11, 1.8, m); // the twin barrel on top
      x.q(-1 + sl, -6.2, 11, 0.7, s);
      x.q(10, -6.8, 2.6, 2.6, d);
      x.q(10.6, -6, 2, 0.8, l);
      x.q(1, -3.5, 7, 0.7, mix(l, s, beat));
      x.glow(5, -5, 10, aw.c, 0.12 + 0.08 * beat);
      break;
    }
    case 'g_flare': {
      if (p.tip < 0.2) {
        x.q(10.5, -6.2, 2.4, 5.6, m); // a bell mouth
        x.q(10.5, -6.2, 2.4, 1.4, l);
        x.q(12.4, -6.6, 1, 6.4, d);
        for (let i = 0; i < 3; i++) x.tri(3 + i * 2.4, -4.8, 4.6 + i * 2.4, -4.8, 2.2 + i * 2.4, -1.8, i % 2 ? d : s);
        x.tri(3, -4.8, -2.4, -4.8, -3.8, -8.2, l); // tail fin
        x.tri(1, -4.8, -2.4, -4.8, -2.8, -6.6, m);
      }
      x.glow(11, -3.4, 9, aw.c, 0.14 + 0.1 * beat);
      break;
    }
    case 'g_shotgun': {
      // two poles of a magnet round the muzzle, and the field between them
      x.q(15, -6.6, 5, 2.2, m);
      x.q(15, -6.6, 5, 0.8, l);
      x.q(15, 0.4, 5, 2.2, m);
      x.q(18.4, -6.6, 1.6, 2.2, s);
      x.q(18.4, 0.4, 1.6, 2.2, s);
      x.q(13.6, -6.6, 2.2, 9.2, m);
      x.q(13.6, -6.6, 0.8, 9.2, l);
      x.q(19, -4.2 + beat * 3, 1.2, 1.2, s);
      for (let i = 0; i < 3; i++) x.q(3.4 + i * 3.6, -5.6, 1.6, 1.4, i === Math.floor(time * 6) % 3 ? s : l);
      x.glow(18.5, -2, 9, aw.c, 0.25 + 0.15 * beat);
      break;
    }
    case 'g_sniper': {
      x.q(22, -4.2, 6, 2.6, m);
      x.q(22, -4.2, 6, 0.9, s);
      x.q(27, -5, 1.4, 4.2, d);
      // a dish on the scope, open to the sky
      x.tri(1, -8, 7, -8, 4, -11.6, d);
      x.tri(0, -12.2, 8, -12.2, 4, -8.6, l);
      x.q(0, -12.6, 8, 0.8, s);
      x.q(3.5, -14.6, 1, 2.6, m);
      x.q(3.2, -15.4, 1.6, 1.6, mix(aw.c, 0xffffff, beat));
      x.glow(4, -14.6, 6, aw.c, 0.25 + 0.35 * beat);
      x.q(-10, -2, 6, 0.9, mix(l, aw.c, beat));
      break;
    }
    case 'g_dbarrel': {
      const [hx, hy] = x.pt(2, -1.2), B = new Xf(x.g, hx, hy, x.ang + p.brk * 0.75 * x.fy, x.fy);
      // the upper barrel is rimed, the lower one glows
      B.q(1, -2.9, 9.6, 1.4, 0x7ad0f0);
      B.q(1, -2.9, 9.6, 0.5, 0xf0fcff);
      B.q(1, -1.3, 9.6, 1.4, 0xe85a20);
      B.q(1, -0.8, 9.6, 0.6, 0xffc060);
      for (let i = 0; i < 3; i++) B.tri(3 + i * 2.6, -2.8, 5 + i * 2.6, -2.8, 3.4 + i * 2.6, -5.4 + (i % 2), 0xd8f6ff);
      for (let i = 0; i < 3; i++) B.tri(3.2 + i * 2.4, 0.1, 5 + i * 2.4, 0.1, 3 + i * 2.4, 2 + Math.sin(time * 11 + i * 2) * 0.7, i % 2 ? 0xffc060 : 0xff6a2a);
      B.glow(8, -3, 6, 0x7ad8ff, 0.25);
      B.glow(8, 0, 6, 0xff7a2a, 0.3);
      break;
    }
    case 'g_laser': {
      const h = mix(0x5ae8ff, 0xffffff, p.heat);
      // three prongs hold the beam open
      x.tri(10, -6.4, 10, -4.6, 16, -4.8, l);
      x.tri(10, 0.6, 10, -1.2, 16, -1, m);
      x.q(10, -3.4, 4.4, 1.2, s);
      x.tri(-3, -5, -3, -1.6, -7, -6.4, l);
      x.tri(-3, -3, -3, -0.6, -7, -1.4, m);
      for (let i = 0; i < 3; i++) x.q(0 + i * 2.5, -3.8, 1.6, 1.6, i < p.heat * 3.4 ? 0xffffff : h);
      x.disc(12.8, -2.8, 1.5 + p.heat * 1.4, mix(aw.c, 0xffffff, 0.3 + p.heat * 0.6));
      x.glow(12.8, -2.8, 7 + p.heat * 7, aw.c, 0.35 + p.heat * 0.5);
      break;
    }
    case 'g_cannon': {
      const sl = -p.slide * 3.5;
      // the slide ends in the mouth of a siege gun
      x.q(9 + sl, -7, 4.4, 5.6, m);
      x.q(9 + sl, -7, 4.4, 1.6, l);
      x.q(13 + sl, -8.2, 2, 7.8, 0xd89a40);
      x.q(13 + sl, -8.2, 2, 2, s);
      x.q(14.4 + sl, -6.2, 0.9, 3.8, 0x0c0a10);
      for (let i = 0; i < 3; i++) x.q(0 + i * 3.4 + sl, -6.4, 1.1, 4, 0xd89a40);
      for (let i = 0; i < 3; i++) x.disc(1.6 + i * 2.4, 0.9, 1, i ? m : l);
      x.glow(14 + sl, -4.4, 8, aw.c, 0.12 + 0.1 * beat);
      break;
    }
    case 'g_musket': {
      x.tri(27, -5, 27, -2.4, 34, -4.4, s); // bayonet
      x.tri(27, -3.4, 27, -2.4, 34, -4.4, l);
      // the regiment's colours hang from the barrel
      for (let i = 0; i < 4; i++) {
        const w = Math.sin(time * 5 + i * 1.1) * 0.8;
        x.q(10 + i * 1.7, -2.4 + w * (i / 4), 1.9, 6.4 - i * 0.7, i % 2 ? m : 0x9af0e0);
      }
      x.q(9.4, -4.6, 1.2, 7.2, l);
      x.q(-9, -2, 4, 1.4, mix(l, aw.c, beat));
      x.glow(12, 0, 12, aw.c, 0.14 + 0.08 * beat);
      break;
    }
    case 'g_nail': {
      // copper tracks over the body
      const on = Math.floor(time * 9) % 6, c = 0xffb060;
      x.q(-3, -4.2, 4, 0.8, c);
      x.q(1, -4.2, 0.8, 2.2, c);
      x.q(1, -2.4, 5, 0.8, c);
      x.q(6, -4.4, 0.8, 2.6, c);
      [[-3, -4.4], [0.8, -4.4], [0.8, -2.6], [3.4, -2.6], [5.8, -2.6], [5.8, -4.6]].forEach(([u, v], i) => x.q(u, v, 1.3, 1.3, i === on ? 0xffffff : l));
      x.q(12, -5, 3.4, 4.2, d);
      x.q(12, -5, 3.4, 1, l);
      x.q(15, -4, 1, 2.2, mix(aw.c, 0xffffff, beat));
      x.q(-2, -7.4, 0.8, 2.6, m);
      x.q(-2.4, -8.4, 1.6, 1.4, beat > 0.5 ? 0xffffff : aw.c);
      x.glow(4, -3, 9, aw.c, 0.16);
      break;
    }
    case 'g_crossbow': {
      // the prod has grown back into a branch
      for (const e of [-1, 1]) {
        const v = -3.2 + e * 7;
        x.tri(12.4, v - 0.8 * e, 14.6, v - 0.8 * e, 8.4, v + e * 4.6, m);
        x.tri(12.6, v - 3.4 * e, 14.6, v - 1.4 * e, 17.6, v - 3.4 * e, l);
      }
      for (let i = 0; i < 4; i++) x.tri(-9 + i * 5, -3.2, -7.4 + i * 5, -3.2, -8.8 + i * 5, -5.6 - (i % 2), i % 2 ? l : 0x7ac84a);
      x.disc(13.4, -3, 1.6, 0xff6a8a);
      x.disc(13.4, -3, 0.7, 0xffe0d0);
      x.glow(13, -3, 10, aw.c, 0.14 + 0.08 * beat);
      break;
    }
    case 'g_harpoon': {
      // breakers along the barrel, a tank of deep water in the stock
      for (let i = 0; i < 4; i++) {
        const h = 2.6 + Math.sin(time * 5 + i * 1.3) * 0.9;
        x.tri(1 + i * 4, -4.8, 5.4 + i * 4, -4.8, 5.8 + i * 4, -5 - h, i % 2 ? l : s);
      }
      x.q(-10, -2.4, 6, 2, 0x0a2a4a);
      x.q(-10, -2.4 + 0.6 * beat, 6, 1.4, 0x3aa8f0);
      x.q(17, -6.4, 2.6, 6.2, m);
      x.q(17, -6.4, 2.6, 1.6, l);
      x.glow(8, -4, 13, aw.c, 0.14 + 0.06 * beat);
      break;
    }
    case 'g_blunder': {
      // the bell opens twice more
      x.tri(19, -6.8, 25, -10.4, 25, 3.4, m);
      x.tri(19, -6.8, 19, 0, 25, 3.4, m);
      x.tri(19, -6.2, 25, -9.4, 25, -5.4, l);
      x.q(24.6, -10.8, 1.4, 14.6, l);
      x.q(24.6, -10.8, 1.4, 3, s);
      for (let i = 0; i < 3; i++) {
        // three valves
        x.q(2.4 + i * 3, -7.2 + (Math.floor(time * 3) % 3 === i ? 0.9 : 0), 1.8, 3, l);
        x.q(2 + i * 3, -8 + (Math.floor(time * 3) % 3 === i ? 0.9 : 0), 2.6, 1, s);
      }
      x.glow(25, -3.6, 12, aw.c, 0.18 + 0.1 * beat);
      break;
    }
    case 'g_slayer': {
      // a crown for a muzzle
      x.q(30.6, -6.4, 2.4, 6, m);
      for (let i = 0; i < 3; i++) x.tri(33, -6.6 + i * 2.2, 33, -4.4 + i * 2.2, 37.4, -5.5 + i * 2.2, i === 1 ? s : l);
      x.q(-12, -2.6, 8, 1, 0xff4a4a);
      for (let i = 0; i < 3; i++) x.tri(2 + i * 2.6, -8.6, 4.2 + i * 2.6, -8.6, 3.1 + i * 2.6, -11.4 - (i === 1 ? 1.4 : 0), l);
      x.q(4.6, -9.4, 2, 1, 0xff4a4a);
      x.q(17, -3, 9, 0.8, mix(l, 0xffffff, beat));
      x.glow(33, -4, 9, aw.c, 0.2 + 0.12 * beat);
      break;
    }
    case 'g_minigun': {
      // a cowl over the muzzle, and brass that will not leave
      x.q(18.6, -7.4, 3.4, 7, d);
      x.q(18.6, -7.4, 3.4, 1.4, l);
      x.q(21, -8, 1.4, 8.2, m);
      for (let i = 0; i < 3; i++) x.tri(-6 + i * 3, -7, -3.4 + i * 3, -7, -7.4 + i * 3, -10.6, i % 2 ? m : l);
      for (let i = 0; i < 6; i++) {
        const b = time * 6 + (i * Math.PI) / 3;
        x.q(10 + Math.sin(b) * 1.2 - 1, -3.6 + Math.cos(b) * 6.4, 2.2, 1.2, Math.sin(b) > -0.2 ? s : m);
      }
      x.glow(20, -3.6, 9, aw.c, 0.18 + 0.1 * beat);
      break;
    }
    case 'g_railgun': {
      const gp = p.gap * 2;
      // the front of a locomotive: plough, lamp and stack
      x.tri(19.6, -8 - gp, 19.6, -5 - gp, 26, -5.4 - gp, l);
      x.tri(19.6, 2 + gp, 19.6, -1 + gp, 26, -1.2 + gp, m);
      x.q(20, -4.4, 2.2, 2.2, mix(0xffe08a, 0xffffff, beat));
      x.glow(23, -3.3, 9, 0xffe0a0, 0.3);
      x.q(2, -10.6 - gp, 2.6, 3.4, m);
      x.q(1.4, -11.4 - gp, 3.8, 1.2, l);
      for (let i = 0; i < 5; i++) x.q(5.4 + i * 2.8, -8.4 - gp, 1.2, 1.5, i === Math.floor(time * 10) % 5 ? 0xffffff : l); // sleepers
      for (let i = 0; i < 3; i++) x.disc(2.4 + i * 3.6, 2 + gp, 1.6, i ? d : m);
      x.glow(12, -3, 13, aw.c, 0.12 + p.charge * 0.4);
      break;
    }
    case 'g_launcher': {
      const C = [0xff5a6a, 0xffc83a, 0x5ae48a, 0x5ab8ff], dv = p.drumOut * 3.5;
      // striped tube, coloured shells, a rocket on the rail
      for (let i = 0; i < 4; i++) x.q(8.6 + i * 2.2, -6, 1.1, 3.2, C[i]);
      for (let i = 0; i < 4; i++) x.q(1.4, -6.8 + dv + (((i + p.drum) % 4) / 4) * 6.2, 5.4, 1, C[i]);
      x.q(18.6, -7.2, 2.6, 5.6, m);
      x.q(18.6, -7.2, 2.6, 1.4, l);
      x.q(-1, -10.6, 8, 1.8, l);
      x.q(-1, -10.6, 8, 0.6, s);
      x.tri(7, -11, 7, -8.4, 10.6, -9.7, 0xff5a6a);
      x.tri(-1, -10.6, 1.4, -10.6, -2.6, -12.8, 0xffc83a);
      x.q(-3.4 - beat * 1.4, -10, 2.2, 0.8, 0xffe08a);
      x.glow(20, -4.4, 8, aw.c, 0.2 + 0.1 * beat);
      break;
    }
    case 'g_tesla': {
      // a scrap of cloud sits on the sphere
      const sway = Math.sin(time * 2) * 0.6;
      x.disc(13.4, -3, 3.4, d);
      x.disc(13.4, -3, 2.4, mix(l, 0xffffff, beat));
      x.q(8 + sway, -9.6, 10, 2.6, m);
      x.q(10 + sway, -11.6, 6, 2.6, l);
      x.q(10 + sway, -11.6, 6, 0.8, s);
      if (Math.floor(time * 8) % 3 === 0) {
        x.tri(12 + sway, -7, 14 + sway, -7, 12.2 + sway, -4.6, 0xffffff);
        x.tri(12.6 + sway, -5.4, 14.4 + sway, -5.4, 12.8, -2.6, 0xffffff);
      }
      x.tri(-2, -5, 1, -5, -4.6, -9, l);
      x.tri(1.6, -5, 4, -5, 0, -8, m);
      x.glow(13.4, -4, 11, aw.c, 0.35);
      break;
    }
    case 'g_drum': {
      // the magazine is a mine, spikes and lamp and all
      if (p.mag >= 0) {
        for (let i = 0; i < 6; i++) {
          const b = (i * Math.PI) / 3 + time * 0.6;
          x.disc(4 + Math.cos(b) * 4.6, 1.8 + p.mag + Math.sin(b) * 4.6, 1.2, l);
        }
        x.disc(4, 1.8 + p.mag, 4.2, d);
        x.disc(4, 1.8 + p.mag, 3.2, m);
        x.disc(4, 1.8 + p.mag, 1.4, beat > 0.7 ? 0xffffff : 0xff5a2a);
      }
      x.q(17.6, -6.4, 3.4, 5.2, m);
      x.q(17.6, -6.4, 3.4, 1.3, l);
      for (let i = 0; i < 3; i++) x.tri(8 + i * 3, -2.4, 10 + i * 3, -2.4, 7 + i * 3, -0.8, i % 2 ? 0x14160a : 0xf0d030); // hazard stripes
      for (let i = 0; i < 3; i++) x.q(-2 + i * 2.8, -6.6, 1.6, 1.6, i % 2 ? m : l);
      x.glow(4, 1.8, 7, 0xff6a2a, 0.16 + 0.16 * beat);
      break;
    }
    case 'g_dragon': {
      // the head opens: long jaws, horns, a mane that burns
      const jaw = 1 + beat * 0.8;
      x.tri(16, -7.6, 20, -7.6, 28, -5 - jaw, l);
      x.tri(16, -7.6, 20, -4, 28, -5 - jaw, m);
      x.tri(16, -0.4, 20, -0.4, 27, -2.6 + jaw, l);
      x.tri(16, -0.4, 20, -4, 27, -2.6 + jaw, m);
      x.q(16.6, -6.9, 2, 1.8, m);
      x.tri(17, -7.4, 20, -7.4, 9.6, -12.4, s);
      x.tri(16, -7, 18, -7, 9.4, -9.4, l);
      for (let i = 0; i < 5; i++) x.tri(3 + i * 2.6, -6.6, 5.6 + i * 2.6, -6.6, 1.6 + i * 2.6, -9.2 - Math.sin(time * 9 + i * 1.7) * 1.2, i % 2 ? 0xffc04a : 0xff6a1a);
      x.glow(24, -3.8, 10, 0xff7a2a, 0.4 + 0.15 * beat);
      break;
    }
    case 'g_nova': {
      const gp = p.gap * 2;
      // the star in the bore has company
      for (const [R, v, c, z] of [[6.4, 3.4, 0x6ab8ff, 1.3], [8.8, -2.3, 0xffb06a, 1.6]] as const) {
        const b = time * v;
        x.disc(9 + Math.cos(b) * R, -3 + Math.sin(b) * R * 0.8, z, c);
        x.disc(9 + Math.cos(b) * R - 0.3, -3 + Math.sin(b) * R * 0.8 - 0.3, z * 0.5, 0xffffff);
      }
      for (const e of [-1, 1]) {
        const v = e < 0 ? -7.4 - gp : 1.4 + gp;
        x.tri(18, v - 0.6, 18, v + 0.6, 25, v + e * 1.6, l);
        x.tri(3, v, 9, v, 1, v + e * 3.6, m);
      }
      x.disc(9, -3, 2.2, 0xffffff);
      x.tri(21, -5.4, 21, -1.6, 25, -3.5, s);
      x.glow(9, -3, 13, aw.c, 0.25 + 0.15 * beat);
      break;
    }
    case 'g_void': {
      // a door stands open at the muzzle, another over the breech
      for (const [u, v, h] of [[27, -3.1, 6.4 + beat], [4, -10.4, 2.8]] as const)
        for (const [k, c] of [[1.3, s], [1.08, m], [0.7, 0x050208]] as const) {
          x.tri(u, v - h * k, u - 2.4 * k, v, u + 2.4 * k, v, c);
          x.tri(u, v + h * k, u - 2.4 * k, v, u + 2.4 * k, v, c);
        }
      x.q(14, -4.6, 11, 2.8, d);
      x.q(14, -4.6, 11, 0.8, l);
      for (let i = 0; i < 4; i++) x.q(15 + i * 2.6, -3.2, 1.4, 0.8, i === Math.floor(time * 9) % 4 ? 0xffffff : aw.c);
      x.tri(-12, -3.2, -6, -3.2, -13.6, -7, m);
      x.glow(27, -3, 11, aw.c, 0.4);
      break;
    }
    case 'g_leech': {
      // a heart in the frame; the vessels stand out when it beats
      const h = Math.max(0, Math.sin(time * 7)) ** 3, z = 1 + h * 0.3;
      x.q(-3, -1.4, 13, 1, d);
      x.disc(1.6, -3.8, 2 * z, d);
      x.disc(4.6, -3.8, 2 * z, d);
      x.tri(-0.4, -3, 6.6, -3, 3.1, 1.4 * z, d);
      x.disc(1.7, -3.8, 1.4 * z, 0xff3a54);
      x.disc(4.5, -3.8, 1.4 * z, 0xff3a54);
      x.tri(0.5, -3.1, 5.7, -3.1, 3.1, 0.4 * z, 0xff3a54);
      x.q(1, -4.6, 1.2, 0.9, s);
      x.q(7, -3.6 - h * 0.6, 8, 1.4 + h * 1.2, 0xff3a54);
      x.q(7, -4.6, 8, 0.8, l);
      x.tri(14, -6, 14, -4, 20, -4.6, s); // longer fangs
      x.tri(14, 0, 14, -2, 20, -1.2, l);
      x.glow(3, -3, 9, aw.c, 0.2 + h * 0.4);
      break;
    }
    case 'g_meteor': {
      // the crown at the mouth has grown into crags, the drum into a hill
      const dv = p.drumOut * 3.5, heat = 0.5 + 0.5 * Math.sin(time * 6);
      for (const [u, h] of [[0.4, 3], [3, 5.4], [6, 3.6]] as const) {
        x.tri(u, -7.6 + dv, u + 3.8, -7.6 + dv, u + 1.6, -7.6 - h + dv, m);
        x.tri(u, -7.6 + dv, u + 1.8, -7.6 + dv, u + 1.6, -7.6 - h + dv, l);
      }
      x.tri(17, -7, 21, -5, 24.6, -11, m);
      x.tri(17, -7, 19, -6, 24.6, -11, l);
      x.tri(17, -2, 21, -4, 24.6, 2, m);
      x.q(18, -5.8, 3.4, 2.6, mix(0xff6a1a, 0xffe08a, heat));
      x.q(1.4, -4.6 + dv, 6.4, 1.2, mix(0xe0501a, 0xffc060, heat));
      x.q(9.6, -4.8, 7.6, 1, mix(0xe0501a, 0xffc060, 1 - heat));
      x.glow(21, -4.6, 10, 0xff7a2a, 0.35 + 0.15 * heat);
      break;
    }
    case 'g_lord': {
      // the pistol has become a gatehouse: two more blocks, battlements, a barred gate for a mouth
      const sl = -p.slide * 3.5;
      for (const u of [14.4, 18.8]) {
        x.q(u + sl, -8, 4.2, 5.8, d);
        x.q(u + 0.4 + sl, -7.6, 3.4, 5, m);
        x.q(u + 0.4 + sl, -7.6, 3.4, 1.1, l);
      }
      for (let i = 0; i < 4; i++) {
        const v = i === 3 ? -10.4 : -9.4;
        x.q(-3 + i * 4.4 + (i > 1 ? 4.4 : 0) + sl, v, 2.4, 2.4, d);
        x.q(-2.6 + i * 4.4 + (i > 1 ? 4.4 : 0) + sl, v + 0.4, 1.6, 1.8, l);
      }
      x.q(22.8 + sl, -9, 2, 7.8, s); // gate frame
      x.q(22.8 + sl, -9, 2, 1.4, 0xffffff);
      for (let i = 0; i < 3; i++) x.q(24.8 + sl, -7.8 + i * 2.3, 2.4, 0.9, l);
      x.q(1, 1, 6, 1.2, l); // squared guard
      x.q(6, -1, 1.2, 3, l);
      x.glow(25 + sl, -5, 8, aw.c, 0.3 + 0.2 * beat);
      break;
    }
    case 'g_dusk': {
      // two moons on the frame, one gold and one violet, swinging past each other
      const q = time * 1.6 + p.cyl * 5;
      x.q(3.4, -7.4, 15, 1.6, l);
      x.q(3.4, -7.4, 15, 0.6, s);
      x.q(3.4, -1.9, 14, 1.4, m);
      x.q(17.6, -8, 1.4, 8, s);
      const mx = 8.6 + Math.cos(q) * 3.4;
      x.disc(mx, -4.5, 3.4, 0xffc070);
      x.disc(mx, -4.5, 2.4, 0xfff0c8);
      const vx = 8.6 - Math.cos(q) * 3.4;
      x.disc(vx, -4.5, 3.4, 0x8a5ae0);
      x.disc(vx, -4.5, 2.7, 0x140a24);
      x.tri(-5, -5.4, -2, -5.4, -7.6, -9.4, l); // hammer like a horn of the moon
      x.glow(8.6, -4.5, 10, aw.c, 0.22 + 0.2 * Math.abs(Math.sin(q)));
      break;
    }
    case 'g_rime': {
      // a wheel of frost turns round the barrel, the prongs have grown long
      const q = time * (1.4 + p.heat * 6);
      for (let i = 0; i < 6; i++) {
        const b = q + (i * Math.PI) / 3, ca = Math.cos(b), sa = Math.sin(b);
        x.tri(9 + sa * 0.9, -3.1 - ca * 0.9, 9 - sa * 0.9, -3.1 + ca * 0.9, 9 + ca * 7.6, -3.1 + sa * 7.6, i % 2 ? l : s);
        x.disc(9 + ca * 5, -3.1 + sa * 5, 0.9, 0xffffff);
      }
      x.disc(9, -3.1, 2.4, m);
      x.disc(9, -3.1, 1.4, 0xffffff);
      x.tri(12, -6.6, 12, -4.6, 22.6, -5.6, s);
      x.tri(12, -1.8, 12, 0.2, 22.6, -0.8, l);
      x.tri(12, -4, 12, -2.2, 19, -3.1, 0xffffff);
      for (let i = 0; i < 3; i++) x.tri(-5 - i * 0.6, -4.8 + i * 1.6, -3, -4.8 + i * 1.6, -9 + i, -8 + i * 2.2, i % 2 ? l : m); // icicles at the breech
      x.glow(9, -3.1, 11, aw.c, 0.24 + p.heat * 0.2);
      break;
    }
    case 'g_arcade': {
      // a second barrel beneath, a marquee of lamps along the top, a wide square lens
      x.q(4, -1.2, 12.6, 3.4, 0x0e0c16);
      x.q(4, -0.8, 12.2, 2.6, m);
      x.q(4, -0.8, 12.2, 0.9, l);
      x.q(16.2, -8.4, 3.4, 11, 0x0e0c16);
      x.q(16.6, -8, 2.6, 10.2, l);
      x.q(18.4, -6.6, 1.2, 3, s);
      x.q(18.4, -1, 1.2, 2.4, s);
      x.q(-5.2, -11, 15.4, 2.6, 0x0e0c16);
      for (let i = 0; i < 7; i++) x.q(-4.8 + i * 2.1, -10.6, 1.6, 1.8, (i + Math.floor(time * 10)) % 3 ? [0xff5ad0, 0xffe04a][i % 2] : 0xffffff);
      x.q(-9, -6.4, 3.2, 2, m); // fins in steps at the back
      x.q(-7.6, -4.2, 2, 1.6, d);
      x.glow(19, -3, 11, aw.c, 0.3 + 0.2 * beat);
      x.glow(3, -10, 9, 0xff5ad0, 0.16);
      break;
    }
    case 'g_heaven': {
      // whole again: gold runs along the seams, a wing lies folded over the breech, three splinters keep it company
      x.q(18.6, -6.2, 5, 4.2, 0x1c2454);
      x.q(18.6, -5.7, 4.6, 3.2, s);
      x.q(18.6, -5.7, 4.6, 0.9, m);
      x.q(22.4, -7.6, 1.8, 7, 0x1c2454);
      x.q(22.7, -7.1, 1.2, 6, m);
      x.q(-5.6, -4.8, 19, 0.9, m);
      x.q(-5.6, -4.8, 19, 0.4, s);
      for (const h of [0, 1]) {
        // a little wing on either side of the breech
        const v = -8 - h * 2.6, L = 9 - h * 2;
        x.poly2([1, v - 0.6, -L * 0.6, v - 4.6, -L - 1.4, v - 5.4, -L * 0.7, v - 0.6, 0, v + 2], 0x1c2454);
        x.poly2([0.4, v - 0.2, -L * 0.6, v - 3.6, -L, v - 4.6, -L * 0.6, v - 1, 0, v + 1.2], h ? s : l);
      }
      for (let i = 0; i < 3; i++) {
        const u = 5 + i * 5.5, v = -11 - Math.sin(time * 2.4 + i * 1.9) * 1.4;
        x.tri(u - 1.8, v + 0.4, u + 0.4, v - 2, u + 2, v + 1.2, i === 1 ? m : s);
      }
      x.glow(23, -4.2, 11, aw.c, 0.35 + 0.2 * beat);
      break;
    }
    case 'g_legacy': {
      // the forbidden book wakes: claws of brass at the mouth, a rune circling it, leaves that will not lie still
      x.q(17.4, -9, 5.4, 2.2, 0x0e0c16);
      x.q(17.4, -8.6, 4.8, 1.4, l);
      x.q(17.4, -0.8, 5.4, 2.2, 0x0e0c16);
      x.q(17.4, -0.4, 4.8, 1.4, l);
      x.tri(22.4, -8.8, 25.4, -5.6, 22.2, -6.6, l);
      x.tri(22.4, 1, 25.4, -2.2, 22.2, -1.2, l);
      x.q(-7.6, -5.4, 2.8, 3.4, m);
      x.q(-8.6, -4.6, 1.4, 1.8, l);
      for (let i = 0; i < 4; i++) {
        const a = time * 2.6 + i * 1.571, u = 20.6 + Math.cos(a) * 2.2, v = -3.8 + Math.sin(a) * 7.4;
        x.poly2([u - 1.6, v, u, v - 1.6, u + 1.6, v, u, v + 1.6], [0xff7a2a, 0x7ad8ff, 0xffe860, 0xd0ac78][i]);
      }
      for (let i = 0; i < 2; i++) {
        const q = (time * 0.7 + i * 0.5) % 1, u = 1.8 + Math.sin(time * 5 + i * 3) * 4, v = -12 - q * 13;
        x.poly2([u - 2.4, v + Math.sin(time * 7 + i) * 0.9, u + 2, v - 1.6, u + 2.6, v + 1, u - 1.8, v + 2.4], mix(s, aw.c, q * 0.7), 1 - q);
      }
      x.glow(21, -3.8, 11, aw.c, 0.3 + 0.2 * beat);
      x.glow(2, -11, 9, aw.c, 0.22);
      break;
    }
    case 'g_xmas': {
      // longer mouth with a bell hung under it, sled runners beneath, a star on the lid
      x.q(21, -6, 4.4, 4.8, d);
      x.q(21, -5.6, 4, 4, m);
      x.q(21, -5.6, 4, 1.2, l);
      x.q(24.6, -7.6, 1.8, 8, l);
      x.q(24.6, -7.6, 1.8, 1.6, s);
      x.q(9, 1.4, 13, 1.2, l);
      x.q(21.6, -0.4, 1.2, 2.6, l);
      x.q(10.6, -1.2, 1, 2.8, m);
      x.q(17, -1.2, 1, 2.8, m);
      for (const a of [0, 1, 2, 3]) {
        const b = (a * Math.PI) / 2 + time * 1.5;
        x.tri(3.7 + Math.cos(b) * 5, -11 + Math.sin(b) * 5, 3.7 + Math.cos(b + 1.57) * 1.5, -11 + Math.sin(b + 1.57) * 1.5, 3.7 - Math.cos(b + 1.57) * 1.5, -11 - Math.sin(b + 1.57) * 1.5, s);
      }
      x.glow(3.7, -11, 9, aw.c, 0.25 + 0.15 * beat);
      x.glow(25, -3.6, 8, aw.c, 0.16);
      break;
    }
    case 'g_origin': {
      // the row over the receiver fills cell by cell, flashes and is wiped
      const f = (time * 1.3) % 1.5, cell = (u: number, v: number, c: number) => {
        x.q(u, v, 3.3, 3.3, m);
        x.q(u + 0.35, v + 0.35, 2.6, 2.6, c);
        x.q(u + 0.35, v + 0.35, 2.6, 0.8, s);
      };
      for (let i = 0; i < 6; i++) {
        const v = -8.2;
        if (f < 1.15 ? f > i * 0.14 : Math.abs(i - 2.5) / 3 > (f - 1.15) / 0.35) cell(-5.6 + i * 3.3, v, f > 0.98 ? 0xffffff : l);
      }
      x.q(-6.2, -8.6, 0.7, 4, s); // the well it falls into
      x.q(14.4, -8.6, 0.7, 4, s);
      cell(14.4, -4.6, l);
      cell(17.7, -7.9, l); // the mouth: two jaws of cells
      cell(17.7, -4.6, l);
      cell(17.7, -1.3, l);
      cell(21, -7.9, l);
      cell(21, -1.3, l);
      x.glow(22, -3, 9, aw.c, 0.3 + 0.2 * beat);
      break;
    }
  }
  if (h2) hand(x, h2[0], h2[1], p.handC);
}

export function drawSwordOf(x: Xf, def: SwordDef, time: number, sheathed = false, amt = 1, chainOut = false) {
  const aw = def.awake, look = swordLook(def);
  if (!aw) return drawSword(x, look, def.color, time, sheathed, amt, chainOut);
  const [d, m, l, s] = aw.ramp;
  const beat = 0.5 + 0.5 * Math.sin(time * 4);
  // parts that sit behind the blade
  if (def.id === 's_axe') {
    x.q(10.5, -1, 4, 6.8, m);
    x.tri(10.5, 5.4, 14.5, 5.4, 9, 9.4, l);
    x.tri(14.5, 5.4, 9, 9.4, 17.5, 8.4, l);
    x.tri(9, 9.6, 17.6, 8.6, 13.4, 8.2, s);
  } else if (def.id === 's_katar') {
    for (const v of [-1, 1]) {
      x.tri(-1, v * 3.2, 1.2, v * 1.8, 9.5, v * 5.4, m);
      x.tri(-0.4, v * 3.2, 1.2, v * 2.2, 9.5, v * 5.4, l);
    }
  } else if (def.id === 's_rapier') for (let i = 0; i < 4; i++) x.tri(5 + i * 4, 0, 7 + i * 4, 0, 6.6 + i * 4, i % 2 ? 2.2 : -2.2, m);
  Xf.grade = grader(aw.ramp);
  drawSword(x, look, def.color, time, sheathed, amt, chainOut);
  Xf.grade = null;
  switch (def.id) {
    case 's_dagger':
      x.tri(8, -1.3, 8, 1.3, 14, 0, l);
      x.tri(8, -1.3, 8, 0, 14, 0, s);
      x.tri(0, -2.4, 2.4, -1.2, -1.6, -5, l); // swept guard
      x.tri(0, 2.4, 2.4, 1.2, -1.6, 5, m);
      x.disc(0.6, 0, 1.2, s);
      break;
    case 's_longsword':
      x.tri(0, -3.4, 2.6, -3.4, 4.4, -6.2, l); // the guard opens like a crown
      x.tri(0, 3.4, 2.6, 3.4, 4.4, 6.2, l);
      x.tri(1.5, -1.5, 5, -1.5, 3, -3.4, m);
      x.tri(1.5, 1.5, 5, 1.5, 3, 3.4, m);
      x.disc(0.8, 0, 1.5, 0xffd86a);
      x.q(4, -0.5, 11, 1, mix(l, 0xffe08a, beat));
      x.tri(15.5, -1.8, 15.5, 1.8, 21, 0, s);
      break;
    case 's_saber':
      x.tri(15.6, -3, 15.4, -0.2, 21, -5, s);
      x.q(3, -0.9, 9, 0.7, mix(aw.c, 0xffffff, beat * 0.6));
      for (let i = 0; i < 3; i++) x.tri(-6, -1 + i, -6, 0.6 + i, -11 + i, 3 + i * 2.2 + Math.sin(time * 5 + i) * 0.7, i % 2 ? l : 0xff5a5a); // plume
      break;
    case 's_cleaver':
      for (let i = 0; i < 4; i++) x.tri(1 + i * 2.6, 1.7, 3.6 + i * 2.6, 1.7, 2.6 + i * 2.6, 4, s); // teeth
      x.q(11, -4.8, 2, 6.8, m);
      x.q(11, -4.8, 2, 1.8, l);
      x.q(2, -2, 5, 0.9, 0xff3a42);
      x.q(3.4, -0.6, 5, 0.9, 0xff3a42);
      break;
    case 's_tanto': {
      x.tri(9, -1.2, 9, 1.2, 15, -0.8, l);
      x.q(1, 0.6, 9, 0.6, aw.c);
      // shadow bleeding off the spine
      for (let i = 0; i < 4; i++) {
        const k = (time * 1.4 + i * 0.27) % 1;
        x.q(2 + i * 2.6 - k * 3, -1.6 - k * 4, 1.8 * (1 - k) + 0.4, 1.4 * (1 - k) + 0.3, mix(aw.c, d, k));
      }
      break;
    }
    case 's_gladius':
      x.q(3, -0.6, 10, 1.2, 0xc8321e);
      x.tri(13.5, -2.2, 13.5, 2.2, 19, 0, s);
      x.tri(0, -2.4, 1.4, -2.4, -2, -6, l); // laurel
      x.tri(0, 2.4, 1.4, 2.4, -2, 6, l);
      x.tri(-0.4, -4, 1.6, -3.6, 1.4, -6.4, m);
      x.tri(-0.4, 4, 1.6, 3.6, 1.4, 6.4, m);
      break;
    case 's_rapier': {
      // the guard is a rose
      const c = [d, m, 0xe83a70, l, s];
      for (let i = 0; i < 5; i++) x.disc(0.6 + Math.cos(i * 1.257 + 0.3) * 2, Math.sin(i * 1.257 + 0.3) * 2, 1.9, c[1 + (i % 2)]);
      x.disc(0.6, 0, 1.9, l);
      x.disc(0.4, -0.3, 0.9, m);
      break;
    }
    case 's_katar':
      x.tri(0.6, -2.4, 0.6, 2.4, 12.5, 0, l);
      x.tri(0.6, -2.4, 0.6, 0, 12.5, 0, s);
      x.disc(-0.2, 0, 1.4, 0xff6a1a);
      break;
    case 's_spear':
      x.tri(22, -2.2, 27, -2, 19.5, -6.2, l); // wings
      x.tri(22, 2.2, 27, 2, 19.5, 6.2, m);
      x.tri(23.5, -2.8, 23.5, 2.8, 35, 0, l);
      x.tri(23.5, -2.8, 23.5, 0, 35, 0, s);
      x.disc(22.4, 0, 1.6, mix(aw.c, 0xffffff, beat));
      break;
    case 's_axe':
      x.disc(12.5, 0, 1.8, mix(aw.c, 0xffffff, beat));
      x.q(11, -4.6, 3, 0.8, aw.c);
      x.q(11, 3.4, 3, 0.8, aw.c);
      break;
    case 's_katana':
      if (sheathed) {
        for (let i = 0; i < 3; i++) x.q(5 + i * 4.6, -1.7, 1.2, 3.4, l);
        break;
      }
      x.tri(18, -2.8, 18.6, -0.4, 25, -4.4, s);
      for (let i = 0; i < 5; i++) x.q(3 + i * 3.2, -1.9 - i * i * 0.07, 2.4, 0.7, mix(aw.c, 0xffffff, Math.max(0, Math.sin(time * 5 - i * 0.8)))); // light running up the back
      // the guard is an old moon
      x.disc(0.2, 0, 3.5, l);
      x.disc(-1.2, 0, 2.7, d);
      x.q(-7.8, -0.9, 8, 1.8, m);
      x.q(1, -1, 3, 2, s);
      break;
    case 's_greatsword':
      x.tri(24, -3.4, 24, 3.4, 33, 0, l);
      x.tri(24, -3.4, 24, 0, 33, 0, s);
      x.tri(1, -5, 5, -4, 4, -10, m);
      x.tri(1, 5, 5, 4, 4, 10, m);
      x.tri(1, -5, 3, -4.4, 4, -10, l);
      x.q(4, -3.6, 18, 1.2, l);
      for (let i = 0; i < 4; i++) x.q(6 + i * 4, -1, 2, 2, mix(0xff7a2a, 0xffe0a0, 0.5 + 0.5 * Math.sin(time * 4 + i)));
      break;
    case 's_nodachi':
      if (sheathed) {
        for (let i = 0; i < 4; i++) x.q(5 + i * 5.6, -1.8, 1.2, 3.6, l);
        break;
      }
      x.tri(27, -3, 27.6, -0.6, 35, -4.6, s);
      // slats of wind peeling off the back of the blade
      for (let i = 0; i < 4; i++) {
        const k = (time * 1.6 + i * 0.25) % 1;
        x.tri(6 + i * 5.4, -1.8, 10 + i * 5.4, -2, 4 + i * 5.4 - k * 5, -3.6 - k * 3, mix(l, d, k));
      }
      x.disc(0.5, 0, 2.6, l);
      x.disc(0.5, 0, 1.3, m);
      break;
    case 's_twinblade':
      for (const e of [1, -1]) {
        const c = e > 0 ? 0xff9a4a : 0x5ab0ff;
        x.tri(e * 9.5, -1.4, e * 14, -1.4, e * 12, -5.4, l);
        x.tri(e * 9.5, 1.4, e * 14, 1.4, e * 12, 5.4, m);
        x.q(e > 0 ? 11 : -20, -0.4, 9, 0.9, mix(c, 0xffffff, beat));
        x.tri(e * 20.5, -1.4, e * 20.5, 1.4, e * 26.5, 0, s);
        x.disc(e * 9, 0, 1.8, c);
        x.glow(e * 15, 0, 8, c, 0.2);
      }
      x.q(-1.8, -1.8, 3.6, 3.6, l);
      break;
    case 's_whip':
      x.tri(-0.4, -2.4, 2, -2.4, -2.4, -6.4, l);
      x.tri(-0.4, 2.4, 2, 2.4, -2.4, 6.4, m);
      x.disc(0.4, 0, 1.7, mix(aw.c, 0xffffff, beat));
      if (!chainOut) {
        for (let i = 0; i < 5; i++) {
          x.tri(1.6 + i * 2.7, -1.2, 3.8 + i * 2.7, -1.2, 1.4 + i * 2.7, -3.4, i % 2 ? l : s);
          x.tri(1.6 + i * 2.7, 1.2, 3.8 + i * 2.7, 1.2, 1.4 + i * 2.7, 3.4, m);
        }
        x.tri(14.6, -1.8, 14.6, 1.8, 21, 0, s);
      }
      break;
    case 's_halberd':
      x.q(21, -8.4, 6.6, 7.6, m);
      x.q(21, -8.4, 6.6, 2, l);
      x.q(26.8, -9, 1.2, 8.6, s);
      x.tri(22, 1, 27, 1, 24, 6.4, m);
      x.tri(24, -1.8, 24, 1.8, 35, 0, s);
      x.tri(24, 0, 24, 1.8, 35, 0, l);
      for (let i = 0; i < 4; i++) x.q(15 + i * 1.4, 0.8, 1.5, 4.4 - i * 0.6 + Math.sin(time * 5 + i) * 0.8, i % 2 ? 0xff7a84 : 0xb83244); // the guard's ribbon
      x.q(23, -5.6, 2.6, 2.6, mix(aw.c, 0xffffff, beat * 0.6));
      break;
    case 's_hammer':
      x.q(15.6, -7, 9.8, 14, d);
      x.q(16.4, -6.2, 8.2, 12.4, m);
      x.q(16.4, -6.2, 8.2, 2.4, l);
      x.q(24, -6.8, 2.2, 13.6, l);
      x.q(24, -6.8, 2.2, 3, s);
      x.tri(16, -4.4, 16, 0.4, 10.6, -2, l);
      // a crack that glows: the floor it last hit
      x.q(18, -2, 2.4, 1.1, mix(aw.c, 0xffffff, beat));
      x.q(20, -1.4, 1.1, 3, mix(aw.c, 0xffffff, beat));
      x.q(20, 1, 2.8, 1.1, mix(aw.c, 0xffffff, beat));
      x.glow(20.5, 0, 9, aw.c, 0.25 + 0.15 * beat);
      break;
    case 's_flamberge':
      // the guard is a pair of wings, and the blade never goes out
      for (const e of [-1, 1])
        for (let i = 0; i < 3; i++) x.tri(0, e * 2, 2.4, e * 2, -3 + i * 3, e * (9 - i * 1.6), i === 1 ? l : i ? s : m);
      for (let i = 0; i < 6; i++) {
        const k = (time * 2 + i * 0.37) % 1, u = 6 + i * 3.6;
        x.tri(u, -1.4, u + 3, -1.4, u - 1 - k * 2, -3 - Math.sin(k * Math.PI) * 3.4, i % 2 ? 0xffc04a : 0xff6a1a);
      }
      x.tri(27, -2, 27, 2, 34, 0, s);
      x.disc(0.8, 0, 1.8, 0xffe08a);
      x.glow(16, -1, 14, 0xff7a2a, 0.2 + 0.08 * beat);
      break;
    case 's_mace':
      // the five blocks have become seven, and wear gold
      for (const [u, v, w] of [[12.2, -8.6, 5.8], [12.2, 2.8, 5.8], [17.4, -2.9, 5.8]] as const) {
        x.q(u, v, w, w, d);
        x.q(u + 0.6, v + 0.6, w - 1.2, w - 1.2, l);
        x.q(u + 0.6, v + 0.6, w - 1.2, 1.2, s);
      }
      x.q(12.8, -1.9, 4.2, 3.8, m);
      x.q(13.6, -1.2, 2.6, 2.4, mix(aw.c, 0xffffff, beat));
      x.tri(-7, -1.4, -7, 1.4, -11, 0, l);
      break;
    case 's_scythe':
      // a second, smaller blade, and a lantern of souls at the heel
      x.tri(16, -3, 19.6, -3, 5, -15.4, s);
      x.tri(16, -3, 17.6, -3, 5, -15.4, l);
      x.tri(16.6, 2, 19.6, 2, 13, 9, m);
      x.tri(17.6, 2, 19.6, 2, 13, 9, l);
      x.disc(18, 0, 2.2, d);
      x.disc(18, 0, 1.2, mix(aw.c, 0xffffff, beat));
      for (let i = 0; i < 3; i++) {
        const k = (time * 0.9 + i / 3) % 1;
        x.q(-17 - k * 3, -1 + Math.sin(k * 9 + i * 2) * 2.6, 2.4 * (1 - k) + 0.4, 2.4 * (1 - k) + 0.4, mix(s, aw.c, k));
      }
      x.glow(-17, 0, 6, aw.c, 0.3);
      break;
    case 's_plasma':
      x.q(0.6, -3.4, 1.6, 6.8, l); // a square emitter
      x.q(0.6, -3.4, 1.6, 1.6, s);
      x.q(-3.6, -1.8, 2.2, 3.6, m);
      if (amt > 0.05) {
        const L = 20 * amt;
        // rungs of light across the blade
        for (let i = 0; i < 5; i++) {
          const u = 3.4 + (((time * 12 + i * 4) % 20) / 20) * L;
          x.q(u, -3.4, 0.9, 6.8, mix(aw.c, 0xffffff, 0.5));
        }
        x.q(2.4, -3.5, L, 0.7, aw.c);
        x.q(2.4, 2.8, L, 0.7, aw.c);
        x.q(2.4 + L - 1, -3.5, 2.6, 7, 0xffffff);
      }
      break;
    case 's_chainsword': {
      const ph = (time * 46) % 3;
      for (let i = 0; i < 6; i++) {
        x.tri(1 + i * 3 + ph, -2.6, 3.4 + i * 3 + ph, -2.6, 3 + i * 3 + ph, -5.4, i % 2 ? l : s);
        x.tri(18 - i * 3 - ph, 2.4, 15.6 - i * 3 - ph, 2.4, 16 - i * 3 - ph, 5, m);
      }
      for (let i = 0; i < 6; i++) {
        const b = time * 26 + (i * Math.PI) / 3;
        x.tri(17 + Math.cos(b - 0.4) * 3, Math.sin(b - 0.4) * 3, 17 + Math.cos(b + 0.4) * 3, Math.sin(b + 0.4) * 3, 17 + Math.cos(b + 0.3) * 6, Math.sin(b + 0.3) * 6, i % 2 ? l : s);
      }
      x.disc(17, 0, 3.6, d);
      x.disc(17, 0, 2.6, m);
      x.q(16.2, -0.8, 1.6, 1.6, s);
      x.q(-4.6, -4, 2, 2.6, m); // twin exhausts
      x.q(-2, -4.4, 2, 3, l);
      x.glow(17, 0, 8, aw.c, 0.25);
      break;
    }
    case 's_glaive':
      // the full moon rides at the head of the haft
      x.disc(18.4, 0, 4.4, l);
      x.disc(18.4, 0, 3.4, s);
      x.disc(17.4, -1, 0.9, l);
      x.disc(19.6, 1, 0.7, l);
      x.tri(17, 3.6, 21, 3.4, 15, 9.6, m);
      x.tri(19, 3.6, 21, 3.4, 15, 9.6, l);
      x.tri(31, -5.4, 34, -3, 41, -10, s);
      x.tri(22, -2.6, 30, -4.4, 24, -6, l);
      x.glow(18.4, 0, 11, aw.c, 0.25 + 0.12 * beat);
      break;
    case 's_void':
      if (sheathed) {
        for (let i = 0; i < 3; i++) x.q(4 + i * 5, -1.7, 1.2, 3.4, l);
        break;
      }
      // the blade is broken in three and still cuts as one
      for (let i = 0; i < 3; i++) {
        const o = Math.sin(time * 3 + i * 2.1) * 0.9 + (i - 1) * 0.5, u = 3 + i * 6.4;
        x.q(u, -3.2 - i * i * 0.3 + o, 5.4, 1.2, l);
        x.q(u, -3.2 - i * i * 0.3 + o, 5.4, 0.5, s);
        x.q(u + 5.4, -3 - i * i * 0.3 + o, 0.9, 5, 0x06020c);
      }
      x.tri(20, -4, 20.6, -0.8, 28, -5.8, s);
      x.tri(0, -2.4, 2, -2.4, -2.4, -6.4, m);
      x.tri(0, 2.4, 2, 2.4, -2.4, 6.4, l);
      break;
    case 's_star':
      for (const e of [-1, 1]) {
        x.tri(1, e * 1.6, 3.4, e * 1.6, 5.4, e * 6.6, l); // the guard is half a star
        x.tri(-0.6, e * 1.4, 1.4, e * 1.4, -4.4, e * 4.4, m);
      }
      x.disc(1.4, 0, 1.6, 0xffffff);
      if (amt > 0.05) {
        const L = 21 * amt;
        for (let i = 0; i < 4; i++) {
          const u = 4 + (i * L) / 4, z = 1.6 + 1.4 * Math.max(0, Math.sin(time * 6 - i * 1.3));
          x.tri(u - z, 0, u + z, 0, u, -z * 2.1, i % 2 ? s : l);
          x.tri(u - z, 0, u + z, 0, u, z * 2.1, i % 2 ? s : l);
        }
        x.tri(2 + L, -3, 2 + L, 3, 11 + L, 0, l);
        x.tri(2 + L, -1.4, 2 + L, 1.4, 9 + L, 0, 0xffffff);
      }
      break;
    case 's_fang':
      // wings for a guard, a drop of blood for a pommel
      for (const e of [-1, 1]) {
        x.tri(0, e * 1.2, 3.4, e * 1.2, 5.6, e * 7.4, l);
        x.tri(0, e * 1.2, 2.4, e * 1.2, -1.4, e * 8.6, m);
        x.tri(-1, e * 1.2, 1, e * 1.2, -6, e * 6.6, l);
      }
      x.disc(0.8, 0, 1.6, 0xff3a5a);
      x.q(4, -0.4, 16, 0.8, mix(0xff3a5a, 0xffffff, beat * 0.5));
      x.tri(23, -1.6, 23, 1.6, 31, 0, s);
      x.disc(-7, 0, 1.5, 0xff3a5a);
      break;
    case 's_thunder':
      for (const e of [1, -1]) {
        // bars above and below each blade, bolts for tips
        x.q(e > 0 ? 9 : -21, -4.6, 12, 1, l);
        x.q(e > 0 ? 9 : -21, 3.6, 12, 1, m);
        for (let i = 0; i < 3; i++) x.q(e * (10.6 + i * 4) - 0.5, -4.4, 1, 8.6, (i + Math.floor(time * 10)) % 3 ? l : 0xffffff);
        x.tri(e * 21, -2.4, e * 23.4, 0.8, e * 30, -1.6, s);
        x.tri(e * 21, 1.8, e * 24, -0.6, e * 27, 2.6, l);
        x.glow(e * 16, 0, 8, aw.c, 0.22);
      }
      x.disc(0, 0, 2.4, mix(aw.c, 0xffffff, beat));
      break;
    case 's_lord':
      // a throne on its side: battlements along the back, a second stair, a gold crown for a guard
      for (let i = 0; i < 5; i++) {
        x.q(3.6 + i * 5, -8.2, 3.2, 3.6, d);
        x.q(4 + i * 5, -7.8, 2.4, 2.8, i % 2 ? m : l);
        x.q(4 + i * 5, -7.8, 2.4, 0.8, s);
      }
      x.q(28, -5, 5, 5, d);
      x.q(28.4, -4.6, 4.2, 4.2, m);
      x.q(28.4, -4.6, 4.2, 1, l);
      x.q(28, 0, 5, 1, s);
      x.tri(33, -5, 33, 1, 38.4, 1, s);
      for (const e of [-1, 0, 1]) x.tri(-0.6, e * 5 - 1.8, -0.6, e * 5 + 1.8, -5, e * 5.4, e ? l : s);
      x.glow(18, -2, 16, aw.c, 0.14 + 0.08 * beat);
      break;
    case 's_dusk': {
      // the five moons it will hang, in their phases, down the blade (on the scabbard when it is put away)
      const lit = Math.floor(time * 3) % 7;
      for (let i = 0; i < 5; i++) {
        const u = 3.6 + i * 3.8, v = sheathed ? 0 : -0.4 - i * i * 0.09, on = i <= lit;
        x.disc(u, v, 1.7, on ? mix(0x8a5ae0, l, i / 4) : d);
        if (on && i < 4) x.disc(u + 0.5 + i * 0.35, v, 1.3 - i * 0.2, d);
        if (on) x.disc(u - 0.6, v, 0.6, s);
      }
      if (!sheathed) {
        x.tri(22, -3.6, 23, -0.8, 31, -5.2, s);
        x.tri(22, -3.6, 23, -2.4, 31, -5.2, 0xffffff);
      }
      const [cx, cy] = x.pt(0.4, 0), a = x.ang;
      x.g.arc(cx, cy, 5, 2, a - 1.5, a + 1.5, l); // the guard is a crescent open to the hand
      x.g.arc(cx, cy, 5.4, 0.9, a - 1.1, a + 1.1, s);
      x.tri(-8, -0.8, -8, 0.8, -12, 1.6 + Math.sin(time * 4) * 1.2, m); // tassel
      break;
    }
    case 's_rime':
      // a wheel of light behind the head, curtains trailing from it
      for (let i = 0; i < 5; i++) {
        const b = time * 2.2 + (i * Math.PI * 2) / 5, c = [0x7affd0, 0x4ae0e8, 0x5a9aff, 0x9a6aff, 0xc05aff][i];
        x.tri(22 + Math.cos(b - 0.35) * 2.4, Math.sin(b - 0.35) * 2.4, 22 + Math.cos(b + 0.35) * 2.4, Math.sin(b + 0.35) * 2.4, 22 + Math.cos(b + 0.5) * 8.6, Math.sin(b + 0.5) * 8.6, c);
      }
      x.disc(22, 0, 2.6, s);
      x.disc(22, 0, 1.4, l);
      for (const e of [-1, 1]) {
        x.tri(26, e * 1.8, 28, e * 4, 38, e * 6.6, e < 0 ? s : l);
        x.q(-16, e * 1.6 - 0.4 + Math.sin(time * 5 + e) * 0.5, 9, 0.8, e < 0 ? 0x7affd0 : 0x9a6aff);
      }
      x.tri(33, -1.4, 33, 1.4, 43, 0, 0xffffff);
      x.glow(24, 0, 13, aw.c, 0.3 + 0.12 * beat);
      break;
    case 's_arcade': {
      // squares of light keep step with the blade on both sides, and the tip has doubled
      x.q(-1.4, -8, 4.6, 2.4, d);
      x.q(-1, -7.6, 3.8, 1.6, 0xff5ad0);
      x.q(-1.4, 5.6, 4.6, 2.4, d);
      x.q(-1, 6, 3.8, 1.6, 0x5ae8ff);
      for (let i = 0; i < 5; i++) {
        const on = (i + Math.floor(time * 9)) % 5, h = on === 0 ? 2.6 : 1.8;
        x.q(5 + i * 4, -3.4 - h, 2.8, h, on === 0 ? 0xffffff : i % 2 ? 0xff5ad0 : l);
        x.q(5 + i * 4, 3.4, 2.8, h, on === 0 ? 0xffffff : i % 2 ? l : 0x5ae8ff);
      }
      x.q(24, -3.6, 3, 7.2, m);
      x.q(27, -2.4, 3, 4.8, l);
      x.q(30, -1.2, 3, 2.4, s);
      x.glow(18, 0, 14, aw.c, 0.2 + 0.1 * beat);
      x.glow(29, 0, 9, 0xffe04a, 0.25);
      break;
    }
    case 's_heaven': {
      // six small wings for a guard now, and light along the whole of the edge
      for (const h of [-1, 1])
        for (let i = 2; i >= 0; i--) {
          const a = h * (1.95 - i * 0.2), L = 15 - i * 3.6 + Math.sin(time * 3 + i) * 0.5, u = Math.cos(a), v = Math.sin(a), q = (f: number, o: number) => [0.2 + i * 2.2 + u * f - v * o, v * f + u * o];
          x.poly2([...q(1, -1.8), ...q(L * 0.66, -2.7), ...q(L + 1.2, h * -1), ...q(L * 0.66, 2.7), ...q(1, 1.8)], 0x2a2a70);
          x.poly2([...q(1, -1), ...q(L * 0.66, -1.8), ...q(L, h * -0.8), ...q(L * 0.66, 1.8), ...q(1, 1)], i === 1 ? l : s);
        }
      x.poly2([28, -2.4, 37, 0.5, 28, 3], 0x2a2a70);
      x.poly2([27, -1.6, 35.4, 0.5, 27, 2.2], s);
      x.disc(0.8, 0, 2.6, 0x2a2a70);
      x.disc(0.8, 0, 1.9, m);
      x.disc(0.8, 0, 0.9, s);
      x.glow(20, 0, 15, aw.c, 0.22 + 0.1 * beat);
      x.glow(35, 0.5, 8, 0xffffff, 0.3);
      break;
    }
    case 's_legacy': {
      // the demon lord's edge has grown on to the holy sword: one side gold, the other violet and burning
      x.poly2([4, 3, 15, 4.6, 24, 3.6, 32, 0.8, 36.4, 0, 4, 1.4], 0x2a0a3a);
      x.poly2([4, 2.6, 15, 4, 24, 3, 32, 0.4, 4, 1.2], 0xc02a6a);
      for (let i = 0; i < 3; i++) {
        const u = 9 + i * 7, f = 1.6 + Math.sin(time * 11 + i * 2.1) * 0.9;
        x.tri(u - 2, 3.6, u + 2.4, 3.6, u - 2.6, 5.2 + f, 0xe0406a);
        x.tri(u - 1, 3.6, u + 1.4, 3.6, u - 1.6, 4.2 + f * 0.6, 0xffb060);
      }
      x.poly2([28, -2, 37, 0, 28, 0.6], s);
      x.poly2([-0.6, -7, 3, -7.6, 8.6, -11.4, 3.4, -5], 0x2a0a3a);
      x.poly2([0, -6.6, 3, -7, 7.2, -10.2, 3, -5.2], l);
      x.poly2([-0.6, 7, 3, 7.6, 8.6, 11.4, 3.4, 5], 0x2a0a3a);
      x.poly2([0, 6.6, 3, 7, 7.2, 10.2, 3, 5.2], 0xc02a6a);
      x.glow(20, -1, 14, 0xffd070, 0.18 + 0.08 * beat);
      x.glow(18, 4, 11, 0xe0306a, 0.26);
      break;
    }
    case 's_xmas': {
      // a clock face for a guard, its hands turning; the blade grows a second edge of light
      x.disc(0.6, 0, 5.2, d);
      x.disc(0.6, 0, 4.4, l);
      x.disc(0.6, 0, 3.6, s);
      const h = time * 0.9, q = time * 5;
      x.tri(0.6 + Math.cos(h) * 2.4, Math.sin(h) * 2.4, 0.6 - Math.sin(h) * 0.7, Math.cos(h) * 0.7, 0.6 + Math.sin(h) * 0.7, -Math.cos(h) * 0.7, m);
      x.tri(0.6 + Math.cos(q) * 3.4, Math.sin(q) * 3.4, 0.6 - Math.sin(q) * 0.5, Math.cos(q) * 0.5, 0.6 + Math.sin(q) * 0.5, -Math.cos(q) * 0.5, d);
      x.q(7, -3.6, 15, 1.2, l);
      x.q(10, 2.4, 13, 1.2, l);
      x.q(22.8, -2.6, 5, 5.2, m);
      x.q(23.2, -2.2, 4.4, 4.4, s);
      x.tri(27.8, -2.6, 27.8, 2.6, 34, 0, s);
      x.glow(18, 0, 13, aw.c, 0.16 + 0.08 * beat);
      break;
    }
    case 's_origin': {
      // the three seals are set in the guard; the blade runs on past its last cell
      const on = Math.floor(time * 2) % 4;
      x.q(-1, -8, 3.6, 3.6, d);
      x.q(-0.5, -7.5, 2.6, 2.6, on === 0 || on === 3 ? 0xff5a40 : 0x9a2a24);
      x.disc(0.8, 6.2, 2, d);
      x.disc(0.8, 6.2, 1.4, on === 1 || on === 3 ? 0xffa860 : 0x9a5a2c);
      x.tri(-7, 0, -10, -2.4, -13, 0, on === 2 || on === 3 ? 0xc8f8ff : 0x5a9ab8);
      x.tri(-7, 0, -10, 2.4, -13, 0, on === 2 || on === 3 ? 0x8af0ff : 0x3a6a88);
      for (let i = 0; i < 3; i++) {
        x.q(4 + i * 6.8, -4.4, 3, 2.4, m); // cells stepping off the edge
        x.q(4.4 + i * 6.8, -4, 2.2, 1.6, l);
        x.q(7.4 + i * 6.8, 2, 3, 2.4, m);
        x.q(7.8 + i * 6.8, 2.4, 2.2, 1.6, l);
      }
      x.q(22.8, -2.4, 5, 4.8, m);
      x.q(23.2, -2, 4.2, 4, on === 3 ? 0xffffff : l);
      x.tri(27.8, -2.4, 27.8, 2.4, 34, 0, s);
      x.glow(16, 0, 13, aw.c, on === 3 ? 0.35 : 0.14);
      break;
    }
  }
  if (!sheathed) x.glow(9, 0, 13, aw.c, 0.1 + 0.05 * beat);
}
