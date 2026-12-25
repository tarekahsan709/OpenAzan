import { answerSmartHome } from '../handlers.ts';
import { withService } from './with-service.ts';

export const handler = withService((service, request: unknown, { alexaRegion }) =>
  answerSmartHome(service, request, alexaRegion),
);
