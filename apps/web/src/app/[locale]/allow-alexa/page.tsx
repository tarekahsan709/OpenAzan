import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { redirect } from '@/i18n/navigation.ts';
import { answerAlexa } from '@/listener/actions/account.ts';
import { Page } from '@/listener/layout/page.tsx';
import { Button, buttonClass } from '@/listener/ui/button.tsx';
import { findOverview } from '@/server/current-listener.ts';
import { pendingAlexaRequest, readSession } from '@/server/session.ts';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('allowAlexa'))('title') };
}

/** For someone who started in the Alexa app: it wants to know whether they allow the link. */
export default async function AllowAlexaPage() {
  const locale = await getLocale();
  if (!pendingAlexaRequest(await readSession())) return redirect({ href: '/', locale });

  const t = await getTranslations('allowAlexa');
  const overview = await findOverview();
  if (!overview) {
    const landing = await getTranslations('landing');
    return (
      <Page title={t('title')}>
        <p>{t('signInText')}</p>
        <a href={`/auth/sign-in?locale=${locale}`} className={buttonClass()}>
          {landing('signIn')}
        </a>
      </Page>
    );
  }

  return (
    <Page title={t('title')}>
      <p>{t('text', { email: overview.listener.email })}</p>
      <form action={answerAlexa} className="flex flex-wrap gap-3">
        <Button type="submit" name="answer" value="allow">
          {t('allow')}
        </Button>
        <Button type="submit" name="answer" value="deny" look="secondary">
          {t('deny')}
        </Button>
      </form>
    </Page>
  );
}
