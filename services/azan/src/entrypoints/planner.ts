import { runPlanner } from '../handlers.ts';
import { withService } from './with-service.ts';

export const handler = withService(runPlanner);
