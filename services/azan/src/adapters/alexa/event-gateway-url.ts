/** Alexa listens in three regions. A sensor event must go to the one its Lambda runs in. */
const GATEWAY_HOSTS: Readonly<Record<string, string>> = {
  'us-east-1': 'api.amazonalexa.com',
  'eu-west-1': 'api.eu.amazonalexa.com',
  'us-west-2': 'api.fe.amazonalexa.com',
};

export function eventGatewayUrl(awsRegion: string): string {
  const host = GATEWAY_HOSTS[awsRegion];
  if (!host) throw new Error(`Alexa smart home skills can't run in ${awsRegion}`);
  return `https://${host}/v3/events`;
}
