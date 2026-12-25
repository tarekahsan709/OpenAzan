import type { Service } from '@openazan/composition';

const MINUTE_MS = 60_000;

export interface Clock {
  readonly stop: () => void;
}

/** Runs what has to happen by itself: planning ahead, and sending what is due. */
export function startClock(service: Service): Clock {
  const { logger } = service.ports;
  const plan = oneAtATime(() => runPlanner(service));
  const send = () => runSender(service);

  const tick = () => {
    for (const job of [plan, send]) {
      job().catch((error: unknown) => {
        logger.error('A job failed', error);
      });
    }
  };
  tick();
  const timer = setInterval(tick, MINUTE_MS);
  return {
    stop: () => {
      clearInterval(timer);
    },
  };
}

/** Keeps the coming days planned, and removes what is long past. */
async function runPlanner({ planAzans, tidyUp }: Service): Promise<void> {
  await planAzans.renew();
  await tidyUp.run();
}

/** Trips and clears the sensors. Each run overlaps the next a little, so nothing is missed. */
function runSender({ runDueAzans }: Service): Promise<void> {
  return runDueAzans.run();
}

/** Skips a run while the one before is still busy, as when a new timing affects everyone. */
function oneAtATime(job: () => Promise<void>): () => Promise<void> {
  let isBusy = false;
  return async () => {
    if (isBusy) return;
    isBusy = true;
    await job().finally(() => {
      isBusy = false;
    });
  };
}
