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
export const AW_BARREL: Record<string, number> = { g_pistol: 2.4, g_revolver: 4, g_lever: 3, g_rifle: 3.4, g_flare: 2 };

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
  }
  if (!sheathed) x.glow(9, 0, 13, aw.c, 0.1 + 0.05 * beat);
}
