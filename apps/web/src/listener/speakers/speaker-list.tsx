import { useFormatter, useTranslations } from 'next-intl';
import type { ListenerOverview, Speaker } from '@openazan/core';
import { nameSpeaker, removeSpeaker } from '../actions/setup.ts';
import { Disclosure } from '../ui/disclosure.tsx';
import { SubmitButton } from '../ui/submit-button.tsx';
import { TextField } from '../ui/text-field.tsx';

/** Each of the listener's Echos, and whether it still plays. */
export function SpeakerList({ overview }: { overview: ListenerOverview }) {
  const t = useTranslations('home');
  return (
    <ul className="grid gap-5">
      {overview.speakers.map((speaker) => (
        <li key={speaker.id} className="grid gap-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className="text-lg">{speaker.name ?? t('speakerUnnamed')}</h3>
            {speaker.silentSince ? (
              <SilentSince overview={overview} instant={speaker.silentSince} />
            ) : (
              <span className="text-turquoise">{t('speakerWorks')}</span>
            )}
          </div>
          {speaker.silentSince && <p>{t('speakerSilentHelp')}</p>}
          <Disclosure summary={t('edit')} isOpen={!speaker.name}>
            <SpeakerNameForm speaker={speaker} page="/home" />
            <p className="text-soft-ink">{t('removeHelp')}</p>
            <form action={removeSpeaker}>
              <input type="hidden" name="speakerId" value={speaker.id} />
              <SubmitButton look="danger">{t('remove')}</SubmitButton>
            </form>
          </Disclosure>
        </li>
      ))}
    </ul>
  );
}

function SilentSince({
  overview,
  instant,
}: {
  overview: ListenerOverview;
  instant: Date;
}) {
  const t = useTranslations();
  const format = useFormatter();
  const azan = overview.history.find(
    ({ play }) => play.dueAt.getTime() === instant.getTime(),
  );
  const date = format.dateTime(instant, {
    timeZone: overview.listener.city?.timeZone ?? 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const prayer = azan?.play.prayer;
  return (
    <span className="text-bole">
      {prayer
        ? t('home.speakerSilent', { prayer: t(`prayers.${prayer}`), date })
        : t('home.speakerSilentLong', { date })}
    </span>
  );
}

interface SpeakerNameFormProps {
  readonly speaker: Speaker;
  readonly page: '/setup' | '/home';
}

export function SpeakerNameForm({ speaker, page }: SpeakerNameFormProps) {
  const t = useTranslations('home');
  return (
    <form action={nameSpeaker} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="speakerId" value={speaker.id} />
      <input type="hidden" name="page" value={page} />
      <div className="grow">
        <TextField
          id={`name-${speaker.id}`}
          name="name"
          label={t('nameLabel')}
          defaultValue={speaker.name}
          maxLength={40}
          pattern=".*\S.*"
          required
        />
      </div>
      <SubmitButton look={page === '/setup' ? 'primary' : 'secondary'}>
        {t('saveName')}
      </SubmitButton>
    </form>
  );
}
