import type { Chunk } from './common';
import { festive } from './festive';
import { bakeForge } from './forge';
import { bakeIce } from './ice';
import { bakeStone } from './stone';
import { bakeThrone } from './throne';
import { bakeYule } from './yule';

/** a world's id plus this is the same world at Christmas */
export const YULE = 8;
export const bakers: Record<number, (cx: number, cy: number) => Chunk> = { 1: bakeStone, 2: bakeForge, 3: bakeIce, 4: bakeThrone, 5: bakeYule };
for (const id in festive) bakers[+id + YULE] = festive[id];
