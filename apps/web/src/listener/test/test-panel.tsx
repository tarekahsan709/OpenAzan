import { getTranslations } from 'next-intl/server';
import type { ListenerId, TestRefusal } from '@openazan/core';
import { website } from '@/server/website.ts';
import { startTest } from '../actions/setup.ts';
import { Notice } from '../ui/notice.tsx';
import { RefreshWhileWaiting } from '../ui/refresh-while-waiting.tsx';
import { SubmitButton } from '../ui/submit-button.tsx';

const REFUSALS: readonly TestRefusal[] = [
  'not-linked',
  'no-recording',
  'azan-is-near',
  'just-played',
];

interface TestPanelProps {
  readonly listenerId: ListenerId;
  readonly page: '/setup' | '/home';
  /** The test under way, from the address of the page. */
  readonly slot?: string | undefined;
  readonly refused?: string | undefined;
}

/** Plays the azan now, and follows it until a speaker has started or nothing has happened. */
export async function TestPanel({ listenerId, page, slot, refused }: TestPanelProps) {
  const t = await getTranslations('test');
  const progress = slot && (await website.startTest.progress({ listenerId, slot }));
  const refusal = REFUSALS.find((reason) => reason === refused);

  return (
    <div className="grid justify-items-start gap-4">
      <p>{t('text')}</p>
      {refusal && <Notice tone="bad">{t(`refused.${refusal}`)}</Notice>}
      {progress && progress.state === 'waiting' && (
        <>
          <Notice tone="busy">{t('waiting')}</Notice>
          <RefreshWhileWaiting />
        </>
      )}
      {progress && progress.state === 'heard' && (
        <Notice tone="good">{t('heard', { count: progress.deviceIds.length })}</Notice>
      )}
      {progress && progress.state === 'silent' && (
        <Notice tone="bad">
          <p>{t('silent')}</p>
          <ul className="mt-2 list-disc ps-5">
            <li>{t('silentRoutine')}</li>
            <li>{t('silentAccount')}</li>
            <li>{t('silentOnline')}</li>
          </ul>
        </Notice>
      )}
      {(!progress || progress.state !== 'waiting') && (
        <form action={startTest}>
          <input type="hidden" name="page" value={page} />
          <SubmitButton>{progress ? t('again') : t('start')}</SubmitButton>
        </form>
      )}
    </div>
  );
}
