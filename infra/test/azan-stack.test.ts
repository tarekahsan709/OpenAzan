import { readFileSync } from 'node:fs';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, it } from 'vitest';
import { parseSettings } from '@openazan/azan-service/settings';
import { AzanStack } from '../lib/azan-stack.ts';

const example = new URL('../../openazan.config.example.json', import.meta.url);
const settings = parseSettings(readFileSync(example, 'utf8'));

describe('AzanStack', () => {
  let template: Template;

  beforeAll(() => {
    // Skips bundling, which the synth step in CI covers.
    const app = new App({ context: { 'aws:cdk:bundling-stacks': [] } });
    template = Template.fromStack(new AzanStack(app, 'OpenAzan', { settings }));
  });

  it('runs the sender every minute and leaves retries to the next run', () => {
    template.hasResourceProperties('AWS::Scheduler::Schedule', {
      ScheduleExpression: 'rate(1 minute)',
      Target: Match.objectLike({ RetryPolicy: { MaximumRetryAttempts: 0 } }),
    });
  });

  it.each(['alexa-connectedhome.amazon.com', 'alexa-appkit.amazon.com'])(
    'lets %s call in for this skill only',
    (principal) => {
      template.hasResourceProperties('AWS::Lambda::Permission', {
        Principal: principal,
        EventSourceToken: settings.skillId,
      });
    },
  );

  it('keeps recordings private', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
  });

  it('deletes old plays by itself', () => {
    template.hasResourceProperties('AWS::DynamoDB::GlobalTable', {
      TimeToLiveSpecification: { AttributeName: 'expiresAt', Enabled: true },
    });
  });
});
