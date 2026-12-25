import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing.ts';

/** Links and redirects that keep the visitor's language. */
export const { Link, redirect, usePathname, useRouter } = createNavigation(routing);
