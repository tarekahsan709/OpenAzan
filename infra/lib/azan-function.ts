import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { Architecture, Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, type NodejsFunctionProps } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';

const ROOT = new URL('../../', import.meta.url).pathname;

interface AzanFunctionProps {
  /** A path within `services/azan/src/entrypoints`. */
  readonly entrypoint: string;
  readonly description: string;
  readonly environment: Record<string, string>;
  readonly timeout?: Duration;
  readonly retryAttempts?: NodejsFunctionProps['retryAttempts'];
}

/** A Lambda function for one entry point of the azan service. */
export class AzanFunction extends NodejsFunction {
  constructor(scope: Construct, id: string, props: AzanFunctionProps) {
    super(scope, id, {
      ...(props.retryAttempts !== undefined && { retryAttempts: props.retryAttempts }),
      entry: `${ROOT}services/azan/src/entrypoints/${props.entrypoint}`,
      description: props.description,
      environment: props.environment,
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
      // Bundle the AWS SDK too, so what runs is exactly what the lockfile pins.
      bundling: { minify: true, sourceMap: true, externalModules: [] },
    });
  }
}
