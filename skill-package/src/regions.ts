/**
 * The three AWS regions that can host an Alexa smart home skill, with Alexa's own name for
 * each and the English variants it serves.
 * https://developer.amazon.com/docs/alexa/smarthome/develop-smart-home-skills-in-multiple-languages.html
 */
export const SKILL_REGIONS = {
  'us-east-1': { alexaRegion: 'NA', locales: ['en-US', 'en-CA'] },
  'eu-west-1': { alexaRegion: 'EU', locales: ['en-GB', 'en-IN'] },
  'us-west-2': { alexaRegion: 'FE', locales: ['en-AU'] },
} as const;

export type SkillRegion = keyof typeof SKILL_REGIONS;

/** Finds the region in a Lambda ARN such as `arn:aws:lambda:eu-west-1:123:function:x`. */
export function regionOfArn(arn: string): SkillRegion {
  const region = arn.split(':')[3] ?? '';
  if (!(region in SKILL_REGIONS)) {
    throw new Error(`Alexa smart home skills can't run in "${region}"`);
  }
  return region as SkillRegion;
}
