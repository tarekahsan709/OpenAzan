import { createHash } from 'node:crypto';
import { and, eq, gt, lt, ne } from 'drizzle-orm';
import type { AccountTokens, Clock, ListenerId } from '@openazan/core';
import type { Database } from './database.ts';
import { accountCodes, accountGrants, accountTokens } from './schema.ts';

export interface AccountCode {
  readonly code: string;
  readonly listenerId: ListenerId;
  readonly redirectUri: string;
  readonly expiresAt: Date;
  /** Made with SHA-256, the only way we accept. */
  readonly codeChallenge?: string;
}

export interface AccountToken {
  readonly listenerId: ListenerId;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: Date;
}

/**
 * The codes and tokens we hand to Alexa when a listener links their account. Only hashes are
 * stored, so nobody who reads the database can act as a listener.
 */
export class PostgresAccountTokens implements AccountTokens {
  readonly #db: Database;
  readonly #clock: Pick<Clock, 'now'>;

  constructor(db: Database, clock: Pick<Clock, 'now'>) {
    this.#db = db;
    this.#clock = clock;
  }

  async findListener(accessToken: string): Promise<ListenerId | undefined> {
    const [row] = await this.#db
      .select({ listenerId: accountGrants.listenerId })
      .from(accountTokens)
      .innerJoin(accountGrants, eq(accountGrants.refreshHash, accountTokens.refreshHash))
      .where(
        and(
          eq(accountTokens.accessHash, hash(accessToken)),
          gt(accountTokens.expiresAt, this.#clock.now()),
        ),
      );
    return row?.listenerId;
  }

  async findListenerByRefreshToken(
    refreshToken: string,
  ): Promise<ListenerId | undefined> {
    const [row] = await this.#db
      .select()
      .from(accountGrants)
      .where(eq(accountGrants.refreshHash, hash(refreshToken)));
    return row?.listenerId;
  }

  async saveCode({ code, codeChallenge, ...rest }: AccountCode) {
    await this.#db.insert(accountCodes).values({
      ...rest,
      codeHash: hash(code),
      codeChallenge: codeChallenge ?? null,
    });
  }

  async findCode(code: string): Promise<AccountCode | undefined> {
    const [row] = await this.#db
      .select()
      .from(accountCodes)
      .where(eq(accountCodes.codeHash, hash(code)));
    return (
      row && {
        code,
        listenerId: row.listenerId,
        redirectUri: row.redirectUri,
        expiresAt: row.expiresAt,
        ...(row.codeChallenge && { codeChallenge: row.codeChallenge }),
      }
    );
  }

  /** Returns false if the code was already used. */
  async useCode(code: string): Promise<boolean> {
    const used = await this.#db
      .delete(accountCodes)
      .where(eq(accountCodes.codeHash, hash(code)))
      .returning({ codeHash: accountCodes.codeHash });
    return used.length > 0;
  }

  /** Older access tokens stay valid until they expire, as Alexa expects. */
  async saveToken({ listenerId, accessToken, refreshToken, expiresAt }: AccountToken) {
    const refreshHash = hash(refreshToken);
    await this.#db.transaction(async (transaction) => {
      await transaction
        .insert(accountGrants)
        .values({ refreshHash, listenerId })
        .onConflictDoNothing();
      await transaction
        .insert(accountTokens)
        .values({ accessHash: hash(accessToken), refreshHash, expiresAt });
    });
  }

  async revokeOthers(accessToken: string): Promise<boolean> {
    const [kept] = await this.#db
      .select({
        listenerId: accountGrants.listenerId,
        refreshHash: accountGrants.refreshHash,
      })
      .from(accountTokens)
      .innerJoin(accountGrants, eq(accountGrants.refreshHash, accountTokens.refreshHash))
      .where(eq(accountTokens.accessHash, hash(accessToken)));
    if (!kept) return false;
    const revoked = await this.#db
      .delete(accountGrants)
      .where(
        and(
          eq(accountGrants.listenerId, kept.listenerId),
          ne(accountGrants.refreshHash, kept.refreshHash),
        ),
      )
      .returning({ refreshHash: accountGrants.refreshHash });
    return revoked.length > 0;
  }

  async revokeAll(listenerId: ListenerId): Promise<void> {
    await this.#db.delete(accountGrants).where(eq(accountGrants.listenerId, listenerId));
  }

  async removeExpired(): Promise<void> {
    const now = this.#clock.now();
    await this.#db.delete(accountCodes).where(lt(accountCodes.expiresAt, now));
    await this.#db.delete(accountTokens).where(lt(accountTokens.expiresAt, now));
  }
}

/** Tokens are long and random, so a plain hash is as safe as a slow one. */
function hash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
