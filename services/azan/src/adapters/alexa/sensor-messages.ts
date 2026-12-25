import { randomUUID } from 'node:crypto';
import type { SensorState } from '../../application/ports.ts';

/**
 * The virtual motion sensor, in the words of Alexa's Smart Home API.
 * https://developer.amazon.com/docs/alexa/device-apis/alexa-motionsensor.html
 */
const ENDPOINT_ID = 'prayer-time-sensor';

const DETECTION_STATE = {
  motion: 'DETECTED',
  'no-motion': 'NOT_DETECTED',
} as const satisfies Record<SensorState, string>;

/** Alexa's name for the header every message starts with. */
export function messageHeader(namespace: string, name: string) {
  return { namespace, name, payloadVersion: '3', messageId: randomUUID() };
}

export function sensorEndpoint() {
  return {
    endpointId: ENDPOINT_ID,
    manufacturerName: 'OpenAzan',
    friendlyName: 'Prayer time',
    description: 'Detects motion when a prayer time begins',
    displayCategories: ['MOTION_SENSOR'],
    capabilities: [
      { type: 'AlexaInterface', interface: 'Alexa', version: '3' },
      reportedCapability('Alexa.MotionSensor', '3', 'detectionState'),
      reportedCapability('Alexa.EndpointHealth', '3.1', 'connectivity'),
    ],
  };
}

export function changeReport(accessToken: string, state: SensorState, at: Date) {
  return {
    event: {
      header: messageHeader('Alexa', 'ChangeReport'),
      endpoint: scopedEndpoint(accessToken),
      payload: {
        change: {
          cause: { type: 'PHYSICAL_INTERACTION' },
          properties: [detectionProperty(state, at)],
        },
      },
    },
    context: { properties: [connectivityProperty(at)] },
  };
}

export function stateReport(
  accessToken: string,
  correlationToken: string,
  state: SensorState,
  at: Date,
) {
  return {
    event: {
      header: { ...messageHeader('Alexa', 'StateReport'), correlationToken },
      endpoint: scopedEndpoint(accessToken),
      payload: {},
    },
    context: { properties: [detectionProperty(state, at), connectivityProperty(at)] },
  };
}

function reportedCapability(name: string, version: string, property: string) {
  return {
    type: 'AlexaInterface',
    interface: name,
    version,
    properties: {
      supported: [{ name: property }],
      proactivelyReported: true,
      retrievable: true,
    },
  };
}

function scopedEndpoint(accessToken: string) {
  return { scope: { type: 'BearerToken', token: accessToken }, endpointId: ENDPOINT_ID };
}

function detectionProperty(state: SensorState, at: Date) {
  return {
    namespace: 'Alexa.MotionSensor',
    name: 'detectionState',
    value: DETECTION_STATE[state],
    timeOfSample: at.toISOString(),
    uncertaintyInMilliseconds: 0,
  };
}

function connectivityProperty(at: Date) {
  return {
    namespace: 'Alexa.EndpointHealth',
    name: 'connectivity',
    value: { value: 'OK' },
    timeOfSample: at.toISOString(),
    uncertaintyInMilliseconds: 0,
  };
}
