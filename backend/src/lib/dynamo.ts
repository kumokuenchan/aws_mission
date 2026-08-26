import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient, GetCommand, PutCommand,
  UpdateCommand, DeleteCommand, QueryCommand,
} from '@aws-sdk/lib-dynamodb';
import { Mission, Message, User } from '../types/mission';

const client = new DynamoDBClient({});
export const ddb = DynamoDBDocumentClient.from(client);

const T = {
  USERS: process.env.USERS_TABLE!,
  MISSIONS: process.env.MISSIONS_TABLE!,
  CONVERSATIONS: process.env.CONVERSATIONS_TABLE!,
  WS: process.env.WS_CONNECTIONS_TABLE!,
  WS_TICKETS: process.env.WS_TICKETS_TABLE!,
};

export async function getUser(userId: string): Promise<User | null> {
  const r = await ddb.send(new GetCommand({ TableName: T.USERS, Key: { userId } }));
  return (r.Item as User) ?? null;
}

export async function putUser(user: User): Promise<void> {
  await ddb.send(new PutCommand({ TableName: T.USERS, Item: user }));
}

export async function getMission(missionId: string): Promise<Mission | null> {
  const r = await ddb.send(new GetCommand({ TableName: T.MISSIONS, Key: { missionId } }));
  return (r.Item as Mission) ?? null;
}

export async function putMission(mission: Mission): Promise<void> {
  await ddb.send(new PutCommand({ TableName: T.MISSIONS, Item: mission }));
}

export async function updateMissionFields(
  missionId: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const entries = Object.entries(fields);
  if (entries.length === 0) return;
  const expr = entries.map((_, i) => `#f${i} = :v${i}`).join(', ');
  const names = Object.fromEntries(entries.map(([k], i) => [`#f${i}`, k]));
  const values = Object.fromEntries(entries.map(([, v], i) => [`:v${i}`, v]));
  await ddb.send(new UpdateCommand({
    TableName: T.MISSIONS,
    Key: { missionId },
    UpdateExpression: `SET ${expr}`,
    ExpressionAttributeNames: names,
    ExpressionAttributeValues: values,
  }));
}

export async function deleteMission(missionId: string): Promise<void> {
  await ddb.send(new DeleteCommand({ TableName: T.MISSIONS, Key: { missionId } }));
}

export async function listMissionsByUser(
  userId: string,
  limit = 20,
  lastKey?: Record<string, unknown>,
): Promise<{ items: Mission[]; lastKey?: Record<string, unknown> }> {
  const r = await ddb.send(new QueryCommand({
    TableName: T.MISSIONS,
    IndexName: 'userId-createdAt-index',
    KeyConditionExpression: 'userId = :uid',
    ExpressionAttributeValues: { ':uid': userId },
    ScanIndexForward: false,
    Limit: limit,
    ExclusiveStartKey: lastKey,
  }));
  return { items: (r.Items ?? []) as Mission[], lastKey: r.LastEvaluatedKey };
}

/**
 * Returns the last 20 messages for a mission, ordered chronologically.
 * Hard-capped at 20 to control Bedrock token costs. Older messages are silently excluded.
 */
export async function getConversationHistory(missionId: string): Promise<Message[]> {
  const r = await ddb.send(new QueryCommand({
    TableName: T.CONVERSATIONS,
    KeyConditionExpression: 'missionId = :mid',
    ExpressionAttributeValues: { ':mid': missionId },
    ScanIndexForward: true,
    Limit: 20,
  }));
  return (r.Items ?? []) as Message[];
}

export async function putMessage(message: Message): Promise<void> {
  await ddb.send(new PutCommand({ TableName: T.CONVERSATIONS, Item: message }));
}

export async function putConnection(connectionId: string, userId: string): Promise<void> {
  const ttl = Math.floor(Date.now() / 1000) + 7200;
  await ddb.send(new PutCommand({
    TableName: T.WS,
    Item: { connectionId, userId, connectedAt: new Date().toISOString(), ttl },
  }));
}

export async function deleteConnection(connectionId: string): Promise<void> {
  await ddb.send(new DeleteCommand({ TableName: T.WS, Key: { connectionId } }));
}

export async function getConnectionIdForUser(userId: string): Promise<string | null> {
  const r = await ddb.send(new QueryCommand({
    TableName: T.WS,
    IndexName: 'userId-index',
    KeyConditionExpression: 'userId = :uid',
    ExpressionAttributeValues: { ':uid': userId },
    Limit: 1,
  }));
  return (r.Items?.[0]?.connectionId as string) ?? null;
}

export async function getUserIdFromConnection(connectionId: string): Promise<string | null> {
  const result = await ddb.send(new GetCommand({
    TableName: T.WS,
    Key: { connectionId },
  }));
  return (result.Item?.userId as string) ?? null;
}

export async function putWsTicket(ticket: string, userId: string): Promise<void> {
  const ttl = Math.floor(Date.now() / 1000) + 30; // 30-second single-use ticket
  await ddb.send(new PutCommand({ TableName: T.WS_TICKETS, Item: { ticket, userId, ttl } }));
}

export async function claimWsTicket(ticket: string): Promise<string | null> {
  // Atomically delete the ticket and return userId — prevents reuse
  try {
    const result = await ddb.send(new DeleteCommand({
      TableName: T.WS_TICKETS,
      Key: { ticket },
      ConditionExpression: 'attribute_exists(ticket) AND #ttl > :now',
      ExpressionAttributeNames: { '#ttl': 'ttl' },
      ExpressionAttributeValues: { ':now': Math.floor(Date.now() / 1000) },
      ReturnValues: 'ALL_OLD',
    }));
    return (result.Attributes?.userId as string) ?? null;
  } catch {
    return null; // ticket not found, already used, or expired
  }
}
