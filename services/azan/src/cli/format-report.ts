import { startDelays, type Play } from '../domain/play.ts';

/** Phase 1 is done when every azan of a week starts within this many seconds. */
const TARGET_SECONDS = 60;

/** One line per finished azan, then a verdict. Speakers are numbered, not named. */
export function formatReport(plays: readonly Play[]): string {
  const finished = plays.filter(({ outcome }) => outcome);
  if (finished.length === 0) return 'No azan has finished yet.';

  const speakers = [
    ...new Set(finished.flatMap(({ startedAt }) => Object.keys(startedAt))),
  ];
  const lines = finished.map((play) => {
    const delays = startDelays(play);
    const starts = speakers.map((speaker, index) => {
      const delay = delays[speaker];
      return `speaker ${index + 1}: ${delay === undefined ? 'missed' : `${toSeconds(delay)} s`}`;
    });
    const retry = play.trippedAt.length > 1 ? ['retried'] : [];
    return [play.id.slot, play.outcome, ...starts, ...retry].join('  ');
  });

  const onTime = finished.filter((play) => {
    const delays = Object.values(startDelays(play)).map(toSeconds);
    const allStarted = delays.length > 0 && delays.length === speakers.length;
    return allStarted && Math.max(...delays) < TARGET_SECONDS;
  });
  return [
    ...lines,
    '',
    `${onTime.length} of ${finished.length} azans started within ${TARGET_SECONDS} seconds on every speaker.`,
  ].join('\n');
}

function toSeconds(milliseconds: number): number {
  return Math.round(milliseconds / 100) / 10;
}
