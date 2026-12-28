import type { Chunk } from './common';
import { festive, rest } from './festive';
import { bakeFactory } from './factory';
import { bakeForge } from './forge';
import { bakeFort } from './fort';
import { bakeChoir } from './choir';
import { bakeGallery, bakeLibrary, bakeThroneRoom } from './castle';
import { bakeDuel } from './duel';
import { bakeGarden } from './garden';
import { bakeHeaven } from './heaven';
import { bakeIce } from './ice';
import { bakeMaze } from './maze';
import { bakeMeadow } from './meadow';
import { bakePalace } from './palace';
import { bakeOvertime } from './overtime';
import { bakeRuins } from './ruins';
import { bakeStone } from './stone';
import { bakeSubway } from './subway';
import { bakeQuarantine } from './quarantine';
import { bakeReactor } from './reactor';
import { bakeThrone } from './throne';
import { bakeWoods } from './woods';
import { bakeYule } from './yule';

/** a world's id plus this is the same world at Christmas */
export const YULE = 8;
export const bakers: Record<number, (cx: number, cy: number) => Chunk> = { 1: bakeStone, 2: bakeForge, 3: bakeIce, 4: bakeThrone, 5: rest(bakeYule, 40, 1.3, [0.9, 0.98, 1.25]), 6: bakeFactory, 7: bakeMaze, 8: bakePalace, 13: bakeOvertime, 14: bakeHeaven, 15: bakeGarden, 16: bakeChoir, 18: bakeMeadow, 19: bakeWoods, 20: bakeFort, 21: bakeGallery, 22: bakeLibrary, 23: bakeThroneRoom, 17: bakeDuel, 24: bakeRuins, 25: bakeSubway, 26: bakeQuarantine, 27: bakeReactor };
for (const id in festive) bakers[+id + YULE] = festive[id];
