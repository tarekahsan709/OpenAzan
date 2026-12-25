import { afterAll, beforeAll, expect, it } from 'vitest';
import { DynamoHomeRepository } from '../../src/adapters/dynamodb/dynamo-home-repository.ts';
import { startDynamo } from '../support/dynamo.ts';
import { HOME, homeNamed } from '../support/fixtures.ts';

let dynamo: Awaited<ReturnType<typeof startDynamo>>;
beforeAll(async () => {
  dynamo = await startDynamo();
});
afterAll(() => {
  dynamo.stop();
});

it('saves, replaces, lists and removes homes', async () => {
  const homes = new DynamoHomeRepository(dynamo.client, 'homes');
  const other = homeNamed('home-2');
  const renewed = {
    ...HOME,
    credentials: { ...HOME.credentials, accessToken: 'renewed' },
  };

  await homes.save(HOME);
  await homes.save(other);
  await homes.save(renewed);

  expect(await homes.find(HOME.id)).toEqual(renewed);
  expect(await homes.list()).toHaveLength(2);

  await homes.remove(HOME.id);
  expect(await homes.find(HOME.id)).toBeUndefined();
  expect(await homes.list()).toEqual([other]);
});
