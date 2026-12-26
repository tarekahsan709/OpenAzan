import { setTimeout as sleep } from 'node:timers/promises';
import type { interfaces, ResponseEnvelope } from 'ask-sdk-model';
import type { ServiceConfig, WebsiteConfig } from '@openazan/config';
import { fetchAccountToken } from './account-token.ts';
import type { PretendAccounts, PretendCustomer, PretendEcho } from './accounts.ts';
import { askAzanService } from './gateway.ts';

const ROUTINE_DELAY_MS = 1500;
const BUFFERING_MS = 800;

type AudioItem = interfaces.audioplayer.AudioItem;

/** Alexa itself: it links accounts, runs routines and drives the pretend Echos. */
export class PretendAlexa {
  readonly #config: WebsiteConfig & ServiceConfig;
  readonly #accounts: PretendAccounts;

  constructor(config: WebsiteConfig & ServiceConfig, accounts: PretendAccounts) {
    this.#config = config;
    this.#accounts = accounts;
  }

  /** Swaps our code for our token, then lets our skill send events for this customer. */
  async linkAccount(customer: PretendCustomer, code: string, redirectUri: string) {
    const token = await fetchAccountToken(this.#config, code, redirectUri);
    customer.accountToken = token;
    await askAzanService(this.#config, {
      directive: {
        header: { namespace: 'Alexa.Authorization', name: 'AcceptGrant' },
        payload: {
          grant: { code: this.#accounts.issueCode(customer) },
          grantee: { token },
        },
      },
    });
    customer.history.unshift('Turned the skill on and found the sensor "Prayer time"');
  }

  unlinkAccount(customer: PretendCustomer): void {
    delete customer.accountToken;
    customer.history.unshift('Turned the skill off, and the sensor is gone');
  }

  /** Runs the routine on every Echo when the sensor goes from still to moving. */
  onSensor(customer: PretendCustomer, isMoving: boolean): void {
    const startsMoving = isMoving && !customer.isSensorMoving;
    customer.isSensorMoving = isMoving;
    if (!startsMoving || !customer.hasRoutine) return;
    for (const echo of customer.echos.filter(({ isPluggedIn }) => isPluggedIn)) {
      this.#runRoutine(customer, echo).catch((error: unknown) => {
        console.error('A pretend Echo failed', error);
      });
    }
  }

  async #runRoutine(customer: PretendCustomer, echo: PretendEcho): Promise<void> {
    await sleep(ROUTINE_DELAY_MS);
    const { response } = await this.#ask(customer, echo, { type: 'LaunchRequest' });
    const directive = response.directives?.find(
      ({ type }) => type === 'AudioPlayer.Play',
    );
    if (directive?.type === 'AudioPlayer.Play' && directive.audioItem) {
      await this.#play(customer, echo, directive.audioItem);
    } else {
      const speech = JSON.stringify(response.outputSpeech);
      customer.history.unshift(`${echo.room} said: ${speech}`);
    }
  }

  async #play(customer: PretendCustomer, echo: PretendEcho, item: AudioItem) {
    const { url = '', token } = item.stream ?? {};
    const recording = await fetch(url, { headers: { range: 'bytes=0-' } });
    if (!recording.ok) throw new Error(`The recording answered ${recording.status}`);
    await sleep(BUFFERING_MS);
    await this.#ask(customer, echo, { type: 'AudioPlayer.PlaybackStarted', token });
    const time = new Date().toLocaleTimeString();
    const title = item.metadata?.title ?? '';
    customer.history.unshift(`${echo.room} played "${title}" at ${time}`);
  }

  async #ask(
    { userId, accountToken }: PretendCustomer,
    echo: PretendEcho,
    request: object,
  ) {
    const answer = await askAzanService(this.#config, {
      version: '1.0',
      context: {
        System: {
          application: { applicationId: this.#config.alexa.skillId },
          user: { userId, ...(accountToken && { accessToken: accountToken }) },
          device: { deviceId: echo.deviceId, supportedInterfaces: { AudioPlayer: {} } },
          apiEndpoint: '',
        },
      },
      request: { requestId: 'r', timestamp: '', locale: 'en-GB', ...request },
    });
    return answer as ResponseEnvelope;
  }
}
