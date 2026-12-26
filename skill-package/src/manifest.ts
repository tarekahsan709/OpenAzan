import type { AlexaRegion } from '@openazan/core';
import { INVOCATION_NAME } from './voice-model.ts';

/**
 * The languages we answer in, by the region whose listeners speak them.
 * https://developer.amazon.com/docs/alexa/smarthome/develop-smart-home-skills-in-multiple-languages.html
 */
const LOCALES: Readonly<Record<AlexaRegion, readonly string[]>> = {
  NA: ['en-US', 'en-CA'],
  EU: ['en-GB', 'en-IN'],
  FE: ['en-AU'],
};

/** Our gateway on AWS in one region. It serves both halves of the skill. */
export interface Gateway {
  readonly region: AlexaRegion;
  readonly arn: string;
}

/** How the skill store shows the skill. */
function listing(appUrl: string) {
  return {
    name: 'OpenAzan',
    summary: 'Plays the azan on your Echo at every prayer time.',
    description:
      'OpenAzan plays the azan on your Echo at each of the five daily prayers. ' +
      `Set it up at ${appUrl}: choose your city, connect Alexa, and add one routine.`,
    examplePhrases: [
      `Alexa, open ${INVOCATION_NAME}`,
      `Alexa, ask ${INVOCATION_NAME} when the next prayer is`,
      `Alexa, ask ${INVOCATION_NAME} what time is the next prayer`,
    ],
    keywords: ['azan', 'adhan', 'prayer times'],
    smallIconUri: `${appUrl}/icon-108.png`,
    largeIconUri: `${appUrl}/icon-512.png`,
  };
}

export function localesOf(gateways: readonly Gateway[]): string[] {
  return gateways.flatMap(({ region }) => LOCALES[region]);
}

/**
 * One skill with two halves: the smart home half provides the sensor that starts a routine,
 * and the custom half plays the azan when that routine opens the skill.
 *
 * It leaves out the privacy and export questions, which Amazon asks each publisher to answer.
 *
 * @param gateways one for each region. The first also answers from anywhere else.
 */
export function buildManifest(gateways: readonly Gateway[], appUrl: string) {
  const forEachLocale = <Value>(value: Value) =>
    Object.fromEntries(localesOf(gateways).map((locale) => [locale, value]));
  const endpoints = endpointsOf(gateways);

  return {
    manifest: {
      manifestVersion: '1.0',
      publishingInformation: {
        category: 'SMART_HOME',
        isAvailableWorldwide: true,
        distributionCountries: [],
        locales: forEachLocale(listing(appUrl)),
        testingInstructions: testingInstructions(appUrl),
      },
      privacyAndCompliance: {
        locales: forEachLocale({
          privacyPolicyUrl: `${appUrl}/en/privacy`,
          termsOfUseUrl: `${appUrl}/en/terms`,
        }),
      },
      apis: {
        custom: { ...endpoints, interfaces: [{ type: 'AUDIO_PLAYER' }] },
        smartHome: { ...endpoints, protocolVersion: '3' },
      },
      permissions: [{ name: 'alexa::async_event:write' }],
    },
  };
}

function endpointsOf(gateways: readonly Gateway[]) {
  const [first] = gateways;
  if (!first) throw new Error('A skill needs a gateway in at least one region');
  return {
    endpoint: { uri: first.arn },
    regions: Object.fromEntries(
      gateways.map(({ region, arn }) => [region, { endpoint: { uri: arn } }]),
    ),
  };
}

/** For the people at Amazon who certify the skill. */
function testingInstructions(appUrl: string): string {
  return [
    `1. On ${appUrl}, sign in with the Amazon account of the test Echo and create an account.`,
    '2. Choose a city and press "Connect Alexa". This turns the skill on and links the account.',
    '3. In the Alexa app, save the routine that the page describes.',
    '4. Press "Play a test now". The azan starts on the Echo within 20 seconds.',
    `5. Say "Alexa, open ${INVOCATION_NAME}" at any other time to hear the next prayer time.`,
  ].join('\n');
}
