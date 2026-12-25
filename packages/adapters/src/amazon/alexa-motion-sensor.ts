import { z } from 'zod';
import {
  AlexaUnlinkedError,
  type AlexaLink,
  type AlexaLinkRepository,
  type Clock,
  type EventCredentials,
  type MotionSensor,
  type SensorState,
} from '@openazan/core';
import type { AmazonEndpoints } from './amazon-endpoints.ts';
import type { LoginWithAmazon } from './login-with-amazon.ts';
import { changeReport } from './sensor-messages.ts';

const TIMEOUT_MS = 5000;
const REFRESH_WHEN_LESS_THAN_MS = 5 * 60_000;

/** Amazon's advice for its own temporary failures: up to three more tries, a second apart. */
const RETRY_STATUSES = new Set([429, 500, 503]);
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

const gatewayError = z.object({ payload: z.object({ code: z.string() }) });

export interface AlexaMotionSensorOptions {
  readonly endpoints: Pick<AmazonEndpoints, 'alexa'>;
  readonly amazon: Pick<LoginWithAmazon, 'refresh'>;
  readonly links: AlexaLinkRepository;
  readonly clock: Clock;
  readonly fetch?: typeof fetch;
}

/** Reports the sensor's state to Alexa, which runs the listener's routine on motion. */
export class AlexaMotionSensor implements MotionSensor {
  readonly #options: AlexaMotionSensorOptions;
  readonly #fetch: typeof fetch;

  constructor(options: AlexaMotionSensorOptions) {
    this.#options = options;
    this.#fetch = options.fetch ?? fetch;
  }

  async report(link: AlexaLink, state: SensorState, at: Date): Promise<void> {
    const current = this.#expiresSoon(link.credentials)
      ? await this.#refresh(link)
      : link;

    let response = await this.#send(current, state, at);
    if (response.status === 401) {
      response = await this.#send(await this.#refresh(current), state, at);
    }
    if (response.ok) return;

    const code = await readErrorCode(response);
    if (code === 'SKILL_DISABLED_EXCEPTION') {
      throw new AlexaUnlinkedError('The listener has turned the skill off');
    }
    throw new Error(`Alexa refused the sensor event: ${response.status} ${code}`);
  }

  async #send(link: AlexaLink, state: SensorState, at: Date): Promise<Response> {
    const { endpoints, clock } = this.#options;
    const { accessToken } = link.credentials;

    for (let retries = 0; ; retries += 1) {
      // Alexa accepts an event only in the region where the account was linked.
      const response = await this.#fetch(`${endpoints.alexa[link.region]}/v3/events`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${accessToken}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(changeReport(accessToken, state, at)),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!RETRY_STATUSES.has(response.status) || retries === MAX_RETRIES)
        return response;
      await clock.sleepUntil(new Date(clock.now().getTime() + RETRY_DELAY_MS));
    }
  }

  async #refresh(link: AlexaLink): Promise<AlexaLink> {
    const { amazon, links } = this.#options;
    const credentials = await amazon.refresh(link.credentials.refreshToken);
    const renewed = { ...link, credentials };
    await links.save(renewed);
    return renewed;
  }

  #expiresSoon({ expiresAt }: EventCredentials): boolean {
    const remaining = expiresAt.getTime() - this.#options.clock.now().getTime();
    return remaining < REFRESH_WHEN_LESS_THAN_MS;
  }
}

async function readErrorCode(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => undefined);
  return gatewayError.safeParse(body).data?.payload.code ?? 'UNKNOWN';
}
