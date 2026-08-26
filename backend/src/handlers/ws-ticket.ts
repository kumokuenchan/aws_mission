import { APIGatewayProxyHandler } from 'aws-lambda';
import { v4 as uuidv4 } from 'uuid';
import { putWsTicket } from '../lib/dynamo';
import { ok, err } from '../lib/response';

export const handler: APIGatewayProxyHandler = async (event) => {
  const userId = event.requestContext.authorizer?.claims?.sub as string | undefined;
  if (!userId) return err(401, 'Unauthorized');
  const ticket = uuidv4();
  await putWsTicket(ticket, userId);
  return ok({ ticket });
};
