/** A day on the calendar, with no time or time zone attached. */
export interface CalendarDate {
  readonly year: number;
  /** 1 for January. */
  readonly month: number;
  readonly day: number;
}

/** The date a clock on the wall in `timeZone` shows at `instant`. */
export function calendarDateAt(instant: Date, timeZone: string): CalendarDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(instant);

  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);

  return { year: read('year'), month: read('month'), day: read('day') };
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  const moved = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: moved.getUTCFullYear(),
    month: moved.getUTCMonth() + 1,
    day: moved.getUTCDate(),
  };
}

export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  const count = ({ year, month, day }: CalendarDate) =>
    Date.UTC(year, month - 1, day) / 86_400_000;
  return count(to) - count(from);
}

/** `2026-01-09`, which also sorts in date order. */
export function toIsoDate({ year, month, day }: CalendarDate): string {
  const pad = (value: number, length: number) => String(value).padStart(length, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}
