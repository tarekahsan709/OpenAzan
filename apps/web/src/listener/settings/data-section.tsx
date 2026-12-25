import { useTranslations } from 'next-intl';
import { deleteAccount } from '../actions/account.ts';
import { buttonClass } from '../ui/button.tsx';
import { CheckField } from '../ui/check-field.tsx';
import { Disclosure } from '../ui/disclosure.tsx';
import { Section } from '../ui/section.tsx';
import { SubmitButton } from '../ui/submit-button.tsx';

/** Everything we keep about a listener is theirs, to take along or to delete. */
export function DataSection() {
  const t = useTranslations('settings');
  return (
    <Section title={t('dataTitle')}>
      <a
        href="/auth/my-data"
        download
        className={`justify-self-start ${buttonClass('secondary')}`}
      >
        {t('download')}
      </a>
      <Disclosure summary={t('deleteTitle')}>
        <p>{t('deleteText')}</p>
        <form action={deleteAccount} className="grid justify-items-start gap-3">
          <CheckField name="confirmed" label={t('deleteConfirm')} required />
          <SubmitButton look="danger">{t('delete')}</SubmitButton>
        </form>
      </Disclosure>
    </Section>
  );
}
