import { z } from 'zod';
import { parseSettings, type Settings } from './settings.ts';

const environmentSchema = z.object({
  HOMES_TABLE: z.string().min(1),
  PLAYS_TABLE: z.string().min(1),
  RECORDINGS_BUCKET: z.string().min(1),
  CLIENT_SECRET_PARAMETER: z.string().min(1),
  SETTINGS: z.string().min(1),
});

/** What the stack tells each Lambda function. */
export interface Environment {
  readonly homesTable: string;
  readonly playsTable: string;
  readonly recordingsBucket: string;
  readonly clientSecretParameter: string;
  readonly settings: Settings;
}

/** The variables a function must be started with. The stack uses this to stay in step. */
export type EnvironmentVariables = z.input<typeof environmentSchema>;

export function readEnvironment(variables: NodeJS.ProcessEnv): Environment {
  const parsed = environmentSchema.parse(variables);
  return {
    homesTable: parsed.HOMES_TABLE,
    playsTable: parsed.PLAYS_TABLE,
    recordingsBucket: parsed.RECORDINGS_BUCKET,
    clientSecretParameter: parsed.CLIENT_SECRET_PARAMETER,
    settings: parseSettings(parsed.SETTINGS),
  };
}
