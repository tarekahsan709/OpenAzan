import { placeSchema, timingRuleSchema } from '@openazan/times';
import { z } from 'zod';

/**
 * What the person running OpenAzan chooses, kept in `openazan.config.json`.
 * Phase 2 of the plan moves `place` and `timing` into the admin panel.
 */
export const settingsSchema = z.strictObject({
  skillId: z.string().startsWith('amzn1.ask.skill.'),
  /** From the skill's Permissions page. Its secret lives in AWS Parameter Store. */
  alexaClientId: z.string().startsWith('amzn1.application-oa2-client.'),
  region: z.enum(['us-east-1', 'eu-west-1', 'us-west-2']),
  place: placeSchema,
  timing: timingRuleSchema,
});

export type Settings = Readonly<z.infer<typeof settingsSchema>>;

/** Reads settings from JSON text and explains any mistake in plain words. */
export function parseSettings(json: string): Settings {
  const result = settingsSchema.safeParse(JSON.parse(json));
  if (!result.success) {
    throw new Error(`The settings aren't valid:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
