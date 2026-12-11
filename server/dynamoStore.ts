import { ConditionalCheckFailedException, DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  TransactWriteCommand,
  UpdateCommand,
  type QueryCommandOutput,
} from '@aws-sdk/lib-dynamodb';
import type { Move } from '../src/game/race';
import type { AddResult, DailyScore, Member, RoomMeta, Store } from './store';

const ROOM_TTL_S = 6 * 3600;
const DAILY_TTL_S = 40 * 86_400;

const roomKey = (code: string) => ({ pk: `ROOM#${code}`, sk: 'META' });
const memberKey = (code: string, id: string) => ({ pk: `ROOM#${code}`, sk: `MEMBER#${id}` });
const connKey = (id: string) => ({ pk: `CONN#${id}`, sk: 'CONN' });
const dailyKey = (day: string, playerId: string) => ({ pk: `DAILY#${day}`, sk: `PLAYER#${playerId}` });

function ttl(seconds: number): number {
  return Math.floor(Date.now() / 1000) + seconds;
}

/** Drops the table keys and TTL so items come back as plain records. */
function strip<T>(item: Record<string, unknown> | undefined): T | null {
  if (!item) return null;
  const { pk: _pk, sk: _sk, ttl: _ttl, ...rest } = item;
  return rest as T;
}

/** One DynamoDB table, keyed pk/sk, as described in docs/SPEC-online.md. */
export class DynamoStore implements Store {
  private readonly db: DynamoDBDocumentClient;

  constructor(
    private readonly table: string,
    client = new DynamoDBClient({}),
  ) {
    this.db = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } });
  }

  async createRoom(meta: RoomMeta, host: Member): Promise<boolean> {
    try {
      await this.db.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Put: {
                TableName: this.table,
                Item: { ...roomKey(meta.code), ...meta, playerCount: 1, spectatorCount: 0, ttl: ttl(ROOM_TTL_S) },
                ConditionExpression: 'attribute_not_exists(pk)',
              },
            },
            { Put: { TableName: this.table, Item: { ...memberKey(meta.code, host.id), ...host, ttl: ttl(ROOM_TTL_S) } } },
          ],
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof TransactionCanceledException) return false;
      throw error;
    }
  }

  async getRoom(code: string): Promise<RoomMeta | null> {
    const { Item } = await this.db.send(new GetCommand({ TableName: this.table, Key: roomKey(code), ConsistentRead: true }));
    return strip<RoomMeta>(Item);
  }

  async getMembers(code: string): Promise<Member[]> {
    const { Items = [] } = await this.db.send(
      new QueryCommand({
        TableName: this.table,
        KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
        ExpressionAttributeValues: { ':pk': `ROOM#${code}`, ':prefix': 'MEMBER#' },
        ConsistentRead: true,
      }),
    );
    return Items.map((item) => strip<Member>(item)!);
  }

  async getMember(code: string, id: string): Promise<Member | null> {
    const { Item } = await this.db.send(new GetCommand({ TableName: this.table, Key: memberKey(code, id), ConsistentRead: true }));
    return strip<Member>(Item);
  }

  async addMember(member: Member, max: number): Promise<AddResult> {
    const counter = member.role === 'player' ? 'playerCount' : 'spectatorCount';
    try {
      await this.db.send(
        new TransactWriteCommand({
          TransactItems: [
            {
              Update: {
                TableName: this.table,
                Key: roomKey(member.code),
                UpdateExpression: `SET ${counter} = ${counter} + :one, #ttl = :ttl`,
                ConditionExpression: `attribute_exists(pk) AND ${counter} < :max`,
                ExpressionAttributeNames: { '#ttl': 'ttl' },
                ExpressionAttributeValues: { ':one': 1, ':max': max, ':ttl': ttl(ROOM_TTL_S) },
              },
            },
            {
              Put: {
                TableName: this.table,
                Item: { ...memberKey(member.code, member.id), ...member, ttl: ttl(ROOM_TTL_S) },
                ConditionExpression: 'attribute_not_exists(pk)',
              },
            },
          ],
        }),
      );
      return 'ok';
    } catch (error) {
      if (!(error instanceof TransactionCanceledException)) throw error;
      return (await this.getRoom(member.code)) ? 'full' : 'no-room';
    }
  }

  async removeMember(code: string, id: string): Promise<Member | null> {
    const { Attributes } = await this.db.send(
      new DeleteCommand({ TableName: this.table, Key: memberKey(code, id), ReturnValues: 'ALL_OLD' }),
    );
    const member = strip<Member>(Attributes);
    if (!member) return null;
    const counter = member.role === 'player' ? 'playerCount' : 'spectatorCount';
    try {
      await this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: roomKey(code),
          UpdateExpression: `SET ${counter} = ${counter} - :one`,
          ConditionExpression: `attribute_exists(pk) AND ${counter} > :zero`,
          ExpressionAttributeValues: { ':one': 1, ':zero': 0 },
        }),
      );
    } catch (error) {
      if (!(error instanceof ConditionalCheckFailedException)) throw error;
    }
    return member;
  }

  async setHost(code: string, hostId: string): Promise<void> {
    await this.db.send(
      new UpdateCommand({
        TableName: this.table,
        Key: roomKey(code),
        UpdateExpression: 'SET hostId = :host',
        ConditionExpression: 'attribute_exists(pk)',
        ExpressionAttributeValues: { ':host': hostId },
      }),
    ).catch((error: unknown) => {
      if (!(error instanceof ConditionalCheckFailedException)) throw error;
    });
  }

  async startRace(code: string, seed: number, startsAt: number, playerIds: readonly string[]): Promise<void> {
    // Clear players first: a play can only land once the room says "racing" with the new seed.
    await Promise.all(
      playerIds.map((id) =>
        this.db
          .send(
            new UpdateCommand({
              TableName: this.table,
              Key: memberKey(code, id),
              UpdateExpression: 'SET moves = :none, solved = :no, finishedAt = :null',
              ConditionExpression: 'attribute_exists(pk)',
              ExpressionAttributeValues: { ':none': [], ':no': false, ':null': null },
            }),
          )
          .catch((error: unknown) => {
            if (!(error instanceof ConditionalCheckFailedException)) throw error;
          }),
      ),
    );
    await this.db.send(
      new UpdateCommand({
        TableName: this.table,
        Key: roomKey(code),
        UpdateExpression: 'SET #status = :racing, seed = :seed, startsAt = :startsAt, #ttl = :ttl',
        ExpressionAttributeNames: { '#status': 'status', '#ttl': 'ttl' },
        ExpressionAttributeValues: { ':racing': 'racing', ':seed': seed, ':startsAt': startsAt, ':ttl': ttl(ROOM_TTL_S) },
      }),
    );
  }

  async recordMove(code: string, id: string, expected: number, move: Move, solved: boolean, finishedAt: number | null): Promise<boolean> {
    try {
      await this.db.send(
        new UpdateCommand({
          TableName: this.table,
          Key: memberKey(code, id),
          UpdateExpression: 'SET moves = list_append(moves, :move), solved = :solved, finishedAt = :finishedAt',
          ConditionExpression: 'attribute_exists(pk) AND size(moves) = :expected',
          ExpressionAttributeValues: { ':move': [move], ':solved': solved, ':finishedAt': finishedAt, ':expected': expected },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  async setConnection(connectionId: string, code: string): Promise<void> {
    await this.db.send(new PutCommand({ TableName: this.table, Item: { ...connKey(connectionId), code, ttl: ttl(ROOM_TTL_S) } }));
  }

  async getConnection(connectionId: string): Promise<string | null> {
    const { Item } = await this.db.send(new GetCommand({ TableName: this.table, Key: connKey(connectionId), ConsistentRead: true }));
    return typeof Item?.code === 'string' ? Item.code : null;
  }

  async deleteConnection(connectionId: string): Promise<void> {
    await this.db.send(new DeleteCommand({ TableName: this.table, Key: connKey(connectionId) }));
  }

  async getDaily(day: string, playerId: string): Promise<DailyScore | null> {
    const { Item } = await this.db.send(new GetCommand({ TableName: this.table, Key: dailyKey(day, playerId) }));
    return strip<DailyScore>(Item);
  }

  async putDailyIfBetter(score: DailyScore): Promise<boolean> {
    try {
      await this.db.send(
        new PutCommand({
          TableName: this.table,
          Item: { ...dailyKey(score.day, score.playerId), ...score, ttl: ttl(DAILY_TTL_S) },
          ConditionExpression: 'attribute_not_exists(pk) OR plays > :plays',
          ExpressionAttributeValues: { ':plays': score.plays },
        }),
      );
      return true;
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false;
      throw error;
    }
  }

  async listDaily(day: string): Promise<DailyScore[]> {
    const scores: DailyScore[] = [];
    let start: QueryCommandOutput['LastEvaluatedKey'];
    do {
      const page: QueryCommandOutput = await this.db.send(
        new QueryCommand({
          TableName: this.table,
          KeyConditionExpression: 'pk = :pk',
          ExpressionAttributeValues: { ':pk': `DAILY#${day}` },
          // The leaderboard needs only these; play lists stay in the table for replays.
          ProjectionExpression: 'playerId, #name, plays, #at, #day',
          ExpressionAttributeNames: { '#name': 'name', '#at': 'at', '#day': 'day' },
          ExclusiveStartKey: start,
        }),
      );
      for (const item of page.Items ?? []) scores.push({ ...(item as Omit<DailyScore, 'moves'>), moves: [] });
      start = page.LastEvaluatedKey;
    } while (start && scores.length < 5_000);
    return scores;
  }
}
