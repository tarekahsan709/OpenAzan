import { getRequestType, SkillBuilders, type Skill } from 'ask-sdk-core';
import { createRequestHandlers, type SkillDependencies } from './request-handlers.ts';
import { SOMETHING_WENT_WRONG } from './speech.ts';

export function createSkill(skillId: string, deps: SkillDependencies): Skill {
  return SkillBuilders.custom()
    .withSkillId(skillId)
    .addRequestHandlers(...createRequestHandlers(deps))
    .addErrorHandler(
      () => true,
      (input, error) => {
        const type = getRequestType(input.requestEnvelope);
        deps.logger.error('Skill request failed', error, { requestType: type });
        // Alexa rejects speech in answer to a playback event.
        if (type.startsWith('AudioPlayer.')) return input.responseBuilder.getResponse();
        return input.responseBuilder
          .speak(SOMETHING_WENT_WRONG)
          .withShouldEndSession(true)
          .getResponse();
      },
    )
    .create();
}
