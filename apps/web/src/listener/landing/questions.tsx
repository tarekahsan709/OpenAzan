import { useTranslations } from 'next-intl';
import { Disclosure } from '../ui/disclosure.tsx';

const QUESTIONS = ['need', 'several', 'stop', 'missed', 'times', 'others'] as const;

export function Questions() {
  const t = useTranslations('landing');
  return (
    <section className="grid content-start gap-3">
      <h2 className="text-2xl sm:text-3xl">{t('questionsTitle')}</h2>
      <div>
        {QUESTIONS.map((question) => (
          <Disclosure key={question} summary={t(`questions.${question}.question`)}>
            <p className="text-soft-ink">{t(`questions.${question}.answer`)}</p>
          </Disclosure>
        ))}
      </div>
    </section>
  );
}
