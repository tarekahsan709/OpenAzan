import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  GetCommand,
  paginateQuery,
  UpdateCommand,
  type DynamoDBDocumentClient,
  type UpdateCommandInput,
} from '@aws-sdk/lib-dynamodb';
import type { PlayRepository } from '../../application/ports.ts';
import type { HomeId } from '../../domain/home.ts';
import type { Outcome, Play, PlayId } from '../../domain/play.ts';
import { OPEN_PLAYS_INDEX } from './table-names.ts';

const KEEP_FOR_DAYS = 30;

/** Only open plays carry this, so the index holds nothing else. */
const OPEN = 'open';

interface PlayItem {
  readonly homeId: HomeId;
  readonly slot: string;
  readonly prayer: Play['prayer'];
  readonly dueAt: string;
  readonly trippedAt: readonly string[];
  readonly clearedAt: readonly string[];
  readonly openedAt: Readonly<Record<string, string>>;
  readonly startedAt: Readonly<Record<string, string>>;
  readonly outcome?: Outcome;
}

type Change = Omit<UpdateCommandInput, 'TableName' | 'Key'>;

export class DynamoPlayRepository implements PlayRepository {
  readonly #client: DynamoDBDocumentClient;
  readonly #tableName: string;

  constructor(client: DynamoDBDocumentClient, tableName: string) {
    this.#client = client;
    this.#tableName = tableName;
  }

  async plan({ id, prayer, dueAt }: Play): Promise<void> {
    await this.#update(id, {
      UpdateExpression: `SET prayer = :prayer, dueAt = :dueAt, expiresAt = :expiresAt,
        openMarker = :open, trippedAt = :noTimes, clearedAt = :noTimes,
        openedAt = :noSpeakers, startedAt = :noSpeakers`,
      ConditionExpression: `attribute_not_exists(outcome)
        AND (attribute_not_exists(trippedAt) OR size(trippedAt) = :zero)`,
      ExpressionAttributeValues: {
        ':prayer': prayer,
        ':dueAt': dueAt.toISOString(),
        ':expiresAt': Math.floor(dueAt.getTime() / 1000) + KEEP_FOR_DAYS * 24 * 60 * 60,
        ':open': OPEN,
        ':noTimes': [],
        ':noSpeakers': {},
        ':zero': 0,
      },
    });
  }

  async find(id: PlayId): Promise<Play | undefined> {
    const { Item } = await this.#client.send(
      new GetCommand({
        TableName: this.#tableName,
        Key: keyOf(id),
        ConsistentRead: true,
      }),
    );
    return Item && toPlay(Item as PlayItem);
  }

  async findOpenDueBefore(instant: Date): Promise<PlayId[]> {
    const items = await this.#query<Pick<PlayItem, 'homeId' | 'slot'>>({
      IndexName: OPEN_PLAYS_INDEX,
      KeyConditionExpression: 'openMarker = :open AND dueAt < :instant',
      ExpressionAttributeValues: { ':open': OPEN, ':instant': instant.toISOString() },
    });
    return items.map(({ homeId, slot }) => ({ homeId, slot }));
  }

  async listFrom(homeId: HomeId, isoDate: string): Promise<Play[]> {
    const items = await this.#query<PlayItem>({
      KeyConditionExpression: 'homeId = :homeId AND slot >= :isoDate',
      ExpressionAttributeValues: { ':homeId': homeId, ':isoDate': isoDate },
      ConsistentRead: true,
    });
    return items.map(toPlay);
  }

  claimTrip(play: Play, at: Date): Promise<boolean> {
    return this.#update(play.id, {
      UpdateExpression: 'SET trippedAt = list_append(trippedAt, :at)',
      ConditionExpression: 'attribute_not_exists(outcome) AND size(trippedAt) = :count',
      ExpressionAttributeValues: {
        ':at': [at.toISOString()],
        ':count': play.trippedAt.length,
      },
    });
  }

  async markCleared(play: Play, at: Date): Promise<void> {
    await this.#update(play.id, {
      UpdateExpression: 'SET clearedAt = list_append(clearedAt, :at)',
      ConditionExpression: 'size(clearedAt) = :count',
      ExpressionAttributeValues: {
        ':at': [at.toISOString()],
        ':count': play.clearedAt.length,
      },
    });
  }

  markOpened(id: PlayId, deviceId: string, at: Date): Promise<void> {
    return this.#markSpeaker('openedAt', id, deviceId, at);
  }

  markStarted(id: PlayId, deviceId: string, at: Date): Promise<void> {
    return this.#markSpeaker('startedAt', id, deviceId, at);
  }

  async close(id: PlayId, outcome: Outcome): Promise<void> {
    await this.#update(id, {
      UpdateExpression: 'SET outcome = :outcome REMOVE openMarker',
      ConditionExpression: 'attribute_exists(slot)',
      ExpressionAttributeValues: { ':outcome': outcome },
    });
  }

  async removeAll(homeId: HomeId): Promise<void> {
    const items = await this.#query<Pick<PlayItem, 'homeId' | 'slot'>>({
      KeyConditionExpression: 'homeId = :homeId',
      ExpressionAttributeValues: { ':homeId': homeId },
      ProjectionExpression: 'homeId, slot',
    });
    await Promise.all(
      items.map((id) =>
        this.#client.send(
          new DeleteCommand({ TableName: this.#tableName, Key: keyOf(id) }),
        ),
      ),
    );
  }

  /** Keeps the first time a speaker reports, in case Alexa sends the same event again. */
  async #markSpeaker(
    field: 'openedAt' | 'startedAt',
    id: PlayId,
    deviceId: string,
    at: Date,
  ): Promise<void> {
    await this.#update(id, {
      UpdateExpression: `SET ${field}.#deviceId = :at`,
      ConditionExpression: `attribute_exists(slot) AND attribute_not_exists(${field}.#deviceId)`,
      ExpressionAttributeNames: { '#deviceId': deviceId },
      ExpressionAttributeValues: { ':at': at.toISOString() },
    });
  }

  /** Returns false, and changes nothing, if the condition doesn't hold. */
  async #update(id: PlayId, change: Change): Promise<boolean> {
    try {
      await this.#client.send(
        new UpdateCommand({ TableName: this.#tableName, Key: keyOf(id), ...change }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  async #query<Item>(
    query: Omit<Parameters<typeof paginateQuery>[1], 'TableName'>,
  ): Promise<Item[]> {
    const items: Item[] = [];
    const pages = paginateQuery(
      { client: this.#client },
      { TableName: this.#tableName, ...query },
    );
    for await (const { Items = [] } of pages) items.push(...(Items as Item[]));
    return items;
  }
}

function keyOf({ homeId, slot }: PlayId) {
  return { homeId, slot };
}

function toPlay(item: PlayItem): Play {
  return {
    id: { homeId: item.homeId, slot: item.slot },
    prayer: item.prayer,
    dueAt: new Date(item.dueAt),
    trippedAt: item.trippedAt.map(toDate),
    clearedAt: item.clearedAt.map(toDate),
    openedAt: toDates(item.openedAt),
    startedAt: toDates(item.startedAt),
    ...(item.outcome && { outcome: item.outcome }),
  };
}

function toDate(iso: string): Date {
  return new Date(iso);
}

function toDates(record: Readonly<Record<string, string>>): Record<string, Date> {
  return Object.fromEntries(
    Object.entries(record).map(([key, iso]) => [key, toDate(iso)]),
  );
}
