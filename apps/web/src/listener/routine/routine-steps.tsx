import { useTranslations } from 'next-intl';
import { config } from '@/server/website.ts';
import { buttonClass } from '../ui/button.tsx';
import { Disclosure } from '../ui/disclosure.tsx';

const STEPS = ['open', 'when', 'volume', 'action', 'device'] as const;
const CARD_ROWS = ['cardWhen', 'cardAction', 'cardDevice'] as const;

/** How to save the routine: with one tap if the operator has shared one, or else by hand. */
export function RoutineSteps() {
  const t = useTranslations('routine');
  const { routineLink } = config;
  if (!routineLink) return <StepsByHand />;

  return (
    <div className="grid justify-items-start gap-4">
      <p>{t('linkText')}</p>
      <a href={routineLink} className={buttonClass()}>
        {t('linkButton')}
      </a>
      <div className="w-full">
        <Disclosure summary={t('byHand')}>
          <StepsByHand />
        </Disclosure>
      </div>
    </div>
  );
}

function StepsByHand() {
  const t = useTranslations('routine');
  return (
    <div className="grid gap-6">
      <ol className="grid list-decimal gap-3 ps-6 marker:font-display marker:font-semibold marker:text-cobalt">
        {STEPS.map((step) => (
          <li key={step} className="ps-2">
            {t(step)}
          </li>
        ))}
      </ol>
      <dl aria-label={t('cardLabel')} className="border-2 border-cobalt bg-paper">
        {CARD_ROWS.map((row) => (
          <div
            key={row}
            className="flex flex-wrap justify-between gap-x-4 border-line px-4 py-3 not-last:border-b"
          >
            <dt className="text-soft-ink">{t(row)}</dt>
            <dd className="font-medium">{t(`${row}Value`)}</dd>
          </div>
        ))}
      </dl>
      <p className="text-soft-ink">{t('missing')}</p>
    </div>
  );
}
