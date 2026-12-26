import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation.ts';

/** A link on a line of its own, tall enough for a thumb. */
export function TextLink(props: Omit<ComponentProps<typeof Link>, 'className'>) {
  return (
    <Link
      {...props}
      className="inline-flex min-h-11 items-center text-cobalt underline underline-offset-4"
    />
  );
}
