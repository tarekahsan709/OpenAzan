import { ALEXA_REGIONS, type AlexaRegion } from '@openazan/core';
import { z } from 'zod';

const text = z.string().trim().min(1);
const webAddress = z
  .url({ protocol: /^https?$/ })
  .transform((url) => url.replace(/\/$/, ''));

const alexaRegions = text.transform((list, context): readonly AlexaRegion[] => {
  const regions = list.split(',').map((region) => region.trim());
  const isRegion = (region: string): region is AlexaRegion =>
    ALEXA_REGIONS.some((known) => known === region);
  if (regions.every(isRegion) && new Set(regions).size === regions.length) return regions;
  context.addIssue(`List each region once, from ${ALEXA_REGIONS.join(', ')}`);
  return z.NEVER;
});

const secret = z.string().min(32, 'Use at least 32 random characters');

/** What every part needs. `.env.example` explains where each value comes from. */
const sharedVariables = z.object({
  APP_URL: webAddress,
  AZAN_SERVICE_URL: webAddress,
  APP_SECRET: secret,
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),

  ALEXA_SKILL_ID: z.string().startsWith('amzn1.ask.skill.'),
  ALEXA_CLIENT_ID: text,
  ALEXA_CLIENT_SECRET: text,
  ALEXA_REGIONS: alexaRegions,

  /** The compose file mounts a volume here. `pnpm dev` uses a folder of its own. */
  RECORDINGS_FOLDER: text.default('/data/recordings'),

  SMTP_URL: z.url({ protocol: /^smtps?$/ }),
  EMAIL_FROM: text,

  PRETEND_SERVICES_URL: webAddress.optional(),
});

/** What the azan service needs on top: how Alexa's messages prove where they come from. */
export const serviceVariables = sharedVariables.extend({
  ALEXA_GATEWAY_SECRET: secret,
});

/** What the website needs on top: everything that only people's browsers bring up. */
export const websiteVariables = sharedVariables.extend({
  ALEXA_SKILL_STAGE: z.enum(['development', 'live']),
  ALEXA_VENDOR_ID: text,
  ACCOUNT_LINKING_SECRET: secret,
  ROUTINE_LINK: webAddress.optional(),

  LOGIN_CLIENT_ID: text,
  LOGIN_CLIENT_SECRET: text,

  FIRST_ADMIN_EMAIL: z.email(),
  OPERATOR_NAME: text,
  CONTACT_EMAIL: z.email(),
});

/** All that the skill's own files need. They are made on somebody's own computer. */
export const skillVariables = websiteVariables.pick({
  APP_URL: true,
  ACCOUNT_LINKING_SECRET: true,
});

export type SharedVariables = z.output<typeof sharedVariables>;
export type ServiceVariables = z.output<typeof serviceVariables>;
export type WebsiteVariables = z.output<typeof websiteVariables>;
