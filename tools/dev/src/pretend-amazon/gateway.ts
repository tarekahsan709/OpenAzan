import { AWS_REGIONS } from '@openazan/adapters/amazon';
import type { ServiceConfig } from '@openazan/config';

/** Passes a message from Alexa on, exactly as `infra/alexa-gateway.yaml` does on AWS. */
export async function askAzanService(
  { alexa, azanServiceUrl, gatewaySecret }: ServiceConfig,
  request: object,
): Promise<unknown> {
  const [region = 'EU'] = alexa.regions;
  const response = await fetch(`${azanServiceUrl}/alexa`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${gatewaySecret}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ awsRegion: AWS_REGIONS[region], request }),
  });
  if (!response.ok) throw new Error(`The azan service answered ${response.status}`);
  return response.json();
}
