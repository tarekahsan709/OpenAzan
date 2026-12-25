import { useTranslations } from 'next-intl';
import { signOut } from '@/listener/actions/account.ts';
import { Link } from '@/i18n/navigation.ts';
import { Brand } from './brand.tsx';
import { LanguageSwitch } from './language-switch.tsx';

const LINK = 'flex min-h-11 items-center text-ink underline-offset-4 hover:underline';

export function SiteHeader({ isSignedIn }: { isSignedIn: boolean }) {
  const t = useTranslations('site');
  return (
    <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-4">
      <a
        href="#content"
        className="sr-only bg-cobalt p-3 text-on-cobalt focus:not-sr-only focus:absolute focus:z-10"
      >
        {t('skipToContent')}
      </a>
      <Link href={isSignedIn ? '/home' : '/'} className="flex min-h-11 items-center">
        <Brand name={t('name')} />
      </Link>
      <nav className="flex items-center gap-5">
        {isSignedIn ? (
          <>
            <Link href="/settings" className={LINK}>
              {t('settings')}
            </Link>
            <form action={signOut}>
              <button className={`cursor-pointer ${LINK}`}>{t('signOut')}</button>
            </form>
          </>
        ) : (
          <LanguageSwitch className={LINK} />
        )}
      </nav>
    </header>
  );
}
