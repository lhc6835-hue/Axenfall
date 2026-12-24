import type { Chunk } from './common';
import { bakeForge } from './forge';
import { bakeIce } from './ice';
import { bakeStone } from './stone';
import { bakeThrone } from './throne';
import { bakeYule } from './yule';

/** by world id */
export const bakers: Record<number, (cx: number, cy: number) => Chunk> = { 1: bakeStone, 2: bakeForge, 3: bakeIce, 4: bakeThrone, 5: bakeYule };
