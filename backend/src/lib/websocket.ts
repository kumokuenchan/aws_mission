import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
} from '@aws-sdk/client-apigatewaymanagementapi';
import { WsEvent } from '../types/events';

// Module-level cache: reuse clients across calls within the same Lambda invocation.
// Keyed by endpoint so multiple endpoints (e.g. in tests) are handled correctly.
const clientCache = new Map<string, ApiGatewayManagementApiClient>();

function getClient(endpoint: string): ApiGatewayManagementApiClient {
  let client = clientCache.get(endpoint);
  if (!client) {
    client = new ApiGatewayManagementApiClient({ endpoint });
    clientCache.set(endpoint, client);
  }
  return client;
}

/**
 * Sends a WebSocket event to the given API Gateway connection.
 *
 * @throws {GoneException} (HTTP 410) when the connection no longer exists.
 *   Callers are responsible for handling this — e.g. the AI Worker catches it
 *   to stop streaming, and the Chat Hints Lambda uses it to abort the stream.
 *   Do NOT silently swallow 410 here; callers need it to clean up correctly.
 */
export async function pushToConnection(
  connectionId: string,
  event: WsEvent,
  endpoint: string,
): Promise<void> {
  const client = getClient(endpoint);
  await client.send(new PostToConnectionCommand({
    ConnectionId: connectionId,
    Data: Buffer.from(JSON.stringify(event)),
  }));
}
