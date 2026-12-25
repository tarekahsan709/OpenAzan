import { useTranslations } from 'next-intl';
import type { Locale } from '@openazan/core';
import { SubmitButton } from '../ui/submit-button.tsx';
import { INPUT_CLASS } from '../ui/text-field.tsx';

interface LanguageSelectProps {
  readonly action: (form: FormData) => Promise<void>;
  readonly label: string;
  readonly current: Locale;
  readonly options: readonly { readonly value: Locale; readonly label: string }[];
}

export function LanguageSelect({ action, label, current, options }: LanguageSelectProps) {
  const t = useTranslations('settings');
  return (
    <form action={action} className="grid gap-3">
      <label className="grid gap-2">
        <span className="text-soft-ink">{label}</span>
        <select name="locale" defaultValue={current} className={INPUT_CLASS}>
          {options.map((option) => (
            <option key={option.value} value={option.value} lang={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <div>
        <SubmitButton look="secondary">{t('saveLanguage')}</SubmitButton>
      </div>
    </form>
  );
}
