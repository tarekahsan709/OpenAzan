import { getIntentName, getRequestType, type RequestHandler } from 'ask-sdk-core';
import type { interfaces } from 'ask-sdk-model';
import type { OpenSkill } from '../../application/open-skill.ts';
import type { Clock, Logger } from '../../application/ports.ts';
import type { RecordStart } from '../../application/record-start.ts';
import type { Place } from '@openazan/times';
import { parsePlaybackToken, toPlaybackToken } from './playback-token.ts';
import * as speech from './speech.ts';

export interface SkillDependencies {
  readonly openSkill: Pick<OpenSkill, 'run' | 'resume' | 'nextPrayer'>;
  readonly recordStart: Pick<RecordStart, 'run'>;
  readonly place: Place;
  readonly clock: Pick<Clock, 'now'>;
  readonly logger: Logger;
}

type Input = Parameters<RequestHandler['handle']>[0];

/** The skill's handlers. The first whose `canHandle` says yes answers the request. */
export function createRequestHandlers(deps: SkillDependencies): RequestHandler[] {
  return [
    open(deps),
    tellNextPrayer(deps),
    stop,
    resume(deps),
    playbackStarted(deps),
    playbackFailed(deps),
    help,
    acknowledge,
  ];
}

/** The routine opens the skill at each prayer, and people can open it at any time. */
function open({ openSkill, place, clock }: SkillDependencies): RequestHandler {
  return {
    canHandle: isRequest('LaunchRequest'),
    async handle(input) {
      const { user, device } = input.requestEnvelope.context.System;
      if (!user.accessToken || !device) {
        return input.responseBuilder
          .speak(speech.LINK_ACCOUNT)
          .withLinkAccountCard()
          .withShouldEndSession(true)
          .getResponse();
      }

      const result = await openSkill.run(user.accessToken, device.deviceId);
      if (result.kind === 'next-prayer') {
        return say(
          input,
          speech.nextPrayer(result.next, clock.now(), place, localeOf(input)),
        );
      }

      const { play, url } = result;
      return input.responseBuilder
        .addAudioPlayerPlayDirective(
          'REPLACE_ALL',
          url,
          toPlaybackToken(play.id),
          0,
          undefined,
          {
            title: speech.azanTitle(play.prayer),
          },
        )
        .withShouldEndSession(true)
        .getResponse();
    },
  };
}

function tellNextPrayer({ openSkill, place, clock }: SkillDependencies): RequestHandler {
  return {
    canHandle: isIntent('NextPrayerIntent'),
    handle: (input) =>
      say(
        input,
        speech.nextPrayer(openSkill.nextPrayer(), clock.now(), place, localeOf(input)),
      ),
  };
}

const stop: RequestHandler = {
  canHandle: isIntent('AMAZON.PauseIntent', 'AMAZON.StopIntent', 'AMAZON.CancelIntent'),
  handle: (input) =>
    input.responseBuilder
      .addAudioPlayerStopDirective()
      .withShouldEndSession(true)
      .getResponse(),
};

function resume({ openSkill }: SkillDependencies): RequestHandler {
  return {
    canHandle: isIntent('AMAZON.ResumeIntent'),
    async handle(input) {
      const player = input.requestEnvelope.context.AudioPlayer;
      const id = player?.token && parsePlaybackToken(player.token);
      const url = id && (await openSkill.resume(id));
      if (!url) return say(input, speech.HELP);

      return input.responseBuilder
        .addAudioPlayerPlayDirective(
          'REPLACE_ALL',
          url,
          toPlaybackToken(id),
          player.offsetInMilliseconds ?? 0,
        )
        .withShouldEndSession(true)
        .getResponse();
    },
  };
}

function playbackStarted({ recordStart }: SkillDependencies): RequestHandler {
  return {
    canHandle: isRequest('AudioPlayer.PlaybackStarted'),
    async handle(input) {
      const { request, context } = input.requestEnvelope;
      const { token } = request as interfaces.audioplayer.PlaybackStartedRequest;
      const id = token && parsePlaybackToken(token);
      const deviceId = context.System.device?.deviceId;
      if (id && deviceId) await recordStart.run(id, deviceId);
      return input.responseBuilder.getResponse();
    },
  };
}

function playbackFailed({ logger }: SkillDependencies): RequestHandler {
  return {
    canHandle: isRequest('AudioPlayer.PlaybackFailed'),
    handle(input) {
      const { error, token = '' } = input.requestEnvelope
        .request as interfaces.audioplayer.PlaybackFailedRequest;
      logger.error('Playback failed', new Error(error?.message ?? 'No reason given'), {
        slot: parsePlaybackToken(token)?.slot ?? 'unknown',
      });
      return input.responseBuilder.getResponse();
    },
  };
}

/** Any other thing a person says, including player commands an azan has no use for. */
const help: RequestHandler = {
  canHandle: isRequest('IntentRequest'),
  handle: (input) => say(input, speech.HELP),
};

/** Alexa only wants to know that these arrived, such as the end of playback or a session. */
const acknowledge: RequestHandler = {
  canHandle: () => true,
  handle: (input) => input.responseBuilder.getResponse(),
};

function isRequest(type: string) {
  return ({ requestEnvelope }: Input) => getRequestType(requestEnvelope) === type;
}

function isIntent(...names: string[]) {
  return ({ requestEnvelope }: Input) =>
    getRequestType(requestEnvelope) === 'IntentRequest' &&
    names.includes(getIntentName(requestEnvelope));
}

function say(input: Input, text: string) {
  return input.responseBuilder.speak(text).withShouldEndSession(true).getResponse();
}

function localeOf({ requestEnvelope }: Input): string {
  return requestEnvelope.request.locale ?? 'en-US';
}
