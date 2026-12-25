import { readFile } from 'node:fs/promises';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import { DynamoHomeRepository } from '../adapters/dynamodb/dynamo-home-repository.ts';
import { DynamoPlayRepository } from '../adapters/dynamodb/dynamo-play-repository.ts';
import { formatReport } from './format-report.ts';

/** Prints how punctual the last week's azans were in each linked home. */
const DAYS = 7;

const outputsFile = new URL('../../../../infra/cdk-outputs.json', import.meta.url);
const outputs = JSON.parse(await readFile(outputsFile, 'utf8')) as {
  OpenAzan: { Region: string; HomesTable: string; PlaysTable: string };
};
const { Region, HomesTable, PlaysTable } = outputs.OpenAzan;

const database = DynamoDBDocumentClient.from(new DynamoDBClient({ region: Region }));
const homes = await new DynamoHomeRepository(database, HomesTable).list();
const plays = new DynamoPlayRepository(database, PlaysTable);
const since = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000)
  .toISOString()
  .slice(0, 10);

if (homes.length === 0) console.log('No home is linked yet.');
for (const [index, home] of homes.entries()) {
  console.log(`Home ${index + 1}`);
  console.log(formatReport(await plays.listFrom(home.id, since)));
}
