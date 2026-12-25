import {
  calendarDateAt,
  toIsoDate,
  type Place,
  type Prayer,
  type PrayerTime,
} from '@openazan/times';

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

export const SOMETHING_WENT_WRONG = 'Sorry, something went wrong. Please try again.';

export function nextPrayer(
  { prayer, at }: PrayerTime,
  now: Date,
  { timeZone }: Place,
  locale: string,
): string {
  const time = new Intl.DateTimeFormat(locale, {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(at);
  const isToday =
    toIsoDate(calendarDateAt(at, timeZone)) === toIsoDate(calendarDateAt(now, timeZone));

  return `The next prayer is ${PRAYER_NAMES[prayer]}, ${isToday ? 'today' : 'tomorrow'} at ${time}.`;
}

export function azanTitle(prayer: Prayer): string {
  return `${PRAYER_NAMES[prayer]} azan`;
}
