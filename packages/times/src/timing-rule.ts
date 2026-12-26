import { z } from 'zod';
import { PRAYERS } from './prayers.ts';

export const CALCULATION_METHODS = [
  'muslim-world-league',
  'egyptian',
  'karachi',
  'umm-al-qura',
  'dubai',
  'qatar',
  'kuwait',
  'moonsighting-committee',
  'singapore',
  'turkey',
  'tehran',
  'north-america',
] as const;

/** When Asr begins: the earlier time most schools use, or the later Hanafi time. */
export const ASR_RULES = ['standard', 'hanafi'] as const;

/** How Fajr and Isha are limited where summer nights never get fully dark. */
export const HIGH_LATITUDE_RULES = [
  'middle-of-the-night',
  'seventh-of-the-night',
  'twilight-angle',
] as const;

const offsetMinutes = z.number().int().min(-60).max(60);

export const timingRuleSchema = z.strictObject({
  method: z.enum(CALCULATION_METHODS),
  asr: z.enum(ASR_RULES),
  highLatitude: z.enum(HIGH_LATITUDE_RULES),
  /** Minutes added to a calculated time, for matching a local timetable. */
  offsets: z.partialRecord(z.enum(PRAYERS), offsetMinutes).default({}),
});

export type TimingRule = Readonly<z.infer<typeof timingRuleSchema>>;
