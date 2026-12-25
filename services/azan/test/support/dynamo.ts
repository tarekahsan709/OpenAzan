import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { CreateTableCommand, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import dynalite from 'dynalite';
import { OPEN_PLAYS_INDEX } from '../../src/adapters/dynamodb/table-names.ts';

/** Starts an in-memory DynamoDB with the same two tables as the stack. */
export async function startDynamo() {
  const server = dynalite({ createTableMs: 0 });
  server.listen(0);
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;

  const endpoint = `http://localhost:${port}`;

  const database = new DynamoDBClient({
    endpoint,
    region: 'eu-west-1',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  });
  await database.send(
    new CreateTableCommand({
      TableName: 'homes',
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [{ AttributeName: 'id', AttributeType: 'S' }],
      KeySchema: [{ AttributeName: 'id', KeyType: 'HASH' }],
    }),
  );
  await database.send(
    new CreateTableCommand({
      TableName: 'plays',
      BillingMode: 'PAY_PER_REQUEST',
      AttributeDefinitions: [
        { AttributeName: 'homeId', AttributeType: 'S' },
        { AttributeName: 'slot', AttributeType: 'S' },
        { AttributeName: 'openMarker', AttributeType: 'S' },
        { AttributeName: 'dueAt', AttributeType: 'S' },
      ],
      KeySchema: [
        { AttributeName: 'homeId', KeyType: 'HASH' },
        { AttributeName: 'slot', KeyType: 'RANGE' },
      ],
      GlobalSecondaryIndexes: [
        {
          IndexName: OPEN_PLAYS_INDEX,
          KeySchema: [
            { AttributeName: 'openMarker', KeyType: 'HASH' },
            { AttributeName: 'dueAt', KeyType: 'RANGE' },
          ],
          Projection: { ProjectionType: 'KEYS_ONLY' },
        },
      ],
    }),
  );

  return {
    endpoint,
    client: DynamoDBDocumentClient.from(database),
    stop: () => {
      database.destroy();
      server.close();
    },
  };
}
