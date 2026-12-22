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
export const AW_BARREL: Record<string, number> = { g_pistol: 2.4, g_revolver: 4, g_lever: 3, g_rifle: 3.4, g_flare: 2, g_shotgun: 2, g_sniper: 4, g_dbarrel: 1, g_laser: 3, g_cannon: 3, g_musket: 3, g_nail: 2, g_harpoon: 1, g_blunder: 5, g_slayer: 4 };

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
  }
  if (!sheathed) x.glow(9, 0, 13, aw.c, 0.1 + 0.05 * beat);
}
