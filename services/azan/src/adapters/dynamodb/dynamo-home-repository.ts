import {
  DeleteCommand,
  GetCommand,
  paginateScan,
  PutCommand,
  type DynamoDBDocumentClient,
} from '@aws-sdk/lib-dynamodb';
import type { HomeRepository } from '../../application/ports.ts';
import type { Home, HomeId } from '../../domain/home.ts';

interface HomeItem {
  readonly id: HomeId;
  readonly accessToken: string;
  readonly refreshToken: string;
  readonly expiresAt: string;
}

export class DynamoHomeRepository implements HomeRepository {
  readonly #client: DynamoDBDocumentClient;
  readonly #tableName: string;

  constructor(client: DynamoDBDocumentClient, tableName: string) {
    this.#client = client;
    this.#tableName = tableName;
  }

  async save({ id, credentials }: Home): Promise<void> {
    const item: HomeItem = {
      id,
      accessToken: credentials.accessToken,
      refreshToken: credentials.refreshToken,
      expiresAt: credentials.expiresAt.toISOString(),
    };
    await this.#client.send(new PutCommand({ TableName: this.#tableName, Item: item }));
  }

  async find(id: HomeId): Promise<Home | undefined> {
    const { Item } = await this.#client.send(
      new GetCommand({ TableName: this.#tableName, Key: { id }, ConsistentRead: true }),
    );
    return Item && toHome(Item as HomeItem);
  }

  async list(): Promise<Home[]> {
    const homes: Home[] = [];
    const pages = paginateScan({ client: this.#client }, { TableName: this.#tableName });
    for await (const { Items = [] } of pages) {
      homes.push(...(Items as HomeItem[]).map(toHome));
    }
    return homes;
  }

  async remove(id: HomeId): Promise<void> {
    await this.#client.send(
      new DeleteCommand({ TableName: this.#tableName, Key: { id } }),
    );
  }
}

function toHome({ id, accessToken, refreshToken, expiresAt }: HomeItem): Home {
  return {
    id,
    credentials: { accessToken, refreshToken, expiresAt: new Date(expiresAt) },
  };
}
