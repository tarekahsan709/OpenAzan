import { describe, expect, it, vi } from 'vitest';
import type { LinkAlexa } from '@openazan/core';
import { DUE, silentLogger as logger } from '@openazan/core/testing';
import { createDirectiveHandler } from '../../src/smart-home/directive-handler.ts';

function createHandler(link = () => Promise.resolve()) {
  const run = vi.fn<LinkAlexa['run']>(link);
  const handle = createDirectiveHandler({
    linkAlexa: { run },
    region: 'EU',
    clock: { now: () => DUE },
    logger,
  });
  return { handle, run };
}

const directive = (namespace: string, name: string, rest: object = {}) => ({
  directive: {
    header: { namespace, name, payloadVersion: '3', messageId: 'm' },
    payload: {},
    ...rest,
  },
});
const acceptGrant = directive('Alexa.Authorization', 'AcceptGrant', {
  payload: {
    grant: { type: 'OAuth2.AuthorizationCode', code: 'one-time-code' },
    grantee: { type: 'BearerToken', token: 'account-token' },
  },
});

describe('smart home requests', () => {
  it('offers one motion sensor that reports by itself', async () => {
    const response = await createHandler().handle(
      directive('Alexa.Discovery', 'Discover'),
    );

    expect(response).toMatchObject({
      event: {
        header: { namespace: 'Alexa.Discovery', name: 'Discover.Response' },
        payload: {
          endpoints: [
            {
              friendlyName: 'Prayer time',
              displayCategories: ['MOTION_SENSOR'],
              capabilities: [
                { interface: 'Alexa' },
                {
                  interface: 'Alexa.MotionSensor',
                  properties: { proactivelyReported: true, retrievable: true },
                },
                { interface: 'Alexa.EndpointHealth', version: '3.1' },
              ],
            },
          ],
        },
      },
    });
  });

  it('links the listener who granted permission, in the region they came through', async () => {
    const { handle, run } = createHandler();

    expect(await handle(acceptGrant)).toMatchObject({
      event: {
        header: { namespace: 'Alexa.Authorization', name: 'AcceptGrant.Response' },
      },
    });
    expect(run).toHaveBeenCalledExactlyOnceWith('account-token', 'one-time-code', 'EU');
  });

  it('tells Alexa when linking fails, so the listener can try again', async () => {
    const { handle } = createHandler(() => Promise.reject(new Error('no')));

    expect(await handle(acceptGrant)).toMatchObject({
      event: {
        header: { name: 'ErrorResponse' },
        payload: { type: 'ACCEPT_GRANT_FAILED' },
      },
    });
  });

  it('answers a state request with the correlation token it came with', async () => {
    const request = {
      directive: {
        header: { namespace: 'Alexa', name: 'ReportState', correlationToken: 'c-1' },
        endpoint: { scope: { type: 'BearerToken', token: 't' }, endpointId: 'x' },
        payload: {},
      },
    };

    expect(await createHandler().handle(request)).toMatchObject({
      event: { header: { name: 'StateReport', correlationToken: 'c-1' } },
      context: {
        properties: [{ value: 'NOT_DETECTED' }, { value: { value: 'OK' } }],
      },
    });
  });

  it('refuses anything a sensor cannot do', async () => {
    const response = await createHandler().handle(
      directive('Alexa.PowerController', 'TurnOn'),
    );

    expect(response).toMatchObject({ event: { payload: { type: 'INVALID_DIRECTIVE' } } });
  });
});
