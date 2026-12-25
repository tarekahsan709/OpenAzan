import type { RequestEnvelope } from 'ask-sdk-model';
import { answerSkill } from '../handlers.ts';
import { withService } from './with-service.ts';

export const handler = withService((service, request: RequestEnvelope, { config }) =>
  answerSkill(service, request, config.alexa.skillId),
);
