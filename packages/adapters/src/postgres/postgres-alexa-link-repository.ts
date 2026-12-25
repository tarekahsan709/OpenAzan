import { eq } from 'drizzle-orm';
import type { AlexaLink, AlexaLinkRepository, ListenerId } from '@openazan/core';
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
    return (
      row && {
        listenerId,
        region: row.region,
        credentials: {
          accessToken: this.#secretBox.open(row.accessToken),
          refreshToken: this.#secretBox.open(row.refreshToken),
          expiresAt: row.expiresAt,
        },
      }
    );
  }

  async remove(listenerId: ListenerId): Promise<void> {
    await this.#db.delete(alexaLinks).where(eq(alexaLinks.listenerId, listenerId));
  }
}
