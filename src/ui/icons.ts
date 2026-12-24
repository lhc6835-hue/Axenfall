// The interface's own pixel art: one bitmap per icon, used as a CSS mask in the menus and drawn
// block by block on the HUD.

const ART: Record<string, string> = {
  shop: '...###.../..#...#../.#######./#########/##.###.##/#########/#########/.#######.',
  sword: '.......##/......###/.....###./.#..###../.#####.../..###..../.####..../##..#..../##.......',
  gun: '#########/#########/.####..../.##.#..../.###...../.##......',
  job: '....#..../...###.../...###.../..#####../..#####../.#######./........./#########',
  chars: '######.../#....#.../#.##.####/#.##.#..#/#....#..#/######..#/..#.....#/..#.....#/..#######',
  skin: '########/#......#/#.##...#/#.#....#/#......#/#......#/#......#/########',
  rank: '.#######./#.#####.#/#.#####.#/.#######./...###.../....#..../....#..../..#####..',
  help: '.#####./##...##/##...##/....##./...##../...##../......./...##../...##..',
  opt: '...###.../.#.###.#./.#######./###...###/###...###/###...###/.#######./.#.###.#./...###...',
  coop: '#####..../#####..../#####..../#########/....#####/....#####/....#####',
  go: '##...../####.../######./#######/######./####.../##.....',
  left: '...#.../..##.../.######/#######/.######/..##.../...#...',
  right: '...#.../...##../######./#######/######./...##../...#...',
  up: '....#..../...###.../..#####../.###.###./###...###/....#..../...###.../..#####../.###.###./###...###',
  close: '##...##/###.###/.#####./..###../.#####./###.###/##...##',
  lock: '..###../.#...#./.#...#./#######/###.###/###.###/#######',
  check: '.......#/......##/#....##./##..##../.####.../..##....',
  sound: '...#..#./..##...#/####.#.#/####.#.#/####.#.#/..##...#/...#..#.',
  music: '..#####/..#####/..#...#/..#...#/###.###/###.###',
  full: '###.###/#.....#/#.....#/......./#.....#/#.....#/###.###',
  user: '..###../..###../..###../......./.#####./#######/#######',
  heart: '.##.##./#######/#######/.#####./..###../...#...',
  pause: '##.##/##.##/##.##/##.##/##.##/##.##',
  candy: '..####./.##..##/.##..##/.....##/....##./...##../..##.../.##....',
  tree: '....#..../...###.../..#####../...###.../..#####../.#######./..#####../.#######./#########/....#..../....#....',
  present: '.##...##./..##.##../#########/####.####/#########/.###.###./.###.###./.###.###./.#######.',
  copy: '#####../#...#../#.#####/#.#...#/###...#/..#...#/..#####',
};
const COIN = '.ooooo./oyyyyso/oywysso/oywysso/oywysso/oysssso/.ooooo.';
const COIN_C: Record<string, string> = { o: '#8a5a10', y: '#ffd23a', s: '#e09a1c', w: '#fff6c0' };

export type Icon = keyof typeof ART;
const rows = (s: string) => s.split('/');
const BITS: Record<string, string[]> = Object.fromEntries(Object.entries(ART).map(([k, v]) => [k, rows(v)]));

/** a bitmap as an svg of whole squares, so it stays sharp at any zoom */
function svg(r: string[], colour: (c: string) => string | undefined) {
  let out = '';
  r.forEach((row, y) => {
    for (let x = 0; x < row.length; ) {
      const f = colour(row[x]);
      let n = 1;
      while (x + n < row.length && row[x + n] === row[x]) n++;
      if (f) out += `<path fill="${f}" d="M${x} ${y}h${n}v1h-${n}z"/>`;
      x += n;
    }
  });
  return `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r[0].length} ${r.length}" shape-rendering="crispEdges">${out}</svg>`)}')`;
}

/** the sheet every `.ic` class comes from; called once at start-up */
export function installIcons() {
  const css = Object.entries(BITS).map(([k, r]) => {
    const m = svg(r, (c) => (c === '#' ? '#000' : undefined));
    return `.ic-${k}{width:calc(${r[0].length} * var(--ip));height:calc(${r.length} * var(--ip));-webkit-mask-image:${m};mask-image:${m}}`;
  });
  css.push(`.coin{background-image:${svg(rows(COIN), (c) => COIN_C[c])}}`);
  const s = document.createElement('style');
  s.textContent = css.join('\n');
  document.head.appendChild(s);
}

export const ic = (name: string) => `<i class="ic ic-${name}" aria-hidden="true"></i>`;

/** the same bitmaps on the HUD, one block per HUD pixel */
export function drawIcon(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, colour: string) {
  ctx.fillStyle = colour;
  BITS[name].forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') ctx.fillRect(x + i, y + j, 1, 1);
  });
}
const COIN_R = rows('.ooo./oywso/oywso/oysso/.ooo.');
export function drawCoin(ctx: CanvasRenderingContext2D, x: number, y: number) {
  COIN_R.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '.') continue;
      ctx.fillStyle = COIN_C[row[i]];
      ctx.fillRect(x + i, y + j, 1, 1);
    }
  });
}
