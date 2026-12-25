const MAX_PER_MINUTE = 60;

const counts = new Map<string, number>();
let currentMinute = 0;

/** Counts one more request from `who`, and says whether they are still within the limit. */
export function mayDoMore(who: string): boolean {
  const minute = Math.floor(Date.now() / 60_000);
  if (minute !== currentMinute) {
    currentMinute = minute;
    counts.clear();
  }
  const count = (counts.get(who) ?? 0) + 1;
  counts.set(who, count);
  return count <= MAX_PER_MINUTE;
}
