import {
  Accounts,
  AdvancePlay,
  CheckHealth,
  GetOverview,
  LinkAlexa,
  OpenSkill,
  PlanAzans,
  RecordStart,
  RunDueAzans,
  StartTest,
  TidyUp,
  UnlinkAlexa,
  type Clock,
  type Listener,
  type ListenerId,
  type MissedAzan,
  type Ports,
} from '../../src/index.ts';
import { LISTENER, linkFor, secondsAfter, silentLogger, TIMING } from './fixtures.ts';
import {
  InMemoryAccountTokens,
  InMemoryAlexaLinkRepository,
  InMemoryDatabase,
  InMemoryListenerRepository,
  InMemoryPlayRepository,
  InMemoryPolicyRepository,
  InMemoryRecordingRepository,
  InMemoryServiceMonitor,
  InMemorySpeakerRepository,
} from './in-memory-ports.ts';
import { PretendAlexa } from './pretend-alexa.ts';

const ROUTINE_DELAY_SECONDS = 2;
const BUFFERING_SECONDS = 1;

/** Runs on JavaScript's own timers, which tests replace with Vitest's. */
export const timerClock: Clock = {
  now: () => new Date(),
  sleepUntil: (instant) =>
    new Promise((resolve) => {
      setTimeout(resolve, Math.max(0, instant.getTime() - Date.now()));
    }),
};

export interface HouseholdOptions {
  readonly listeners?: readonly Listener[];
  readonly speakers?: readonly string[];
}

/** The whole service, with Alexa and a house full of speakers acted out in memory. */
export function createHousehold({
  listeners = [LISTENER],
  speakers = ['kitchen'],
}: HouseholdOptions = {}) {
  const db = new InMemoryDatabase();
  for (const listener of listeners) {
    db.listeners.set(listener.id, { listener, accountHash: listener.id });
    db.links.set(listener.id, linkFor(listener.id));
    db.tokens.set(listener.id, listener.id);
  }
  db.policy = { version: 1, policy: { standard: TIMING, countries: {} } };
  for (const kind of ['fajr', 'standard'] as const) {
    db.recordings.set(kind, { kind, title: kind, fileKey: `${kind}.mp3` });
  }

  const alexa = new PretendAlexa();
  const emails: { listener: Listener; missed: MissedAzan }[] = [];
  /** Who was told that Alexa has disconnected. */
  const farewells: Listener[] = [];
  /** Set this to make the mail server refuse everything. */
  const mailServer = { isDown: false };
  const deliver = (email: () => void) => {
    if (mailServer.isDown) return Promise.reject(new Error('Mail server down'));
    email();
    return Promise.resolve();
  };
  const ports: Ports = {
    clock: timerClock,
    logger: silentLogger,
    listeners: new InMemoryListenerRepository(db),
    links: new InMemoryAlexaLinkRepository(db),
    speakers: new InMemorySpeakerRepository(db),
    plays: new InMemoryPlayRepository(db),
    policies: new InMemoryPolicyRepository(db),
    recordings: new InMemoryRecordingRepository(db),
    monitor: new InMemoryServiceMonitor(db),
    accountTokens: new InMemoryAccountTokens(db),
    files: { urlFor: (key) => Promise.resolve(`https://audio.example/${key}`) },
    sensor: alexa,
    credentials: {
      exchange: (code) => Promise.resolve(linkFor(code as ListenerId).credentials),
    },
    skillSwitch: alexa,
    mailer: {
      sendMissedAzan: (listener, missed) =>
        deliver(() => emails.push({ listener, missed })),
      sendAlexaDisconnected: (listener) => deliver(() => farewells.push(listener)),
    },
  };

  const planAzans = new PlanAzans(ports);
  const unlinkAlexa = new UnlinkAlexa(ports);
  const advancePlay = new AdvancePlay(ports, unlinkAlexa);
  const openSkill = new OpenSkill(ports);
  const recordStart = new RecordStart(ports);

  /** What the saved routine does on one speaker: open the skill, then play what it says. */
  async function runRoutine(listenerId: ListenerId, speaker: string) {
    const { clock } = ports;
    await clock.sleepUntil(secondsAfter(clock.now(), ROUTINE_DELAY_SECONDS));
    const result = await openSkill.run(listenerId, speaker);
    if (result.kind !== 'play') return;
    alexa.heard.push({ speaker, prayer: result.play.prayer ?? 'test', url: result.url });
    await clock.sleepUntil(secondsAfter(clock.now(), BUFFERING_SECONDS));
    await recordStart.run(result.play.id, speaker);
  }

  alexa.onMotion = (listenerId) => {
    for (const speaker of speakers) {
      if (!alexa.unplugged.has(speaker)) void runRoutine(listenerId, speaker);
    }
  };

  return {
    db,
    ports,
    alexa,
    emails,
    farewells,
    mailServer,
    openSkill,
    planAzans,
    unlinkAlexa,
    accounts: new Accounts(ports, planAzans, unlinkAlexa),
    checkHealth: new CheckHealth(ports),
    getOverview: new GetOverview(ports),
    linkAlexa: new LinkAlexa(ports, planAzans),
    runDueAzans: new RunDueAzans(ports, advancePlay),
    startTest: new StartTest(ports, advancePlay),
    tidyUp: new TidyUp(ports),
  };
}

export type Household = ReturnType<typeof createHousehold>;

export const slots = ({ db }: Household) =>
  [...db.plays.values()].map(({ id }) => id.slot);

export const dueAt = ({ db }: Household, slot: string) =>
  [...db.plays.values()].find(({ id }) => id.slot === slot)?.dueAt;
