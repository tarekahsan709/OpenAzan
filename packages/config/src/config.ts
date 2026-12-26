import type { AlexaRegion } from '@openazan/core';
import { z } from 'zod';
import {
  serviceVariables,
  skillVariables,
  websiteVariables,
  type SharedVariables,
  type WebsiteVariables,
} from './variables.ts';

type Variables = Readonly<Record<string, string | undefined>>;

interface OAuthClient {
  readonly clientId: string;
  readonly clientSecret: string;
}

/** What every part of OpenAzan needs. */
export interface SharedConfig {
  /** Where the website is. */
  readonly appUrl: string;
  /** Where the azan service is. Alexa and the Echos reach us there. */
  readonly azanServiceUrl: string;
  /** Each use derives its own key from this, so it is never used directly. */
  readonly appSecret: string;
  readonly databaseUrl: string;
  readonly alexa: OAuthClient & {
    readonly skillId: string;
    /** The regions whose listeners we serve. */
    readonly regions: readonly AlexaRegion[];
  };
  /** Where uploads are kept. The website writes to it, and the azan service reads. */
  readonly recordingsFolder: string;
  readonly email: { readonly smtpUrl: string; readonly from: string };
  /** Set only during development, where `tools/dev` stands in for the outside world. */
  readonly pretendServicesUrl?: string;
}

export interface ServiceConfig extends SharedConfig {
  /** The password our gateway on AWS uses when it passes on what Alexa says. */
  readonly gatewaySecret: string;
}

export interface WebsiteConfig extends SharedConfig {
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

export type SkillConfig = Pick<WebsiteConfig, 'appUrl' | 'accountLinkingSecret'>;

/** Raised at startup with every mistake listed, so they can be fixed in one go. */
export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

export function readServiceConfig(variables: Variables): ServiceConfig {
  const parsed = parse(serviceVariables, variables);
  return { ...toSharedConfig(parsed), gatewaySecret: parsed.ALEXA_GATEWAY_SECRET };
}

export function readWebsiteConfig(variables: Variables): WebsiteConfig {
  const parsed = parse(websiteVariables, variables);
  return { ...toSharedConfig(parsed), ...toWebsiteOnlyConfig(parsed) };
}

export function readSkillConfig(variables: Variables): SkillConfig {
  const parsed = parse(skillVariables, variables);
  return { appUrl: parsed.APP_URL, accountLinkingSecret: parsed.ACCOUNT_LINKING_SECRET };
}

function parse<Output extends Pick<SharedVariables, 'APP_URL'>>(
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
function assertSafe(variables: Pick<SharedVariables, 'APP_URL'>): void {
  if (isLocal(variables.APP_URL)) return;
  if ('PRETEND_SERVICES_URL' in variables) {
    throw new ConfigError(
      'PRETEND_SERVICES_URL works only while APP_URL is on localhost',
    );
  }
  for (const [name, value] of Object.entries<unknown>(variables)) {
    if (typeof value !== 'string') continue;
    if (name.endsWith('_URL') && value.startsWith('http://')) {
      throw new ConfigError(`${name} must start with https://`);
    }
    if (value.includes(EXAMPLE_SECRET)) {
      throw new ConfigError(`${name} is still the example. Make one of your own`);
    }
  }
}

function isLocal(url: string): boolean {
  return ['localhost', '127.0.0.1'].includes(new URL(url).hostname);
}

function toSharedConfig(variables: SharedVariables): SharedConfig {
  return {
    appUrl: variables.APP_URL,
    azanServiceUrl: variables.AZAN_SERVICE_URL,
    appSecret: variables.APP_SECRET,
    databaseUrl: variables.DATABASE_URL,
    alexa: {
      skillId: variables.ALEXA_SKILL_ID,
      clientId: variables.ALEXA_CLIENT_ID,
      clientSecret: variables.ALEXA_CLIENT_SECRET,
      regions: variables.ALEXA_REGIONS,
    },
    recordingsFolder: variables.RECORDINGS_FOLDER,
    email: { smtpUrl: variables.SMTP_URL, from: variables.EMAIL_FROM },
    ...(variables.PRETEND_SERVICES_URL && {
      pretendServicesUrl: variables.PRETEND_SERVICES_URL,
    }),
  };
}

function toWebsiteOnlyConfig(
  variables: WebsiteVariables,
): Omit<WebsiteConfig, keyof SharedConfig> {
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
