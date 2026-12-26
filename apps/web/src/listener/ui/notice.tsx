import type { ReactNode } from 'react';

const TONES = {
  good: 'border-turquoise',
  bad: 'border-bole',
  busy: 'border-sun',
} as const;

interface NoticeProps {
  readonly tone: keyof typeof TONES;
  readonly children: ReactNode;
}

/** Tells the visitor what just happened. Screen readers announce it, bad news first. */
export function Notice({ tone, children }: NoticeProps) {
  return (
    <div
      role={tone === 'bad' ? 'alert' : 'status'}
      className={`border-s-4 bg-paper px-4 py-3 ${TONES[tone]}`}
    >
      {children}
    </div>
  );
}
