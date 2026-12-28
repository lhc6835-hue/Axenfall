/** the heart under the reactor: a strong beat and a weaker one after it, then a rest. 1 at its hardest */
export const BEAT = 1.08;
export function thump(t: number) {
  const f = ((t % BEAT) + BEAT) % BEAT;
  return Math.min(1, Math.exp(-f * 8) + (f > 0.27 ? 0.72 * Math.exp(-(f - 0.27) * 8) : 0));
}
