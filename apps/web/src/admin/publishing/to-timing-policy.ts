import type { TimingPolicy } from '@openazan/core';
import { PRAYERS, timingRuleSchema, type TimingRule } from '@openazan/times';
import type { Timing } from '../payload-types.ts';

type RuleFields = Pick<Timing, 'method' | 'asr' | 'highLatitude' | 'offsets'>;

/** Turns what the admin filled in on the Timing page into the rules the service follows. */
export function toTimingPolicy({
  countries,
  ...standard
}: RuleFields & Pick<Timing, 'countries'>): TimingPolicy {
  return {
    standard: toTimingRule(standard),
    countries: Object.fromEntries(
      (countries ?? []).map(({ country, ...rule }) => [country, toTimingRule(rule)]),
    ),
  };
}

function toTimingRule({ method, asr, highLatitude, offsets }: RuleFields): TimingRule {
  const changed = PRAYERS.flatMap((prayer) => {
    const minutes = offsets?.[prayer];
    return minutes ? [[prayer, minutes] as const] : [];
  });
  return timingRuleSchema.parse({
    method,
    asr,
    highLatitude,
    offsets: Object.fromEntries(changed),
  });
}
