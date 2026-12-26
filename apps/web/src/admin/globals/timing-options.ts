import type { TimingRule } from '@openazan/times';

interface Option<Value> {
  readonly value: Value;
  readonly label: string;
}

/** Keyed by value, so TypeScript notices when the prayer-time package gains a choice. */
const METHOD_LABELS: Readonly<Record<TimingRule['method'], string>> = {
  'muslim-world-league': 'Muslim World League',
  egyptian: 'Egyptian General Authority of Survey',
  karachi: 'University of Islamic Sciences, Karachi',
  'umm-al-qura': 'Umm al-Qura University, Makkah',
  dubai: 'Dubai',
  qatar: 'Qatar',
  kuwait: 'Kuwait',
  'moonsighting-committee': 'Moonsighting Committee',
  singapore: 'Singapore, Malaysia and Indonesia',
  turkey: 'Diyanet, Türkiye',
  tehran: 'Institute of Geophysics, Tehran',
  'north-america': 'ISNA, North America',
};

const ASR_LABELS: Readonly<Record<TimingRule['asr'], string>> = {
  standard: 'Standard (Shafi‘i, Maliki, Hanbali)',
  hanafi: 'Later (Hanafi)',
};

const HIGH_LATITUDE_LABELS: Readonly<Record<TimingRule['highLatitude'], string>> = {
  'seventh-of-the-night': 'Fajr and Isha stay within a seventh of the night',
  'middle-of-the-night': 'Fajr and Isha stay on their own side of midnight',
  'twilight-angle': 'Fajr and Isha follow the method’s angle',
};

export const METHOD_OPTIONS = toOptions(METHOD_LABELS);
export const ASR_OPTIONS = toOptions(ASR_LABELS);
export const HIGH_LATITUDE_OPTIONS = toOptions(HIGH_LATITUDE_LABELS);

function toOptions<Value extends string>(
  labels: Readonly<Record<Value, string>>,
): Option<Value>[] {
  return Object.entries<string>(labels).map(([value, label]) => ({
    value: value as Value,
    label,
  }));
}
