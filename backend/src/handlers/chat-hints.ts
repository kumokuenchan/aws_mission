import { APIGatewayProxyHandler } from 'aws-lambda';
import { BedrockRuntimeClient, InvokeModelWithResponseStreamCommand } from '@aws-sdk/client-bedrock-runtime';
import { ApiGatewayManagementApiClient, PostToConnectionCommand, GoneException } from '@aws-sdk/client-apigatewaymanagementapi';
import { getMission, getConversationHistory, putMessage, getUserIdFromConnection } from '../lib/dynamo';
import { buildHintSystemPrompt, buildHintMessages } from '../lib/prompts';
import { monotonicFactory } from 'ulid';

const ulid = monotonicFactory();
const bedrock = new BedrockRuntimeClient({});
const MODEL_ID = process.env.BEDROCK_MODEL_ID ?? 'anthropic.claude-sonnet-4-6';
const WS_ENDPOINT = process.env.WS_ENDPOINT!;

const wsClientCache = new Map<string, ApiGatewayManagementApiClient>();
function getWsClient(endpoint: string): ApiGatewayManagementApiClient {
  if (!wsClientCache.has(endpoint)) {
    wsClientCache.set(endpoint, new ApiGatewayManagementApiClient({ endpoint }));
  }
  return wsClientCache.get(endpoint)!;
}

/**
 * Spec note: The design spec calls for returning 200 immediately to avoid the API GW 29s integration
 * timeout, then streaming in background. True early-return requires async Lambda self-invocation
 * (not in scope for this phase). This implementation streams synchronously; with max_tokens:1024
 * and Bedrock's typical latency, responses complete well within 29s for this use case.
 */
export const handler: APIGatewayProxyHandler = async (event) => {
  const connectionId = (event.requestContext as { connectionId: string }).connectionId;
  const ws = getWsClient(WS_ENDPOINT);
  const push = (data: unknown) => ws.send(new PostToConnectionCommand({
    ConnectionId: connectionId,
    Data: Buffer.from(JSON.stringify(data)),
  }));

  const { missionId, message } = JSON.parse(event.body ?? '{}') as { missionId: string; message: string };

  // Look up userId from connectionId, verify mission ownership
  const callerId = await getUserIdFromConnection(connectionId);

  const mission = await getMission(missionId);
  if (!mission || mission.userId !== callerId || mission.status !== 'complete') {
    await push({ event: 'hint.error', message: 'Mission not found or not ready' });
    return { statusCode: 200, body: '' };
  }

  const history = await getConversationHistory(missionId);

  const system = buildHintSystemPrompt(mission.scenario!, mission.architectureRequirements!, mission.successCriteria!);
  const messages = buildHintMessages(history, message);

  let fullResponse = '';
  let gone = false;

  try {
    const stream = await bedrock.send(new InvokeModelWithResponseStreamCommand({
      modelId: MODEL_ID,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify({ anthropic_version: 'bedrock-2023-05-31', max_tokens: 1024, system, messages }),
    }));

    for await (const chunk of stream.body!) {
      if (gone) break;
      const parsed = JSON.parse(Buffer.from(chunk.chunk?.bytes ?? []).toString());
      if (parsed.type === 'content_block_delta' && parsed.delta?.type === 'text_delta') {
        const token = parsed.delta.text as string;
        fullResponse += token;
        try { await push({ event: 'hint.token', token }); }
        catch (e) { if (e instanceof GoneException) gone = true; }
      }
    }
  } catch {
    if (!gone) await push({ event: 'hint.error', message: 'AI is busy, please try again' }).catch(() => {});
    return { statusCode: 200, body: '' };
  }

  if (!gone && fullResponse) {
    await putMessage({ missionId, messageId: ulid(), role: 'user', content: message, createdAt: new Date().toISOString() });
    await putMessage({ missionId, messageId: ulid(), role: 'assistant', content: fullResponse, createdAt: new Date().toISOString() });
    await push({ event: 'hint.complete' }).catch(() => {});
  }

  return { statusCode: 200, body: '' };
};
