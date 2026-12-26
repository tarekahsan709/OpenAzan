'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

const EVERY_MS = 1500;
/** Nothing we wait for takes longer, and a forgotten tab shouldn't ask for ever. */
const GIVE_UP_AFTER_MS = 3 * 60_000;

/** Reloads the page's data for as long as it is on the page. */
export function RefreshWhileWaiting() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => {
      router.refresh();
    }, EVERY_MS);
    const end = setTimeout(() => {
      clearInterval(timer);
    }, GIVE_UP_AFTER_MS);
    return () => {
      clearInterval(timer);
      clearTimeout(end);
    };
  }, [router]);
  return null;
}
