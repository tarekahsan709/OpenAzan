import { composeService, type Service } from '@openazan/composition';
import { readEnvironment, type Environment } from '../environment.ts';

let loading: Promise<Environment> | undefined;

/**
 * Turns a job into a Lambda handler. The settings are read once, but each request gets its own
 * database connections: AWS freezes the function between requests, which breaks idle ones.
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

/** Remembers the settings, but not a failure to read them. */
function loadEnvironment(): Promise<Environment> {
  loading ??= readEnvironment().catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
