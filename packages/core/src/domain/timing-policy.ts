import type { TimingRule } from '@openazan/times';

/** How the admin wants prayer times calculated: one rule, with exceptions by country. */
export interface TimingPolicy {
  readonly standard: TimingRule;
  /** Keyed by two-letter ISO country code. */
  readonly countries: Readonly<Record<string, TimingRule>>;
}

export interface PublishedPolicy {
  /** Goes up each time the admin publishes a change. */
  readonly version: number;
  readonly policy: TimingPolicy;
}

export function ruleFor(
  { standard, countries }: TimingPolicy,
  country: string,
): TimingRule {
  return countries[country] ?? standard;
}
