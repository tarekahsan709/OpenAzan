'use client';

import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const MINUTE_MS = 60_000;

interface CountdownProps {
  /** The moment the server drew the page, so that both sides start from the same text. */
  readonly now: number;
  readonly target: number;
  readonly city: string;
}

/** Counts down to the next azan, and loads the one after it once the time has come. */
export function Countdown({ now, target, city }: CountdownProps) {
  const t = useTranslations('home');
  const router = useRouter();
  const [current, setCurrent] = useState(now);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrent(Date.now());
      if (Date.now() > target) router.refresh();
    }, MINUTE_MS / 4);
    return () => {
      clearInterval(timer);
    };
  }, [router, target]);

  const left = Math.max(0, Math.floor((target - current) / MINUTE_MS));
  const hours = Math.floor(left / 60);
  const minutes = left % 60;
  return (
    <p className="text-lg text-soft-ink">
      {hours > 0
        ? t('inHoursMinutes', { hours, minutes, city })
        : t('inMinutes', { minutes, city })}
    </p>
  );
}
