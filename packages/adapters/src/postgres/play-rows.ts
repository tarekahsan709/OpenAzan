import type { Play } from '@openazan/core';
import type { plays, playSpeakers } from './schema.ts';

type PlayRow = typeof plays.$inferSelect;
type SpeakerRow = typeof playSpeakers.$inferSelect;

export function toRow({
  id,
  kind,
  prayer,
  dueAt,
  trippedAt,
  acceptedAt,
  clearedAt,
  outcome,
}: Play) {
  return {
    ...id,
    kind,
    dueAt,
    prayer: prayer ?? null,
    trippedAt: [...trippedAt],
    acceptedAt: acceptedAt ?? null,
    clearedAt: [...clearedAt],
    outcome: outcome ?? null,
  };
}

export function toPlay(row: PlayRow, speakers: readonly SpeakerRow[]): Play {
  return {
    id: { listenerId: row.listenerId, slot: row.slot },
    kind: row.kind,
    dueAt: row.dueAt,
    trippedAt: row.trippedAt,
    clearedAt: row.clearedAt,
    openedAt: timesByDevice(speakers, 'openedAt'),
    startedAt: timesByDevice(speakers, 'startedAt'),
    ...(row.prayer && { prayer: row.prayer }),
    ...(row.acceptedAt && { acceptedAt: row.acceptedAt }),
    ...(row.outcome && { outcome: row.outcome }),
  };
}

function timesByDevice(
  speakers: readonly SpeakerRow[],
  field: 'openedAt' | 'startedAt',
): Record<string, Date> {
  return Object.fromEntries(
    speakers.flatMap((speaker) => {
      const at = speaker[field];
      return at ? [[speaker.deviceId, at]] : [];
    }),
  );
}
