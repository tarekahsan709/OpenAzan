import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { S3Client } from '@aws-sdk/client-s3';
import { GetParameterCommand, SSMClient } from '@aws-sdk/client-ssm';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { AlexaMotionSensor } from './adapters/alexa/alexa-motion-sensor.ts';
import { eventGatewayUrl } from './adapters/alexa/event-gateway-url.ts';
import { LoginWithAmazon } from './adapters/alexa/login-with-amazon.ts';
import { consoleLogger as logger } from './adapters/console-logger.ts';
import { DynamoHomeRepository } from './adapters/dynamodb/dynamo-home-repository.ts';
import { DynamoPlayRepository } from './adapters/dynamodb/dynamo-play-repository.ts';
import { S3RecordingStore } from './adapters/s3/s3-recording-store.ts';
import { systemClock as clock } from './adapters/system-clock.ts';
import { LinkHome } from './application/link-home.ts';
import { OpenSkill } from './application/open-skill.ts';
import { PlanAzans } from './application/plan-azans.ts';
import { RecordStart } from './application/record-start.ts';
import { RunDueAzans } from './application/run-due-azans.ts';
import { UnlinkHome } from './application/unlink-home.ts';
import { readEnvironment } from './environment.ts';

/** The one place where use cases meet their adapters. */
export function composeService(variables: NodeJS.ProcessEnv = process.env) {
  const environment = readEnvironment(variables);
  const { place, timing, region, skillId, alexaClientId } = environment.settings;

  const database = DynamoDBDocumentClient.from(new DynamoDBClient());
  const homes = new DynamoHomeRepository(database, environment.homesTable);
  const plays = new DynamoPlayRepository(database, environment.playsTable);
  const recordings = new S3RecordingStore(new S3Client(), environment.recordingsBucket);
  const amazon = new LoginWithAmazon({
    clientId: alexaClientId,
    readClientSecret: once(() => readSecret(environment.clientSecretParameter)),
    clock,
  });
  const sensor = new AlexaMotionSensor({
    gatewayUrl: eventGatewayUrl(region),
    amazon,
    homes,
    clock,
  });

  const planAzans = new PlanAzans({ clock, homes, plays, logger, place, timing });
  const unlinkHome = new UnlinkHome({ homes, plays, logger });

  return {
    skillId,
    place,
    clock,
    logger,
    planAzans,
    runDueAzans: new RunDueAzans({ clock, homes, plays, sensor, unlinkHome, logger }),
    linkHome: new LinkHome({
      identifier: amazon,
      credentials: amazon,
      homes,
      planAzans,
      logger,
    }),
    openSkill: new OpenSkill({
      clock,
      identifier: amazon,
      plays,
      recordings,
      place,
      timing,
    }),
    recordStart: new RecordStart({ clock, plays, logger }),
  };
}

export type Service = ReturnType<typeof composeService>;

async function readSecret(name: string): Promise<string> {
  const { Parameter } = await new SSMClient().send(
    new GetParameterCommand({ Name: name, WithDecryption: true }),
  );
  if (!Parameter?.Value) throw new Error(`Parameter ${name} is empty`);
  return Parameter.Value;
}

/** Runs `load` on first use and remembers the result, but not a failure. */
function once<Value>(load: () => Promise<Value>): () => Promise<Value> {
  let loading: Promise<Value> | undefined;
  return () => {
    loading ??= load().catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
    return loading;
  };
}
