import { useTranslations } from 'next-intl';

export function SetupProgress({ step, total }: { step: number; total: number }) {
  const t = useTranslations('setup');
  return (
    <div className="grid gap-2">
      <p className="text-soft-ink">{t('progress', { step, total })}</p>
      <div aria-hidden className="grid h-1.5 grid-flow-col gap-1.5">
        {Array.from({ length: total }, (_, index) => (
          <span key={index} className={index < step ? 'bg-cobalt' : 'bg-line'} />
        ))}
      </div>
    </div>
  );
}
