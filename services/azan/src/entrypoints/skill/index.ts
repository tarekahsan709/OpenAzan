import type { RequestEnvelope } from 'ask-sdk-model';
import { composeService } from '../../composition.ts';
import { createSkill } from './create-skill.ts';

const service = composeService();
const skill = createSkill(service.skillId, service);

/** Answers the skill's voice and playback requests. */
export const handler = (request: RequestEnvelope) => skill.invoke(request);
