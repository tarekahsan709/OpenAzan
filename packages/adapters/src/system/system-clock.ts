import type { Clock } from '@openazan/core';

export const systemClock: Clock = {
  now: () => new Date(),
  sleepUntil: (instant) =>
    new Promise((resolve) => {
      setTimeout(resolve, Math.max(0, instant.getTime() - Date.now()));
    }),
};
