/** What our own OAuth server and the skill's account linking settings must agree on. */
export const ACCOUNT_LINKING_CLIENT_ID = 'alexa';
export const ACCOUNT_LINKING_SCOPE = 'azan';

/** Where Amazon sends people back to after they agree to connect Alexa on our website. */
export function linkingReturnUrl(appUrl: string): string {
  return `${appUrl}/auth/alexa/return`;
}

/** Where Alexa itself takes people who start in the Alexa app, one address per region. */
export function alexaRedirectUrls(vendorId: string): string[] {
  return ['pitangui.amazon.com', 'layla.amazon.com', 'alexa.amazon.co.jp'].map(
    (host) => `https://${host}/api/skill/link/${vendorId}`,
  );
}

/** Where Amazon sends people back to after they sign in to the website. */
export function signInReturnUrl(appUrl: string): string {
  return `${appUrl}/auth/sign-in/return`;
}
