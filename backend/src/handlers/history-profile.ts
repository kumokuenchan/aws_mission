import { APIGatewayProxyHandler } from 'aws-lambda';
import { getMission, listMissionsByUser, deleteMission, getConversationHistory, getUser, putUser } from '../lib/dynamo';
import { ok, err } from '../lib/response';

export const handler: APIGatewayProxyHandler = async (event) => {
  const userId = event.requestContext.authorizer?.claims?.sub as string;
  const method = event.httpMethod;
  const missionId = event.pathParameters?.id;
  const path = event.resource;

  if (path === '/profile' && method === 'GET') {
    let user = await getUser(userId);
    if (!user) {
      const claims = event.requestContext.authorizer?.claims ?? {};
      user = {
        userId,
        email: (claims.email as string) ?? '',
        displayName: (claims['cognito:username'] as string) ?? (claims.email as string) ?? userId,
        createdAt: new Date().toISOString(),
      };
      await putUser(user);
    }
    return ok(user);
  }

  if (path === '/missions' && method === 'GET') {
    let lastKey: Record<string, unknown> | undefined;
    try {
      lastKey = event.queryStringParameters?.lastKey
        ? JSON.parse(decodeURIComponent(event.queryStringParameters.lastKey))
        : undefined;
    } catch {
      return err(400, 'Invalid lastKey parameter');
    }
    const result = await listMissionsByUser(userId, 20, lastKey);
    return ok({
      items: result.items,
      lastKey: result.lastKey ? encodeURIComponent(JSON.stringify(result.lastKey)) : null,
    });
  }

  if (path === '/missions/{id}' && method === 'GET') {
    const mission = await getMission(missionId!);
    if (!mission || mission.userId !== userId) return err(404, 'Not found');
    return ok(mission);
  }

  if (path === '/missions/{id}' && method === 'DELETE') {
    const mission = await getMission(missionId!);
    if (!mission || mission.userId !== userId) return err(404, 'Not found');
    await deleteMission(missionId!);
    return ok(null, 204);
  }

  if (path === '/missions/{id}/chat' && method === 'GET') {
    const mission = await getMission(missionId!);
    if (!mission || mission.userId !== userId) return err(404, 'Not found');
    const history = await getConversationHistory(missionId!);
    return ok(history);
  }

  return err(404, 'Not found');
};
