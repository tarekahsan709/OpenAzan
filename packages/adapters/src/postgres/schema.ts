import { sql } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgSchema,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import type {
  AlexaRegion,
  ListenerId,
  Locale,
  Outcome,
  PlayKind,
  RecordingKind,
  ServiceJob,
  SpeakerId,
  TimingPolicy,
} from '@openazan/core';
import type { Prayer } from '@openazan/times';

/**
 * The azan service's own tables. The admin panel keeps its content in a schema of its own, and
 * goes through `packages/core` for anything here, so neither side can break the other.
 */
export const azan = pgSchema('azan');

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

const listenerId = () =>
  uuid('listener_id')
    .$type<ListenerId>()
    .notNull()
    .references(() => listeners.id, { onDelete: 'cascade' });

export const listeners = azan.table(
  'listeners',
  {
    id: uuid().$type<ListenerId>().primaryKey().defaultRandom(),
    accountHash: text('account_hash').notNull().unique(),
    email: text().notNull(),
    locale: text().$type<Locale>().notNull(),
    cityName: text('city_name'),
    country: text(),
    latitude: doublePrecision(),
    longitude: doublePrecision(),
    timeZone: text('time_zone'),
    prayers: text().array().$type<Prayer[]>().notNull(),
    emailAlerts: boolean('email_alerts').notNull(),
    consentedAt: instant('consented_at').notNull(),
    plannedUntil: instant('planned_until'),
    plannedPolicy: integer('planned_policy'),
    planTriedAt: instant('plan_tried_at'),
  },
  (table) => [
    index('listeners_planned_until').on(table.plannedUntil),
    index('listeners_email').on(sql`lower(${table.email})`),
  ],
);

export const alexaLinks = azan.table('alexa_links', {
  listenerId: listenerId().primaryKey(),
  region: text().$type<AlexaRegion>().notNull(),
  /** Encrypted. See `system/secret-box.ts`. */
  accessToken: text('access_token').notNull(),
  refreshToken: text('refresh_token').notNull(),
  expiresAt: instant('expires_at').notNull(),
});

export const speakers = azan.table(
  'speakers',
  {
    id: uuid().$type<SpeakerId>().primaryKey().defaultRandom(),
    listenerId: listenerId(),
    deviceId: text('device_id').notNull(),
    name: text(),
    firstSeenAt: instant('first_seen_at').notNull(),
    silentSince: instant('silent_since'),
  },
  (table) => [unique('speakers_device').on(table.listenerId, table.deviceId)],
);

export const plays = azan.table(
  'plays',
  {
    listenerId: listenerId(),
    slot: text().notNull(),
    kind: text().$type<PlayKind>().notNull(),
    prayer: text().$type<Prayer>(),
    dueAt: instant('due_at').notNull(),
    trippedAt: instant('tripped_at')
      .array()
      .notNull()
      .default(sql`'{}'`),
    acceptedAt: instant('accepted_at'),
    clearedAt: instant('cleared_at')
      .array()
      .notNull()
      .default(sql`'{}'`),
    outcome: text().$type<Outcome>(),
  },
  (table) => [
    primaryKey({ columns: [table.listenerId, table.slot] }),
    // The sender reads this every minute, so it holds open plays only.
    index('plays_open')
      .on(table.dueAt)
      .where(sql`${table.outcome} is null`),
    index('plays_by_listener').on(table.listenerId, table.dueAt),
    // For the dashboard, and for removing old plays.
    index('plays_due_at').on(table.dueAt),
  ],
);

/** What each speaker did for a play. */
export const playSpeakers = azan.table(
  'play_speakers',
  {
    listenerId: uuid('listener_id').$type<ListenerId>().notNull(),
    slot: text().notNull(),
    deviceId: text('device_id').notNull(),
    openedAt: instant('opened_at'),
    startedAt: instant('started_at'),
  },
  (table) => [
    primaryKey({ columns: [table.listenerId, table.slot, table.deviceId] }),
    foreignKey({
      columns: [table.listenerId, table.slot],
      foreignColumns: [plays.listenerId, plays.slot],
    }).onDelete('cascade'),
  ],
);

/** Every timing policy an admin has published. The latest one counts. */
export const policies = azan.table('policies', {
  version: serial().primaryKey(),
  policy: jsonb().$type<TimingPolicy>().notNull(),
  publishedAt: instant('published_at').notNull(),
});

export const recordings = azan.table('recordings', {
  kind: text().$type<RecordingKind>().primaryKey(),
  title: text().notNull(),
  fileKey: text('file_key').notNull(),
  publishedAt: instant('published_at').notNull(),
});

/** When each job that runs by the clock last started. */
export const heartbeat = azan.table('heartbeat', {
  job: text().$type<ServiceJob>().primaryKey(),
  at: instant('at').notNull(),
});

/** Codes and tokens we give Alexa so it can act for a listener. Stored as hashes only. */
export const accountCodes = azan.table('account_codes', {
  codeHash: text('code_hash').primaryKey(),
  listenerId: listenerId(),
  redirectUri: text('redirect_uri').notNull(),
  codeChallenge: text('code_challenge'),
  expiresAt: instant('expires_at').notNull(),
});

/** One per time a listener links Alexa. It lasts until they unlink, or link another. */
export const accountGrants = azan.table(
  'account_grants',
  {
    refreshHash: text('refresh_hash').primaryKey(),
    listenerId: listenerId(),
  },
  (table) => [index('account_grants_listener').on(table.listenerId)],
);

export const accountTokens = azan.table(
  'account_tokens',
  {
    accessHash: text('access_hash').primaryKey(),
    refreshHash: text('refresh_hash')
      .notNull()
      .references(() => accountGrants.refreshHash, { onDelete: 'cascade' }),
    expiresAt: instant('expires_at').notNull(),
  },
  (table) => [index('account_tokens_grant').on(table.refreshHash)],
);
