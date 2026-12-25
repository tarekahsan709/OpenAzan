import { runPlanner, runSender } from '@openazan/azan-service/handlers';
import type { Service } from '@openazan/composition';

const MINUTE_MS = 60_000;

/** Does what the schedules on AWS do, except that the planner runs every minute too. */
export function startClock(service: Service) {
  const tick = () => {
    for (const job of [runPlanner, runSender]) {
      job(service).catch((error: unknown) => {
        console.error(`${job.name} failed`, error);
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
