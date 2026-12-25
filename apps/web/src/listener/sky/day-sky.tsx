import { useFormatter, useTranslations } from 'next-intl';
import type { City } from '@openazan/core';
import type { Prayer, PrayerTime } from '@openazan/times';
import { HORIZON, traceSun, type SkyPoint } from './sky-path.ts';

export type AzanMark = 'played' | 'missed';

interface DaySkyProps {
  readonly city: City;
  readonly now: Date;
  readonly times: readonly PrayerTime[];
  /** How today's past azans went. Leave it out where there is nobody signed in. */
  readonly marks?: Partial<Record<Prayer, AzanMark>>;
}

/**
 * The day as the sun draws it: its real path over the listener's city, with each prayer where
 * it falls. The prayers are defined by the sun, so the picture explains the times below it.
 */
export function DaySky({ city, now, times, marks = {} }: DaySkyProps) {
  const t = useTranslations();
  const format = useFormatter();
  const sun = traceSun(city, now);
  const path = sun.points.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');

  return (
    <figure className="grid" aria-label={t('sky.label', { city: city.name })}>
      <div aria-hidden className="relative h-44 overflow-hidden sm:h-60">
        <SunPath points={path} className="stroke-cobalt" />
        <div
          className="absolute inset-x-0 bottom-0 bg-night"
          style={{ top: `${HORIZON}%` }}
        />
        <SunPath
          points={path}
          className="stroke-on-night opacity-50"
          clipPath={`inset(${HORIZON}% 0 0 0)`}
        />
        {times.map(({ prayer, at }) => (
          <Marker key={prayer} point={sun.at(at)}>
            <PrayerMark mark={marks[prayer]} />
          </Marker>
        ))}
        <Marker point={sun.at(now)}>
          <span className="block size-6 rounded-full bg-sun ring-4 ring-sun/25" />
        </Marker>
      </div>

      {/* Overlaps by a pixel, or a hairline shows where the two halves of the night meet. */}
      <figcaption className="relative -mt-px bg-night pb-6 text-on-night">
        <dl className="mx-auto grid max-w-5xl grid-cols-5 gap-1 px-5 sm:gap-2">
          {times.map(({ prayer, at }) => (
            <div key={prayer} className={at < now ? 'opacity-70' : ''}>
              <dt className="text-sm sm:text-base">{t(`prayers.${prayer}`)}</dt>
              <dd className="font-display text-sm font-medium whitespace-nowrap tabular-nums sm:text-2xl">
                <time dateTime={at.toISOString()}>
                  {format.dateTime(at, {
                    timeZone: city.timeZone,
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </time>
              </dd>
            </div>
          ))}
        </dl>
      </figcaption>
    </figure>
  );
}

interface SunPathProps {
  readonly points: string;
  readonly className: string;
  readonly clipPath?: string;
}

function SunPath({ points, className, clipPath }: SunPathProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="absolute inset-0 size-full rtl:-scale-x-100"
      style={{ clipPath }}
    >
      <polyline
        points={points}
        fill="none"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
        className={className}
      />
    </svg>
  );
}

function Marker({ point, children }: { point: SkyPoint; children: React.ReactNode }) {
  return (
    <span
      className="absolute flex size-0 items-center justify-center *:shrink-0"
      style={{ insetInlineStart: `${point.x}%`, top: `${point.y}%` }}
    >
      {children}
    </span>
  );
}

/** A turned tile: filled once the azan has played, outlined in red if it was missed. */
export function PrayerMark({ mark }: { mark?: AzanMark | undefined }) {
  const look = {
    played: 'border-turquoise bg-turquoise',
    missed: 'border-bole bg-paper',
  };
  return (
    <span
      className={`block size-3.5 rotate-45 border-2 ${mark ? look[mark] : 'border-cobalt bg-paper'}`}
    />
  );
}
