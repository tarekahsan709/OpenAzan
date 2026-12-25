import type { AlexaRegion } from '@openazan/core';

/** The addresses of Amazon's services. */
export interface AmazonEndpoints {
  /** Where a person agrees to share something with us. */
  readonly consent: string;
  readonly token: string;
  readonly profile: string;
  /** Alexa's API, which runs separately in each region. */
  readonly alexa: Readonly<Record<AlexaRegion, string>>;
}

export const AMAZON: AmazonEndpoints = {
  consent: 'https://www.amazon.com/ap/oa',
  token: 'https://api.amazon.com/auth/o2/token',
  profile: 'https://api.amazon.com/user/profile',
  alexa: {
    NA: 'https://api.amazonalexa.com',
    EU: 'https://api.eu.amazonalexa.com',
    FE: 'https://api.fe.amazonalexa.com',
  },
};

/** The same services as acted out by `tools/pretend-amazon`, for development and tests. */
export function pretendAmazon(baseUrl: string): AmazonEndpoints {
  return {
    consent: `${baseUrl}/ap/oa`,
    token: `${baseUrl}/auth/o2/token`,
    profile: `${baseUrl}/user/profile`,
    alexa: { NA: baseUrl, EU: baseUrl, FE: baseUrl },
  };
}

/** The AWS region whose Lambda functions serve each Alexa region. */
export const AWS_REGIONS: Readonly<Record<AlexaRegion, string>> = {
  NA: 'us-east-1',
  EU: 'eu-west-1',
  FE: 'us-west-2',
};
