import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
  type CalculationParameters,
} from 'adhan';
import {
  addDays,
  calendarDateAt,
  daysBetween,
  type CalendarDate,
} from './calendar-date.ts';
import type { Place } from './place.ts';
import { PRAYERS, type Prayer } from './prayers.ts';
import type { TimingRule } from './timing-rule.ts';

/** One prayer on one day. `date` is the day it belongs to, even if it falls after midnight. */
export interface PrayerTime {
  readonly prayer: Prayer;
  readonly date: CalendarDate;
  readonly at: Date;
}

const METHOD_PARAMETERS: Record<TimingRule['method'], () => CalculationParameters> = {
  'muslim-world-league': CalculationMethod.MuslimWorldLeague,
  egyptian: CalculationMethod.Egyptian,
  karachi: CalculationMethod.Karachi,
  'umm-al-qura': CalculationMethod.UmmAlQura,
  dubai: CalculationMethod.Dubai,
  qatar: CalculationMethod.Qatar,
  kuwait: CalculationMethod.Kuwait,
  'moonsighting-committee': CalculationMethod.MoonsightingCommittee,
  singapore: CalculationMethod.Singapore,
  turkey: CalculationMethod.Turkey,
  tehran: CalculationMethod.Tehran,
  'north-america': CalculationMethod.NorthAmerica,
};

const ASR_MADHAB = {
  standard: Madhab.Shafi,
  hanafi: Madhab.Hanafi,
} as const satisfies Record<TimingRule['asr'], unknown>;

const HIGH_LATITUDE = {
  'middle-of-the-night': HighLatitudeRule.MiddleOfTheNight,
  'seventh-of-the-night': HighLatitudeRule.SeventhOfTheNight,
  'twilight-angle': HighLatitudeRule.TwilightAngle,
} as const satisfies Record<TimingRule['highLatitude'], unknown>;

/** The five prayer times of one day, in order. */
export function prayerTimesOn(
  date: CalendarDate,
  place: Place,
  rule: TimingRule,
): PrayerTime[] {
  let times = calculate(date, place, rule);
  // A few places, such as Tonga, keep the date of the other side of the date line.
  const daysAhead = daysBetween(date, calendarDateAt(times.dhuhr, place.timeZone));
  if (daysAhead !== 0) times = calculate(addDays(date, -daysAhead), place, rule);

  return PRAYERS.map((prayer) => {
    const at = times[prayer];
    if (Number.isNaN(at.getTime())) {
      throw new Error(`No ${prayer} time at latitude ${place.latitude} on this date`);
    }
    return { prayer, date, at };
  });
}

function calculate(date: CalendarDate, place: Place, rule: TimingRule): PrayerTimes {
  // adhan reads the day from the date's local fields, so it must be built from them too.
  const localDay = new Date(date.year, date.month - 1, date.day);
  const coordinates = new Coordinates(place.latitude, place.longitude);
  return new PrayerTimes(coordinates, localDay, parametersFor(rule));
}

/** Every prayer after `instant`, up to the end of the `days`-th day after today. */
export function prayersAfter(
  instant: Date,
  days: number,
  place: Place,
  rule: TimingRule,
): PrayerTime[] {
  // Start from yesterday, because a late Isha can fall after midnight.
  const yesterday = addDays(calendarDateAt(instant, place.timeZone), -1);

  return Array.from({ length: days + 2 }, (_, index) =>
    prayerTimesOn(addDays(yesterday, index), place, rule),
  )
    .flat()
    .filter(({ at }) => at > instant);
}

function parametersFor(rule: TimingRule): CalculationParameters {
  const parameters = METHOD_PARAMETERS[rule.method]();
  parameters.madhab = ASR_MADHAB[rule.asr];
  parameters.highLatitudeRule = HIGH_LATITUDE[rule.highLatitude];
  // Where the sun doesn't rise or set, follow the nearest latitude where it does.
  parameters.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  Object.assign(parameters.adjustments, rule.offsets);
  return parameters;
}
