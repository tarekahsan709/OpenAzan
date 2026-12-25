import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { SETUP_STEPS, type SetupStep } from '@openazan/core';
import { redirect } from '@/i18n/navigation.ts';
import { CityPicker } from '@/listener/city/city-picker.tsx';
import { Page } from '@/listener/layout/page.tsx';
import { RoutineSteps } from '@/listener/routine/routine-steps.tsx';
import { ConnectAlexa } from '@/listener/setup/connect-alexa.tsx';
import { SetupProgress } from '@/listener/setup/setup-progress.tsx';
import { DayTimes } from '@/listener/sky/day-times.tsx';
import { SpeakerNameForm } from '@/listener/speakers/speaker-list.tsx';
import { TestPanel } from '@/listener/test/test-panel.tsx';
import { TextLink } from '@/listener/ui/text-link.tsx';
import { requireOverview } from '@/server/current-listener.ts';
import { guessCityName } from '@/server/guess-city-name.ts';
import { readParam, type SearchParams } from '@/server/search-params.ts';

interface SetupPageProps {
  readonly searchParams: SearchParams;
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('setup'))('title') };
}

/** Shows the first step that still has to be done, so a listener can stop and come back. */
export default async function SetupPage({ searchParams }: SetupPageProps) {
  const { setupStep } = await requireOverview();
  if (!setupStep) return redirect({ href: '/home', locale: await getLocale() });

  const t = await getTranslations('setup');
  const Step = STEPS[setupStep];
  return (
    <Page
      title={t(`${setupStep}.title`)}
      before={
        <SetupProgress
          step={SETUP_STEPS.indexOf(setupStep) + 1}
          total={SETUP_STEPS.length}
        />
      }
    >
      <Step searchParams={searchParams} />
    </Page>
  );
}

const STEPS: Readonly<
  Record<SetupStep, (props: SetupPageProps) => Promise<React.ReactNode>>
> = {
  city: CityStep,
  link: LinkStep,
  routine: RoutineStep,
  name: NameStep,
};

async function CityStep({ searchParams }: SetupPageProps) {
  const query = (await readParam(searchParams, 'q')) ?? (await guessCityName());
  return <CityPicker query={query} page="/setup" />;
}

async function LinkStep({ searchParams }: SetupPageProps) {
  const t = await getTranslations('setup');
  return (
    <>
      <p>{t('link.text')}</p>
      <ConnectAlexa searchParams={searchParams} label={t('link.connect')} />
      <TodayInCity />
    </>
  );
}

/** Lets a listener compare the times with their mosque's before they go on. */
async function TodayInCity() {
  const t = await getTranslations('setup');
  const {
    listener: { city },
    schedule,
  } = await requireOverview();
  if (!city) return null;
  return (
    <section className="grid gap-3 border-t border-line pt-6">
      {schedule && (
        <>
          <h2 className="text-xl">{t('today', { city: city.name })}</h2>
          <DayTimes times={schedule.today} now={new Date()} timeZone={city.timeZone} />
        </>
      )}
      <p>
        <TextLink href="/settings/city">{t('changeCity')}</TextLink>
      </p>
    </section>
  );
}

async function RoutineStep({ searchParams }: SetupPageProps) {
  const t = await getTranslations();
  const { listener } = await requireOverview();
  return (
    <>
      <p>{t('setup.routine.text')}</p>
      <RoutineSteps />
      <div className="grid gap-4 border-t border-line pt-6">
        <h2 className="text-2xl">{t('test.title')}</h2>
        <TestPanel
          listenerId={listener.id}
          page="/setup"
          slot={await readParam(searchParams, 'test')}
          refused={await readParam(searchParams, 'refused')}
        />
      </div>
    </>
  );
}

async function NameStep() {
  const t = await getTranslations('setup');
  const { speakers } = await requireOverview();
  const [speaker] = speakers;
  if (!speaker) return null;
  return (
    <>
      <p>{t('name.text')}</p>
      <SpeakerNameForm speaker={speaker} page="/setup" />
    </>
  );
}
