import { desc, eq } from 'drizzle-orm';
import type {
  PolicyRepository,
  PublishedPolicy,
  PublishedRecording,
  RecordingKind,
  RecordingRepository,
  TimingPolicy,
} from '@openazan/core';
import type { Database } from './database.ts';
import { policies, recordings } from './schema.ts';

export class PostgresPolicyRepository implements PolicyRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async current(): Promise<PublishedPolicy | undefined> {
    const [latest] = await this.#db
      .select({ version: policies.version, policy: policies.policy })
      .from(policies)
      .orderBy(desc(policies.version))
      .limit(1);
    return latest;
  }

  async publish(policy: TimingPolicy, at: Date): Promise<void> {
    await this.#db.insert(policies).values({ policy, publishedAt: at });
  }
}

export class PostgresRecordingRepository implements RecordingRepository {
  readonly #db: Database;

  constructor(db: Database) {
    this.#db = db;
  }

  async current(kind: RecordingKind): Promise<PublishedRecording | undefined> {
    const [row] = await this.#db
      .select()
      .from(recordings)
      .where(eq(recordings.kind, kind));
    return row && { kind: row.kind, title: row.title, fileKey: row.fileKey };
  }

  async publish({ kind, title, fileKey }: PublishedRecording, at: Date): Promise<void> {
    const change = { title, fileKey, publishedAt: at };
    await this.#db
      .insert(recordings)
      .values({ kind, ...change })
      .onConflictDoUpdate({ target: recordings.kind, set: change });
  }

  async withdraw(fileKey: string): Promise<void> {
    await this.#db.delete(recordings).where(eq(recordings.fileKey, fileKey));
  }
}
