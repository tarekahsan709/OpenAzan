import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildManifest, type SkillEndpoints } from './manifest.ts';
import { regionOfArn, SKILL_REGIONS } from './regions.ts';
import { ENGLISH_VOICE_MODEL } from './voice-model.ts';

/** Writes the files the ASK CLI uploads, using the addresses from the last deployment. */
const outputsFile = new URL('../../infra/cdk-outputs.json', import.meta.url);
const buildFolder = new URL('../build/', import.meta.url);

const outputs = JSON.parse(await readFile(outputsFile, 'utf8')) as {
  OpenAzan: { SkillFunctionArn: string; SmartHomeFunctionArn: string };
};
const endpoints: SkillEndpoints = {
  skillFunctionArn: outputs.OpenAzan.SkillFunctionArn,
  smartHomeFunctionArn: outputs.OpenAzan.SmartHomeFunctionArn,
};
const { locales } = SKILL_REGIONS[regionOfArn(endpoints.skillFunctionArn)];

await mkdir(buildFolder, { recursive: true });
await writeJson('skill.json', buildManifest(endpoints));
for (const locale of locales) await writeJson(`${locale}.json`, ENGLISH_VOICE_MODEL);
console.log(`Wrote skill.json and ${locales.join(', ')} to skill-package/build`);

function writeJson(name: string, content: object): Promise<void> {
  return writeFile(new URL(name, buildFolder), `${JSON.stringify(content, null, 2)}\n`);
}
