import { composeService } from '../composition.ts';

const { runDueAzans } = composeService();

/** Runs every minute. */
export const handler = () => runDueAzans.run();
