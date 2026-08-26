import { SQSHandler } from 'aws-lambda';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { updateMissionFields, getConnectionIdForUser } from '../lib/dynamo';
import { pushToConnection } from '../lib/websocket';
import { buildMissionGenerationPrompt } from '../lib/prompts';
import { MissionConfig, SuccessCriterion } from '../types/mission';

const bedrock = new BedrockRuntimeClient({});
const MODEL_ID = process.env.BEDROCK_MODEL_ID ?? 'anthropic.claude-sonnet-4-6';
const WS_ENDPOINT = process.env.WS_ENDPOINT!;

interface SqsPayload { missionId: string; config: MissionConfig; userId: string; }
interface GeneratedMission { scenario: string; architectureRequirements: string[]; successCriteria: SuccessCriterion[]; }

async function callBedrock(prompt: string): Promise<GeneratedMission> {
  const response = await bedrock.send(new InvokeModelCommand({
    modelId: MODEL_ID,
    contentType: 'application/json',
    accept: 'application/json',
    body: JSON.stringify({
      anthropic_version: 'bedrock-2023-05-31',
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
    }),
  }));
  const parsed = JSON.parse(Buffer.from(response.body).toString());
  return JSON.parse(parsed.content[0].text as string) as GeneratedMission;
}

export const handler: SQSHandler = async (event) => {
  for (const record of event.Records) {
    const { missionId, config, userId } = JSON.parse(record.body) as SqsPayload;
    await updateMissionFields(missionId, { status: 'generating' });

    let generated: GeneratedMission;
    const prompt = buildMissionGenerationPrompt(config);
    try {
      generated = await callBedrock(prompt);
    } catch (err: unknown) {
      // ThrottlingException: re-throw so SQS retries with backoff.
      // If max retries are exhausted (DLQ), the mission stays 'generating' until
      // a DLQ consumer resets it. Acceptable for v1 — DLQ alarm alerts operators.
      if ((err as { name?: string }).name === 'ThrottlingException') throw err;
      try {
        generated = await callBedrock(prompt + '\n\nIMPORTANT: Respond with valid JSON only.');
      } catch {
        await updateMissionFields(missionId, { status: 'error', errorMessage: 'AI generation failed' });
        const cid = await getConnectionIdForUser(userId);
        if (cid) await pushToConnection(cid, { event: 'mission.error', missionId, message: 'Generation failed' }, WS_ENDPOINT).catch(() => {});
        continue;
      }
    }

    await updateMissionFields(missionId, {
      status: 'complete',
      scenario: generated.scenario,
      architectureRequirements: generated.architectureRequirements,
      successCriteria: generated.successCriteria,
      completedAt: new Date().toISOString(),
    });

    const cid = await getConnectionIdForUser(userId);
    if (cid) await pushToConnection(cid, { event: 'mission.complete', missionId }, WS_ENDPOINT).catch(() => {});
  }
};
