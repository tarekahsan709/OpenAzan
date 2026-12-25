import { composeService } from '../composition.ts';

const { planAzans } = composeService();

/** Runs every night. */
export const handler = () => planAzans.forEveryHome();
