import { composeService } from '../../composition.ts';
import { createDirectiveHandler } from './directive-handler.ts';

/** Answers Alexa's smart home requests: linking a home and describing its sensor. */
export const handler = createDirectiveHandler(composeService());
