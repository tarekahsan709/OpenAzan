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

/** What the azan service on AWS needs. `.env.example` explains where each value comes from. */
export const serviceVariables = z.object({
  APP_URL: webAddress,
  APP_SECRET: z.string().min(32, 'Use at least 32 random characters'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),

  ALEXA_SKILL_ID: z.string().startsWith('amzn1.ask.skill.'),
  ALEXA_CLIENT_ID: text,
  ALEXA_CLIENT_SECRET: text,
  ALEXA_REGIONS: alexaRegions,

  STORAGE_ENDPOINT: webAddress,
  STORAGE_REGION: text.default('auto'),
  STORAGE_BUCKET: text,
  STORAGE_ACCESS_KEY_ID: text,
  STORAGE_SECRET_ACCESS_KEY: text,

  SMTP_URL: z.url({ protocol: /^smtps?$/ }),
  EMAIL_FROM: text,

  PRETEND_SERVICES_URL: webAddress.optional(),
});

/** What the website needs: everything above, and what only people's browsers bring up. */
export const websiteVariables = serviceVariables.extend({
  ALEXA_SKILL_STAGE: z.enum(['development', 'live']),
  ALEXA_VENDOR_ID: text,
  ACCOUNT_LINKING_SECRET: z.string().min(32, 'Use at least 32 random characters'),
  ROUTINE_LINK: webAddress.optional(),

  LOGIN_CLIENT_ID: text,
  LOGIN_CLIENT_SECRET: text,

  FIRST_ADMIN_EMAIL: z.email(),
  OPERATOR_NAME: text,
  CONTACT_EMAIL: z.email(),
});

export type ServiceVariables = z.output<typeof serviceVariables>;
export type WebsiteVariables = z.output<typeof websiteVariables>;

export const SERVICE_VARIABLE_NAMES = Object.keys(serviceVariables.shape);
