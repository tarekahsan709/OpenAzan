import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { readWebsiteConfig } from '@openazan/config';
import { z } from 'zod';
import { buildAccountLinking } from './account-linking.ts';
import { buildManifest, localesOf } from './manifest.ts';
import { ENGLISH_VOICE_MODEL } from './voice-model.ts';

/** Writes the files the ASK CLI uploads, using the addresses from the last deployment. */
const outputsFile = new URL('../../infra/cdk-outputs.json', import.meta.url);
const buildFolder = new URL('../build/', import.meta.url);
const outputsSchema = z.record(
  z.string(),
  z.object({ SkillFunctionArn: z.string(), SmartHomeFunctionArn: z.string() }).partial(),
);

const config = readWebsiteConfig(process.env);
const outputs = outputsSchema.parse(JSON.parse(await readFile(outputsFile, 'utf8')));
const endpoints = config.alexa.regions.map((region) => {
  const stack = outputs[`OpenAzanAlexa${region}`];
  if (!stack?.SkillFunctionArn || !stack.SmartHomeFunctionArn) {
    throw new Error(`Deploy the ${region} region first`);
  }
  return {
    region,
    skillFunctionArn: stack.SkillFunctionArn,
    smartHomeFunctionArn: stack.SmartHomeFunctionArn,
  };
});
const locales = localesOf(endpoints);

await mkdir(buildFolder, { recursive: true });
await writeJson('skill.json', buildManifest(endpoints, config.appUrl));
await writeJson('account-linking.json', buildAccountLinking(config));
for (const locale of locales) await writeJson(`${locale}.json`, ENGLISH_VOICE_MODEL);
console.log(`Wrote the skill for ${locales.join(', ')} to skill-package/build`);

function writeJson(name: string, content: object): Promise<void> {
  return writeFile(new URL(name, buildFolder), `${JSON.stringify(content, null, 2)}\n`);
}
