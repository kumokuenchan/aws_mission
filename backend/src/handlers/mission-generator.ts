import { APIGatewayProxyHandler } from 'aws-lambda';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { v4 as uuidv4 } from 'uuid';
import { putMission } from '../lib/dynamo';
import { MissionConfig } from '../types/mission';
import { ok, err } from '../lib/response';

const sqs = new SQSClient({});

export const handler: APIGatewayProxyHandler = async (event) => {
  const userId = event.requestContext.authorizer?.claims?.sub as string;
  if (!userId) return err(401, 'Unauthorized');

  let config: MissionConfig;
  try {
    config = JSON.parse(event.body ?? '{}');
  } catch {
    return err(400, 'Invalid JSON');
  }

  if (!config.selectedServices?.length || !config.difficulty) {
    return err(400, 'selectedServices and difficulty required');
  }

  const missionId = uuidv4();
  const now = new Date().toISOString();

  await putMission({ missionId, userId, status: 'pending', config, gradeStatus: 'not_started', createdAt: now });
  await sqs.send(new SendMessageCommand({
    QueueUrl: process.env.MISSION_QUEUE_URL!,
    MessageBody: JSON.stringify({ missionId, config, userId }),
  }));

  return ok({ missionId, status: 'generating' }, 202);
};
