import {
  ACCOUNT_LINKING_CLIENT_ID,
  ACCOUNT_LINKING_SCOPE,
  linkingReturnUrl,
  type WebsiteConfig,
} from '@openazan/config';

/**
 * Tells Alexa how to sign listeners in with us. We are the OAuth server here, and Alexa is
 * our client.
 * https://developer.amazon.com/docs/alexa/smapi/account-linking-schemas.html
 */
export function buildAccountLinking(
  config: Pick<WebsiteConfig, 'appUrl' | 'accountLinkingSecret'>,
) {
  return {
    accountLinkingRequest: {
      type: 'AUTH_CODE',
      authorizationUrl: `${config.appUrl}/oauth/authorize`,
      accessTokenUrl: `${config.appUrl}/oauth/token`,
      accessTokenScheme: 'HTTP_BASIC',
      clientId: ACCOUNT_LINKING_CLIENT_ID,
      clientSecret: config.accountLinkingSecret,
      scopes: [ACCOUNT_LINKING_SCOPE],
      // People who link from the Alexa app sign in to us with Amazon, inside that app.
      domains: ['www.amazon.com'],
      // Lets our own website start the linking, instead of the Alexa app.
      redirectUrls: [linkingReturnUrl(config.appUrl)],
      skipOnEnablement: false,
    },
  };
}
