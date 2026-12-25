'use client';

import { useAllFormFields } from '@payloadcms/ui';
import { reduceFieldsToValues } from 'payload/shared';
import { useState } from 'react';
import { ruleFor } from '@openazan/core';
import { calendarDateAt, prayerTimesOn } from '@openazan/times';
import { SAMPLE_CITIES } from '@/geography/sample-cities.ts';
import type { Timing } from '../payload-types.ts';
import { toTimingPolicy } from '../publishing/to-timing-policy.ts';

/** Today's times under the rules as they stand on the page, before they are saved. */
export function TimingPreview() {
  const [fields] = useAllFormFields();
  const [cityName, setCityName] = useState<string>(SAMPLE_CITIES[0].name);
  const city = SAMPLE_CITIES.find(({ name }) => name === cityName) ?? SAMPLE_CITIES[0];
  const timing = reduceFieldsToValues(fields, true) as Timing;
  // The form counts the rows of an empty list instead of listing them.
  const countries = Array.isArray(timing.countries) ? timing.countries : [];
  const times = calculate({ ...timing, countries }, city);

  return (
    <section className="timing-preview" aria-labelledby="timing-preview-title">
      <h3 id="timing-preview-title">Today with these rules</h3>
      <label>
        City{' '}
        <select
          value={city.name}
          onChange={(event) => {
            setCityName(event.target.value);
          }}
        >
          {SAMPLE_CITIES.map(({ name }) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      {times ? (
        <dl aria-live="polite">
          {times.map(({ prayer, time }) => (
            <div key={prayer}>
              <dt>{prayer}</dt>
              <dd>{time}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p>Finish the fields above to see the times.</p>
      )}
    </section>
  );
}

function calculate(timing: Timing, city: (typeof SAMPLE_CITIES)[number]) {
  try {
    const rule = ruleFor(toTimingPolicy(timing), city.country);
    const format = new Intl.DateTimeFormat('en-GB', {
      timeZone: city.timeZone,
      hour: '2-digit',
      minute: '2-digit',
    });
    return prayerTimesOn(calendarDateAt(new Date(), city.timeZone), city, rule).map(
      ({ prayer, at }) => ({ prayer, time: format.format(at) }),
    );
  } catch {
    // The rules are half filled in, which is normal while someone is typing.
    return undefined;
  }
}
