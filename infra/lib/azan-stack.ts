import { CfnOutput, Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import {
  AttributeType,
  ProjectionType,
  TableEncryptionV2,
  TableV2,
} from 'aws-cdk-lib/aws-dynamodb';
import { ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { BlockPublicAccess, Bucket } from 'aws-cdk-lib/aws-s3';
import { Schedule, ScheduleExpression } from 'aws-cdk-lib/aws-scheduler';
import { LambdaInvoke } from 'aws-cdk-lib/aws-scheduler-targets';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';
import type { EnvironmentVariables } from '@openazan/azan-service/environment';
import type { Settings } from '@openazan/azan-service/settings';
import { OPEN_PLAYS_INDEX } from '@openazan/azan-service/table-names';
import { AzanFunction } from './azan-function.ts';

/** You create this by hand, because CloudFormation can't create encrypted parameters. */
const CLIENT_SECRET_PARAMETER = '/openazan/alexa-client-secret';

export interface AzanStackProps {
  readonly settings: Settings;
}

/** Everything the azan service needs on AWS, in the one region that serves its listeners. */
export class AzanStack extends Stack {
  constructor(scope: Construct, id: string, { settings }: AzanStackProps) {
    super(scope, id, {
      env: { region: settings.region },
      description: 'OpenAzan: plays the azan on Alexa speakers at prayer times',
    });

    const homes = new TableV2(this, 'Homes', {
      partitionKey: { name: 'id', type: AttributeType.STRING },
      // Holds Alexa credentials, so it is encrypted with a key in your own account.
      encryption: TableEncryptionV2.awsManagedKey(),
      removalPolicy: RemovalPolicy.DESTROY,
    });
    const plays = new TableV2(this, 'Plays', {
      partitionKey: { name: 'homeId', type: AttributeType.STRING },
      sortKey: { name: 'slot', type: AttributeType.STRING },
      timeToLiveAttribute: 'expiresAt',
      removalPolicy: RemovalPolicy.DESTROY,
      globalSecondaryIndexes: [
        {
          indexName: OPEN_PLAYS_INDEX,
          partitionKey: { name: 'openMarker', type: AttributeType.STRING },
          sortKey: { name: 'dueAt', type: AttributeType.STRING },
          projectionType: ProjectionType.KEYS_ONLY,
        },
      ],
    });
    const recordings = new Bucket(this, 'Recordings', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const clientSecret = StringParameter.fromSecureStringParameterAttributes(
      this,
      'ClientSecret',
      { parameterName: CLIENT_SECRET_PARAMETER },
    );

    const environment = {
      HOMES_TABLE: homes.tableName,
      PLAYS_TABLE: plays.tableName,
      RECORDINGS_BUCKET: recordings.bucketName,
      CLIENT_SECRET_PARAMETER,
      SETTINGS: JSON.stringify(settings),
    } satisfies EnvironmentVariables;

    const planner = new AzanFunction(this, 'Planner', {
      entrypoint: 'planner.ts',
      description: 'Plans the next two days of azans, every night',
      environment,
      timeout: Duration.minutes(5),
    });
    const sender = new AzanFunction(this, 'Sender', {
      entrypoint: 'sender.ts',
      description: 'Trips the sensor of each home at prayer time, every minute',
      environment,
      // A run looks 75 seconds ahead and waits for what falls due.
      timeout: Duration.minutes(2),
      // The next run, a minute later, picks up whatever this one missed.
      retryAttempts: 0,
    });
    const smartHome = new AzanFunction(this, 'SmartHome', {
      entrypoint: 'smart-home/index.ts',
      description: 'Links homes and describes the virtual sensor to Alexa',
      environment,
    });
    const skill = new AzanFunction(this, 'Skill', {
      entrypoint: 'skill/index.ts',
      description: 'Plays the azan when the routine opens the skill',
      environment,
    });

    // Each function gets only what its job needs.
    homes.grantReadData(planner);
    plays.grantReadWriteData(planner);

    homes.grantReadWriteData(sender);
    plays.grantReadWriteData(sender);
    clientSecret.grantRead(sender);

    homes.grantReadWriteData(smartHome);
    plays.grantReadWriteData(smartHome);
    clientSecret.grantRead(smartHome);

    plays.grantReadWriteData(skill);
    recordings.grantRead(skill);

    // Only this skill may call the two functions Alexa talks to.
    smartHome.addPermission('Alexa', {
      principal: new ServicePrincipal('alexa-connectedhome.amazon.com'),
      eventSourceToken: settings.skillId,
    });
    skill.addPermission('Alexa', {
      principal: new ServicePrincipal('alexa-appkit.amazon.com'),
      eventSourceToken: settings.skillId,
    });

    new Schedule(this, 'EveryMinute', {
      schedule: ScheduleExpression.rate(Duration.minutes(1)),
      target: new LambdaInvoke(sender, { retryAttempts: 0 }),
      description: 'Runs the OpenAzan sender',
    });
    new Schedule(this, 'EveryNight', {
      schedule: ScheduleExpression.cron({ minute: '10', hour: '0' }),
      target: new LambdaInvoke(planner),
      description: 'Runs the OpenAzan planner',
    });

    this.#output('Region', settings.region);
    this.#output('SkillFunctionArn', skill.functionArn);
    this.#output('SmartHomeFunctionArn', smartHome.functionArn);
    this.#output('RecordingsBucket', recordings.bucketName);
    this.#output('HomesTable', homes.tableName);
    this.#output('PlaysTable', plays.tableName);
  }

  #output(name: string, value: string): void {
    new CfnOutput(this, name, { value });
  }
}
