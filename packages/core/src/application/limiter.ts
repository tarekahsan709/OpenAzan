/** Runs a piece of work as soon as there is room for it. */
export type Limiter = <Result>(work: () => Promise<Result>) => Promise<Result>;

export const unlimited: Limiter = (work) => work();

/** Lets at most `size` pieces of work run at the same time. The others queue in order. */
export function createLimiter(size: number): Limiter {
  let running = 0;
  const queue: (() => void)[] = [];

  return async (work) => {
    if (running < size) running += 1;
    else await new Promise<void>((startNow) => queue.push(startNow));
    try {
      return await work();
    } finally {
      // Hands its place to the next in the queue, or gives it up if nobody is waiting.
      const startNext = queue.shift();
      if (startNext) startNext();
      else running -= 1;
    }
  };
}
