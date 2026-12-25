import {
  AlexaAccess,
  AlexaMotionSensor,
  AlexaSkillSwitch,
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
  withoutQueryValues,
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

  // Every store with something about a listener is wrapped, so its errors can be logged.
  const links = withoutQueryValues(
    new PostgresAlexaLinkRepository(database, new SecretBox(config.appSecret)),
  );
  const accountTokens = withoutQueryValues(new PostgresAccountTokens(database, clock));
  /** The skill's own Amazon client, which may link accounts and send sensor events. */
  const skillClient = new LoginWithAmazon({ ...config.alexa, endpoints, clock });

  const access = new AlexaAccess({ amazon: skillClient, links, clock });

  const ports: Ports = {
    clock,
    logger: consoleLogger,
    links,
    listeners: withoutQueryValues(new PostgresListenerRepository(database)),
    speakers: withoutQueryValues(new PostgresSpeakerRepository(database)),
    plays: withoutQueryValues(new PostgresPlayRepository(database)),
    policies: new PostgresPolicyRepository(database),
    recordings: new PostgresRecordingRepository(database),
    monitor: new PostgresServiceMonitor(database),
    accountTokens,
    files: new S3FileStorage(config.storage),
    sensor: new AlexaMotionSensor({ endpoints, access, clock }),
    credentials: skillClient,
    skillSwitch: new AlexaSkillSwitch({
      skillId: config.alexa.skillId,
      endpoints,
      access,
    }),
    mailer: new SmtpAlertMailer({
      url: config.email.smtpUrl,
      from: config.email.from,
      appUrl: config.appUrl,
    }),
  };

  const planAzans = new PlanAzans(ports);
  const unlinkAlexa = new UnlinkAlexa(ports);
  const advancePlay = new AdvancePlay(ports, unlinkAlexa);

  return {
    ports,
    endpoints,
    skillClient,
    /** The whole store of tokens, for the website, which issues them. */
    accountTokens,
    planAzans,
    accounts: new Accounts(ports, planAzans, unlinkAlexa),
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
