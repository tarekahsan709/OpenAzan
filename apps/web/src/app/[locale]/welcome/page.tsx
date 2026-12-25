import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link, redirect } from '@/i18n/navigation.ts';
import { createAccount, signOut } from '@/listener/actions/account.ts';
import { Page } from '@/listener/layout/page.tsx';
import { CheckField } from '@/listener/ui/check-field.tsx';
import { SubmitButton } from '@/listener/ui/submit-button.tsx';
import { readSession } from '@/server/session.ts';

const WHAT_WE_KEEP = ['email', 'city', 'alexa', 'history'] as const;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('welcome'))('title') };
}

/** Says what we keep before we keep any of it. */
export default async function WelcomePage() {
  const { newcomer } = await readSession();
  if (!newcomer) return redirect({ href: '/', locale: await getLocale() });

  const t = await getTranslations('welcome');
  return (
    <Page title={t('title')}>
      <p>{t('intro', { email: newcomer.email })}</p>
      <ul className="grid gap-2 border-s-4 border-turquoise ps-4">
        {WHAT_WE_KEEP.map((item) => (
          <li key={item}>{t(`keep.${item}`)}</li>
        ))}
      </ul>
      <p>{t('delete')}</p>
      <p>{t('religion')}</p>
      <form action={createAccount} className="grid justify-items-start gap-4">
        <CheckField name="agreed" label={t('agree')} required />
        <SubmitButton>{t('create')}</SubmitButton>
      </form>
      <form action={signOut}>
        <SubmitButton look="secondary">{t('cancel')}</SubmitButton>
      </form>
      <p className="text-soft-ink">
        {t.rich('more', {
          terms: (text) => <Link href="/terms">{text}</Link>,
          privacy: (text) => <Link href="/privacy">{text}</Link>,
        })}
      </p>
    </Page>
  );
}
