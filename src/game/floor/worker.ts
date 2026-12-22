// Bakes squares of floor off the main thread.
import { bakers } from './bakers';

onmessage = (e: MessageEvent<[number, number, number]>) => {
  const [world, cx, cy] = e.data, chunk = bakers[world](cx, cy);
  (postMessage as (m: unknown, t: Transferable[]) => void)({ world, cx, cy, chunk }, [chunk.px.buffer, chunk.vein.buffer, chunk.phase.buffer]);
};
