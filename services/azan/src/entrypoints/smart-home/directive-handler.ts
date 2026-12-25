import { z } from 'zod';
import {
  messageHeader,
  sensorEndpoint,
  stateReport,
} from '../../adapters/alexa/sensor-messages.ts';
import type { LinkHome } from '../../application/link-home.ts';
import type { Clock, Logger } from '../../application/ports.ts';

const requestSchema = z.object({
  directive: z.object({
    header: z.object({
      namespace: z.string(),
      name: z.string(),
      correlationToken: z.string().optional(),
    }),
    endpoint: z.unknown().optional(),
    payload: z.unknown(),
  }),
});
const acceptGrantPayload = z.object({
  grant: z.object({ code: z.string() }),
  grantee: z.object({ token: z.string() }),
});
const scopedEndpoint = z.object({ scope: z.object({ token: z.string() }) });

type Directive = z.infer<typeof requestSchema>['directive'];

export interface DirectiveHandlerDependencies {
  readonly linkHome: Pick<LinkHome, 'run'>;
  readonly clock: Pick<Clock, 'now'>;
  readonly logger: Logger;
}

export function createDirectiveHandler(deps: DirectiveHandlerDependencies) {
  return async (request: unknown): Promise<object> => {
    const { directive } = requestSchema.parse(request);

    switch (`${directive.header.namespace}.${directive.header.name}`) {
      case 'Alexa.Discovery.Discover':
        return discoverResponse();
      case 'Alexa.Authorization.AcceptGrant':
        return acceptGrant(directive, deps);
      case 'Alexa.ReportState':
        return reportState(directive, deps);
      default:
        return errorResponse('Alexa', 'INVALID_DIRECTIVE', 'This sensor only reports.');
    }
  };
}

function discoverResponse() {
  return {
    event: {
      header: messageHeader('Alexa.Discovery', 'Discover.Response'),
      payload: { endpoints: [sensorEndpoint()] },
    },
  };
}

async function acceptGrant(
  { payload }: Directive,
  { linkHome, logger }: DirectiveHandlerDependencies,
) {
  try {
    const { grant, grantee } = acceptGrantPayload.parse(payload);
    await linkHome.run(grantee.token, grant.code);
    return {
      event: {
        header: messageHeader('Alexa.Authorization', 'AcceptGrant.Response'),
        payload: {},
      },
    };
  } catch (error) {
    logger.error('Linking a home failed', error);
    return errorResponse(
      'Alexa.Authorization',
      'ACCEPT_GRANT_FAILED',
      'OpenAzan could not finish linking. Please try again.',
    );
  }
}

function reportState(
  { header, endpoint }: Directive,
  { clock }: DirectiveHandlerDependencies,
) {
  const { scope } = scopedEndpoint.parse(endpoint);
  // The sensor rests except for half a minute at each prayer, which it reports by itself.
  return stateReport(
    scope.token,
    header.correlationToken ?? '',
    'no-motion',
    clock.now(),
  );
}

function errorResponse(namespace: string, type: string, message: string) {
  return {
    event: {
      header: messageHeader(namespace, 'ErrorResponse'),
      payload: { type, message },
    },
  };
}
