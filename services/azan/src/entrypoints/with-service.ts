import { consoleLogger } from '@openazan/adapters/system';
import { composeService, type Service } from '@openazan/composition';
import { readEnvironment, type Environment } from '../environment.ts';

/** How soon a change made with `pnpm config:push` takes effect. */
const READ_AGAIN_AFTER_MS = 5 * 60_000;

let kept: { readonly environment: Environment; readonly at: number } | undefined;

/**
 * Turns a job into a Lambda handler. The settings are read now and then, but each request gets
 * its own database connections: AWS freezes the function between requests, which breaks idle
 * ones.
 */
export function withService<Request, Response>(
  job: (
    service: Service,
    request: Request,
    environment: Environment,
  ) => Promise<Response>,
) {
  return async (request: Request): Promise<Response> => {
    const environment = await loadEnvironment();
    const service = composeService(environment.config);
    try {
      return await job(service, request, environment);
    } finally {
      await service.close();
    }
  };
}

/** A failure to read them again changes nothing, because the old settings still work. */
async function loadEnvironment(): Promise<Environment> {
  if (kept && Date.now() - kept.at < READ_AGAIN_AFTER_MS) return kept.environment;
  try {
    kept = { environment: await readEnvironment(), at: Date.now() };
  } catch (error) {
    if (!kept) throw error;
    consoleLogger.error('The settings could not be read again', error);
  }
  return kept.environment;
}
