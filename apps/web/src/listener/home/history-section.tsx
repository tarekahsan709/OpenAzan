import { useTranslations } from 'next-intl';
import { Section } from '../ui/section.tsx';
import { WeekTable } from './week-table.tsx';
import type { WeekDay } from './week.ts';

/** How the last week went. `week` is empty until there has been an azan. */
export function HistorySection({ week }: { week: readonly WeekDay[] }) {
  const t = useTranslations('home');
  return (
    <Section title={t('historyTitle')}>
      {week.length > 0 ? (
        <WeekTable days={week} />
      ) : (
        <p className="text-soft-ink">{t('historyEmpty')}</p>
      )}
    </Section>
  );
}
