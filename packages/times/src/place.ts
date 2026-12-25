import { z } from 'zod';

/** Where prayer times are calculated for, and the time zone its calendar follows. */
export const placeSchema = z.strictObject({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timeZone: z.string().refine(isTimeZone, {
    error: 'must be an IANA time zone such as "Europe/London"',
  }),
});

export type Place = Readonly<z.infer<typeof placeSchema>>;

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
