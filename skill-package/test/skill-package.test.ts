import { describe, expect, it } from 'vitest';
import { buildManifest, ENGLISH_VOICE_MODEL, INVOCATION_NAME } from '../src/index.ts';

const arn = (name: string, region = 'eu-west-1') =>
  `arn:aws:lambda:${region}:123456789012:function:${name}`;

describe('buildManifest', () => {
  it('points each half of the skill at its own function, in the matching region', () => {
    const { manifest } = buildManifest({
      skillFunctionArn: arn('skill'),
      smartHomeFunctionArn: arn('smart-home'),
    });

    expect(manifest.apis).toEqual({
      custom: {
        endpoint: { uri: arn('skill') },
        regions: { EU: { endpoint: { uri: arn('skill') } } },
        interfaces: [{ type: 'AUDIO_PLAYER' }],
      },
      smartHome: {
        endpoint: { uri: arn('smart-home') },
        regions: { EU: { endpoint: { uri: arn('smart-home') } } },
        protocolVersion: '3',
      },
    });
    expect(Object.keys(manifest.publishingInformation.locales)).toEqual([
      'en-GB',
      'en-IN',
    ]);
  });

  it('refuses a region Alexa does not use', () => {
    const elsewhere = arn('x', 'eu-central-1');

    expect(() =>
      buildManifest({ skillFunctionArn: elsewhere, smartHomeFunctionArn: elsewhere }),
    ).toThrow("can't run in");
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
