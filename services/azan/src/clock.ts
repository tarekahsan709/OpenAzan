import type { Service } from '@openazan/composition';
import type { Logger } from '@openazan/core';

const MINUTE_MS = 60_000;

type Job = () => Promise<void>;

export interface Clock {
  readonly stop: () => void;
}

/** Runs what has to happen by itself: planning ahead, and sending what is due. */
export function startClock(service: Service): Clock {
  const { logger } = service.ports;
  const plan = oneAtATime(() => runPlanner(service));
  // Each run looks a little further than a minute ahead, so nothing falls between two runs.
  const send = () => service.runDueAzans.run();

  const timers = [repeat(plan, 10 * MINUTE_MS, logger), repeat(send, MINUTE_MS, logger)];
  return {
    stop: () => {
      timers.forEach(clearInterval);
    },
  };
}

/** Keeps the coming days planned, and removes what is long past. */
async function runPlanner({ planAzans, tidyUp }: Service): Promise<void> {
  await planAzans.renew();
  await tidyUp.run();
}

/** Skips a run while the one before is still busy, as when a new timing affects everyone. */
function oneAtATime(job: Job): Job {
  let isBusy = false;
  return async () => {
    if (isBusy) return;
    isBusy = true;
    await job().finally(() => {
      isBusy = false;
    });
  };
}

/** Runs a job now and from then on, whether or not it succeeds. */
function repeat(job: Job, everyMs: number, logger: Logger): NodeJS.Timeout {
  const run = () => {
    job().catch((error: unknown) => {
      logger.error('A job failed', error);
    });
  };
  run();
  return setInterval(run, everyMs);
}
