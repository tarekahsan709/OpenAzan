import { fileURLToPath } from 'node:url';
import { Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { StringParameter } from 'aws-cdk-lib/aws-ssm';
import type { Construct } from 'constructs';
import type { FunctionEnvironment } from '@openazan/azan-service/environment';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/**
 * Holds every setting, encrypted, in each region that has a stack. `pnpm config:push` writes
 * it, because CloudFormation can't create encrypted parameters.
 */
export const CONFIG_PARAMETER = '/openazan/config';

interface AzanFunctionProps {
  /** The name of a file in `services/azan/src/entrypoints`. */
  readonly entrypoint: 'planner' | 'sender' | 'skill' | 'smart-home';
  readonly description: string;
  readonly timeout?: Duration;
  readonly retryAttempts?: 0 | 1 | 2;
}

/** A Lambda function for one entry point of the azan service. */
export class AzanFunction extends NodejsFunction {
  constructor(scope: Construct, id: string, props: AzanFunctionProps) {
    const settings = { CONFIG_PARAMETER } satisfies FunctionEnvironment;
    super(scope, id, {
      ...(props.retryAttempts !== undefined && { retryAttempts: props.retryAttempts }),
      entry: `${ROOT}services/azan/src/entrypoints/${props.entrypoint}.ts`,
      description: props.description,
      // Lets errors in the logs name the line in our own code.
      environment: { ...settings, NODE_OPTIONS: '--enable-source-maps' },
      timeout: props.timeout ?? Duration.seconds(10),
      runtime: Runtime.NODEJS_24_X,
      architecture: Architecture.ARM_64,
      memorySize: 512,
      projectRoot: ROOT,
      depsLockFilePath: `${ROOT}pnpm-lock.yaml`,
      logGroup: new LogGroup(scope, `${id}Logs`, {
        retention: RetentionDays.ONE_MONTH,
        removalPolicy: RemovalPolicy.DESTROY,
      }),
      bundling: {
        minify: true,
        sourceMap: true,
        // Bundle the AWS SDK too, so what runs is exactly what the lockfile pins.
        externalModules: [],
        // An optional driver that `pg` looks for and does well without.
        esbuildArgs: { '--external:pg-native': true },
      },
    });

    StringParameter.fromSecureStringParameterAttributes(Stack.of(this), `${id}Config`, {
      parameterName: CONFIG_PARAMETER,
    }).grantRead(this);
  }
}
