import type { ServiceSummary } from '@openazan/core';

/** How many people the azan reaches, and how many of them need a look. */
export function ListenerCounts({ summary }: { summary: ServiceSummary }) {
  return (
    <dl className="service-health__counts">
      <Count label="Listeners" value={summary.listeners} />
      <Count label="Connected to Alexa" value={summary.linkedListeners} />
      <Count label="Speakers that have gone silent" value={summary.silentSpeakers} />
      <Count label="Listeners without planned azans" value={summary.withoutPlan} />
    </dl>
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
