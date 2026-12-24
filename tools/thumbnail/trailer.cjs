// Films the shots of the thumbnail from the dev build, frame by frame.
//   node tools/thumbnail/trailer.cjs OUT [dry] shot[:from:to] ...
const { chromium } = require('playwright');
const fs = require('fs');
const [OUT, ...rest] = process.argv.slice(2);
const DRY = rest[0] === 'dry';
const WANT = (DRY ? rest.slice(1) : rest).map((s) => s.split(':'));

/** 20 frames a second, three steps of the game to a frame */
const HERO = { skin: 'k_neon', gun: 'g_dusk', sword: 's_dusk' };
const SHOTS = {
  parry: { world: 1, job: 'j_merc.2', n: 40, seed: 1 },
  cuts: { world: 2, job: 'j_ninja.1', n: 40, seed: 1 },
  briar: { world: 3, job: 'j_hunter.2', n: 40 },
  fire: { world: 1, job: 'j_berserker.1', n: 56 },
  axe: { world: 2, job: 'j_berserker.2', n: 40 },
  hole: { world: 4, job: 'j_star.0', n: 90 },
  boss: { world: 4, job: 'j_dragoon.0', n: 112, seed: 1, gun: 'g_origin', sword: 's_origin' },
};

async function film(b, name, from, to) {
  const s = { ...HERO, ...SHOTS[name] }, [job, way] = s.job.split('.');
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  p.on('pageerror', (e) => console.log(name, 'PAGEERROR', e.message));
  await p.addInitScript(([s, job, way]) => {
    let a = 20261224;
    window.__seedRandom = (v) => { a = v >>> 0; };
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    sessionStorage.setItem('parrycube_guest', '1');
    localStorage.setItem('parrycube_save_v1', JSON.stringify({
      fullscreen: false, sound: false, music: false, tutorial: true, runs: 3, cleared: 4, world: s.world, jobs: [job], mastery: { [job]: 5400 }, adv: +way ? { [job]: { own: 3, on: +way } } : {},
      skins: [s.skin], eq: { gun: s.gun, sword: s.sword, skin: s.skin, job }, guns: { [s.gun]: 5 }, swords: { [s.sword]: 5 },
    }));
  }, [s, job, way]);
  await p.goto('http://localhost:5173/', { waitUntil: 'load' });
  await p.waitForTimeout(1500);
  // the clock is ours from the first moment of the fight, so a take can be filmed again exactly
  await p.click('[data-a=go]');
  await p.waitForFunction(() => window.__run && !window.__run.demo && (window.__manual = window.__cine = true));
  await p.waitForTimeout(2500); // the floor is baked off to the side
  await p.evaluate(([name, seed]) => {
    window.__seedRandom(seed);
    const r = window.__run, P = r.player;
    r.clock = 50; P.x = P.y = P.vx = P.vy = r.camX = r.camY = 0;
    r.enemies.length = r.shots.length = r.drops.length = r.fx.parts.length = 0;
    r.spawnAcc = -1e9; r.eliteT = 1e9; r.swarms = []; r.xpNeed = 1e9; r.time = 200; r.bossDone = r.bossDone.map(() => true);
    r.hurtPlayer = () => {};
    const mk = (type, x, y, o = {}) => { const e = r.spawn(type, false, x, y); e.spawnT = 0; e.homeX = x; e.homeY = y; e.cd = 9; Object.assign(e, o); if (o.hp) e.max = o.hp; return e; };
    /** a crowd in a ring, thicker on the side `a` */
    const crowd = (types, n, d0, d1, hp, a = null, spread = 6.3) => { for (let i = 0; i < n; i++) { const w = a === null ? (i / n) * 6.283 + Math.random() * 0.4 : a + (Math.random() - 0.5) * spread, d = d0 + Math.random() * (d1 - d0); mk(types[i % types.length], Math.cos(w) * d, Math.sin(w) * d * 0.72, { hp }); } };
    const S = P.sword, once = new Set(), press = (k, a) => { if (!once.has(k) && S.attack(a)) once.add(k); };
    /** every blow is met on the edge, every shot sent home */
    const guard = (reach = 80) => {
      for (const e of r.enemies) if (!e.dead && e.state === 'strike' && Math.hypot(e.x - P.x, e.y - P.y) - e.r < reach) press('b' + e.id + Math.round(e.cd * 100), Math.atan2(e.y - P.y, e.x - P.x));
      for (const s of r.shots) if (!s.friendly && Math.hypot(s.x - P.x, s.y - P.y) < 24) press('s' + Math.round(s.px) + '.' + Math.round(s.py), Math.atan2(s.y - P.y, s.x - P.x));
    };
    const cast = (f, at, i, a = 0) => { if (f === at) { P.job.cds = [0, 0]; P.job.cast(i, a); } };
    const quiet = () => { P.gun.ammo = 0; P.gun.rt = 9; };
    const C = {
      parry: { set() { mk('lancer', 50, 6, { cd: 0.35, hp: 400 }); mk('archer', 118, -44, { cd: 0.9, still: true, hp: 30 }); mk('archer', 104, 58, { cd: 1.15, still: true, hp: 30 }); crowd(['grunt', 'runner', 'grunt', 'splitter'], 9, 90, 140, 26, Math.PI, 2.2); }, tick() { guard(); } },
      cuts: { set() { crowd(['grunt', 'dasher', 'grunt', 'shield'], 20, 45, 118, 60, 0.1, 1.5); crowd(['grunt'], 4, 60, 100, 60, 3.1, 1); }, tick(f) { quiet(); cast(f, 3, 1, 0.1); } },
      briar: { set() { crowd(['grunt', 'runner', 'brute', 'grunt'], 26, 50, 135, 70); }, tick(f) { quiet(); cast(f, 3, 1); } },
      fire: { set() { crowd(['grunt', 'runner', 'grunt', 'brute'], 26, 40, 125, 90); }, tick(f) { quiet(); cast(f, 2, 0); } },
      axe: { set() { crowd(['grunt', 'runner', 'grunt', 'brute'], 24, 40, 105, 60); }, tick(f) { quiet(); cast(f, 2, 0); } },
      hole: { set() { crowd(['grunt', 'runner', 'grunt', 'brute', 'lancer'], 28, 60, 150, 400, 0, 3); }, tick(f) { quiet(); cast(f, 2, 0, 0); } },
      boss: {
        set() {
          r.bossDone = [true, true, true, false]; r.finale.mood.act = 3; r.time = 480;
          const go = (s) => { for (let i = 0; i < s * 60; i++) { P.hp = 100; P.inv = 1; window.__step(1 / 60); } }, cut = (k) => { const e = r.boss; e.hp = Math.max(e.least(), e.max * k); };
          go(8.4); cut(0.67); go(4); cut(0.34); go(4.4);
          r.fx.parts.length = 0; const B = r.boss; P.x = B.x - 62; P.y = B.y + 34;
        },
        tick(f) { const B = r.boss; if (!B) return; if (f === 6) S.attack(Math.atan2(B.y - P.y, B.x - P.x)); if (f === 8) { const a = Math.atan2(P.y - B.y, P.x - B.x); S.perfect = () => true; r.parry(B, B.x + Math.cos(a) * B.r, B.y + Math.sin(a) * B.r); delete S.perfect; } cast(f, 92, 0, Math.atan2(B.y - P.y, B.x - P.x)); P.job.aim = 0; const a = Math.atan2(P.y - B.y, P.x - B.x) + 0.02, d = B.r + 44; P.x += (B.x + Math.cos(a) * d - P.x) * 0.12; P.y += (B.y + Math.sin(a) * d * 0.8 - P.y) * 0.12; P.hp = 100; },
      },
    }[name];
    C.set();
    window.__tick = C.tick;
    for (let i = 0; i < 2; i++) window.__step(1 / 60);
  }, [name, +(process.env.SEED ?? s.seed ?? 4242)]);
  const a = +(from ?? 0), z = +(to ?? s.n), dir = `${OUT}/${name}${process.env.SEED ? '_' + process.env.SEED : ''}`;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (let f = 0; f < z; f++) {
    await p.evaluate((f) => { const r = window.__run; for (let q = 0; q < 3; q++) { r.pending = 0; r.choosing = false; if (!q) window.__tick(f); window.__step(1 / 60); } r.fx.pops = r.fx.pops.filter((v) => /PERFECT/.test(v.text)); }, f);
    if (f >= a && (!DRY || f % 4 === 0)) await p.screenshot(DRY ? { type: 'jpeg', quality: 85, path: `${dir}/${String(f).padStart(3, '0')}.jpg` } : { path: `${dir}/${String(f).padStart(3, '0')}.png` });
  }
  console.log(name, await p.evaluate(() => JSON.stringify({ perfects: window.__run.perfects, parries: window.__run.parries, kills: window.__run.kills })));
  await p.close();
}
/** the title's entrance on nothing at all, at the picture's own 320x180 */
async function logo(b, n) {
  const p = await b.newPage();
  await p.goto('http://localhost:5173/', { waitUntil: 'load' });
  fs.rmSync(`${OUT}/logo`, { recursive: true, force: true });
  fs.mkdirSync(`${OUT}/logo`, { recursive: true });
  const all = await p.evaluate(async (n) => {
    const { paintLogo, logoSize } = await import('/src/ui/logo.ts'), cv = document.createElement('canvas'), out = [];
    cv.width = 320; cv.height = 180;
    const { w } = logoSize(6);
    for (let f = 0; f < n; f++) { paintLogo(cv.getContext('2d'), 6, f / 20, Math.round((320 - w) / 2), 44); out.push(cv.toDataURL()); }
    return out;
  }, n);
  all.forEach((u, f) => fs.writeFileSync(`${OUT}/logo/${String(f).padStart(3, '0')}.png`, Buffer.from(u.split(',')[1], 'base64')));
  await p.close();
}
(async () => {
  const b = await chromium.launch();
  for (const [n, a, z] of WANT) await (n === 'logo' ? logo(b, +z) : film(b, n, a, z));
  await b.close();
  process.exit(0);
})();
