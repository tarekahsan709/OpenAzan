import { readFileSync } from 'node:fs';
import { App } from 'aws-cdk-lib';
import { parseSettings } from '@openazan/azan-service/settings';
import { AzanStack } from '../lib/azan-stack.ts';

const settingsFile =
  process.env.OPENAZAN_CONFIG ??
  new URL('../../openazan.config.json', import.meta.url).pathname;
const settings = parseSettings(readFileSync(settingsFile, 'utf8'));

new AzanStack(new App(), 'OpenAzan', { settings });
