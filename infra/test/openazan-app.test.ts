import { App, type Stack } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { describe, expect, it } from 'vitest';
import { addOpenAzan } from '../lib/openazan-app.ts';

const skillId = 'amzn1.ask.skill.test';

function build() {
  // Skips bundling, which the synth step in CI covers.
  const app = new App({ context: { 'aws:cdk:bundling-stacks': [] } });
  return addOpenAzan(app, { skillId, regions: ['EU', 'NA'] });
}

describe('the AWS stacks', () => {
  it('answer Alexa in each region, and run the clock only in the first', () => {
    const { clock, alexa } = build();

    expect(clock.region).toBe('eu-west-1');
    expect(alexa.map(({ region }) => region)).toEqual(['eu-west-1', 'us-east-1']);
  });

  it.each([
    ['Sender', 'rate(1 minute)'],
    ['Planner', 'rate(10 minutes)'],
  ])('run the %s at a %s, and leave retries to the next run', (name, rate) => {
    const functionArn = Match.stringLikeRegexp(`^${name}`);

    Template.fromStack(build().clock).hasResourceProperties('AWS::Scheduler::Schedule', {
      ScheduleExpression: rate,
      Target: Match.objectLike({
        Arn: { 'Fn::GetAtt': [functionArn, 'Arn'] },
        RetryPolicy: { MaximumRetryAttempts: 0 },
      }),
    });
  });

  it.each(['alexa-connectedhome.amazon.com', 'alexa-appkit.amazon.com'])(
    'let %s call in for this skill only',
    (principal) => {
      const [europe] = build().alexa;

      Template.fromStack(europe!).hasResourceProperties('AWS::Lambda::Permission', {
        Principal: principal,
        EventSourceToken: skillId,
      });
    },
  );

  it('let each function read its settings and write logs, and nothing else', () => {
    const { clock, alexa } = build();

    for (const stack of [clock, ...alexa]) {
      expect(actionsOf(stack)).toEqual([
        'ssm:DescribeParameters',
        'ssm:GetParameter',
        'ssm:GetParameterHistory',
        'ssm:GetParameters',
      ]);
    }
  });
});

/** Every action the functions' own policies allow. */
function actionsOf(stack: Stack): string[] {
  const policies = Template.fromStack(stack).findResources('AWS::IAM::Policy');
  const actions = Object.entries(policies)
    .filter(([name]) => name.includes('ServiceRole'))
    .flatMap(([, { Properties }]) =>
      (
        Properties as { PolicyDocument: { Statement: { Action: string | string[] }[] } }
      ).PolicyDocument.Statement.flatMap(({ Action }) => Action),
    );
  return [...new Set(actions)].sort();
}
