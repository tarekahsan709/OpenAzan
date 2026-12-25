import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation.ts';
import { Page } from '@/listener/layout/page.tsx';
import { buttonClass } from '@/listener/ui/button.tsx';

export default function NotFoundPage() {
  const t = useTranslations('errors');
  return (
    <Page title={t('notFoundTitle')}>
      <p>{t('notFoundText')}</p>
      <Link href="/" className={`justify-self-start ${buttonClass()}`}>
        {t('goHome')}
      </Link>
    </Page>
  );
}
