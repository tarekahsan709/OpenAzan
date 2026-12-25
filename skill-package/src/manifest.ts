import { INVOCATION_NAME } from './voice-model.ts';
import { regionOfArn, SKILL_REGIONS } from './regions.ts';

export interface SkillEndpoints {
  /** Answers voice and playback requests. */
  readonly skillFunctionArn: string;
  /** Answers account linking and describes the sensor. */
  readonly smartHomeFunctionArn: string;
}

const LISTING = {
  name: 'OpenAzan',
  summary: 'Plays the azan on your Echo at every prayer time.',
  description:
    'OpenAzan plays the azan on your Echo at each of the five daily prayers. ' +
    'Turn on the skill, then save one routine that opens it when "Prayer time" detects motion.',
  examplePhrases: [
    `Alexa, open ${INVOCATION_NAME}`,
    `Alexa, ask ${INVOCATION_NAME} when the next prayer is`,
  ],
  keywords: ['azan', 'adhan', 'prayer times'],
};

/**
 * One skill with two halves: the smart home half provides the sensor that starts a routine,
 * and the custom half plays the azan when that routine opens the skill.
 *
 * It leaves out the privacy and export questions, which Amazon asks each publisher to answer.
 */
export function buildManifest(endpoints: SkillEndpoints) {
  const { alexaRegion, locales } =
    SKILL_REGIONS[regionOfArn(endpoints.smartHomeFunctionArn)];

  const api = (arn: string) => ({
    endpoint: { uri: arn },
    regions: { [alexaRegion]: { endpoint: { uri: arn } } },
  });

  return {
    manifest: {
      manifestVersion: '1.0',
      publishingInformation: {
        category: 'SMART_HOME',
        isAvailableWorldwide: true,
        distributionCountries: [],
        locales: Object.fromEntries(locales.map((locale) => [locale, LISTING])),
      },
      apis: {
        custom: {
          ...api(endpoints.skillFunctionArn),
          interfaces: [{ type: 'AUDIO_PLAYER' }],
        },
        smartHome: { ...api(endpoints.smartHomeFunctionArn), protocolVersion: '3' },
      },
      permissions: [{ name: 'alexa::async_event:write' }],
    },
  };
}
