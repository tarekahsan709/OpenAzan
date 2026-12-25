import { composeService, type Service } from '@openazan/composition';
import { readEnvironment, type Environment } from '../environment.ts';

/** How soon a change made with `pnpm config:push` takes effect. */
const READ_AGAIN_AFTER_MS = 5 * 60_000;

let kept: { readonly environment: Promise<Environment>; readonly at: number } | undefined;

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

/** Remembers the settings for a while, but not a failure to read them. */
function loadEnvironment(): Promise<Environment> {
  if (!kept || Date.now() - kept.at > READ_AGAIN_AFTER_MS) {
    const environment = readEnvironment().catch((error: unknown) => {
      kept = undefined;
      throw error;
    });
    kept = { environment, at: Date.now() };
  }
  return kept.environment;
}
