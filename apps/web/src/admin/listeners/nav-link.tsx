import Link from 'next/link';
import type { ServerProps } from 'payload';
import { LISTENERS } from './addresses.ts';

/** Listeners aren't one of Payload's collections, so the menu needs a link of its own. */
export function ListenersNavLink({ user }: ServerProps) {
  if (user?.role !== 'owner') return null;
  return (
    <Link className="nav__link" href={LISTENERS}>
      Listeners
    </Link>
  );
}
