import type { PrayerSummary } from '@openazan/core';

const COLUMNS = ['Prayer', 'Planned', 'Played', 'Missed', 'Slowest start'];

/** How each prayer went, over all listeners. */
export function PrayerTable({ prayers }: { prayers: readonly PrayerSummary[] }) {
  if (prayers.length === 0) return <p>No azans yet.</p>;
  return (
    <table>
      <thead>
        <tr>
          {COLUMNS.map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {prayers.map((summary) => (
          <PrayerRow key={summary.prayer} summary={summary} />
        ))}
      </tbody>
    </table>
  );
}

function PrayerRow({ summary }: { summary: PrayerSummary }) {
  const { prayer, planned, played, missed, slowestStartMs } = summary;
  return (
    <tr>
      <th scope="row">{prayer}</th>
      <td>{planned}</td>
      <td>{played}</td>
      <td>{missed}</td>
      <td>{slowestStartMs === undefined ? '–' : inSeconds(slowestStartMs)}</td>
    </tr>
  );
}

function inSeconds(milliseconds: number): string {
  return `${Math.round(milliseconds / 1000)} s`;
}
