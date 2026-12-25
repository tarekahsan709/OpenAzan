import { useTranslations } from 'next-intl';
import type { Locale } from '@openazan/core';
import { LANGUAGE_NAMES, routing } from '@/i18n/routing.ts';
import { changeLanguage } from '../actions/settings.ts';
import { Section } from '../ui/section.tsx';
import { LanguageSelect } from './language-select.tsx';

const OPTIONS = routing.locales.map((value) => ({
  value,
  label: LANGUAGE_NAMES[value],
}));

export function LanguageSection({ current }: { current: Locale }) {
  const t = useTranslations('settings');
  return (
    <Section title={t('languageTitle')}>
      <LanguageSelect
        action={changeLanguage}
        label={t('languageHelp')}
        current={current}
        options={OPTIONS}
      />
    </Section>
  );
}
