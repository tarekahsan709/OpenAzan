import { Duration, Stack } from 'aws-cdk-lib';
import { Schedule, ScheduleExpression } from 'aws-cdk-lib/aws-scheduler';
import { LambdaInvoke } from 'aws-cdk-lib/aws-scheduler-targets';
import type { Construct } from 'constructs';
import { AWS_REGIONS } from '@openazan/adapters/amazon';
import type { AlexaRegion } from '@openazan/core';
import { AzanFunction } from './azan-function.ts';

export interface ClockStackProps {
  readonly alexaRegion: AlexaRegion;
}

/** What runs by the clock, for the listeners of every region: the planner and the sender. */
export class ClockStack extends Stack {
  constructor(scope: Construct, id: string, { alexaRegion }: ClockStackProps) {
    super(scope, id, {
      env: { region: AWS_REGIONS[alexaRegion] },
      description: 'OpenAzan: plans azans and sends them on time',
    });

    const planner = new AzanFunction(this, 'Planner', {
      entrypoint: 'planner',
      description: 'Keeps the coming days of azans planned',
      timeout: Duration.minutes(5),
    });
    const sender = new AzanFunction(this, 'Sender', {
      entrypoint: 'sender',
      description: 'Trips the sensor of each listener at prayer time',
      // A run looks 75 seconds ahead and waits for what falls due.
      timeout: Duration.minutes(2),
      // The next run, a minute later, picks up whatever this one missed.
      retryAttempts: 0,
    });

    new Schedule(this, 'EveryMinute', {
      schedule: ScheduleExpression.rate(Duration.minutes(1)),
      target: new LambdaInvoke(sender, { retryAttempts: 0 }),
      description: 'Runs the OpenAzan sender',
    });
    // Often enough that a change to the timing takes effect while the admin still remembers it.
    new Schedule(this, 'EveryTenMinutes', {
      schedule: ScheduleExpression.rate(Duration.minutes(10)),
      target: new LambdaInvoke(planner, { retryAttempts: 0 }),
      description: 'Runs the OpenAzan planner',
    });
  }
}
