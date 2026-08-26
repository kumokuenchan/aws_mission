import { APIGatewayProxyHandler } from 'aws-lambda';
import { putConnection, deleteConnection, claimWsTicket } from '../lib/dynamo';

export const handler: APIGatewayProxyHandler = async (event) => {
  const { connectionId, routeKey } = event.requestContext as { connectionId: string; routeKey: string };

  if (routeKey === '$connect') {
    const ticket = event.queryStringParameters?.ticket;
    if (!ticket) return { statusCode: 401, body: 'Unauthorized' };
    const userId = await claimWsTicket(ticket);
    if (!userId) return { statusCode: 401, body: 'Unauthorized' };
    await putConnection(connectionId, userId);
    return { statusCode: 200, body: 'Connected' };
  }

  if (routeKey === '$disconnect') {
    await deleteConnection(connectionId);
    return { statusCode: 200, body: 'Disconnected' };
  }

  return { statusCode: 400, body: 'Unknown route' };
};
