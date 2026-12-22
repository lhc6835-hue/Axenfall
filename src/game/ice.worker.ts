// Bakes squares of the frost spire's floor off the main thread.
import { bake } from './iceBake';

onmessage = (e: MessageEvent<[number, number]>) => {
  const [cx, cy] = e.data, chunk = bake(cx, cy);
  (postMessage as (m: unknown, t: Transferable[]) => void)({ cx, cy, chunk }, [chunk.px.buffer, chunk.vein.buffer, chunk.phase.buffer]);
};
