import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation.ts';
import { disconnectAlexa } from '../actions/settings.ts';
import { buttonClass } from '../ui/button.tsx';
import { Disclosure } from '../ui/disclosure.tsx';
import { Section } from '../ui/section.tsx';
import { SubmitButton } from '../ui/submit-button.tsx';

export function AlexaSection({ isLinked }: { isLinked: boolean }) {
  const t = useTranslations('settings');
  return (
    <Section title={t('alexaTitle')}>
      <p>{isLinked ? t('alexaLinked') : t('alexaUnlinked')}</p>
      {isLinked ? (
        <Disclosure summary={t('disconnectTitle')}>
          <p>{t('disconnectText')}</p>
          <form action={disconnectAlexa}>
            <SubmitButton look="danger">{t('disconnect')}</SubmitButton>
          </form>
        </Disclosure>
      ) : (
        <Link href="/setup" className={`justify-self-start ${buttonClass()}`}>
          {t('reconnect')}
        </Link>
      )}
    </Section>
  );
}
