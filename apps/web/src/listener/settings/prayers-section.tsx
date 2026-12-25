import { useTranslations } from 'next-intl';
import { PRAYERS, type Prayer } from '@openazan/times';
import { savePrayers } from '../actions/settings.ts';
import { CheckField } from '../ui/check-field.tsx';
import { Notice } from '../ui/notice.tsx';
import { Section } from '../ui/section.tsx';
import { SubmitButton } from '../ui/submit-button.tsx';

interface Props {
  readonly chosen: readonly Prayer[];
  /** They tried to save without choosing any prayer. */
  readonly isEmpty: boolean;
}

export function PrayersSection({ chosen, isEmpty }: Props) {
  const t = useTranslations();
  return (
    <Section title={t('settings.prayersTitle')}>
      <form action={savePrayers} className="grid justify-items-start gap-3">
        <p className="text-soft-ink">{t('settings.prayersHelp')}</p>
        {isEmpty && <Notice tone="bad">{t('settings.prayersNone')}</Notice>}
        <div className="grid">
          {PRAYERS.map((prayer) => (
            <CheckField
              key={prayer}
              name={prayer}
              label={t(`prayers.${prayer}`)}
              defaultChecked={chosen.includes(prayer)}
            />
          ))}
        </div>
        <SubmitButton look="secondary">{t('settings.savePrayers')}</SubmitButton>
      </form>
    </Section>
  );
}
