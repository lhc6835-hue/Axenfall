// Weapon art for the last world: seven guns and seven blades. Same local frame as art.ts (origin at the gripping
// hand, +x toward the muzzle / tip). The relics are cut from their king's own shapes and colours, still flat.
import type { Xf } from '../engine/gfx';
import { mix } from '../engine/math';
import type { GunPose } from './art';
import { heldGlass, heldHero, heldTome, heldWing } from './realmArt';

const INK = 0x0e0c16, DARK = 0x262636, METAL = 0x4a4d63, STEEL = 0x7d8299, LIGHT = 0xb6bccf;
const GOLD = 0xe8b84c, GOLD_L = 0xffe49a, GOLD_D = 0x8f641e;

/** returns false when the look is not one of these */
export function drawRelicGun(x: Xf, look: string, p: GunPose, time: number): boolean {
  switch (look) {
    case 'slayer': {
      x.q(-13, -3.4, 10, 3.2, 0x3a2430); // stock with a cut-out
      x.q(-13, -3.4, 10, 1, 0x6a3c4c);
      x.q(-10.5, -2, 4, 1, INK);
      x.q(-13.6, -4.2, 1.8, 6, GOLD_D); // butt plate
      x.q(-3, -5, 18, 4, METAL); // slab receiver
      x.q(-3, -5, 18, 1.1, STEEL);
      x.q(-3, -1.6, 18, 0.7, GOLD_D);
      x.q(6, -1, 8, 1.6, DARK); // handguard
      x.q(3, -1, 2.6, 3.4, INK); // box magazine
      x.q(3, 1.6, 2.6, 0.8, GOLD);
      x.q(15, -4.6, 12, 2.4, METAL); // heavy barrel
      x.q(15, -4.6, 12, 1, STEEL);
      x.q(18, -4.8, 1, 2.8, GOLD); // bands
      x.q(22, -4.8, 1, 2.8, GOLD);
      x.q(26.5, -5.6, 5, 4.4, METAL); // square brake with two slots
      x.q(26.5, -5.6, 5, 1, LIGHT);
      x.q(27.5, -5.6, 1, 4.4, INK);
      x.q(29.5, -5.6, 1, 4.4, INK);
      x.q(0, -8.4, 11, 2.4, DARK); // scope
      x.q(-1.4, -9, 2.2, 3.6, INK);
      x.q(10, -9, 2.4, 3.6, INK);
      x.q(12, -8.4, 0.8, 2.4, 0xff6a4a);
      x.glow(12.4, -7.2, 4, 0xff6a4a, 0.3);
      x.q(3, -6, 1.2, 1, DARK);
      x.q(7, -6, 1.2, 1, DARK);
      const bb = -p.bolt * 3;
      x.q(-2.6 + bb, -5.4, 3.4, 1.1, LIGHT);
      x.q(-1.4 + bb, -3.6 - p.boltUp * 3, 1.1, 2.6 - p.boltUp, LIGHT);
      x.q(-1.6 + bb, -0.9 - p.boltUp * 3.6, 1.8, 1.8, GOLD);
      return true;
    }
    case 'leech': {
      x.q(-8, -3.4, 5, 1.4, 0x3a1420); // wire stock
      x.q(-8, -3.4, 1.2, 4, 0x3a1420);
      x.q(-1, -1, 2.2, 3.8, 0x3a1420); // grip
      x.q(-1, -1, 0.9, 3.8, 0x6a2438);
      if (p.mag >= 0) {
        // a glass vial for a magazine; the blood sloshes
        const m = p.mag, lv = 1.2 + Math.sin(time * 5) * 0.3;
        x.q(3, -1 + m, 3, 7.4, 0x50222e);
        x.q(3.4, -1 + m, 2.2, 6.8, 0xffb0bc);
        x.q(3.4, -1 + lv + m, 2.2, 6.8 - lv, 0xe0243e);
        x.q(3.4, -1 + lv + m, 0.7, 6.8 - lv, 0xff7a8c);
        x.q(2.8, 5.8 + m, 3.4, 1, LIGHT);
        x.glow(4.5, 3 + m, 6, 0xff3a54, 0.28);
      }
      x.q(-3, -5, 12, 4, 0x5a5468); // body
      x.q(-3, -5, 12, 1, LIGHT);
      x.q(-1.5, -3.2, 8.5, 0.9, 0xe0243e); // feed line to the muzzle
      x.q(9, -4.2, 5, 2.6, 0x3a3648);
      x.q(9, -3.2, 5, 0.8, 0xe0243e);
      x.tri(13.6, -4.8, 13.6, -3.4, 16.2, -4, LIGHT); // two fangs at the muzzle
      x.tri(13.6, -2.4, 13.6, -1, 16.2, -1.8, LIGHT);
      x.q(5 - p.handle * 3, -6, 2, 1.1, GOLD);
      return true;
    }
    case 'meteor': {
      const heat = 0.6 + 0.4 * Math.sin(time * 6);
      x.q(-10, -4.6, 6.5, 1.6, 0x33283a); // stock
      x.q(-10, -4.6, 1.6, 5.8, 0x33283a);
      x.q(-10, -0.6, 6.5, 1.2, 0x33283a);
      x.q(-3.5, -4, 4, 2, METAL);
      x.q(-2, -1, 2.2, 4, DARK); // grip
      const dv = p.drumOut * 3.5;
      x.q(0, -8 + dv, 9, 8.4, 0x3c3040); // drum of rough rock
      x.q(0, -8 + dv, 9, 1.1, 0x6a5668);
      for (let i = 0; i < 4; i++) {
        const v = -7.2 + dv + (((i + p.drum) % 4) / 4) * 7.2, front = Math.sin((((i + p.drum) % 4) / 4) * Math.PI);
        x.q(1, v, 7, 1.3, front > 0.75 ? mix(0xe0501a, 0xffb050, heat * 0.6) : 0x7a2c1c);
        if (front > 0.75) x.glow(4.5, v + 0.6, 5, 0xff5a1a, 0.1);
      }
      x.q(9, -6.6, 9, 4, METAL); // barrel
      x.q(9, -6.6, 9, 1.1, STEEL);
      x.q(10.5, -4.8, 6, 0.8, mix(0xc83a1c, 0xffb04a, heat)); // a glowing seam
      x.tri(18, -6.8, 18, -2.4, 21.6, -8, 0x6a5668); // broken stone crown at the mouth
      x.tri(18, -6.8, 18, -2.4, 21.6, -1, 0x6a5668);
      x.q(17.4, -7, 1.6, 4.8, 0x3c3040);
      x.glow(19.6, -4.6, 6, 0xff7a2a, 0.35);
      x.q(10, -2.8, 1.8, 3.8, DARK); // foregrip
      return true;
    }
    case 'lord': {
      const s = -p.slide * 3.5, R = 0xd8382e, RL = 0xff7a5c, RD = 0x6e1620;
      x.q(-3, -1, 3.8, 5, 0x2a1218); // grip
      x.q(-3, -1, 1.1, 5, 0x5a2028);
      if (p.mag >= 0) x.q(-2.8, 4 + p.mag, 3.4, 1.4, GOLD);
      x.q(-2, -2.8, 11, 2.2, RD); // frame
      x.q(1, -0.6, 3.2, 1.3, GOLD_D); // guard
      // the slide: four red blocks set edge to edge, the last one stepped up
      for (let i = 0; i < 4; i++) {
        const u = -3.4 + i * 4.4 + s;
        x.q(u, -7.4, 4.2, 4.6, RD);
        x.q(u + 0.4, -7, 3.4, 3.8, R);
        x.q(u + 0.4, -7, 3.4, 1, RL);
      }
      x.q(5.4 + s, -9.6, 4.2, 2.6, RD);
      x.q(5.8 + s, -9.2, 3.4, 1.8, R);
      x.q(5.8 + s, -9.2, 3.4, 0.8, RL);
      x.q(13.8 + s, -7.8, 1.4, 5.4, GOLD); // gold mouth
      x.q(-3.4 + s, -3.4, 17.4, 0.6, GOLD);
      return true;
    }
    case 'dusk': {
      const V = 0x4a3468, O = 0xff9a4a;
      x.q(-4.4, -1, 3.4, 5, 0x2a1c3a); // grip
      x.q(-4.4, -1, 1.1, 5, 0x5a3c7a);
      x.q(-5.4, -5.4, 2, 1.2, DARK); // hammer
      x.q(-3, -6, 7, 1.2, V);
      x.q(-2, -2, 4.4, 1.6, V);
      const cy = p.cyl * 2.6;
      x.q(-1, -5 + cy, 4.6, 3.6, 0x6a4c90);
      x.q(-1, -5 + cy, 4.6, 1.1, 0xb08ad8);
      x.q(0.2, -3.6 + cy, 1.1, 1.1, O);
      x.q(2.2, -3.6 + cy, 1.1, 1.1, O);
      x.q(3.4, -5.6, 11, 1.7, LIGHT); // two barrels, one over the other
      x.q(3.4, -5.6, 11, 0.6, 0xffffff);
      x.q(3.4, -3.6, 10, 1.5, 0x8a7aa8);
      x.q(3.4, -4, 11, 0.5, V);
      x.q(14, -6, 1, 4.6, GOLD);
      // a crescent hung under the barrels
      const [cx, cyy] = x.pt(9.4, -2.6);
      const a = x.ang + (Math.PI / 2) * x.fy;
      x.g.arc(cx, cyy, 4.6, 2, a - 1.15, a + 1.15, O);
      x.g.arc(cx, cyy, 4.6, 0.8, a - 0.9, a + 0.9, 0xffe0b0);
      x.glow(9.4, 1.4, 6, O, 0.25);
      return true;
    }
    case 'rime': {
      const hc = mix(0x6ae8ff, 0xffffff, 0.3 + 0.3 * Math.sin(time * 8)), fo = p.fins * 2.4;
      x.q(-2, -1, 3, 4.4, 0x24425a); // grip
      x.q(-2, -1, 1, 4.4, 0x4a7a98);
      x.q(-4, -5.4, 12, 4.6, 0x5aa0c0); // block of old ice
      x.q(-4, -5.4, 12, 1.2, 0xd8f8ff);
      x.q(-4, -1.8, 12, 1, 0x2c5a78);
      x.q(-1.6, -4, 8, 1.3, hc); // the light inside
      x.q(-1.6, -4, 8 * p.heat, 1.3, 0xffb0a0);
      x.glow(2.4, -3.4, 7, 0x8af0ff, 0.25 + p.heat * 0.2);
      // crystal fins stand up while it cools
      for (let i = 0; i < 3; i++) x.tri(-3 + i * 3.4, -5.2 - fo * 0.4, 0 + i * 3.4, -5.2 - fo * 0.4, -2.6 + i * 3.4, -8 - fo, 0xa8ecff);
      // three prongs hold the beam
      x.tri(8, -5.8, 8, -4.2, 15.4, -6, 0xe8fcff);
      x.tri(8, -2, 8, -0.4, 15.4, -0.2, 0xa8ecff);
      x.tri(8, -4, 8, -2.2, 12.6, -3.1, 0xffffff);
      x.glow(13.4, -3.1, 6, 0x8af0ff, 0.4);
      return true;
    }
    case 'shard': heldGlass(x, p, time); return true;
    case 'tome': heldTome(x, p, time); return true;
    case 'arcade': {
      // the cabinet's own light gun: a bright moulded shell, a dark lens, a counter on its side
      const O = 0xff7a2a, OL = 0xffb070, OD = 0x9a3a10, CY = 0x5ae8ff, sl = -p.slide * 1.4;
      x.q(-3.4, -1, 3.8, 6.4, INK); // grip, raked, with a coloured butt
      x.q(-3, -0.8, 3, 5.2, DARK);
      x.q(-3, -0.8, 1, 5.2, METAL);
      x.q(-3.2, 4, 3.4, 1.2, 0xff5ad0);
      if (p.mag >= 0) {
        x.q(-2.3, 5 + p.mag, 1.8, 1.4, GOLD); // a coin goes into the butt
        x.q(-2.3, 5 + p.mag, 1.8, 0.5, GOLD_L);
      }
      x.q(0.6, -0.8, 4.4, 1, OD); // trigger guard
      x.q(4.2, -0.8, 0.9, 2.6, OD);
      x.q(0.6, 1.4, 4.4, 0.8, OD);
      x.q(1.6 + sl * 0.3, -0.2, 0.9, 1.6, 0xfff0d0);
      x.q(-5 + sl, -8, 17, 7.6, INK); // shell
      x.q(-4.6 + sl, -7.6, 16.2, 6.8, O);
      x.q(-4.6 + sl, -7.6, 16.2, 1.5, OL);
      x.q(-4.6 + sl, -2, 16.2, 1.2, OD);
      x.q(-6 + sl, -6.6, 1.6, 4.4, OD); // stepped back
      x.q(-2.6 + sl, -9.2, 3, 1.7, INK); // sights
      x.q(-2.2 + sl, -8.9, 2.2, 1.3, 0xfff0d0);
      x.q(9 + sl, -9, 1.8, 1.5, 0xff5ad0);
      x.q(-3 + sl, -5.9, 7.6, 3.6, 0x140c28); // the counter: three lamps run while it is fired
      for (let i = 0; i < 3; i++) x.q(-2.4 + i * 2.3 + sl, -5.2, 1.7, 2.2, p.slide > 0.1 || Math.floor(time * 3) % 3 === i ? CY : 0x245a78);
      x.q(6 + sl, -6, 1.4, 3.8, OD); // vents
      x.q(8.4 + sl, -6, 1.4, 3.8, OD);
      x.q(11.4, -7, 4.6, 5.6, INK); // barrel and lens
      x.q(11.4, -6.6, 4.2, 4.8, METAL);
      x.q(11.4, -6.6, 4.2, 1.2, LIGHT);
      x.q(15.2, -7.6, 2.4, 6.8, INK);
      x.q(15.6, -7.2, 1.6, 6, 0xff5ad0);
      x.q(16.6, -6, 1, 3.6, p.slide > 0.1 ? 0xffffff : CY);
      x.glow(17, -4.2, 5, CY, 0.25 + 0.4 * p.slide);
      return true;
    }
    case 'gift': {
      // a present for a body, a striped barrel, a gold mouth
      const RED = 0xd8283c, WHITE = 0xfff4f0, GREEN = 0x2f9a50;
      x.q(-9, -4.4, 7, 2.6, 0x7a1420); // a short striped stock, bent down at the end
      for (let i = 0; i < 4; i++) x.q(-8.7 + i * 1.7, -4.1, 0.9, 2, i % 2 ? RED : WHITE);
      x.q(-10.4, -4.4, 2.6, 5.4, 0x7a1420);
      x.q(-10.1, -4.1, 2, 1.6, WHITE);
      x.q(-10.1, -2.5, 2, 1.6, RED);
      x.q(-10.1, -0.9, 2, 1.6, WHITE);
      x.q(-1.3, -0.4, 2.5, 4.4, 0x3a1c14); // grip
      x.q(-1.3, -0.4, 1, 4.4, 0x6a3a28);
      if (p.mag >= 0) {
        // the next present waits under the body
        x.q(3.2, 0 + p.mag, 5.6, 5.2, 0x5a0c18);
        x.q(3.7, 0.4 + p.mag, 4.6, 4.3, RED);
        x.q(5.4, 0.4 + p.mag, 1.2, 4.3, GOLD_L);
        x.q(3.7, 2 + p.mag, 4.6, 1, GOLD_L);
      }
      x.q(10, -5.6, 9, 4, 0x7a1420); // barrel
      for (let i = 0; i < 5; i++) x.q(10.4 + i * 1.7, -5.2, 1.7, 3.2, i % 2 ? RED : WHITE);
      x.q(10.4, -5.2, 8.6, 0.8, 0xffffff);
      x.q(18.4, -6.8, 2.8, 6.4, GOLD_D); // mouth
      x.q(18.8, -6.4, 2, 5.6, GOLD);
      x.q(18.8, -6.4, 2, 1.2, GOLD_L);
      const sl = -p.slide * 1.6;
      x.q(-3.2 + sl, -7.4, 13.6, 7.4, 0x123a20); // the box
      x.q(-2.7 + sl, -6.9, 12.6, 6.4, GREEN);
      x.q(-2.7 + sl, -6.9, 12.6, 1.6, 0x5ac87a);
      x.q(-2.7 + sl, -5.3, 12.6, 0.6, 0x1c6a38);
      x.q(2.6 + sl, -6.9, 2.2, 6.4, RED); // ribbon
      x.q(2.6 + sl, -6.9, 0.7, 6.4, 0xff7a7a);
      x.q(-2.7 + sl, -3.9, 12.6, 1.6, RED);
      x.tri(3.7 + sl, -7.2, -0.6 + sl, -10.4, -0.8 + sl, -7, RED); // bow
      x.tri(3.7 + sl, -7.2, 8 + sl, -10.4, 8.2 + sl, -7, 0xff5a5a);
      x.q(2.7 + sl, -8.6, 2, 2, 0xa81c2c);
      if (Math.sin(time * 5) > 0) x.glow(20, -3.6, 5, 0xffd86a, 0.25);
      return true;
    }
    case 'origin': {
      const cell = (u: number, v: number, c: number) => {
        x.q(u, v, 3.3, 3.3, GOLD_D);
        x.q(u + 0.35, v + 0.35, 2.6, 2.6, c);
        x.q(u + 0.35, v + 0.35, 2.6, 0.8, GOLD_L);
      };
      const run = Math.floor(time * 9) % 6;
      x.q(-1.4, -0.6, 2.4, 4.4, 0x1c1a28); // grip
      x.q(-1.4, -0.6, 1, 4.4, 0x3c3850);
      if (p.mag >= 0) {
        cell(3.4, 0 + p.mag, 0xf4c860); // an L of cells for a magazine
        cell(3.4, 3.3 + p.mag, 0xf4c860);
      }
      for (let i = 0; i < 2; i++) cell(-9.6 + i * 3.3, -4.4, 0xd8a03c);
      cell(-9.6, -1.1, 0xd8a03c);
      x.q(-3, -5.2, 17, 5, 0x1c1a28); // dark core
      x.q(-3, -5.2, 17, 0.9, 0x4a4662);
      for (let i = 0; i < 5; i++) {
        // the light walks along the cells to the mouth
        const on = i === run;
        cell(-2.6 + i * 3.3, -4.4, on ? 0xffffff : 0xf4c860);
        if (on) x.glow(-1 + i * 3.3, -2.8, 6, 0xffd86a, 0.45);
      }
      cell(4, -7.7, 0xf4c860); // sight
      x.q(14, -4.4, 4.6, 0.9, GOLD_L); // open square mouth
      x.q(14, -1.6, 4.6, 0.9, GOLD);
      x.q(-1.6 - p.handle * 3, -6.4, 2.2, 1.2, GOLD);
      x.glow(17, -2.9, 5, 0xffd86a, 0.3);
      return true;
    }
  }
  return false;
}

export function drawRelicSword(x: Xf, look: string, color: number, time: number, sheathed: boolean): boolean {
  const hi = mix(color, 0xffffff, 0.6), lo = mix(color, 0x202030, 0.45);
  switch (look) {
    case 'mace': {
      x.q(-6, -1, 19, 2, 0x4a3444); // haft
      x.q(-6, -1, 19, 0.7, 0x785468);
      for (let i = 0; i < 3; i++) x.q(-5 + i * 1.8, -1.1, 0.7, 2.2, INK);
      x.q(-7, -1.5, 1.4, 3, GOLD);
      x.q(11, -1.8, 1.6, 3.6, GOLD);
      // a head of five blocks: one in the middle, one on every side
      const b = (u: number, v: number, w: number) => {
        x.q(u, v, w, w, 0x3a3440);
        x.q(u + 0.4, v + 0.4, w - 0.8, w - 0.8, lo);
        x.q(u + 0.4, v + 0.4, w - 0.8, 1, hi);
      };
      b(12.6, -7, 4.6);
      b(12.6, 2.4, 4.6);
      b(17, -2.3, 4.6);
      b(12.4, -2.6, 5.2);
      x.q(13.9, -1.1, 2.2, 2.2, GOLD);
      return true;
    }
    case 'fang': {
      x.q(-4.4, -0.9, 4.4, 1.8, 0x2a1018);
      x.disc(-5, 0, 1.3, 0xc81e3a);
      // the guard: a pair of folded wings, plain triangles
      x.tri(-1.2, -0.6, 1.6, -0.6, -2.6, -5.4, 0x8a1c30);
      x.tri(-1.2, 0.6, 1.6, 0.6, -2.6, 5.4, 0x8a1c30);
      x.tri(0.2, -0.6, 1.6, -0.6, -0.4, -3.4, 0xff5a70);
      x.tri(0.2, 0.6, 1.6, 0.6, -0.4, 3.4, 0xff5a70);
      x.q(1.6, -0.9, 21, 1.8, lo);
      x.q(1.6, -0.9, 21, 0.7, 0xffd8de);
      // a drop runs down the groove
      const u = 2 + ((time * 16) % 19);
      x.q(u, -0.3, 2.4, 0.9, 0xff1e40);
      x.tri(22.6, -0.9, 22.6, 0.9, 26.4, 0, 0xffe8ec);
      return true;
    }
    case 'thunder': {
      x.q(-10, -1, 20, 2, 0x1c2648);
      x.q(-10, -1, 20, 0.6, 0x3c5090);
      x.q(-1.6, -1.3, 3.2, 2.6, GOLD);
      const lit = Math.sin(time * 31) > 0.5;
      for (const s of [1, -1]) {
        x.q(s > 0 ? 9 : -10.6, -2, 1.6, 4, GOLD);
        // the blade is a bolt: three offset slabs and a point
        const t = (a: number, b: number, c: number, d: number, e: number, f: number, col: number) => x.tri(s * a, b, s * c, d, s * e, f, col);
        t(10.6, -2.4, 17, -2.4, 14.6, 1.2, lo);
        t(10.6, -2.4, 14.6, 1.2, 10.6, 1.2, lo);
        t(14, -0.8, 25.5, -0.6, 15.6, 2.6, color);
        t(14, -2.4, 17.6, -2.4, 25.5, -0.6, color);
        t(11, -1.6, 16, -1.6, 24, -0.6, 0xffffff);
        if (lit) x.glow(s * 19, 0, 7, color, 0.5);
      }
      return true;
    }
    case 'lordblade': {
      x.q(-9.4, -1.7, 1.8, 3.4, GOLD);
      x.q(-8, -1.3, 8.4, 2.6, 0x34121a);
      for (let i = 0; i < 4; i++) x.q(-7.4 + i * 2, -1.3, 0.8, 2.6, 0x7a2430);
      x.q(0, -6.4, 2.8, 12.8, GOLD_D);
      x.q(0, -6.4, 2.8, 1.6, GOLD_L);
      x.q(0.4, -4.4, 2, 9.4, GOLD);
      // a stair of red blocks: wide at the guard, two cells at the end
      const cells: [number, number][] = [[3, -5], [3, 0], [8, -5], [8, 0], [13, -5], [13, 0], [18, -5], [18, 0], [23, -5]];
      const glow = Math.floor(time * 7) % 9;
      cells.forEach(([u, v], i) => {
        x.q(u, v, 5, 5, 0x5c121c);
        x.q(u, v, 4, 4, i === glow ? 0xff8a60 : 0xc8302a);
        x.q(u, v, 4, 1, 0xff7a5c);
      });
      x.q(3, 5, 20, 0.9, GOLD_L); // cutting edge follows the stair
      x.q(23, 0, 5, 0.9, GOLD_L);
      x.tri(28, -5, 28, 0.9, 31.4, 0.9, GOLD_L);
      x.glow(16, 0, 14, 0xff4a30, 0.08);
      return true;
    }
    case 'duskblade': {
      x.q(-7.4, -1.1, 7.4, 2.2, 0x241838);
      for (let i = 0; i < 3; i++) x.tri(-6.8 + i * 2.3, -1.1, -5.6 + i * 2.3, 0, -6.8 + i * 2.3, 1.1, 0xffa860);
      x.q(-8, -1.2, 0.9, 2.4, GOLD);
      x.disc(0.4, 0, 2.7, GOLD_D); // a full moon for a guard
      x.disc(0.4, 0, 1.9, 0xffd890);
      if (sheathed) {
        x.q(1.4, -1.7, 18.6, 3.4, 0x2c1c48);
        x.q(1.4, -1.7, 18.6, 1.1, 0x5c3c8c);
        x.q(6, -1.7, 1, 3.4, 0xffa860);
        x.q(12, -1.7, 1, 3.4, 0xffa860);
        x.q(19, -1.7, 1.6, 3.4, GOLD);
        return true;
      }
      // night at the hilt, sunset at the tip
      for (let i = 0; i < 7; i++) {
        const u = 2 + i * 3, cv = -(i * i) * 0.055, c = mix(0x5a3c98, 0xff8a3a, i / 6);
        x.q(u, -1.2 + cv, 3.2, 2.4, mix(c, 0x100818, 0.35));
        x.q(u, -1.2 + cv, 3.2, 1.1, c);
        x.q(u, 0.7 + cv, 3.2, 0.7, 0xfff0d0);
      }
      x.tri(23, -3.2, 23, -0.6, 26, -3.4, 0xffb060);
      x.glow(19, -1.4, 8, 0xff8a3a, 0.22);
      return true;
    }
    case 'rimespear': {
      x.q(-18, -0.9, 42, 1.8, 0x24506e);
      x.q(-18, -0.9, 42, 0.6, 0x6ab4d0);
      x.tri(-18, -1.6, -18, 1.6, -21.4, 0, 0xc8f6ff);
      for (let i = 0; i < 3; i++) x.q(-3 + i * 1.8, -1, 0.7, 2, 0xd8f8ff);
      // a crown for a head: the long middle point between two short ones
      x.q(21.6, -3.6, 2, 7.2, 0xd8f8ff);
      x.q(21.6, -3.6, 2, 1.4, 0xffffff);
      x.tri(23.4, -3.8, 23.4, -1.4, 29.4, -5.2, 0x9ae6fa);
      x.tri(23.4, 1.4, 23.4, 3.8, 29.4, 5.2, 0x5ab0d0);
      x.tri(23.4, -1.9, 23.4, 1.9, 35, 0, lo);
      x.tri(23.4, -1.9, 23.4, 0, 35, 0, 0xffffff);
      x.glow(28, 0, 9, 0x8af0ff, 0.3);
      return true;
    }
    case 'wingblade': heldWing(x, time, sheathed); return true;
    case 'heroblade': heldHero(x, time, sheathed); return true;
    case 'arcadeblade': {
      // a control panel for a guard: stick and buttons; the blade is a tube of light with a square running down it
      const CY = 0x5ae8ff, MG = 0xff5ad0, YL = 0xffe04a, on = Math.floor(time * 4) % 3;
      x.q(-6.4, -1.5, 6.4, 3, INK); // hilt: the shaft of the stick, ball at the end
      x.q(-6, -1, 6, 2, METAL);
      x.q(-6, -1, 6, 0.7, LIGHT);
      x.disc(-7.6, 0, 2.5, INK);
      x.disc(-7.6, 0, 2, 0xe02a4a);
      x.q(-8.6, -1.2, 1, 1, 0xffc0c8);
      x.q(-1, -5.8, 4.4, 11.6, INK);
      x.q(-0.6, -5.4, 3.6, 10.8, 0x3a2a78);
      x.q(-0.6, -5.4, 3.6, 1.2, 0x7a5ae0);
      [CY, YL, MG].forEach((c, i) => x.q(0.2, -3.7 + i * 2.8, 2, 2, i === on ? 0xffffff : c));
      x.q(3.4, -2.6, 20, 5.2, 0x140c28); // casing
      x.q(3.4, -2.2, 19.6, 1.4, 0x2a8ac0);
      x.q(3.4, 0.8, 19.6, 1.4, 0xa02a8a);
      x.q(3.4, -1.2, 20.4, 2.4, 0xe8fbff); // the light
      x.q(3.4, -1.2, 20.4, 0.8, CY);
      x.q(3.4, 0.5, 20.4, 0.7, MG);
      const u = 4 + ((time * 22) % 19);
      x.q(u, -1.6, 2.6, 3.2, 0xffffff);
      x.q(23.4, -2.6, 1.4, 5.2, YL); // squared tip in two steps
      x.q(24.8, -1.6, 1.4, 3.2, YL);
      x.q(26.2, -0.7, 1, 1.4, 0xffffff);
      if (!sheathed) {
        x.glow(13, 0, 12, CY, 0.18);
        x.glow(24, 0, 6, YL, 0.2);
      }
      return true;
    }
    case 'carolblade': {
      const RED = 0xd8283c, WHITE = 0xfff8f4;
      x.q(-5.8, -1.3, 5.8, 2.6, 0x123a20);
      for (let i = 0; i < 3; i++) x.q(-5.2 + i * 1.8, -1.3, 0.8, 2.6, 0x2f9a50);
      x.q(-7.4, -1.7, 2, 3.4, GOLD); // a bell at the end of the hilt
      x.q(-8.4, -2.3, 1.2, 4.6, GOLD_L);
      x.q(-9.3, -0.7, 1, 1.4, GOLD_D);
      x.tri(-0.8, 0, 1.8, 0, 0.2, -6, 0x1c6a38); // two holly leaves for a guard
      x.tri(-0.8, 0, 1.8, 0, 0.2, 6, 0x1c6a38);
      x.tri(0, 0, 1.8, 0, 0.6, -4.8, 0x4ac06a);
      x.tri(0, 0, 1.8, 0, 0.6, 4.8, 0x2f9a50);
      x.disc(0.6, 0, 1.5, RED);
      x.q(1.8, -2.1, 21.4, 4.2, 0x6a1220);
      // the stripes slant, and creep toward the point
      const W = 3.4, o = (time * 3) % (W * 2);
      for (let i = -1; i < 7; i++) {
        const u = 2.2 + i * W + (o % W), on = (i + (o >= W ? 1 : 0)) & 1, a = Math.max(2.2, u), b = Math.min(22.8, u + W);
        if (b > a) x.q(a, -1.6, b - a, 1.6, on ? RED : WHITE);
        const a2 = Math.max(2.2, u - 1), b2 = Math.min(22.8, u + W - 1);
        if (b2 > a2) x.q(a2, 0, b2 - a2, 1.6, on ? 0xb01c30 : 0xe8d0cc);
      }
      x.q(2.2, -1.6, 20.6, 0.6, 0xffffff);
      x.tri(22.8, -2.1, 22.8, 2.1, 27.4, 0, WHITE);
      if (!sheathed) x.glow(14, 0, 9, 0xffb090, 0.12);
      return true;
    }
    case 'originblade': {
      x.q(-5.6, -1.3, 5.6, 2.6, 0x1c1a28);
      x.q(-6.6, -1.5, 1.4, 3, GOLD);
      x.q(-0.6, -4.8, 2.6, 9.6, GOLD_D);
      x.q(-0.2, -4.4, 1.8, 8.8, GOLD);
      x.q(-0.2, -4.4, 1.8, 1.4, GOLD_L);
      // ten cells, two wide; a full row of them flashes from guard to point and starts over
      const f = (time * 1.1) % 1.4;
      for (let i = 0; i < 6; i++) {
        const on = f > i * 0.12 && f < 0.9, flash = f >= 0.72 && f < 0.9;
        x.q(2.4 + i * 3.4, -1.9, 3.4, 3.8, GOLD_D);
        x.q(2.4 + i * 3.4, -1.9, 2.4, 3.8, flash ? 0xffffff : on ? 0xffd060 : 0xc08a34);
        x.q(2.4 + i * 3.4, -1.9, 2.4, 1, GOLD_L);
        if (on) x.glow(4 + i * 3.4, 0, 5, 0xffc040, flash ? 0.3 : 0.06);
      }
      x.tri(22.8, -1.9, 22.8, 1.9, 26.6, 0, GOLD_L);
      return true;
    }
  }
  return false;
}

