import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type {
  AlexaLinkRepository,
  ListenerId,
  ListenerRepository,
  SpeakerRepository,
} from '@openazan/core';
import {
  aPlay,
  DUE,
  InMemoryAlexaLinkRepository,
  InMemoryDatabase,
  InMemoryListenerRepository,
  InMemorySpeakerRepository,
  linkFor,
  LONDON,
  secondsAfter,
  TIMING,
} from '@openazan/core/testing';
import {
  PostgresAccountTokens,
  PostgresAlexaLinkRepository,
  PostgresListenerRepository,
  PostgresPlayRepository,
  PostgresPolicyRepository,
  PostgresRecordingRepository,
  PostgresServiceMonitor,
  PostgresSpeakerRepository,
} from '../../src/postgres/index.ts';
import { alexaLinks, accountTokens as tokenTable } from '../../src/postgres/schema.ts';
import { SecretBox } from '../../src/system/secret-box.ts';
import { startPostgres } from '../support/postgres.ts';

const at = (seconds: number) => secondsAfter(DUE, seconds);
const newcomer = () => ({
  accountHash: crypto.randomUUID(),
  email: `${crypto.randomUUID()}@Example.com`,
  locale: 'ar' as const,
  consentedAt: DUE,
});

let postgres: Awaited<ReturnType<typeof startPostgres>>;
const secretBox = new SecretBox('a secret for tests');
beforeAll(async () => {
  postgres = await startPostgres();
});
afterAll(async () => {
  await postgres.stop();
});

interface Stores {
  readonly listeners: ListenerRepository;
  readonly speakers: SpeakerRepository;
  readonly links: AlexaLinkRepository;
}

const implementations: [string, () => Stores][] = [
  ['in memory', inMemory],
  ['in Postgres', inPostgres],
];

function inMemory(): Stores {
  const db = new InMemoryDatabase();
  return {
    listeners: new InMemoryListenerRepository(db),
    speakers: new InMemorySpeakerRepository(db),
    links: new InMemoryAlexaLinkRepository(db),
  };
}

function inPostgres(): Stores {
  const { database } = postgres;
  return {
    listeners: new PostgresListenerRepository(database),
    speakers: new PostgresSpeakerRepository(database),
    links: new PostgresAlexaLinkRepository(database, secretBox),
  };
}

describe.each(implementations)('listeners and their devices %s', (_, create) => {
  let stores: Stores;
  beforeEach(() => {
    stores = create();
  });

  it('creates one listener per Amazon account and finds them again', async () => {
    const { listeners } = stores;
    const details = newcomer();
    const listener = await listeners.create(details);

    expect(listener).toMatchObject({
      email: details.email,
      locale: 'ar',
      emailAlerts: true,
    });
    expect(listener.prayers).toHaveLength(5);
    expect(await listeners.create(details)).toEqual(listener);
    expect(await listeners.findByAccount(details.accountHash)).toEqual(listener);
    expect(await listeners.findByEmail(details.email.toLowerCase())).toEqual(listener);
    expect(await listeners.find(listener.id)).toEqual(listener);
  });

  it('changes only the settings it is given', async () => {
    const { listeners } = stores;
    const listener = await listeners.create(newcomer());

    await listeners.update(listener.id, { city: LONDON });
    await listeners.update(listener.id, { prayers: ['fajr'], emailAlerts: false });

    expect(await listeners.find(listener.id)).toEqual({
      ...listener,
      city: LONDON,
      prayers: ['fajr'],
      emailAlerts: false,
    });
  });

  it('lists the linked listeners whose plan is missing, short or outdated', async () => {
    const { listeners, links } = stores;
    const listener = await listeners.create(newcomer());
    const isListed = async (until: Date, version: number) =>
      (await listeners.listNeedingPlan(until, version, 1000)).some(
        ({ id }) => id === listener.id,
      );

    expect(await isListed(DUE, 1)).toBe(false);
    await listeners.update(listener.id, { city: LONDON });
    expect(await isListed(DUE, 1)).toBe(false);
    await links.save(linkFor(listener.id));
    expect(await isListed(DUE, 1)).toBe(true);

    await listeners.markPlanned(listener.id, at(100), 1);
    expect(await isListed(at(50), 1)).toBe(false);
    expect(await isListed(at(150), 1)).toBe(true);
    expect(await isListed(at(50), 2)).toBe(true);
  });

  it('saves, replaces and removes an Alexa link', async () => {
    const { listeners, links } = stores;
    const { id } = await listeners.create(newcomer());
    const link = linkFor(id);

    await links.save(link);
    await links.save({ ...link, region: 'NA' });
    expect(await links.find(id)).toEqual({ ...link, region: 'NA' });

    await links.remove(id);
    expect(await links.find(id)).toBeUndefined();
  });

  it('remembers a speaker once and tracks when it goes silent', async () => {
    const { listeners, speakers } = stores;
    const { id } = await listeners.create(newcomer());
    await speakers.remember(id, 'kitchen', at(0));
    await speakers.remember(id, 'kitchen', at(5));
    await speakers.remember(id, 'bedroom', at(1));
    const [kitchen, bedroom] = await speakers.list(id);
    expect(kitchen).toMatchObject({ deviceId: 'kitchen', firstSeenAt: at(0) });
    expect(kitchen).not.toHaveProperty('name');

    await speakers.rename(id, kitchen!.id, 'Kitchen');
    await speakers.markSilent([kitchen!.id, bedroom!.id], at(10));
    await speakers.markHeard(id, 'bedroom');

    expect(await speakers.list(id)).toEqual([
      { ...kitchen, name: 'Kitchen', silentSince: at(10) },
      bedroom,
    ]);
  });

  it("does not let a listener touch someone else's speaker", async () => {
    const { listeners, speakers } = stores;
    const owner = await listeners.create(newcomer());
    const stranger = await listeners.create(newcomer());
    await speakers.remember(owner.id, 'kitchen', at(0));
    const [speaker] = await speakers.list(owner.id);

    await speakers.rename(stranger.id, speaker!.id, 'Mine now');
    await speakers.remove(stranger.id, speaker!.id);

    expect(await speakers.list(owner.id)).toEqual([speaker]);
  });

  it('removes everything with the listener', async () => {
    const { listeners, speakers, links } = stores;
    const { id } = await listeners.create(newcomer());
    await links.save(linkFor(id));
    await speakers.remember(id, 'kitchen', at(0));

    await listeners.remove(id);

    expect(await listeners.find(id)).toBeUndefined();
    expect(await links.find(id)).toBeUndefined();
    expect(await speakers.list(id)).toEqual([]);
  });
});

describe('Postgres only', () => {
  const newListenerId = async (): Promise<ListenerId> =>
    (await inPostgres().listeners.create(newcomer())).id;

  it('never stores Alexa credentials in the clear', async () => {
    const id = await newListenerId();
    const link = linkFor(id);
    await inPostgres().links.save(link);

    const rows = JSON.stringify(await postgres.database.select().from(alexaLinks));

    expect(rows).not.toContain(link.credentials.accessToken);
    expect(rows).not.toContain(link.credentials.refreshToken);
  });

  it('puts the latest timing policy in force', async () => {
    const policies = new PostgresPolicyRepository(postgres.database);
    const policy = { standard: TIMING, countries: {} };
    expect(await policies.current()).toBeUndefined();

    await policies.publish(policy, DUE);
    const first = await policies.current();
    await policies.publish({ ...policy, countries: { GB: TIMING } }, DUE);

    expect(first!.policy).toEqual(policy);
    expect(await policies.current()).toMatchObject({
      version: first!.version + 1,
      policy: { countries: { GB: TIMING } },
    });
  });

  it('puts one recording of each kind on air, and takes it off', async () => {
    const recordings = new PostgresRecordingRepository(postgres.database);
    await recordings.publish({ kind: 'standard', title: 'Old', fileKey: 'old.mp3' }, DUE);
    const current = { kind: 'standard', title: 'New', fileKey: 'new.mp3' } as const;
    await recordings.publish(current, DUE);
    await recordings.withdraw('old.mp3');
    expect(await recordings.current('standard')).toEqual(current);

    await recordings.withdraw('new.mp3');
    expect(await recordings.current('standard')).toBeUndefined();
  });

  it('summarises how the azans went', async () => {
    const id = await newListenerId();
    const { database } = postgres;
    const plays = new PostgresPlayRepository(database);
    const monitor = new PostgresServiceMonitor(database);
    for (const [day, outcome] of [
      [1, 'played'],
      [2, 'missed'],
    ] as const) {
      const slot = `2027-02-0${day}/asr`;
      const play = { ...aPlay({}, 'asr'), id: { listenerId: id, slot }, dueAt: at(day) };
      await plays.add(play);
      if (outcome === 'played') {
        await plays.markStarted(play.id, 'kitchen', at(day + 3));
        await plays.markStarted(play.id, 'bedroom', at(day + 4.5));
      }
      await plays.close(play.id, outcome);
    }
    await monitor.beat(at(0));
    await monitor.beat(at(60));

    const summary = await monitor.summary(at(0), at(10));

    expect(summary.prayers).toEqual([
      { prayer: 'asr', planned: 2, played: 1, missed: 1, slowestStartMs: 4500 },
    ]);
    expect(summary.listeners).toBeGreaterThan(0);
    expect(await monitor.lastBeat()).toEqual(at(60));
  });

  it('accepts a token until it expires, and a code only once', async () => {
    const id = await newListenerId();
    let now = DUE;
    const tokens = new PostgresAccountTokens(postgres.database, { now: () => now });
    const [code, accessToken, refreshToken] = [1, 2, 3].map(() =>
      randomBytes(32).toString('hex'),
    ) as [string, string, string];
    const redirectUri = 'https://pitangui.amazon.com/api/skill/link/M1';
    const accountCode = { code, listenerId: id, redirectUri, expiresAt: at(60) };

    await tokens.saveCode(accountCode);
    expect(await tokens.findCode(code)).toEqual(accountCode);
    expect([await tokens.useCode(code), await tokens.useCode(code)]).toEqual([
      true,
      false,
    ]);

    await tokens.saveToken({
      listenerId: id,
      accessToken,
      refreshToken,
      expiresAt: at(3600),
    });
    expect(await tokens.findListener(accessToken)).toBe(id);
    expect(await tokens.findListener('made up')).toBeUndefined();
    const stored = JSON.stringify(await postgres.database.select().from(tokenTable));
    expect(stored).not.toContain(accessToken);

    now = at(3601);
    await tokens.removeExpired();
    expect(await tokens.findListener(accessToken)).toBeUndefined();
    expect(await tokens.findListenerByRefreshToken(refreshToken)).toBe(id);
  });
});

describe('SecretBox', () => {
  it('opens what it sealed, and nothing else', () => {
    const sealed = secretBox.seal('token');

    expect(secretBox.open(sealed)).toBe('token');
    expect(secretBox.seal('token')).not.toBe(sealed);
    expect(() => new SecretBox('another secret').open(sealed)).toThrow();
    expect(() => secretBox.open(`${sealed.slice(0, -4)}AAAA`)).toThrow();
  });
});
