import { vi } from 'vitest';
import type { Household } from './household.ts';

/**
 * Starts the sender every minute, as the scheduler does, whether or not the last run has
 * finished. Returns the errors of the runs that failed.
 */
export async function runEveryMinute(house: Household, from: Date, minutes: number) {
  vi.setSystemTime(from);
  const failures: unknown[] = [];
  for (let minute = 0; minute < minutes; minute += 1) {
    house.runDueAzans.run().catch((error: unknown) => failures.push(error));
    await vi.advanceTimersByTimeAsync(60_000);
  }
  await vi.advanceTimersByTimeAsync(120_000);
  return failures;
}
