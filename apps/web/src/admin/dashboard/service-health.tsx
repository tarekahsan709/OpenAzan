import type { ServerProps } from 'payload';
import type { ServiceProblem } from '@openazan/core';
import { website } from '@/server/website.ts';
import { hasSecondFactor } from '../access.ts';

const DAYS = 7;

const PROBLEMS: Readonly<Record<ServiceProblem, { title: string; advice: string }>> = {
  'sender-stopped': {
    title: 'Azans aren’t being sent',
    advice: 'The sender hasn’t run for five minutes. Check the Sender function on AWS.',
  },
  'planner-stopped': {
    title: 'New azans aren’t being planned',
    advice:
      'The planner hasn’t run for an hour. Azans already planned still play, for two days at most. Check the Planner function on AWS.',
  },
  'no-timing': {
    title: 'No prayer times yet',
    advice: 'Open Timing, choose a calculation method and save.',
  },
  'no-recording': {
    title: 'No azan to play yet',
    advice: 'Upload a recording under Recordings, then choose it under Azan.',
  },
  'nothing-plays': {
    title: 'Azans go out, but nobody hears them',
    advice:
      'No speaker has played anything for a day. Check that the skill still works, and that the recording can be reached.',
  },
};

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
        <ul className="service-health__problems">
          {problems.map((problem) => (
            <li key={problem}>
              <strong>{PROBLEMS[problem].title}</strong>
              {PROBLEMS[problem].advice}
            </li>
          ))}
        </ul>
      )}

      <dl className="service-health__counts">
        <Count label="Listeners" value={summary.listeners} />
        <Count label="Connected to Alexa" value={summary.linkedListeners} />
        <Count label="Speakers that have gone silent" value={summary.silentSpeakers} />
        <Count label="Listeners without planned azans" value={summary.withoutPlan} />
      </dl>

      <h2>The last {DAYS} days</h2>
      {summary.prayers.length === 0 ? (
        <p>No azans yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th scope="col">Prayer</th>
              <th scope="col">Planned</th>
              <th scope="col">Played</th>
              <th scope="col">Missed</th>
              <th scope="col">Slowest start</th>
            </tr>
          </thead>
          <tbody>
            {summary.prayers.map(
              ({ prayer, planned, played, missed, slowestStartMs }) => (
                <tr key={prayer}>
                  <th scope="row">{prayer}</th>
                  <td>{planned}</td>
                  <td>{played}</td>
                  <td>{missed}</td>
                  <td>
                    {slowestStartMs === undefined
                      ? '–'
                      : `${Math.round(slowestStartMs / 1000)} s`}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function secondsAgo(instant: Date): number {
  return Math.max(0, Math.round((Date.now() - instant.getTime()) / 1000));
}
