import { eq } from 'drizzle-orm';
import type {
  AlexaLink,
  AlexaLinkRepository,
  EventCredentials,
  ListenerId,
} from '@openazan/core';
import type { SecretBox } from '../system/secret-box.ts';
import type { Database } from './database.ts';
import { alexaLinks } from './schema.ts';

/** Keeps Alexa credentials encrypted, so they are readable only with the app's secret. */
export class PostgresAlexaLinkRepository implements AlexaLinkRepository {
  readonly #db: Database;
  readonly #secretBox: SecretBox;

  constructor(db: Database, secretBox: SecretBox) {
    this.#db = db;
    this.#secretBox = secretBox;
  }

  async save({ listenerId, region, credentials }: AlexaLink): Promise<void> {
    const row = {
      region,
      accessToken: this.#secretBox.seal(credentials.accessToken),
      refreshToken: this.#secretBox.seal(credentials.refreshToken),
      expiresAt: credentials.expiresAt,
    };
    await this.#db
      .insert(alexaLinks)
      .values({ listenerId, ...row })
      .onConflictDoUpdate({ target: alexaLinks.listenerId, set: row });
  }

  async find(listenerId: ListenerId): Promise<AlexaLink | undefined> {
    const [row] = await this.#db
      .select()
      .from(alexaLinks)
      .where(eq(alexaLinks.listenerId, listenerId));
    const credentials = row && this.#open(row);
    return credentials && { listenerId, region: row.region, credentials };
  }

  async remove(listenerId: ListenerId): Promise<boolean> {
    const removed = await this.#db
      .delete(alexaLinks)
      .where(eq(alexaLinks.listenerId, listenerId))
      .returning({ listenerId: alexaLinks.listenerId });
    return removed.length > 0;
  }

  /** After the app's secret has changed, nothing sealed with the old one can be opened. */
  #open(row: typeof alexaLinks.$inferSelect): EventCredentials | undefined {
    try {
      return {
        accessToken: this.#secretBox.open(row.accessToken),
        refreshToken: this.#secretBox.open(row.refreshToken),
        expiresAt: row.expiresAt,
      };
    } catch {
      return undefined;
    }
  }
}
