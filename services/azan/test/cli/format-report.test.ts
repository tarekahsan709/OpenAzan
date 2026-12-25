import { expect, it } from 'vitest';
import { formatReport } from '../../src/cli/format-report.ts';
import { aPlay, DUE, secondsAfter } from '../support/fixtures.ts';

const at = (seconds: number) => secondsAfter(DUE, seconds);

it('shows each speaker and counts the azans that were on time everywhere', () => {
  const report = formatReport([
    aPlay({
      trippedAt: [at(0)],
      startedAt: { 'device-a': at(3.21), 'device-b': at(4) },
      outcome: 'played',
    }),
    aPlay({
      trippedAt: [at(0), at(60)],
      startedAt: { 'device-a': at(64) },
      outcome: 'played',
    }),
    aPlay(),
  ]);

  expect(report.split('\n')).toEqual([
    '2026-12-25/dhuhr  played  speaker 1: 3.2 s  speaker 2: 4 s',
    '2026-12-25/dhuhr  played  speaker 1: 64 s  speaker 2: missed  retried',
    '',
    '1 of 2 azans started within 60 seconds on every speaker.',
  ]);
});

it('says so when there is nothing to report', () => {
  expect(formatReport([aPlay()])).toBe('No azan has finished yet.');
});

it('does not call a missed azan on time', () => {
  expect(formatReport([aPlay({ outcome: 'missed' })])).toContain('0 of 1');
});
