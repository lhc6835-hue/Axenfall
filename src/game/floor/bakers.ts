import { EVENT_ON } from '../event';
import { S, type Chunk } from './common';
import { dress } from './festive';
import { bakeForge } from './forge';
import { bakeIce } from './ice';
import { bakeStone } from './stone';
import { bakeThrone } from './throne';
import { bakeYule } from './yule';

const plain: Record<number, (cx: number, cy: number) => Chunk> = { 1: bakeStone, 2: bakeForge, 3: bakeIce, 4: bakeThrone, 5: bakeYule };
/** by world id; for as long as the event is on, every world wears something for it */
export const bakers: typeof plain = { ...plain };
if (EVENT_ON) for (const id in dress) bakers[id] = (cx, cy) => dress[id](plain[id](cx, cy), cx * S, cy * S);
