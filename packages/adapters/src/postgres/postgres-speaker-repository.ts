import { and, asc, eq, inArray } from 'drizzle-orm';
import type { ListenerId, Speaker, SpeakerId, SpeakerRepository } from '@openazan/core';
import type { Database } from './database.ts';
import { speakers } from './schema.ts';

export class PostgresSpeakerRepository implements SpeakerRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async remember(listenerId: ListenerId, deviceId: string, at: Date): Promise<void> {
    await this.#db
      .insert(speakers)
      .values({ listenerId, deviceId, firstSeenAt: at })
      .onConflictDoNothing();
  }

  async list(listenerId: ListenerId): Promise<Speaker[]> {
    const rows = await this.#db
      .select()
      .from(speakers)
      .where(eq(speakers.listenerId, listenerId))
      .orderBy(asc(speakers.firstSeenAt), asc(speakers.deviceId));
    return rows.map(({ name, silentSince, ...speaker }) => ({
      ...speaker,
      ...(name && { name }),
      ...(silentSince && { silentSince }),
    }));
  }

  async rename(listenerId: ListenerId, id: SpeakerId, name: string): Promise<void> {
    await this.#db.update(speakers).set({ name }).where(ownedBy(listenerId, id));
  }

  async remove(listenerId: ListenerId, id: SpeakerId): Promise<void> {
    await this.#db.delete(speakers).where(ownedBy(listenerId, id));
  }

  async removeAll(listenerId: ListenerId): Promise<void> {
    await this.#db.delete(speakers).where(eq(speakers.listenerId, listenerId));
  }

  async markSilent(ids: readonly SpeakerId[], since: Date): Promise<void> {
    await this.#db
      .update(speakers)
      .set({ silentSince: since })
      .where(inArray(speakers.id, [...ids]));
  }

  async markHeard(listenerId: ListenerId, deviceId: string): Promise<void> {
    await this.#db
      .update(speakers)
      .set({ silentSince: null })
      .where(and(eq(speakers.listenerId, listenerId), eq(speakers.deviceId, deviceId)));
  }
}

function ownedBy(listenerId: ListenerId, id: SpeakerId) {
  return and(eq(speakers.listenerId, listenerId), eq(speakers.id, id));
}
