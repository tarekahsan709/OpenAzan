/** The five daily prayers, in the order they fall within a day. */
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

export type Prayer = (typeof PRAYERS)[number];
