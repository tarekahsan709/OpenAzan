import type { ReactNode } from 'react';

interface PageProps {
  readonly title: string;
  readonly children: ReactNode;
  /** A line above the title, such as how far setup has come. */
  readonly before?: ReactNode;
}

/** A page with one column to read or fill in, at a comfortable width. */
export function Page({ title, before, children }: PageProps) {
  return (
    <div className="mx-auto grid w-full max-w-xl gap-6 px-5 pt-8">
      {before}
      <h1 className="text-3xl sm:text-4xl">{title}</h1>
      {children}
    </div>
  );
}
