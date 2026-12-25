import type { Field, NumberField, SelectField } from 'payload';
import { PRAYERS } from '@openazan/times';
import { ASR_OPTIONS, HIGH_LATITUDE_OPTIONS, METHOD_OPTIONS } from './timing-options.ts';

const MAX_OFFSET_MINUTES = 60;

/** No default, so that somebody chooses it on purpose before azans go out. */
const method: SelectField = {
  name: 'method',
  label: 'Calculation method',
  type: 'select',
  required: true,
  options: METHOD_OPTIONS,
};

const asr: SelectField = {
  name: 'asr',
  label: 'Asr',
  type: 'select',
  required: true,
  defaultValue: 'standard',
  options: ASR_OPTIONS,
};

const highLatitude: SelectField = {
  name: 'highLatitude',
  label: 'Where summer nights stay light',
  type: 'select',
  required: true,
  defaultValue: 'seventh-of-the-night',
  options: HIGH_LATITUDE_OPTIONS,
};

const offsets: Field = {
  name: 'offsets',
  label: 'Adjustments in minutes',
  type: 'group',
  admin: {
    description:
      'Moves a prayer to match a local timetable. Use a minus sign to make it earlier.',
  },
  fields: [{ type: 'row', fields: PRAYERS.map(offsetField) }],
};

/** What decides the prayer times, for everyone or for one country. */
export function ruleFields(): Field[] {
  return [method, { type: 'row', fields: [asr, highLatitude] }, offsets];
}

function offsetField(prayer: string): NumberField {
  return {
    name: prayer,
    type: 'number',
    min: -MAX_OFFSET_MINUTES,
    max: MAX_OFFSET_MINUTES,
    defaultValue: 0,
    admin: { step: 1, width: '20%' },
    validate: (minutes: number | null | undefined) =>
      isAllowedOffset(minutes ?? 0) ||
      `Enter whole minutes, up to ${MAX_OFFSET_MINUTES}.`,
  };
}

function isAllowedOffset(minutes: number): boolean {
  return Number.isInteger(minutes) && Math.abs(minutes) <= MAX_OFFSET_MINUTES;
}
