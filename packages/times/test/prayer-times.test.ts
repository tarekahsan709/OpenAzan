import { afterEach, describe, expect, it } from 'vitest';
import {
  addDays,
  calendarDateAt,
  placeSchema,
  prayersAfter,
  prayerTimesOn,
  toIsoDate,
  timingRuleSchema,
  type CalendarDate,
  type Place,
  type TimingRule,
} from '../src/index.ts';

const RALEIGH: Place = {
  latitude: 35.775,
  longitude: -78.6336,
  timeZone: 'America/New_York',
};
const LONDON: Place = {
  latitude: 51.5074,
  longitude: -0.1278,
  timeZone: 'Europe/London',
};
const OSLO: Place = { latitude: 59.9139, longitude: 10.7522, timeZone: 'Europe/Oslo' };
const TROMSO: Place = { latitude: 69.6492, longitude: 18.9553, timeZone: 'Europe/Oslo' };

const RULE: TimingRule = {
  method: 'muslim-world-league',
  asr: 'standard',
  highLatitude: 'seventh-of-the-night',
  offsets: {},
};

function clockTimes(date: CalendarDate, place: Place, rule: TimingRule) {
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: place.timeZone,
    hour: '2-digit',
    minute: '2-digit',
  });
  return Object.fromEntries(
    prayerTimesOn(date, place, rule).map(({ prayer, at }) => [prayer, format.format(at)]),
  );
}

describe('prayerTimesOn', () => {
  const originalZone = process.env.TZ;
  afterEach(() => {
    if (originalZone === undefined) delete process.env.TZ;
    else process.env.TZ = originalZone;
  });

  it("matches the adhan project's own test values for Raleigh", () => {
    const rule: TimingRule = {
      ...RULE,
      method: 'north-america',
      asr: 'hanafi',
      highLatitude: 'middle-of-the-night',
    };

    expect(clockTimes({ year: 2015, month: 7, day: 12 }, RALEIGH, rule)).toEqual({
      fajr: '04:42',
      dhuhr: '13:21',
      asr: '18:22',
      maghrib: '20:32',
      isha: '21:57',
    });
  });

  it.each(['UTC', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
    'gives the same times on a server running in %s',
    (serverZone) => {
      const date = { year: 2026, month: 3, day: 29 };
      const expected = prayerTimesOn(date, LONDON, RULE);

      process.env.TZ = serverZone;

      expect(prayerTimesOn(date, LONDON, RULE)).toEqual(expected);
    },
  );

  it('moves with the clocks when summer time starts', () => {
    const before = clockTimes({ year: 2026, month: 3, day: 28 }, LONDON, RULE);
    const after = clockTimes({ year: 2026, month: 3, day: 29 }, LONDON, RULE);

    expect(before.dhuhr).toMatch(/^12:/);
    expect(after.dhuhr).toMatch(/^13:/);
  });

  it('gives a later Asr under the Hanafi rule and leaves the others alone', () => {
    const date = { year: 2026, month: 12, day: 25 };
    const standard = clockTimes(date, LONDON, RULE);
    const hanafi = clockTimes(date, LONDON, { ...RULE, asr: 'hanafi' });

    expect(hanafi.asr! > standard.asr!).toBe(true);
    expect({ ...hanafi, asr: null }).toEqual({ ...standard, asr: null });
  });

  it('applies offsets in minutes', () => {
    const date = { year: 2026, month: 12, day: 25 };
    const [fajr] = prayerTimesOn(date, LONDON, RULE);
    const [movedFajr] = prayerTimesOn(date, LONDON, { ...RULE, offsets: { fajr: -3 } });

    expect(movedFajr!.at.getTime() - fajr!.at.getTime()).toBe(-3 * 60_000);
  });

  it.each([
    ['never sets', { year: 2026, month: 6, day: 21 }],
    ['never rises', { year: 2026, month: 12, day: 21 }],
  ])(
    'follows the nearest latitude that has a day and a night when the sun %s',
    (_, date) => {
      const times = prayerTimesOn(date, TROMSO, RULE).map(({ at }) => at.getTime());

      expect(times).toHaveLength(5);
      expect(times).toEqual([...times].sort((one, other) => one - other));
    },
  );

  it.each([
    ['Tonga', -21.14, -175.2, 'Pacific/Tongatapu'],
    ['Samoa', -13.83, -171.77, 'Pacific/Apia'],
    ['Kiritimati', 1.87, -157.36, 'Pacific/Kiritimati'],
    ['Fiji', -18.14, 178.44, 'Pacific/Fiji'],
    ['Hawaii', 21.31, -157.86, 'Pacific/Honolulu'],
  ])('keeps to the date on the calendar in %s', (_, latitude, longitude, timeZone) => {
    const date = { year: 2026, month: 12, day: 25 };
    const times = prayerTimesOn(date, { latitude, longitude, timeZone }, RULE);

    expect(times.map(({ at }) => calendarDateAt(at, timeZone))).toEqual(
      times.map(() => date),
    );
  });
});

describe('prayersAfter', () => {
  it('starts with the next prayer and runs to the end of the last day', () => {
    const noon = new Date('2026-12-25T12:30:00Z');
    const prayers = prayersAfter(noon, 1, LONDON, RULE);

    expect(prayers.map(({ prayer, date }) => `${toIsoDate(date)} ${prayer}`)).toEqual([
      '2026-12-25 asr',
      '2026-12-25 maghrib',
      '2026-12-25 isha',
      '2026-12-26 fajr',
      '2026-12-26 dhuhr',
      '2026-12-26 asr',
      '2026-12-26 maghrib',
      '2026-12-26 isha',
    ]);
  });

  it('keeps an Isha that falls after midnight with the day it belongs to', () => {
    const rule: TimingRule = { ...RULE, highLatitude: 'middle-of-the-night' };
    const justAfterMidnight = new Date('2026-06-21T22:05:00Z');

    const [next] = prayersAfter(justAfterMidnight, 1, OSLO, rule);

    expect(toIsoDate(calendarDateAt(next!.at, OSLO.timeZone))).toBe('2026-06-22');
    expect(next).toMatchObject({ prayer: 'isha', date: { month: 6, day: 21 } });
  });
});

describe('calendar dates', () => {
  it('uses the date in the given time zone', () => {
    const instant = new Date('2026-12-31T23:30:00Z');

    expect(toIsoDate(calendarDateAt(instant, 'Europe/Oslo'))).toBe('2027-01-01');
    expect(toIsoDate(calendarDateAt(instant, 'America/New_York'))).toBe('2026-12-31');
  });

  it('steps across months and leap days', () => {
    expect(addDays({ year: 2028, month: 2, day: 28 }, 1)).toEqual({
      year: 2028,
      month: 2,
      day: 29,
    });
    expect(addDays({ year: 2027, month: 1, day: 1 }, -1)).toEqual({
      year: 2026,
      month: 12,
      day: 31,
    });
  });
});

describe('settings', () => {
  it('rejects a time zone that does not exist', () => {
    const result = placeSchema.safeParse({ ...LONDON, timeZone: 'Europe/Nowhere' });

    expect(result.success).toBe(false);
  });

  it('rejects an unknown method and fills in empty offsets', () => {
    const { offsets: _, ...withoutOffsets } = RULE;

    expect(timingRuleSchema.parse(withoutOffsets).offsets).toEqual({});
    expect(timingRuleSchema.safeParse({ ...RULE, method: 'made-up' }).success).toBe(
      false,
    );
  });
});
