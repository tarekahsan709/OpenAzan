import { getLocale, getTranslations } from 'next-intl/server';
import { readParam, type SearchParams } from '@/server/search-params.ts';
import { buttonClass } from '../ui/button.tsx';
import { Notice } from '../ui/notice.tsx';
import { RefreshWhileWaiting } from '../ui/refresh-while-waiting.tsx';

interface ConnectAlexaProps {
  readonly searchParams: SearchParams;
  readonly label: string;
}

/** The way to Amazon and back, with what to do while Alexa finishes or if it can't. */
export async function ConnectAlexa({ searchParams, label }: ConnectAlexaProps) {
  const t = await getTranslations('setup.link');
  const isWaiting = (await readParam(searchParams, 'linking')) !== undefined;
  const hasFailed = (await readParam(searchParams, 'problem')) !== undefined;
  return (
    <>
      {isWaiting && (
        <>
          <Notice tone="busy">{t('waiting')}</Notice>
          <RefreshWhileWaiting />
        </>
      )}
      {hasFailed && <Notice tone="bad">{t('problem')}</Notice>}
      {/* Stays while we wait, because Alexa may never answer. */}
      <a
        href={`/auth/alexa?locale=${await getLocale()}`}
        className={`justify-self-start ${buttonClass(isWaiting ? 'secondary' : 'primary')}`}
      >
        {label}
      </a>
    </>
  );
}
