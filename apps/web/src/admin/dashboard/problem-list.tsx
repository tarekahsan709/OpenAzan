import type { ServiceProblem } from '@openazan/core';

const PROBLEMS: Readonly<Record<ServiceProblem, { title: string; advice: string }>> = {
  'sender-stopped': {
    title: 'Azans aren’t being sent',
    advice:
      'The sender hasn’t run for five minutes. Check that the azan service is running.',
  },
  'planner-stopped': {
    title: 'New azans aren’t being planned',
    advice:
      'The planner hasn’t run for an hour. Azans already planned still play, for two days at most. Check the logs of the azan service.',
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

/** What is wrong, and what to do about it. */
export function ProblemList({ problems }: { problems: readonly ServiceProblem[] }) {
  return (
    <ul className="service-health__problems">
      {problems.map((problem) => (
        <li key={problem}>
          <strong>{PROBLEMS[problem].title}</strong>
          {PROBLEMS[problem].advice}
        </li>
      ))}
    </ul>
  );
}
