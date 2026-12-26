import type { ServerProps } from 'payload';
import { website } from '@/server/website.ts';
import { hasSecondFactor } from '../access.ts';
import { ListenerCounts } from './listener-counts.tsx';
import { PrayerTable } from './prayer-table.tsx';
import { ProblemList } from './problem-list.tsx';

const DAYS = 7;

/** The first thing an admin sees: whether azans are playing, and what to do if they aren't. */
export async function ServiceHealth({ user }: ServerProps) {
  if (!hasSecondFactor(user)) return null;
  const { checkHealth } = website;
  const [{ problems, senderLastRan }, summary] = await Promise.all([
    checkHealth.run(),
    checkHealth.summary(DAYS),
  ]);

  return (
    <section className="service-health">
      {problems.length === 0 ? (
        <p className="service-health__ok">
          Azans are being sent. The sender last ran{' '}
          {senderLastRan && secondsAgo(senderLastRan)} seconds ago.
        </p>
      ) : (
        <ProblemList problems={problems} />
      )}
      <ListenerCounts summary={summary} />
      <h2>The last {DAYS} days</h2>
      <PrayerTable prayers={summary.prayers} />
    </section>
  );
}

function secondsAgo(instant: Date): number {
  return Math.max(0, Math.round((Date.now() - instant.getTime()) / 1000));
}
