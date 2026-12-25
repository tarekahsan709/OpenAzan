import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation.ts';
import { config } from '@/server/website.ts';

const SOURCE_CODE = 'https://github.com/tarekahsan709/OpenAzan';
const LINK = 'flex min-h-11 items-center underline-offset-4 hover:underline';

export function SiteFooter() {
  const t = useTranslations('site');
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap gap-x-6 px-5 py-4 text-soft-ink">
        <Link href="/privacy" className={LINK}>
          {t('privacy')}
        </Link>
        <Link href="/terms" className={LINK}>
          {t('terms')}
        </Link>
        <a href={SOURCE_CODE} className={LINK}>
          {t('sourceCode')}
        </a>
        <a href={`mailto:${config.operator.contactEmail}`} className={LINK}>
          {t('contact')}
        </a>
      </div>
    </footer>
  );
}
