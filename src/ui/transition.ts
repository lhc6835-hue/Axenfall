// Slash wipe: two dark halves split along a diagonal cut slide in from opposite
// sides, meet on the cut line, the scene changes underneath, and they slide on
// out the far side. Quiet on purpose: no white flash, just a thin seam of light.
//
// The halves are moved by hand, frame by frame, and are taken out of the page once they are through. They used to be
// kept and moved with element.animate(): when those animations were cleared at the end, Samsung's browser now and then
// put the halves back where they had been closed, and the screen stayed black. What isn't there can't cover anything.
import { sfx } from '../engine/audio';

/** the halves on the screen right now; a new pair is made for every wipe */
let door: Door | null = null;
let busy = false;

/** the cut runs up the screen in steps, like everything else drawn here (points in percent) */
const STAIR: [number, number][] = [];
for (let i = 0, n = 24; i < n; i++) {
  const y = +(64 - (28 * i) / (n - 1)).toFixed(2);
  STAIR.push([+((100 * i) / n).toFixed(2), y], [+((100 * (i + 1)) / n).toFixed(2), y]);
}

interface Door {
  el: HTMLElement;
  /** -1 not in yet, 0 shut, 1 through */
  at(x: number): void;
  seam(o: number): void;
}

function hang(at: number): Door {
  unhang();
  const el = document.createElement('div');
  el.id = 'wipe';
  el.innerHTML = `
    <div class="wp a"></div><div class="wp b"></div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline points="${STAIR.map(([x, y]) => `${x},${y}`).join(' ')}" vector-effect="non-scaling-stroke" />
    </svg>`;
  const edge = STAIR.map(([x, y]) => `${x}% ${y}%`);
  const a = el.querySelector<HTMLElement>('.wp.a')!, b = el.querySelector<HTMLElement>('.wp.b')!, line = el.querySelector('svg')!;
  a.style.clipPath = `polygon(0 0, 100% 0, ${[...edge].reverse().join(', ')})`;
  b.style.clipPath = `polygon(${edge.join(', ')}, 100% 100%, 0 100%)`;
  const d: Door = {
    el,
    at(x) {
      a.style.transform = `translateX(${(x * 102).toFixed(2)}%)`;
      b.style.transform = `translateX(${(-x * 102).toFixed(2)}%)`;
    },
    seam(o) {
      line.style.opacity = o.toFixed(2);
    },
  };
  d.at(at);
  document.body.appendChild(el);
  door = d;
  return d;
}

/** nothing of a wipe is left in the page, whatever state it was in */
function unhang() {
  door = null;
  document.querySelectorAll('#wipe').forEach((e) => e.remove());
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number) => new Promise<void>((res) => setTimeout(res, ms));

/** the y of a CSS cubic-bezier(x1, 0, x2, 1) */
const bezier = (x1: number, x2: number) => (t: number) => {
  let lo = 0, hi = 1, u = t;
  for (let i = 0; i < 14; i++) {
    const x = 3 * u * (1 - u) * (1 - u) * x1 + 3 * u * u * (1 - u) * x2 + u * u * u;
    if (x < t) lo = u;
    else hi = u;
    u = (lo + hi) / 2;
  }
  return u * u * (3 - 2 * u);
};
const SHUT = bezier(0.7, 0.3), OPEN = bezier(0.6, 0.2);

/** run `draw` from 0 to 1. It always ends: when frames stop coming (page hidden, fullscreen switching), a clock ends it */
function tween(ms: number, draw: (k: number) => void) {
  return new Promise<void>((res) => {
    let t0 = 0, done = false;
    const end = () => {
      if (done) return;
      done = true;
      clearTimeout(stop);
      draw(1);
      res();
    };
    const stop = setTimeout(end, ms + 250);
    const f = (now: number) => {
      if (done) return;
      t0 ||= now;
      const k = (now - t0) / ms;
      if (k >= 1) return end();
      draw(Math.max(0, k));
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
}

// last line of defence: a wipe never covers the screen for more than a moment
let coveredSince = 0;
setInterval(() => {
  if (!document.getElementById('wipe')) {
    coveredSince = 0;
    return;
  }
  if (!coveredSince) coveredSince = performance.now();
  else if (performance.now() - coveredSince > 2500) {
    unhang();
    busy = false;
    coveredSince = 0;
  }
}, 250);

/** cover the screen, run `mid` while hidden, then reveal. Calls during a wipe run immediately. */
export async function slash(mid: () => void, opts: { sound?: boolean } = {}) {
  if (busy) {
    mid();
    return;
  }
  busy = true;
  let ran = false;
  const change = () => {
    if (ran) return;
    ran = true;
    try {
      mid();
    } catch (e) {
      console.error(e);
    }
  };
  let mine: Door | null = null;
  try {
    const d = (mine = hang(-1)), fast = reduced();
    if (opts.sound !== false) sfx.cue('door_shut');
    await tween(fast ? 1 : 260, (k) => d.at(SHUT(k) - 1));
    change();
    // the seam glints once while the halves are closed
    void tween(fast ? 1 : 420, (k) => d.seam(k < 0.3 ? (k / 0.3) * 0.55 : ((1 - k) / 0.7) * 0.55));
    await wait(fast ? 0 : 110);
    if (opts.sound !== false) sfx.cue('door_open');
    // keep sliding the same way: the cut halves part along the blade
    await tween(fast ? 1 : 300, (k) => d.at(OPEN(k)));
  } catch (e) {
    console.error(e);
  } finally {
    change();
    // whatever happened, the screen is uncovered and takes input again
    if (!mine || door === mine) {
      unhang();
      busy = false;
    }
  }
}

/** the first frame: start covered and open up */
export async function openFromBlack() {
  try {
    const d = hang(0);
    await wait(reduced() ? 0 : 180);
    await tween(reduced() ? 1 : 420, (k) => d.at(OPEN(k)));
    if (door === d) unhang();
  } catch {
    unhang();
  }
}

export const wiping = () => busy;
