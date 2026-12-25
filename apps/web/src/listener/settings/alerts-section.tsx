import { useTranslations } from 'next-intl';
import { saveAlerts } from '../actions/settings.ts';
import { CheckField } from '../ui/check-field.tsx';
import { Section } from '../ui/section.tsx';
import { SubmitButton } from '../ui/submit-button.tsx';

export function AlertsSection({ email, isOn }: { email: string; isOn: boolean }) {
  const t = useTranslations('settings');
  return (
    <Section title={t('alertsTitle')}>
      <form action={saveAlerts} className="grid justify-items-start gap-3">
        <CheckField name="emailAlerts" label={t('alertsLabel')} defaultChecked={isOn} />
        <p className="text-soft-ink">{t('alertsHelp', { email })}</p>
        <SubmitButton look="secondary">{t('saveAlerts')}</SubmitButton>
      </form>
    </Section>
  );
}
