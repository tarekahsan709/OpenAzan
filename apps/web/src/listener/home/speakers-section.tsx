import { useTranslations } from 'next-intl';
import type { ListenerOverview } from '@openazan/core';
import { RoutineSteps } from '../routine/routine-steps.tsx';
import { SpeakerList } from '../speakers/speaker-list.tsx';
import { Disclosure } from '../ui/disclosure.tsx';
import { Section } from '../ui/section.tsx';

export function SpeakersSection({ overview }: { overview: ListenerOverview }) {
  const t = useTranslations('home');
  return (
    <Section title={t('speakersTitle')}>
      <SpeakerList overview={overview} />
      <Disclosure summary={t('addAnother')}>
        <p>{t('addAnotherText')}</p>
        <RoutineSteps />
      </Disclosure>
    </Section>
  );
}
