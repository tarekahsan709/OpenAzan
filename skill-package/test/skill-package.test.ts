import { describe, expect, it } from 'vitest';
import {
  buildAccountLinking,
  buildManifest,
  ENGLISH_VOICE_MODEL,
  INVOCATION_NAME,
} from '../src/index.ts';

const europe = {
  region: 'EU',
  skillFunctionArn: 'arn:skill:eu',
  smartHomeFunctionArn: 'arn:smart-home:eu',
} as const;
const america = {
  region: 'NA',
  skillFunctionArn: 'arn:skill:na',
  smartHomeFunctionArn: 'arn:smart-home:na',
} as const;
const APP_URL = 'https://azan.example';

describe('buildManifest', () => {
  it('points each half of the skill at its own function in every region', () => {
    const { manifest } = buildManifest([europe, america], APP_URL);

    expect(manifest.apis).toEqual({
      custom: {
        endpoint: { uri: 'arn:skill:eu' },
        regions: {
          EU: { endpoint: { uri: 'arn:skill:eu' } },
          NA: { endpoint: { uri: 'arn:skill:na' } },
        },
        interfaces: [{ type: 'AUDIO_PLAYER' }],
      },
      smartHome: {
        endpoint: { uri: 'arn:smart-home:eu' },
        regions: {
          EU: { endpoint: { uri: 'arn:smart-home:eu' } },
          NA: { endpoint: { uri: 'arn:smart-home:na' } },
        },
        protocolVersion: '3',
      },
    });
  });

  it('is listed in the languages of its regions, with our privacy policy', () => {
    const { manifest } = buildManifest([europe], APP_URL);

    expect(Object.keys(manifest.publishingInformation.locales)).toEqual([
      'en-GB',
      'en-IN',
    ]);
    expect(manifest.privacyAndCompliance.locales['en-GB']).toEqual({
      privacyPolicyUrl: 'https://azan.example/en/privacy',
      termsOfUseUrl: 'https://azan.example/en/terms',
    });
  });
});

it('has Alexa sign listeners in with us', () => {
  const { accountLinkingRequest } = buildAccountLinking({
    appUrl: APP_URL,
    accountLinkingSecret: 'secret',
  });

  expect(accountLinkingRequest).toMatchObject({
    type: 'AUTH_CODE',
    accessTokenUrl: 'https://azan.example/oauth/token',
    redirectUrls: ['https://azan.example/connect/alexa/return'],
  });
});

describe('the voice model', () => {
  it("follows Amazon's rules for invocation names", () => {
    const forbidden =
      /\b(open|launch|start|ask|tell|enable|alexa|amazon|echo|skill|app)\b/;

    expect(INVOCATION_NAME).toMatch(/^[a-z']+( [a-z']+)+$/);
    expect(INVOCATION_NAME).not.toMatch(forbidden);
  });

  it('has the intents an audio skill must have', () => {
    const names = ENGLISH_VOICE_MODEL.interactionModel.languageModel.intents.map(
      ({ name }) => name,
    );

    expect(names).toEqual(
      expect.arrayContaining(['AMAZON.PauseIntent', 'AMAZON.ResumeIntent']),
    );
  });
});
