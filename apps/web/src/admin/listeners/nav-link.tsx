import Link from 'next/link';
import type { ServerProps } from 'payload';

/** Listeners aren't one of Payload's collections, so the menu needs a link of its own. */
export function ListenersNavLink({ user }: ServerProps) {
  if (user?.role !== 'owner') return null;
  return (
    <Link className="nav__link" href="/admin/listeners">
      Listeners
    </Link>
  );
}
