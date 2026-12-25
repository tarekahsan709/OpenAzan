import type { City } from '@openazan/core';
import { calendarDateAt, toIsoDate, type Prayer, type PrayerTime } from '@openazan/times';

/** Everything the skill says. To add a language, give each function a version of its own. */

const PRAYER_NAMES: Readonly<Record<Prayer, string>> = {
  fajr: 'Fajr',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

export const HELP =
  'I play the azan at each prayer time. You can ask me when the next prayer is.';

export const LINK_ACCOUNT =
  'To hear the azan, open this skill in the Alexa app and link your account.';

export const FINISH_SETUP =
  'Your account is linked, but setup is not finished. Choose your city on the OpenAzan website.';

export const SOMETHING_WENT_WRONG = 'Sorry, something went wrong. Please try again.';

export function nextPrayer(
  { next: { prayer, at }, city: { timeZone } }: { next: PrayerTime; city: City },
  now: Date,
  locale: string,
): string {
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(at);
  const isToday =
    toIsoDate(calendarDateAt(at, timeZone)) === toIsoDate(calendarDateAt(now, timeZone));

  const day = isToday ? 'today' : 'tomorrow';
  // Without the city, whose name may be in a script that this voice can't read.
  return `The next prayer is ${PRAYER_NAMES[prayer]}, ${day} at ${time}.`;
}
