import { setTimeout as sleep } from 'node:timers/promises';
import type { RequestEnvelope, ResponseEnvelope } from 'ask-sdk-model';
import { answerSkill, answerSmartHome } from '@openazan/azan-service/handlers';
import type { Service } from '@openazan/composition';
import { ACCOUNT_LINKING_CLIENT_ID, type WebsiteConfig } from '@openazan/config';
import { z } from 'zod';
import type { PretendAccounts, PretendCustomer, PretendEcho } from './accounts.ts';

const ROUTINE_DELAY_MS = 1500;
const BUFFERING_MS = 800;

const tokenResponse = z.object({ access_token: z.string() });

/** Alexa itself: it links accounts, runs routines and drives the pretend Echos. */
export class PretendAlexa {
  readonly #service: Service;
  readonly #config: WebsiteConfig;
  readonly #accounts: PretendAccounts;

  constructor(service: Service, config: WebsiteConfig, accounts: PretendAccounts) {
    this.#service = service;
    this.#config = config;
    this.#accounts = accounts;
  }

  /** Swaps our code for our token, then lets our skill send events for this customer. */
  async linkAccount(customer: PretendCustomer, code: string, redirectUri: string) {
    const { appUrl, accountLinkingSecret, alexa } = this.#config;
    const [region = 'EU'] = alexa.regions;
    const credentials = `${ACCOUNT_LINKING_CLIENT_ID}:${accountLinkingSecret}`;
    const response = await fetch(`${appUrl}/oauth/token`, {
      method: 'POST',
      headers: { authorization: `Basic ${Buffer.from(credentials).toString('base64')}` },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
        client_id: ACCOUNT_LINKING_CLIENT_ID,
      }),
    });
    if (!response.ok) {
      throw new Error(`Our token endpoint answered ${response.status}`);
    }

    const { access_token: accountToken } = tokenResponse.parse(await response.json());
    customer.accountToken = accountToken;
    await answerSmartHome(
      this.#service,
      {
        directive: {
          header: { namespace: 'Alexa.Authorization', name: 'AcceptGrant' },
          payload: {
            grant: { code: this.#accounts.issueCode(customer) },
            grantee: { token: accountToken },
          },
        },
      },
      region,
    );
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
      void this.#runRoutine(customer, echo).catch((error: unknown) => {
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
    if (directive?.type !== 'AudioPlayer.Play') {
      customer.history.unshift(
        `${echo.room} said: ${JSON.stringify(response.outputSpeech)}`,
      );
      return;
    }

    const { url, token } = directive.audioItem?.stream ?? {};
    const recording = await fetch(url ?? '');
    if (!recording.ok) throw new Error(`The recording answered ${recording.status}`);
    await sleep(BUFFERING_MS);
    await this.#ask(customer, echo, { type: 'AudioPlayer.PlaybackStarted', token });
    const time = new Date().toLocaleTimeString();
    customer.history.unshift(
      `${echo.room} played "${directive.audioItem?.metadata?.title ?? ''}" at ${time}`,
    );
  }

  #ask(customer: PretendCustomer, echo: PretendEcho, request: object) {
    const { skillId } = this.#config.alexa;
    const envelope = {
      version: '1.0',
      context: {
        System: {
          application: { applicationId: skillId },
          user: {
            userId: customer.userId,
            ...(customer.accountToken && { accessToken: customer.accountToken }),
          },
          device: { deviceId: echo.deviceId, supportedInterfaces: { AudioPlayer: {} } },
          apiEndpoint: '',
        },
      },
      request: { requestId: 'r', timestamp: '', locale: 'en-GB', ...request },
    } as unknown as RequestEnvelope;
    return answerSkill(
      this.#service,
      envelope,
      this.#config,
    ) as Promise<ResponseEnvelope>;
  }
}
