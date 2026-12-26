import type { City, Locale } from '@openazan/core';
import type { TimingRule } from '@openazan/times';

const NAMES: Readonly<Record<Locale, string>> = { en: 'Makkah', ar: 'مكة المكرمة' };

/** Visitors who haven't signed in see today's real times in Makkah. */
export function exampleCity(locale: Locale): City {
  return {
    name: NAMES[locale],
    country: 'SA',
    latitude: 21.42,
    longitude: 39.83,
    timeZone: 'Asia/Riyadh',
  };
}

export const MAKKAH_TIMING: TimingRule = {
  method: 'umm-al-qura',
  asr: 'standard',
  highLatitude: 'middle-of-the-night',
  offsets: {},
};
