import { randomUUID } from 'node:crypto';
import {
  ANOTHER_AZAN_AFTER_MS,
  type AccountTokens,
  type AlexaLink,
  type AlexaLinkRepository,
  type EventCredentials,
  type FinishedPlan,
  type Listener,
  type ListenerId,
  type ListenerRepository,
  type ListenerChange,
  type NewListener,
  type Outcome,
  type Play,
  type PlayId,
  type PlayRepository,
  type PolicyRepository,
  type PublishedPolicy,
  type PublishedRecording,
  type RecordingKind,
  type RecordingRepository,
  type ReplaceFrom,
  type ServiceJob,
  type ServiceMonitor,
  type Speaker,
  type SpeakerId,
  type SpeakerRepository,
  type TimingPolicy,
} from '../../src/index.ts';
import { PRAYERS } from '@openazan/times';

/**
 * Fast stand-ins for the Postgres repositories. `packages/adapters` runs the same tests on
 * both, so what holds here holds in production.
 *
 * Each method reads and writes without awaiting in between, so it can't be interrupted.
 */
export class InMemoryDatabase {
  readonly listeners = new Map<ListenerId, StoredListener>();
  readonly links = new Map<ListenerId, AlexaLink>();
  readonly speakers = new Map<SpeakerId, Speaker>();
  readonly plays = new Map<string, Play>();
  readonly tokens = new Map<string, ListenerId>();
  tokensTidiedTimes = 0;
  policy: PublishedPolicy | undefined;
  readonly recordings = new Map<RecordingKind, PublishedRecording>();
  readonly lastBeats: Partial<Record<ServiceJob, Date>> = {};
}

interface StoredListener {
  readonly listener: Listener;
  readonly accountHash: string;
  readonly plannedUntil?: Date | undefined;
  readonly triedAt?: Date;
  readonly policyVersion?: number;
}

export class InMemoryListenerRepository implements ListenerRepository {
  readonly #db: InMemoryDatabase;

  constructor(db: InMemoryDatabase) {
    this.#db = db;
  }

  create({ accountHash, email, locale, consentedAt }: NewListener) {
    const existing = this.#all().find((stored) => stored.accountHash === accountHash);
    if (existing) return Promise.resolve(existing.listener);

    const id = randomUUID() as ListenerId;
    const listener: Listener = {
      id,
      email,
      locale,
      consentedAt,
      prayers: PRAYERS,
      emailAlerts: true,
    };
    this.#db.listeners.set(id, { listener, accountHash });
    return Promise.resolve(listener);
  }

  find(id: ListenerId) {
    return Promise.resolve(this.#db.listeners.get(id)?.listener);
  }

  findByAccount(accountHash: string) {
    const found = this.#all().find((stored) => stored.accountHash === accountHash);
    return Promise.resolve(found?.listener);
  }

  findByEmail(email: string) {
    const found = this.#all().find(
      ({ listener }) => listener.email.toLowerCase() === email.toLowerCase(),
    );
    return Promise.resolve(found?.listener);
  }

  update(id: ListenerId, change: ListenerChange) {
    const stored = this.#db.listeners.get(id);
    if (stored) {
      const listener = { ...stored.listener, ...change };
      const outdated = (change.city ?? change.prayers) && { plannedUntil: undefined };
      this.#db.listeners.set(id, { ...stored, listener, ...outdated });
    }
    return Promise.resolve();
  }

  remove(id: ListenerId) {
    this.#db.listeners.delete(id);
    this.#db.links.delete(id);
    for (const [key, speaker] of this.#db.speakers) {
      if (speaker.listenerId === id) this.#db.speakers.delete(key);
    }
    for (const [key, play] of this.#db.plays) {
      if (play.id.listenerId === id) this.#db.plays.delete(key);
    }
    for (const [token, owner] of this.#db.tokens) {
      if (owner === id) this.#db.tokens.delete(token);
    }
    return Promise.resolve();
  }

  listNeedingPlan(until: Date, policyVersion: number, limit: number) {
    const due = this.#all()
      .filter(
        ({ listener, plannedUntil, policyVersion: plannedWith }) =>
          this.#db.links.has(listener.id) &&
          listener.city &&
          (!plannedUntil || plannedUntil < until || plannedWith !== policyVersion),
      )
      .sort((a, b) => (a.triedAt?.getTime() ?? 0) - (b.triedAt?.getTime() ?? 0));
    return Promise.resolve(due.slice(0, limit).map(({ listener }) => listener.id));
  }

  beginPlan(id: ListenerId, triedAt: Date) {
    const stored = this.#db.listeners.get(id);
    if (stored) this.#db.listeners.set(id, { ...stored, triedAt });
    return Promise.resolve(stored?.listener);
  }

  finishPlan(id: ListenerId, { begunAt, until, policyVersion }: FinishedPlan) {
    const stored = this.#db.listeners.get(id);
    if (stored) {
      const isLatest = stored.triedAt?.getTime() === begunAt.getTime();
      const plannedUntil = isLatest ? until : undefined;
      this.#db.listeners.set(id, { ...stored, plannedUntil, policyVersion });
    }
    return Promise.resolve();
  }

  #all(): StoredListener[] {
    return [...this.#db.listeners.values()];
  }
}

export class InMemoryAlexaLinkRepository implements AlexaLinkRepository {
  readonly #db: InMemoryDatabase;

  constructor(db: InMemoryDatabase) {
    this.#db = db;
  }

  save(link: AlexaLink) {
    this.#db.links.set(link.listenerId, link);
    return Promise.resolve();
  }

  updateCredentials(listenerId: ListenerId, credentials: EventCredentials) {
    const link = this.#db.links.get(listenerId);
    if (link) this.#db.links.set(listenerId, { ...link, credentials });
    return Promise.resolve();
  }

  find(listenerId: ListenerId) {
    return Promise.resolve(this.#db.links.get(listenerId));
  }

  remove(listenerId: ListenerId) {
    this.#db.links.delete(listenerId);
    return Promise.resolve();
  }

  has(listenerId: ListenerId) {
    return Promise.resolve(this.#db.links.has(listenerId));
  }
}

export class InMemorySpeakerRepository implements SpeakerRepository {
  readonly #db: InMemoryDatabase;

  constructor(db: InMemoryDatabase) {
    this.#db = db;
  }

  remember(listenerId: ListenerId, deviceId: string, at: Date) {
    if (!this.#find(listenerId, deviceId)) {
      const id = randomUUID() as SpeakerId;
      this.#db.speakers.set(id, { id, listenerId, deviceId, firstSeenAt: at });
    }
    return Promise.resolve();
  }

  list(listenerId: ListenerId) {
    const speakers = [...this.#db.speakers.values()].filter(
      (speaker) => speaker.listenerId === listenerId,
    );
    return Promise.resolve(
      speakers.sort((a, b) => a.firstSeenAt.getTime() - b.firstSeenAt.getTime()),
    );
  }

  rename(listenerId: ListenerId, id: SpeakerId, name: string) {
    const speaker = this.#db.speakers.get(id);
    if (speaker?.listenerId === listenerId)
      this.#db.speakers.set(id, { ...speaker, name });
    return Promise.resolve();
  }

  remove(listenerId: ListenerId, id: SpeakerId) {
    if (this.#db.speakers.get(id)?.listenerId === listenerId)
      this.#db.speakers.delete(id);
    return Promise.resolve();
  }

  removeAll(listenerId: ListenerId) {
    for (const [id, speaker] of this.#db.speakers) {
      if (speaker.listenerId === listenerId) this.#db.speakers.delete(id);
    }
    return Promise.resolve();
  }

  markSilent(ids: readonly SpeakerId[], since: Date) {
    for (const id of ids) {
      const speaker = this.#db.speakers.get(id);
      if (speaker) this.#db.speakers.set(id, { ...speaker, silentSince: since });
    }
    return Promise.resolve();
  }

  markHeard(listenerId: ListenerId, deviceId: string) {
    const speaker = this.#find(listenerId, deviceId);
    if (speaker) {
      const { silentSince: _, ...heard } = speaker;
      this.#db.speakers.set(speaker.id, heard);
    }
    return Promise.resolve();
  }

  #find(listenerId: ListenerId, deviceId: string): Speaker | undefined {
    return [...this.#db.speakers.values()].find(
      (speaker) => speaker.listenerId === listenerId && speaker.deviceId === deviceId,
    );
  }
}

export class InMemoryPlayRepository implements PlayRepository {
  readonly #db: InMemoryDatabase;

  constructor(db: InMemoryDatabase) {
    this.#db = db;
  }

  schedule(
    listenerId: ListenerId,
    plays: readonly Play[],
    { now, fromDate, hasMoved }: ReplaceFrom,
  ) {
    for (const play of this.#all()) {
      const isReplaceable =
        play.kind === 'azan' && play.trippedAt.length === 0 && play.dueAt > now;
      if (
        play.id.listenerId === listenerId &&
        isReplaceable &&
        play.id.slot >= fromDate
      ) {
        this.#db.plays.delete(keyOf(play.id));
      }
    }
    for (const play of plays) {
      const old = this.#get(play.id);
      const isAnotherAzan =
        hasMoved &&
        old?.outcome &&
        play.dueAt.getTime() - old.dueAt.getTime() >= ANOTHER_AZAN_AFTER_MS;
      if (isAnotherAzan) this.#db.plays.delete(keyOf(play.id));
      void this.add(play);
    }
    return Promise.resolve();
  }

  add(play: Play) {
    if (!this.#get(play.id)) this.#db.plays.set(keyOf(play.id), play);
    return Promise.resolve();
  }

  find(id: PlayId) {
    return Promise.resolve(this.#get(id));
  }

  findOpenDueBefore(instant: Date) {
    const open = this.#all().filter((play) => !play.outcome && play.dueAt < instant);
    return Promise.resolve(open.map(({ id }) => id));
  }

  listBetween(listenerId: ListenerId, from: Date, to: Date) {
    const plays = this.#all().filter(
      ({ id, dueAt }) => id.listenerId === listenerId && dueAt >= from && dueAt <= to,
    );
    return Promise.resolve(plays.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime()));
  }

  claimTrip({ id, trippedAt }: Play, at: Date) {
    const stored = this.#get(id);
    const isFirst =
      stored && !stored.outcome && stored.trippedAt.length === trippedAt.length;
    if (!isFirst) return Promise.resolve(false);
    this.#change(id, { trippedAt: [...stored.trippedAt, at] });
    return Promise.resolve(true);
  }

  markAccepted(id: PlayId, at: Date) {
    this.#change(id, { acceptedAt: this.#get(id)?.acceptedAt ?? at });
    return Promise.resolve();
  }

  markCleared({ id, clearedAt }: Play, at: Date) {
    const stored = this.#get(id);
    if (stored?.clearedAt.length === clearedAt.length) {
      this.#change(id, { clearedAt: [...stored.clearedAt, at] });
    }
    return Promise.resolve();
  }

  markOpened(id: PlayId, deviceId: string, at: Date) {
    this.#change(id, { openedAt: { [deviceId]: at, ...this.#get(id)?.openedAt } });
    return Promise.resolve();
  }

  markStarted(id: PlayId, deviceId: string, at: Date) {
    this.#change(id, { startedAt: { [deviceId]: at, ...this.#get(id)?.startedAt } });
    return Promise.resolve();
  }

  close(id: PlayId, outcome: Outcome) {
    const stored = this.#get(id);
    if (!stored || stored.outcome) return Promise.resolve(false);
    this.#change(id, { outcome });
    return Promise.resolve(true);
  }

  removeOpen(listenerId: ListenerId) {
    return this.#removeWhere(
      ({ id, outcome }) => id.listenerId === listenerId && !outcome,
    );
  }

  removeDueBefore(instant: Date) {
    return this.#removeWhere(({ dueAt }) => dueAt < instant);
  }

  #removeWhere(matches: (play: Play) => boolean) {
    for (const play of this.#all().filter(matches)) this.#db.plays.delete(keyOf(play.id));
    return Promise.resolve();
  }

  #all(): Play[] {
    return [...this.#db.plays.values()];
  }

  #get(id: PlayId): Play | undefined {
    return this.#db.plays.get(keyOf(id));
  }

  #change(id: PlayId, change: Partial<Play>) {
    const stored = this.#get(id);
    if (stored) this.#db.plays.set(keyOf(id), { ...stored, ...change });
  }
}

export class InMemoryPolicyRepository implements PolicyRepository {
  readonly #db: InMemoryDatabase;

  constructor(db: InMemoryDatabase) {
    this.#db = db;
  }

  current() {
    return Promise.resolve(this.#db.policy);
  }

  publish(policy: TimingPolicy) {
    this.#db.policy = { version: (this.#db.policy?.version ?? 0) + 1, policy };
    return Promise.resolve();
  }
}

export class InMemoryRecordingRepository implements RecordingRepository {
  readonly #db: InMemoryDatabase;

  constructor(db: InMemoryDatabase) {
    this.#db = db;
  }

  current(kind: RecordingKind) {
    return Promise.resolve(this.#db.recordings.get(kind));
  }

  publish(recording: PublishedRecording) {
    this.#db.recordings.set(recording.kind, recording);
    return Promise.resolve();
  }

  withdraw(kind: RecordingKind) {
    this.#db.recordings.delete(kind);
    return Promise.resolve();
  }
}

export class InMemoryServiceMonitor implements ServiceMonitor {
  readonly #db: InMemoryDatabase;

  constructor(db: InMemoryDatabase) {
    this.#db = db;
  }

  beat(job: ServiceJob, at: Date) {
    this.#db.lastBeats[job] = at;
    return Promise.resolve();
  }

  lastBeats() {
    return Promise.resolve(this.#db.lastBeats);
  }

  /** Counts well enough for the tests of this package. The real one has tests of its own. */
  summary(from: Date, to: Date) {
    const azans = [...this.#db.plays.values()].filter(
      ({ kind, dueAt }) => kind === 'azan' && dueAt >= from && dueAt <= to,
    );
    const count = (outcome: Outcome) =>
      azans.filter((play) => play.outcome === outcome).length;
    const prayers = PRAYERS.slice(0, 1).map((prayer) => ({
      prayer,
      planned: azans.length,
      played: count('played'),
      missed: count('missed'),
    }));
    return Promise.resolve({
      listeners: this.#db.listeners.size,
      linkedListeners: this.#db.links.size,
      silentSpeakers: 0,
      withoutPlan: 0,
      prayers,
    });
  }
}

export class InMemoryAccountTokens implements AccountTokens {
  readonly #db: InMemoryDatabase;

  constructor(db: InMemoryDatabase) {
    this.#db = db;
  }

  findListener(accessToken: string) {
    return Promise.resolve(this.#db.tokens.get(accessToken));
  }

  revokeOthers(accessToken: string) {
    const owner = this.#db.tokens.get(accessToken);
    return this.#removeWhere((token, id) => id === owner && token !== accessToken);
  }

  async revokeAll(listenerId: ListenerId) {
    await this.#removeWhere((_, id) => id === listenerId);
  }

  /** These tokens never expire, so a test only has to see that we asked. */
  removeExpired() {
    this.#db.tokensTidiedTimes += 1;
    return Promise.resolve();
  }

  /** Returns false if nothing matched. */
  #removeWhere(matches: (token: string, listenerId: ListenerId) => boolean) {
    const found = [...this.#db.tokens].filter(([token, id]) => matches(token, id));
    for (const [token] of found) this.#db.tokens.delete(token);
    return Promise.resolve(found.length > 0);
  }
}

function keyOf({ listenerId, slot }: PlayId): string {
  return `${listenerId}/${slot}`;
}
