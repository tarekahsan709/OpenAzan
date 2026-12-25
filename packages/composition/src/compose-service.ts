import {
  AlexaMotionSensor,
  AMAZON,
  LoginWithAmazon,
  pretendAmazon,
} from '@openazan/adapters/amazon';
import { SmtpAlertMailer } from '@openazan/adapters/email';
import {
  connect,
  PostgresAccountTokens,
  PostgresAlexaLinkRepository,
  PostgresListenerRepository,
  PostgresPlayRepository,
  PostgresPolicyRepository,
  PostgresRecordingRepository,
  PostgresServiceMonitor,
  PostgresSpeakerRepository,
} from '@openazan/adapters/postgres';
import { S3FileStorage } from '@openazan/adapters/storage';
import { consoleLogger, SecretBox, systemClock } from '@openazan/adapters/system';
import type { ServiceConfig } from '@openazan/config';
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
  type Ports,
} from '@openazan/core';

/** Connects every use case to the real world. Nothing here does any work by itself. */
export function composeService(config: ServiceConfig) {
  const { database, pool, close } = connect(config.databaseUrl);
  const clock = systemClock;
  const endpoints = config.pretendServicesUrl
    ? pretendAmazon(config.pretendServicesUrl)
    : AMAZON;

  const links = new PostgresAlexaLinkRepository(
    database,
    new SecretBox(config.appSecret),
  );
  /** The skill's own Amazon client, which may link accounts and send sensor events. */
  const skillClient = new LoginWithAmazon({ ...config.alexa, endpoints, clock });

  const ports = {
    clock,
    logger: consoleLogger,
    links,
    listeners: new PostgresListenerRepository(database),
    speakers: new PostgresSpeakerRepository(database),
    plays: new PostgresPlayRepository(database),
    policies: new PostgresPolicyRepository(database),
    recordings: new PostgresRecordingRepository(database),
    monitor: new PostgresServiceMonitor(database),
    accountTokens: new PostgresAccountTokens(database, clock),
    files: new S3FileStorage(config.storage),
    sensor: new AlexaMotionSensor({ endpoints, amazon: skillClient, links, clock }),
    credentials: skillClient,
    mailer: new SmtpAlertMailer({
      url: config.email.smtpUrl,
      from: config.email.from,
      appUrl: config.appUrl,
    }),
  } satisfies Ports;

  const planAzans = new PlanAzans(ports);
  const unlinkAlexa = new UnlinkAlexa(ports);
  const advancePlay = new AdvancePlay(ports, unlinkAlexa);

  return {
    ports,
    endpoints,
    skillClient,
    planAzans,
    unlinkAlexa,
    accounts: new Accounts(ports, planAzans),
    checkHealth: new CheckHealth(ports),
    getOverview: new GetOverview(ports),
    linkAlexa: new LinkAlexa(ports, planAzans),
    openSkill: new OpenSkill(ports),
    recordStart: new RecordStart(ports),
    runDueAzans: new RunDueAzans(ports, advancePlay),
    startTest: new StartTest(ports, advancePlay),
    tidyUp: new TidyUp(ports),
    databasePool: pool,
    /** Closes the database connections. The service can't be used after this. */
    close,
  };
}

export type Service = ReturnType<typeof composeService>;
