import type { Request, RequestEnvelope } from 'ask-sdk-model';
import { describe, expect, it, vi } from 'vitest';
import type { NextPrayerResult, OpenSkillResult, PlayId } from '@openazan/core';
import { aPlay, DUE, LONDON, silentLogger as logger } from '@openazan/core/testing';
import { createSkill } from '../../src/skill/create-skill.ts';
import { parsePlaybackToken, toPlaybackToken } from '../../src/skill/playback-token.ts';

const SKILL_ID = 'amzn1.ask.skill.test';
const PLAY = aPlay();
const TOKEN = toPlaybackToken(PLAY.id);
const NEXT_PRAYER: NextPrayerResult = {
  kind: 'next-prayer',
  city: LONDON,
  next: {
    prayer: 'asr',
    date: { year: 2026, month: 12, day: 25 },
    at: new Date('2026-12-25T13:42:00Z'),
  },
};

function createTestSkill(result: OpenSkillResult = NEXT_PRAYER) {
  const openSkill = {
    run: vi.fn(() => Promise.resolve(result)),
    resume: vi.fn<(id: PlayId) => Promise<string | undefined>>(() =>
      Promise.resolve('https://audio.example/again.mp3'),
    ),
    nextPrayer: vi.fn(() => Promise.resolve(NEXT_PRAYER)),
  };
  const recordStart = { run: vi.fn(() => Promise.resolve()) };
  const skill = createSkill(SKILL_ID, {
    appUrl: 'https://azan.example',
    openSkill,
    recordStart,
    clock: { now: () => DUE },
    logger,
  });
  return { skill, openSkill, recordStart };
}

function envelope(
  request: { type: Request['type'] } & Record<string, unknown>,
  { accessToken = 'account-token', player = {} } = {},
) {
  return {
    version: '1.0',
    context: {
      System: {
        application: { applicationId: SKILL_ID },
        user: { userId: 'u', ...(accessToken && { accessToken }) },
        device: { deviceId: 'kitchen', supportedInterfaces: { AudioPlayer: {} } },
        apiEndpoint: '',
      },
      AudioPlayer: player,
    },
    request: { requestId: 'r', timestamp: '', locale: 'en-GB', ...request },
  } as unknown as RequestEnvelope;
}

const intent = (name: string) => ({
  type: 'IntentRequest' as const,
  intent: { name, confirmationStatus: 'NONE' },
});

describe('the skill', () => {
  it('plays the azan without a word when one is due', async () => {
    const url = 'https://audio.example/standard.mp3';
    const { skill, openSkill } = createTestSkill({
      kind: 'play',
      play: PLAY,
      title: 'Azan from Makkah',
      url,
    });

    const { response } = await skill.invoke(envelope({ type: 'LaunchRequest' }));

    expect(openSkill.run).toHaveBeenCalledExactlyOnceWith('account-token', 'kitchen');
    expect(response).toEqual({
      shouldEndSession: true,
      directives: [
        {
          type: 'AudioPlayer.Play',
          playBehavior: 'REPLACE_ALL',
          audioItem: {
            stream: { url, token: TOKEN, offsetInMilliseconds: 0 },
            metadata: {
              title: 'Azan from Makkah',
              subtitle: 'OpenAzan',
              art: { sources: [{ url: 'https://azan.example/icon-512.png' }] },
              backgroundImage: {
                sources: [{ url: 'https://azan.example/echo-background.png' }],
              },
            },
          },
        },
      ],
    });
  });

  it('names the next prayer when it is opened at any other time', async () => {
    const { response } = await createTestSkill().skill.invoke(
      envelope({ type: 'LaunchRequest' }),
    );

    expect(response.outputSpeech).toMatchObject({
      ssml: '<speak>The next prayer is Asr, today at 13:42.</speak>',
    });
  });

  it('names the next prayer when asked', async () => {
    const { skill, openSkill } = createTestSkill();

    const { response } = await skill.invoke(envelope(intent('NextPrayerIntent')));

    expect(openSkill.nextPrayer).toHaveBeenCalledExactlyOnceWith('account-token');
    expect(response.outputSpeech).toMatchObject({
      ssml: expect.stringContaining('The next prayer is Asr'),
    });
  });

  it.each([{ type: 'LaunchRequest' as const }, intent('NextPrayerIntent')])(
    'asks for the account to be linked if it is not: $type',
    async (request) => {
      const { response } = await createTestSkill().skill.invoke(
        envelope(request, { accessToken: '' }),
      );

      expect(response.card).toEqual({ type: 'LinkAccount' });
    },
  );

  it('asks for the account to be linked again if we no longer know it', async () => {
    const { response } = await createTestSkill({ kind: 'not-linked' }).skill.invoke(
      envelope({ type: 'LaunchRequest' }),
    );

    expect(response.card).toEqual({ type: 'LinkAccount' });
  });

  it('says what is missing while setup is unfinished', async () => {
    const { response } = await createTestSkill({ kind: 'not-set-up' }).skill.invoke(
      envelope({ type: 'LaunchRequest' }),
    );

    expect(response.outputSpeech).toMatchObject({
      ssml: expect.stringContaining('Choose your city'),
    });
  });

  it('records the speaker that started, and answers with nothing', async () => {
    const { skill, recordStart } = createTestSkill();

    const { response } = await skill.invoke(
      envelope({ type: 'AudioPlayer.PlaybackStarted', token: TOKEN }),
    );

    expect(recordStart.run).toHaveBeenCalledExactlyOnceWith(PLAY.id, 'kitchen');
    expect(response).toEqual({});
  });

  it.each(['AMAZON.PauseIntent', 'AMAZON.StopIntent', 'AMAZON.CancelIntent'])(
    'stops the azan on %s',
    async (name) => {
      const { response } = await createTestSkill().skill.invoke(envelope(intent(name)));

      expect(response.directives).toEqual([{ type: 'AudioPlayer.Stop' }]);
    },
  );

  it('resumes where the azan was paused', async () => {
    const { skill, openSkill } = createTestSkill();
    const player = { token: TOKEN, offsetInMilliseconds: 42_000 };

    const { response } = await skill.invoke(
      envelope(intent('AMAZON.ResumeIntent'), { player }),
    );

    expect(openSkill.resume).toHaveBeenCalledExactlyOnceWith(PLAY.id);
    expect(response.directives).toMatchObject([
      { audioItem: { stream: { token: TOKEN, offsetInMilliseconds: 42_000 } } },
    ]);
  });

  it.each(['AMAZON.HelpIntent', 'AMAZON.FallbackIntent', 'AMAZON.LoopOnIntent'])(
    'explains itself on %s',
    async (name) => {
      const { response } = await createTestSkill().skill.invoke(envelope(intent(name)));

      expect(response.outputSpeech).toMatchObject({
        ssml: expect.stringContaining('I play the azan'),
      });
    },
  );

  it('apologises when something breaks, but stays silent on playback events', async () => {
    const { skill, openSkill, recordStart } = createTestSkill();
    openSkill.run.mockRejectedValue(new Error('down'));
    recordStart.run.mockRejectedValue(new Error('down'));

    const launch = await skill.invoke(envelope({ type: 'LaunchRequest' }));
    const started = await skill.invoke(
      envelope({ type: 'AudioPlayer.PlaybackStarted', token: TOKEN }),
    );

    expect(launch.response.outputSpeech).toMatchObject({
      ssml: expect.stringContaining('Sorry'),
    });
    expect(started.response).toEqual({});
  });

  it("refuses requests meant for someone else's skill", async () => {
    const request = envelope({ type: 'LaunchRequest' });
    request.context.System.application.applicationId = 'amzn1.ask.skill.other';

    await expect(createTestSkill().skill.invoke(request)).rejects.toThrow();
  });
});

it('rejects a playback token it did not make', () => {
  expect(parsePlaybackToken(TOKEN)).toEqual(PLAY.id);
  expect(parsePlaybackToken('nonsense')).toBeUndefined();
});
