import { z } from 'zod';
import {
  HomeUnlinkedError,
  type Clock,
  type HomeRepository,
  type MotionSensor,
  type SensorState,
} from '../../application/ports.ts';
import type { EventCredentials, Home } from '../../domain/home.ts';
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
  readonly gatewayUrl: string;
  readonly amazon: Pick<LoginWithAmazon, 'refresh'>;
  readonly homes: HomeRepository;
  readonly clock: Clock;
  readonly fetch?: typeof fetch;
}

/** Reports the sensor's state to Alexa, which runs the home's routine on motion. */
export class AlexaMotionSensor implements MotionSensor {
  readonly #options: AlexaMotionSensorOptions;
  readonly #fetch: typeof fetch;

  constructor(options: AlexaMotionSensorOptions) {
    this.#options = options;
    this.#fetch = options.fetch ?? fetch;
  }

  async report(home: Home, state: SensorState, at: Date): Promise<void> {
    const credentials = this.#expiresSoon(home.credentials)
      ? await this.#refresh(home)
      : home.credentials;

    let response = await this.#send(credentials, state, at);
    if (response.status === 401) {
      response = await this.#send(await this.#refresh(home), state, at);
    }
    if (response.ok) return;

    const code = await readErrorCode(response);
    if (code === 'SKILL_DISABLED_EXCEPTION') {
      throw new HomeUnlinkedError('The home has turned the skill off');
    }
    throw new Error(`Alexa refused the sensor event: ${response.status} ${code}`);
  }

  async #send(
    { accessToken }: EventCredentials,
    state: SensorState,
    at: Date,
  ): Promise<Response> {
    const { gatewayUrl, clock } = this.#options;

    for (let retries = 0; ; retries += 1) {
      const response = await this.#fetch(gatewayUrl, {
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

  async #refresh(home: Home): Promise<EventCredentials> {
    const { amazon, homes } = this.#options;
    const credentials = await amazon.refresh(home.credentials.refreshToken);
    await homes.save({ ...home, credentials });
    return credentials;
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
