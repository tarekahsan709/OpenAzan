import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PRAYERS } from '@openazan/times';
import { Link } from '@/i18n/navigation.ts';
import { LANGUAGE_NAMES, routing } from '@/i18n/routing.ts';
import { deleteAccount } from '@/listener/actions/account.ts';
import {
  changeLanguage,
  disconnectAlexa,
  saveAlerts,
  savePrayers,
} from '@/listener/actions/settings.ts';
import { Page } from '@/listener/layout/page.tsx';
import { LanguageSelect } from '@/listener/settings/language-select.tsx';
import { buttonClass } from '@/listener/ui/button.tsx';
import { CheckField } from '@/listener/ui/check-field.tsx';
import { Disclosure } from '@/listener/ui/disclosure.tsx';
import { Notice } from '@/listener/ui/notice.tsx';
import { Section } from '@/listener/ui/section.tsx';
import { SubmitButton } from '@/listener/ui/submit-button.tsx';
import { requireOverview } from '@/server/current-listener.ts';
import { readParam, type SearchParams } from '@/server/search-params.ts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('settings'))('title') };
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const t = await getTranslations();
  const { listener, isLinked } = await requireOverview();

  return (
    <Page title={t('settings.title')}>
      {(await readParam(searchParams, 'saved')) && (
        <Notice tone="good">{t('settings.saved')}</Notice>
      )}

      <Section title={t('settings.city')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-lg">{listener.city?.name ?? '–'}</p>
          <Link href="/settings/city" className={buttonClass('secondary')}>
            {t('settings.changeCity')}
          </Link>
        </div>
      </Section>

      <Section title={t('settings.prayersTitle')}>
        <form action={savePrayers} className="grid justify-items-start gap-3">
          <p className="text-soft-ink">{t('settings.prayersHelp')}</p>
          {(await readParam(searchParams, 'problem')) === 'no-prayers' && (
            <Notice tone="bad">{t('settings.prayersNone')}</Notice>
          )}
          <div className="grid">
            {PRAYERS.map((prayer) => (
              <CheckField
                key={prayer}
                name={prayer}
                label={t(`prayers.${prayer}`)}
                defaultChecked={listener.prayers.includes(prayer)}
              />
            ))}
          </div>
          <SubmitButton look="secondary">{t('settings.savePrayers')}</SubmitButton>
        </form>
      </Section>

      <Section title={t('settings.alertsTitle')}>
        <form action={saveAlerts} className="grid justify-items-start gap-3">
          <CheckField
            name="emailAlerts"
            label={t('settings.alertsLabel')}
            defaultChecked={listener.emailAlerts}
          />
          <p className="text-soft-ink">
            {t('settings.alertsHelp', { email: listener.email })}
          </p>
          <SubmitButton look="secondary">{t('settings.saveAlerts')}</SubmitButton>
        </form>
      </Section>

      <Section title={t('settings.languageTitle')}>
        <LanguageSelect
          action={changeLanguage}
          label={t('settings.languageHelp')}
          current={listener.locale}
          options={routing.locales.map((value) => ({
            value,
            label: LANGUAGE_NAMES[value],
          }))}
        />
      </Section>

      <Section title={t('settings.alexaTitle')}>
        <p>{isLinked ? t('settings.alexaLinked') : t('settings.alexaUnlinked')}</p>
        {isLinked ? (
          <Disclosure summary={t('settings.disconnectTitle')}>
            <p>{t('settings.disconnectText')}</p>
            <form action={disconnectAlexa}>
              <SubmitButton look="danger">{t('settings.disconnect')}</SubmitButton>
            </form>
          </Disclosure>
        ) : (
          <Link href="/setup" className={`justify-self-start ${buttonClass()}`}>
            {t('settings.reconnect')}
          </Link>
        )}
      </Section>

      <Section title={t('settings.dataTitle')}>
        <a
          href="/auth/my-data"
          download
          className={`justify-self-start ${buttonClass('secondary')}`}
        >
          {t('settings.download')}
        </a>
        <Disclosure summary={t('settings.deleteTitle')}>
          <p>{t('settings.deleteText')}</p>
          <form action={deleteAccount} className="grid justify-items-start gap-3">
            <CheckField name="confirmed" label={t('settings.deleteConfirm')} required />
            <SubmitButton look="danger">{t('settings.delete')}</SubmitButton>
          </form>
        </Disclosure>
      </Section>
    </Page>
  );
}
