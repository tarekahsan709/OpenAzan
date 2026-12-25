import type { AlexaRegion } from '@openazan/core';
import { z } from 'zod';
import {
  serviceVariables,
  websiteVariables,
  type ServiceVariables,
  type WebsiteVariables,
} from './variables.ts';

type Variables = Readonly<Record<string, string | undefined>>;

interface OAuthClient {
  readonly clientId: string;
  readonly clientSecret: string;
}

export interface ServiceConfig {
  readonly appUrl: string;
  /** Each use derives its own key from this, so it is never used directly. */
  readonly appSecret: string;
  readonly databaseUrl: string;
  readonly alexa: OAuthClient & {
    readonly skillId: string;
    /** The regions we serve. The first also runs the planner and the sender. */
    readonly regions: readonly AlexaRegion[];
  };
  readonly storage: {
    readonly endpoint: string;
    readonly region: string;
    readonly bucket: string;
    readonly accessKeyId: string;
    readonly secretAccessKey: string;
  };
  readonly email: { readonly smtpUrl: string; readonly from: string };
  /** Set only during development, where `tools/dev` stands in for the outside world. */
  readonly pretendServicesUrl?: string;
}

export interface WebsiteConfig extends ServiceConfig {
  /** The security profile people sign in to the website with. */
  readonly login: OAuthClient;
  readonly skillStage: 'development' | 'live';
  readonly alexaVendorId: string;
  /** The password Alexa uses at our own token endpoint. */
  readonly accountLinkingSecret: string;
  /** A shared routine that listeners can add with one tap, if you have one. */
  readonly routineLink?: string;
  readonly firstAdminEmail: string;
  readonly operator: { readonly name: string; readonly contactEmail: string };
}

/** Raised at startup with every mistake listed, so they can be fixed in one go. */
export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

export function readServiceConfig(variables: Variables): ServiceConfig {
  return toServiceConfig(parse(serviceVariables, variables));
}

export function readWebsiteConfig(variables: Variables): WebsiteConfig {
  const parsed = parse(websiteVariables, variables);
  return { ...toServiceConfig(parsed), ...toWebsiteOnlyConfig(parsed) };
}

function parse<Output extends ServiceVariables>(
  schema: z.ZodType<Output>,
  variables: Variables,
): Output {
  // A line such as `ROUTINE_LINK=` in an .env file means the setting isn't used.
  const given = Object.entries(variables).filter(([, value]) => value !== '');
  const result = schema.safeParse(Object.fromEntries(given));
  if (!result.success) {
    throw new ConfigError(`Some settings need fixing:\n${z.prettifyError(result.error)}`);
  }
  assertSafe(result.data);
  return result.data;
}

/** Marks the secrets in `.env.example`, which everyone can read. */
const EXAMPLE_SECRET = 'only-for-development';

/** What development needs would let anyone in, so it must never be reachable from outside. */
function assertSafe(variables: ServiceVariables): void {
  const { APP_URL, PRETEND_SERVICES_URL } = variables;
  if (['localhost', '127.0.0.1'].includes(new URL(APP_URL).hostname)) return;
  if (PRETEND_SERVICES_URL) {
    throw new ConfigError(
      'PRETEND_SERVICES_URL works only while APP_URL is on localhost',
    );
  }
  if (!APP_URL.startsWith('https://')) {
    throw new ConfigError('APP_URL must start with https://, which Amazon insists on');
  }
  for (const [name, value] of Object.entries(variables)) {
    if (typeof value === 'string' && value.includes(EXAMPLE_SECRET)) {
      throw new ConfigError(`${name} is still the example. Make one of your own`);
    }
  }
}

function toServiceConfig(variables: ServiceVariables): ServiceConfig {
  return {
    appUrl: variables.APP_URL,
    appSecret: variables.APP_SECRET,
    databaseUrl: variables.DATABASE_URL,
    alexa: {
      skillId: variables.ALEXA_SKILL_ID,
      clientId: variables.ALEXA_CLIENT_ID,
      clientSecret: variables.ALEXA_CLIENT_SECRET,
      regions: variables.ALEXA_REGIONS,
    },
    storage: {
      endpoint: variables.STORAGE_ENDPOINT,
      region: variables.STORAGE_REGION,
      bucket: variables.STORAGE_BUCKET,
      accessKeyId: variables.STORAGE_ACCESS_KEY_ID,
      secretAccessKey: variables.STORAGE_SECRET_ACCESS_KEY,
    },
    email: { smtpUrl: variables.SMTP_URL, from: variables.EMAIL_FROM },
    ...(variables.PRETEND_SERVICES_URL && {
      pretendServicesUrl: variables.PRETEND_SERVICES_URL,
    }),
  };
}

function toWebsiteOnlyConfig(
  variables: WebsiteVariables,
): Omit<WebsiteConfig, keyof ServiceConfig> {
  return {
    login: {
      clientId: variables.LOGIN_CLIENT_ID,
      clientSecret: variables.LOGIN_CLIENT_SECRET,
    },
    skillStage: variables.ALEXA_SKILL_STAGE,
    alexaVendorId: variables.ALEXA_VENDOR_ID,
    accountLinkingSecret: variables.ACCOUNT_LINKING_SECRET,
    firstAdminEmail: variables.FIRST_ADMIN_EMAIL,
    operator: { name: variables.OPERATOR_NAME, contactEmail: variables.CONTACT_EMAIL },
    ...(variables.ROUTINE_LINK && { routineLink: variables.ROUTINE_LINK }),
  };
}
