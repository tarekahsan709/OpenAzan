import type { ReactNode } from 'react';

interface DisclosureProps {
  readonly summary: string;
  readonly children: ReactNode;
  readonly isOpen?: boolean;
}

/** Hides what most visitors don't need until they ask for it. */
export function Disclosure({ summary, children, isOpen }: DisclosureProps) {
  return (
    <details open={isOpen} className="group border-b border-line">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
        {summary}
        <span
          aria-hidden
          className="size-2.5 shrink-0 rotate-45 border-e-2 border-b-2 border-cobalt group-open:-rotate-135 rtl:-rotate-45 rtl:group-open:rotate-135"
        />
      </summary>
      <div className="grid gap-4 pb-6">{children}</div>
    </details>
  );
}
