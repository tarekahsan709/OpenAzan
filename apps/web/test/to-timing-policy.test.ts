import { expect, it } from 'vitest';
import { toTimingPolicy } from '../src/admin/publishing/to-timing-policy.ts';

const RULE = {
  method: 'karachi',
  asr: 'hanafi',
  highLatitude: 'twilight-angle',
} as const;

it('turns the Timing page into the rules the service follows', () => {
  const policy = toTimingPolicy({
    ...RULE,
    offsets: { fajr: 0, isha: -5 },
    countries: [
      { ...RULE, country: 'GB', method: 'moonsighting-committee', id: 'row-1' },
    ],
  });

  expect(policy).toEqual({
    standard: { ...RULE, offsets: { isha: -5 } },
    countries: { GB: { ...RULE, method: 'moonsighting-committee', offsets: {} } },
  });
});
