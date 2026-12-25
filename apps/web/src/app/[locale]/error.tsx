'use client';

import { useTranslations } from 'next-intl';
import { Page } from '@/listener/layout/page.tsx';
import { Button } from '@/listener/ui/button.tsx';

export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useTranslations('errors');
  return (
    <Page title={t('title')}>
      <p>{t('text')}</p>
      <div>
        <Button onClick={retry}>{t('retry')}</Button>
      </div>
    </Page>
  );
}
