import { App } from 'aws-cdk-lib';
import { readServiceConfig } from '@openazan/config';
import { addOpenAzan } from '../lib/openazan-app.ts';

/** `pnpm deploy:aws` and `pnpm synth` run this, with the settings from `.env`. */
const { alexa } = readServiceConfig(process.env);
addOpenAzan(new App(), alexa);
