import { expect, it } from 'vitest';
import { buildAccountLinking, buildManifest } from '../src/index.ts';

const europe = { region: 'EU', arn: 'arn:gateway:eu' } as const;
const america = { region: 'NA', arn: 'arn:gateway:na' } as const;
const APP_URL = 'https://azan.example';

it('points both halves of the skill at the gateway of each region', () => {
  const { apis } = buildManifest([europe, america], APP_URL).manifest;

  const endpoints = {
    endpoint: { uri: 'arn:gateway:eu' },
    regions: {
      EU: { endpoint: { uri: 'arn:gateway:eu' } },
      NA: { endpoint: { uri: 'arn:gateway:na' } },
    },
  };
  expect(apis).toMatchObject({ custom: endpoints, smartHome: endpoints });
});

it('has Alexa sign listeners in with us', () => {
  const { accountLinkingRequest } = buildAccountLinking({
    appUrl: APP_URL,
    accountLinkingSecret: 'secret',
  });

  expect(accountLinkingRequest).toMatchObject({
    type: 'AUTH_CODE',
    accessTokenUrl: 'https://azan.example/oauth/token',
    redirectUrls: ['https://azan.example/auth/alexa/return'],
  });
});
