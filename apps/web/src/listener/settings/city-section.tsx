import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation.ts';
import { buttonClass } from '../ui/button.tsx';
import { Section } from '../ui/section.tsx';

export function CitySection({ name }: { name: string | undefined }) {
  const t = useTranslations('settings');
  return (
    <Section title={t('city')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg">{name ?? '–'}</p>
        <Link href="/settings/city" className={buttonClass('secondary')}>
          {t('changeCity')}
        </Link>
      </div>
    </Section>
  );
}
