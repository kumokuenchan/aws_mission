# AWS Mission Architect Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a full-stack serverless platform that generates AI-powered AWS training missions, provides streaming chat hints, persists history, and auto-grades uploaded CloudFormation templates.

**Architecture:** Vite + React SPA on S3/CloudFront; API Gateway (REST + WebSocket) backed by TypeScript Lambda functions; Amazon Bedrock (Claude Sonnet 4.6) for AI with SQS buffering mission generation and direct streaming for chat hints; DynamoDB for all persistence; AWS CDK (TypeScript) for infrastructure.

**Tech Stack:** TypeScript throughout · AWS CDK v2 · AWS Lambda (Node.js 22) · Amazon Bedrock · SQS · DynamoDB · API Gateway · Cognito · Vite · React 18 · Tailwind CSS · AWS Amplify v6 · Axios · Vitest

---

## File Map

```
aws_mission/
├── infra/
│   ├── bin/app.ts
│   ├── lib/
│   │   ├── database-stack.ts
│   │   ├── auth-stack.ts
│   │   ├── storage-stack.ts
│   │   ├── compute-stack.ts
│   │   └── api-stack.ts
│   ├── package.json
│   └── tsconfig.json
├── backend/
│   ├── src/
│   │   ├── types/mission.ts
│   │   ├── types/events.ts
│   │   ├── lib/dynamo.ts
│   │   ├── lib/websocket.ts
│   │   ├── lib/prompts.ts
│   │   ├── handlers/ws-connection.ts
│   │   ├── handlers/history-profile.ts
│   │   ├── handlers/mission-generator.ts
│   │   ├── handlers/ai-worker.ts
│   │   ├── handlers/chat-hints.ts
│   │   └── handlers/auto-grader.ts
│   ├── tests/
│   │   ├── lib/prompts.test.ts
│   │   ├── lib/auto-grader-logic.test.ts
│   │   ├── handlers/mission-generator.test.ts
│   │   └── handlers/auto-grader.test.ts
│   ├── package.json
│   └── tsconfig.json
└── frontend/
    ├── src/
    │   ├── types/mission.ts
    │   ├── types/events.ts
    │   ├── api/client.ts
    │   ├── api/missions.ts
    │   ├── api/profile.ts
    │   ├── providers/AuthProvider.tsx
    │   ├── providers/WebSocketProvider.tsx
    │   ├── hooks/useAuth.ts
    │   ├── hooks/useWebSocket.ts
    │   ├── hooks/useMission.ts
    │   ├── hooks/useMissionList.ts
    │   ├── hooks/useChat.ts
    │   ├── components/ServiceSelector.tsx
    │   ├── components/DifficultyPicker.tsx
    │   ├── components/ContextualInputs.tsx
    │   ├── components/GeneratingOverlay.tsx
    │   ├── components/ChatPanel.tsx
    │   ├── components/GradeUploader.tsx
    │   ├── components/MissionCard.tsx
    │   ├── pages/Login.tsx
    │   ├── pages/MissionControl.tsx
    │   ├── pages/MissionView.tsx
    │   ├── pages/History.tsx
    │   └── main.tsx
    ├── index.html
    ├── vite.config.ts
    ├── tailwind.config.ts
    └── package.json
```

---

## Task 1: Repo Bootstrap

**Files:**
- Create: `package.json` (root)
- Create: `.gitignore`

- [ ] **Step 1: Init git and root workspace**

```bash
cd /Users/chanpengkuen/dev/aws_mission
git init
```

Create `package.json`:

```json
{
  "name": "aws-mission-architect",
  "private": true,
  "workspaces": ["infra", "backend", "frontend"]
}
```

- [ ] **Step 2: Create `.gitignore`**

```
node_modules/
dist/
cdk.out/
.env
.env.local
*.js.map
*.d.ts
.superpowers/
```

- [ ] **Step 3: Commit**

```bash
git add package.json .gitignore
git commit -m "chore: init monorepo"
```

---

## Task 2: Backend Package Setup

**Files:**
- Create: `backend/package.json`
- Create: `backend/tsconfig.json`

- [ ] **Step 1: Create `backend/package.json`**

```json
{
  "name": "backend",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "tsc",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@aws-sdk/client-dynamodb": "^3.0.0",
    "@aws-sdk/lib-dynamodb": "^3.0.0",
    "@aws-sdk/client-sqs": "^3.0.0",
    "@aws-sdk/client-bedrock-runtime": "^3.0.0",
    "@aws-sdk/client-apigatewaymanagementapi": "^3.0.0",
    "aws-jwt-verify": "^4.0.0",
    "js-yaml": "^4.0.0",
    "ulid": "^2.3.0",
    "uuid": "^9.0.0"
  },
  "devDependencies": {
    "@types/aws-lambda": "^8.10.0",
    "@types/js-yaml": "^4.0.0",
    "@types/uuid": "^9.0.0",
    "@types/node": "^22.0.0",
    "typescript": "^5.0.0",
    "vitest": "^2.0.0"
  }
}
```

- [ ] **Step 2: Create `backend/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

- [ ] **Step 3: Install dependencies**

```bash
cd backend && npm install
```

- [ ] **Step 4: Commit**

```bash
git add backend/
git commit -m "chore: backend package setup"
```

---

## Task 3: Shared Types

**Files:**
- Create: `backend/src/types/mission.ts`
- Create: `backend/src/types/events.ts`

- [ ] **Step 1: Create `backend/src/types/mission.ts`**

```typescript
export type MissionStatus = 'pending' | 'generating' | 'complete' | 'error';
export type GradeStatus = 'not_started' | 'pending' | 'graded';
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface MissionConfig {
  selectedServices: string[];
  difficulty: Difficulty;
  industry?: string;
  budgetConstraints?: string;
}

export interface SuccessCriterion {
  label: string;
  resourceType: string;
  property: string;
  expected: string;
}

export interface CriterionResult {
  criterion: SuccessCriterion;
  passed: boolean;
  feedback: string;
}

export interface GradeResult {
  score: number;
  criteriaResults: CriterionResult[];
}

export interface Mission {
  missionId: string;
  userId: string;
  status: MissionStatus;
  config: MissionConfig;
  scenario?: string;
  architectureRequirements?: string[];
  successCriteria?: SuccessCriterion[];
  gradeStatus: GradeStatus;
  gradeResult?: GradeResult;
  createdAt: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface Message {
  missionId: string;
  messageId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface User {
  userId: string;
  email: string;
  displayName: string;
  createdAt: string;
}
```

- [ ] **Step 2: Create `backend/src/types/events.ts`**

```typescript
export interface MissionCompleteEvent {
  event: 'mission.complete';
  missionId: string;
}

export interface MissionErrorEvent {
  event: 'mission.error';
  missionId: string;
  message: string;
}

export interface HintTokenEvent {
  event: 'hint.token';
  token: string;
}

export interface HintCompleteEvent {
  event: 'hint.complete';
}

export interface HintErrorEvent {
  event: 'hint.error';
  message: string;
}

export type WsEvent =
  | MissionCompleteEvent
  | MissionErrorEvent
  | HintTokenEvent
  | HintCompleteEvent
  | HintErrorEvent;
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/types/
git commit -m "feat: shared TypeScript types for mission domain"
```

---

## Task 4: DynamoDB Helper Library

**Files:**
- Create: `backend/src/lib/dynamo.ts`

- [ ] **Step 1: Create `backend/src/lib/dynamo.ts`**

```typescript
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
```

- [ ] **Step 2: Commit**

```bash
git add backend/src/lib/dynamo.ts
git commit -m "feat: DynamoDB typed helper library"
```

---

## Task 5: WebSocket Push Helper & Prompts Library

**Files:**
- Create: `backend/src/lib/websocket.ts`
- Create: `backend/src/lib/prompts.ts`
- Create: `backend/tests/lib/prompts.test.ts`

- [ ] **Step 1: Write failing test for prompts**

Create `backend/tests/lib/prompts.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { buildMissionGenerationPrompt, buildHintSystemPrompt, buildHintMessages } from '../../src/lib/prompts';

describe('buildMissionGenerationPrompt', () => {
  it('includes selected services and difficulty', () => {
    const prompt = buildMissionGenerationPrompt({
      selectedServices: ['S3', 'Lambda'],
      difficulty: 'Intermediate',
    });
    expect(prompt).toContain('S3, Lambda');
    expect(prompt).toContain('Intermediate');
  });

  it('includes optional industry when provided', () => {
    const prompt = buildMissionGenerationPrompt({
      selectedServices: ['DynamoDB'],
      difficulty: 'Beginner',
      industry: 'Healthcare',
    });
    expect(prompt).toContain('Healthcare');
  });

  it('instructs response to be JSON only', () => {
    const prompt = buildMissionGenerationPrompt({
      selectedServices: ['EC2'],
      difficulty: 'Advanced',
    });
    expect(prompt).toContain('JSON');
  });
});

describe('buildHintMessages', () => {
  it('appends new user message after history', () => {
    const history = [
      { missionId: 'm1', messageId: '1', role: 'user' as const, content: 'first', createdAt: '' },
      { missionId: 'm1', messageId: '2', role: 'assistant' as const, content: 'reply', createdAt: '' },
    ];
    const messages = buildHintMessages(history, 'new question');
    expect(messages).toHaveLength(3);
    expect(messages[2]).toEqual({ role: 'user', content: 'new question' });
  });
});

describe('buildHintSystemPrompt', () => {
  it('includes scenario and criteria labels', () => {
    const prompt = buildHintSystemPrompt(
      'Deploy a data lake',
      ['Use S3 for storage'],
      [{ label: 'S3 bucket created', resourceType: 'AWS::S3::Bucket', property: '', expected: '' }],
    );
    expect(prompt).toContain('Deploy a data lake');
    expect(prompt).toContain('S3 bucket created');
  });
});
```

- [ ] **Step 2: Run test — expect FAIL**

```bash
cd backend && npx vitest run tests/lib/prompts.test.ts
```

Expected: `Cannot find module '../../src/lib/prompts'`

- [ ] **Step 3: Create `backend/src/lib/prompts.ts`**

```typescript
import { MissionConfig, Message, SuccessCriterion } from '../types/mission';

export function buildMissionGenerationPrompt(config: MissionConfig): string {
  const services = config.selectedServices.join(', ');
  const extras = [
    config.industry ? `Industry: ${config.industry}` : null,
    config.budgetConstraints ? `Budget constraints: ${config.budgetConstraints}` : null,
  ].filter(Boolean).join('\n');

  return `You are an AWS solutions architect creating a hands-on training mission.

Generate a mission using these AWS services: ${services}
Difficulty: ${config.difficulty}
${extras}

Respond with ONLY a valid JSON object (no markdown, no code blocks):
{
  "scenario": "A 2-3 sentence business problem the user must solve.",
  "architectureRequirements": ["Specific requirement 1", "Specific requirement 2"],
  "successCriteria": [
    {
      "label": "Human-readable description",
      "resourceType": "AWS::ResourceType::Name",
      "property": "dot.notation.path",
      "expected": "expected value as string"
    }
  ]
}

Generate 3-5 requirements and 3-5 success criteria for ${config.difficulty} difficulty.`;
}

export function buildHintSystemPrompt(
  scenario: string,
  architectureRequirements: string[],
  successCriteria: Pick<SuccessCriterion, 'label'>[],
): string {
  return `You are an expert AWS solutions architect helping a student complete a training mission. Be educational and guide without giving away complete solutions.

## Mission
${scenario}

## Architecture Requirements
${architectureRequirements.map((r, i) => `${i + 1}. ${r}`).join('\n')}

## Success Criteria
${successCriteria.map((c, i) => `${i + 1}. ${c.label}`).join('\n')}`;
}

export function buildHintMessages(
  history: Message[],
  newMessage: string,
): Array<{ role: 'user' | 'assistant'; content: string }> {
  return [
    ...history.map(m => ({ role: m.role, content: m.content })),
    { role: 'user', content: newMessage },
  ];
}
```

- [ ] **Step 4: Run test — expect PASS**

```bash
cd backend && npx vitest run tests/lib/prompts.test.ts
```

Expected: `3 tests passed`

- [ ] **Step 5: Create `backend/src/lib/websocket.ts`**

```typescript
import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
} from '@aws-sdk/client-apigatewaymanagementapi';
import { WsEvent } from '../types/events';

export async function pushToConnection(
  connectionId: string,
  event: WsEvent,
  endpoint: string,
): Promise<void> {
  const client = new ApiGatewayManagementApiClient({ endpoint });
  await client.send(new PostToConnectionCommand({
    ConnectionId: connectionId,
    Data: Buffer.from(JSON.stringify(event)),
  }));
}
```

- [ ] **Step 6: Commit**

```bash
git add backend/src/lib/ backend/tests/
git commit -m "feat: prompts and websocket push helpers"
```

---

## Task 6: Auto-Grader Logic (TDD)

**Files:**
- Create: `backend/src/handlers/auto-grader.ts`
- Create: `backend/tests/handlers/auto-grader.test.ts`

- [ ] **Step 1: Write failing tests**

Create `backend/tests/handlers/auto-grader.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { parseTemplate, checkCriterion } from '../../src/handlers/auto-grader';
import { SuccessCriterion } from '../../src/types/mission';

describe('parseTemplate', () => {
  it('parses valid JSON template', () => {
    const tmpl = JSON.stringify({ Resources: { MyBucket: { Type: 'AWS::S3::Bucket' } } });
    expect(parseTemplate(tmpl).Resources).toBeDefined();
  });

  it('parses valid YAML template', () => {
    const yaml = 'Resources:\n  MyBucket:\n    Type: AWS::S3::Bucket\n';
    expect(parseTemplate(yaml).Resources).toBeDefined();
  });

  it('throws on invalid input', () => {
    expect(() => parseTemplate('not json or yaml {')).toThrow();
  });
});

describe('checkCriterion', () => {
  const resources = {
    MyBucket: {
      Type: 'AWS::S3::Bucket',
      Properties: { VersioningConfiguration: { Status: 'Enabled' } },
    },
  };

  const criterion: SuccessCriterion = {
    label: 'S3 versioning enabled',
    resourceType: 'AWS::S3::Bucket',
    property: 'VersioningConfiguration.Status',
    expected: 'Enabled',
  };

  it('returns passed=true when property matches', () => {
    expect(checkCriterion(resources, criterion).passed).toBe(true);
  });

  it('returns passed=false when resource type missing', () => {
    const r = checkCriterion({}, criterion);
    expect(r.passed).toBe(false);
    expect(r.feedback).toContain('not found');
  });

  it('returns passed=false when property value wrong', () => {
    const wrong = {
      MyBucket: {
        Type: 'AWS::S3::Bucket',
        Properties: { VersioningConfiguration: { Status: 'Suspended' } },
      },
    };
    expect(checkCriterion(wrong, criterion).passed).toBe(false);
  });
});
```

- [ ] **Step 2: Run — expect FAIL**

```bash
cd backend && npx vitest run tests/handlers/auto-grader.test.ts
```

Expected: `Cannot find module '../../src/handlers/auto-grader'`

- [ ] **Step 3: Create `backend/src/handlers/auto-grader.ts`**

```typescript
import { APIGatewayProxyHandler } from 'aws-lambda';
import { load as yamlLoad } from 'js-yaml';
import { getMission, updateMissionFields } from '../lib/dynamo';
import { SuccessCriterion, CriterionResult } from '../types/mission';

type CfnResources = Record<string, { Type: string; Properties?: Record<string, unknown> }>;

export function parseTemplate(body: string): { Resources: CfnResources } {
  try {
    return JSON.parse(body) as { Resources: CfnResources };
  } catch {
    const result = yamlLoad(body);
    if (typeof result !== 'object' || result === null) throw new Error('Invalid template');
    return result as { Resources: CfnResources };
  }
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

export function checkCriterion(
  resources: CfnResources,
  criterion: SuccessCriterion,
): CriterionResult {
  const matching = Object.values(resources).filter(r => r.Type === criterion.resourceType);
  if (matching.length === 0) {
    return { criterion, passed: false, feedback: `${criterion.resourceType} not found in template` };
  }
  const passes = matching.some(r =>
    String(getNestedValue(r.Properties ?? {}, criterion.property)) === criterion.expected,
  );
  return {
    criterion,
    passed: passes,
    feedback: passes
      ? `${criterion.label}: PASS`
      : `${criterion.label}: expected ${criterion.property} = "${criterion.expected}"`,
  };
}

export const handler: APIGatewayProxyHandler = async (event) => {
  const userId = event.requestContext.authorizer?.claims?.sub as string;
  const missionId = event.pathParameters?.id;
  if (!missionId) return { statusCode: 400, body: JSON.stringify({ message: 'Missing id' }) };

  const mission = await getMission(missionId);
  if (!mission || mission.userId !== userId)
    return { statusCode: 404, body: JSON.stringify({ message: 'Not found' }) };
  if (mission.status !== 'complete' || !mission.successCriteria)
    return { statusCode: 400, body: JSON.stringify({ message: 'Mission not complete' }) };
  if (!event.body)
    return { statusCode: 400, body: JSON.stringify({ message: 'Empty body' }) };

  let template: { Resources: CfnResources };
  try {
    template = parseTemplate(event.body);
  } catch {
    return { statusCode: 400, body: JSON.stringify({ message: 'Invalid template format' }) };
  }

  const resources = template.Resources ?? {};
  const criteriaResults = mission.successCriteria.map(c => checkCriterion(resources, c));
  const score = Math.round((criteriaResults.filter(r => r.passed).length / criteriaResults.length) * 100) / 100;
  const gradeResult = { score, criteriaResults };

  await updateMissionFields(missionId, { gradeStatus: 'graded', gradeResult });
  return { statusCode: 200, body: JSON.stringify(gradeResult) };
};
```

- [ ] **Step 4: Run — expect PASS**

```bash
cd backend && npx vitest run tests/handlers/auto-grader.test.ts
```

Expected: `5 tests passed`

- [ ] **Step 5: Commit**

```bash
git add backend/src/handlers/auto-grader.ts backend/tests/handlers/auto-grader.test.ts
git commit -m "feat: auto-grader lambda with template parsing and criterion checking"
```

---

## Task 7: Remaining Lambda Handlers

**Files:**
- Create: `backend/src/handlers/ws-connection.ts`
- Create: `backend/src/handlers/history-profile.ts`
- Create: `backend/src/handlers/mission-generator.ts`
- Create: `backend/src/handlers/ai-worker.ts`
- Create: `backend/src/handlers/chat-hints.ts`

- [ ] **Step 1: Create `backend/src/handlers/ws-connection.ts`**

```typescript
import { APIGatewayProxyHandler } from 'aws-lambda';
import { CognitoJwtVerifier } from 'aws-jwt-verify';
import { putConnection, deleteConnection } from '../lib/dynamo';

const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.USER_POOL_ID!,
  tokenUse: 'access',
  clientId: process.env.USER_POOL_CLIENT_ID!,
});

export const handler: APIGatewayProxyHandler = async (event) => {
  const { connectionId, routeKey } = event.requestContext as { connectionId: string; routeKey: string };

  if (routeKey === '$connect') {
    const token = event.queryStringParameters?.token;
    if (!token) return { statusCode: 401, body: 'Unauthorized' };
    try {
      const payload = await verifier.verify(token);
      await putConnection(connectionId, payload.sub);
      return { statusCode: 200, body: 'Connected' };
    } catch {
      return { statusCode: 401, body: 'Unauthorized' };
    }
  }

  if (routeKey === '$disconnect') {
    await deleteConnection(connectionId);
    return { statusCode: 200, body: 'Disconnected' };
  }

  return { statusCode: 400, body: 'Unknown route' };
};
```

- [ ] **Step 2: Create `backend/src/handlers/history-profile.ts`**

```typescript
import { APIGatewayProxyHandler } from 'aws-lambda';
import { getMission, listMissionsByUser, deleteMission, getConversationHistory, getUser } from '../lib/dynamo';

const ok = (body: unknown, status = 200) => ({
  statusCode: status,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
const err = (msg: string, status: number) => ({ statusCode: status, body: JSON.stringify({ message: msg }) });

export const handler: APIGatewayProxyHandler = async (event) => {
  const userId = event.requestContext.authorizer?.claims?.sub as string;
  const method = event.httpMethod;
  const missionId = event.pathParameters?.id;
  const path = event.resource;

  if (path === '/profile' && method === 'GET') {
    const user = await getUser(userId);
    return user ? ok(user) : err('Not found', 404);
  }

  if (path === '/missions' && method === 'GET') {
    const lastKey = event.queryStringParameters?.lastKey
      ? JSON.parse(decodeURIComponent(event.queryStringParameters.lastKey))
      : undefined;
    const result = await listMissionsByUser(userId, 20, lastKey);
    return ok({
      items: result.items,
      lastKey: result.lastKey ? encodeURIComponent(JSON.stringify(result.lastKey)) : null,
    });
  }

  if (path === '/missions/{id}' && method === 'GET') {
    const mission = await getMission(missionId!);
    if (!mission || mission.userId !== userId) return err('Not found', 404);
    return ok(mission);
  }

  if (path === '/missions/{id}' && method === 'DELETE') {
    const mission = await getMission(missionId!);
    if (!mission || mission.userId !== userId) return err('Not found', 404);
    await deleteMission(missionId!);
    return { statusCode: 204, body: '' };
  }

  if (path === '/missions/{id}/chat' && method === 'GET') {
    const mission = await getMission(missionId!);
    if (!mission || mission.userId !== userId) return err('Not found', 404);
    const history = await getConversationHistory(missionId!);
    return ok(history);
  }

  return err('Not found', 404);
};
```

- [ ] **Step 3: Create `backend/src/handlers/mission-generator.ts`**

```typescript
import { APIGatewayProxyHandler } from 'aws-lambda';
import { SQSClient, SendMessageCommand } from '@aws-sdk/client-sqs';
import { v4 as uuidv4 } from 'uuid';
import { putMission } from '../lib/dynamo';
import { MissionConfig } from '../types/mission';

const sqs = new SQSClient({});

export const handler: APIGatewayProxyHandler = async (event) => {
  const userId = event.requestContext.authorizer?.claims?.sub as string;
  if (!userId) return { statusCode: 401, body: JSON.stringify({ message: 'Unauthorized' }) };

  let config: MissionConfig;
  try {
    config = JSON.parse(event.body ?? '{}');
  } catch {
    return { statusCode: 400, body: JSON.stringify({ message: 'Invalid JSON' }) };
  }

  if (!config.selectedServices?.length || !config.difficulty) {
    return { statusCode: 400, body: JSON.stringify({ message: 'selectedServices and difficulty required' }) };
  }

  const missionId = uuidv4();
  const now = new Date().toISOString();

  await putMission({ missionId, userId, status: 'pending', config, gradeStatus: 'not_started', createdAt: now });
  await sqs.send(new SendMessageCommand({
    QueueUrl: process.env.MISSION_QUEUE_URL!,
    MessageBody: JSON.stringify({ missionId, config, userId }),
  }));

  return { statusCode: 202, body: JSON.stringify({ missionId, status: 'generating' }) };
};
```

- [ ] **Step 4: Create `backend/src/handlers/ai-worker.ts`**

```typescript
import { SQSHandler } from 'aws-lambda';
import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { getMission, updateMissionFields, getConnectionIdForUser } from '../lib/dynamo';
import { pushToConnection } from '../lib/websocket';
import { buildMissionGenerationPrompt } from '../lib/prompts';
import { MissionConfig, SuccessCriterion } from '../types/mission';

const bedrock = new BedrockRuntimeClient({});
const MODEL_ID = process.env.BEDROCK_MODEL_ID ?? 'anthropic.claude-sonnet-4-6-20250514-v1:0';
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
    try {
      generated = await callBedrock(buildMissionGenerationPrompt(config));
    } catch (err: unknown) {
      if ((err as { name?: string }).name === 'ThrottlingException') throw err;
      try {
        generated = await callBedrock(buildMissionGenerationPrompt(config) + '\n\nIMPORTANT: Respond with valid JSON only.');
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
```

- [ ] **Step 5: Create `backend/src/handlers/chat-hints.ts`**

```typescript
import { APIGatewayProxyHandler } from 'aws-lambda';
import { BedrockRuntimeClient, InvokeModelWithResponseStreamCommand } from '@aws-sdk/client-bedrock-runtime';
import { ApiGatewayManagementApiClient, PostToConnectionCommand, GoneException } from '@aws-sdk/client-apigatewaymanagementapi';
import { getMission, getConversationHistory, putMessage } from '../lib/dynamo';
import { buildHintSystemPrompt, buildHintMessages } from '../lib/prompts';
import { monotonicFactory } from 'ulid';

const ulid = monotonicFactory();
const bedrock = new BedrockRuntimeClient({});
const MODEL_ID = process.env.BEDROCK_MODEL_ID ?? 'anthropic.claude-sonnet-4-6-20250514-v1:0';
const WS_ENDPOINT = process.env.WS_ENDPOINT!;

export const handler: APIGatewayProxyHandler = async (event) => {
  const connectionId = (event.requestContext as { connectionId: string }).connectionId;
  const ws = new ApiGatewayManagementApiClient({ endpoint: WS_ENDPOINT });
  const push = (data: unknown) => ws.send(new PostToConnectionCommand({
    ConnectionId: connectionId,
    Data: Buffer.from(JSON.stringify(data)),
  }));

  const { missionId, message } = JSON.parse(event.body ?? '{}') as { missionId: string; message: string };

  const mission = await getMission(missionId);
  if (!mission || mission.status !== 'complete') {
    await push({ event: 'hint.error', message: 'Mission not found or not ready' });
    return { statusCode: 200, body: '' };
  }

  const history = await getConversationHistory(missionId);
  await putMessage({ missionId, messageId: ulid(), role: 'user', content: message, createdAt: new Date().toISOString() });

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
    await putMessage({ missionId, messageId: ulid(), role: 'assistant', content: fullResponse, createdAt: new Date().toISOString() });
    await push({ event: 'hint.complete' }).catch(() => {});
  }

  return { statusCode: 200, body: '' };
};
```

- [ ] **Step 6: Commit**

```bash
git add backend/src/handlers/
git commit -m "feat: all Lambda handlers (ws-connection, history-profile, mission-generator, ai-worker, chat-hints)"
```

---

## Task 8: CDK Infrastructure

**Files:**
- Create: `infra/package.json`
- Create: `infra/tsconfig.json`
- Create: `infra/bin/app.ts`
- Create: `infra/lib/database-stack.ts`
- Create: `infra/lib/auth-stack.ts`
- Create: `infra/lib/storage-stack.ts`
- Create: `infra/lib/compute-stack.ts`
- Create: `infra/lib/api-stack.ts`

- [ ] **Step 1: Create `infra/package.json`**

```json
{
  "name": "infra",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "build": "tsc",
    "synth": "cdk synth",
    "deploy": "cdk deploy --all --require-approval never"
  },
  "dependencies": {
    "aws-cdk-lib": "^2.180.0",
    "constructs": "^10.0.0"
  },
  "devDependencies": {
    "aws-cdk": "^2.180.0",
    "typescript": "^5.0.0",
    "@types/node": "^22.0.0"
  }
}
```

- [ ] **Step 2: Create `infra/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "commonjs",
    "lib": ["ES2022"],
    "outDir": "dist",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["bin/**/*", "lib/**/*"]
}
```

- [ ] **Step 3: Create `infra/lib/database-stack.ts`**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

export class DatabaseStack extends cdk.Stack {
  readonly usersTable: dynamodb.Table;
  readonly missionsTable: dynamodb.Table;
  readonly conversationsTable: dynamodb.Table;
  readonly wsConnectionsTable: dynamodb.Table;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.usersTable = new dynamodb.Table(this, 'Users', {
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    this.missionsTable = new dynamodb.Table(this, 'Missions', {
      partitionKey: { name: 'missionId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
    this.missionsTable.addGlobalSecondaryIndex({
      indexName: 'userId-createdAt-index',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'createdAt', type: dynamodb.AttributeType.STRING },
    });

    this.conversationsTable = new dynamodb.Table(this, 'Conversations', {
      partitionKey: { name: 'missionId', type: dynamodb.AttributeType.STRING },
      sortKey: { name: 'messageId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    this.wsConnectionsTable = new dynamodb.Table(this, 'WsConnections', {
      partitionKey: { name: 'connectionId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'ttl',
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.wsConnectionsTable.addGlobalSecondaryIndex({
      indexName: 'userId-index',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.KEYS_ONLY,
    });
  }
}
```

- [ ] **Step 4: Create `infra/lib/auth-stack.ts`**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import { Construct } from 'constructs';

export class AuthStack extends cdk.Stack {
  readonly userPool: cognito.UserPool;
  readonly userPoolClient: cognito.UserPoolClient;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.userPool = new cognito.UserPool(this, 'UserPool', {
      selfSignUpEnabled: true,
      signInAliases: { email: true },
      autoVerify: { email: true },
      passwordPolicy: { minLength: 8, requireDigits: true },
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    this.userPoolClient = this.userPool.addClient('WebClient', {
      authFlows: { userPassword: true, userSrp: true },
      generateSecret: false,
    });

    new cdk.CfnOutput(this, 'UserPoolId', { value: this.userPool.userPoolId });
    new cdk.CfnOutput(this, 'UserPoolClientId', { value: this.userPoolClient.userPoolClientId });
  }
}
```

- [ ] **Step 5: Create `infra/lib/storage-stack.ts`**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import { Construct } from 'constructs';

export class StorageStack extends cdk.Stack {
  readonly siteBucket: s3.Bucket;
  readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    this.siteBucket = new s3.Bucket(this, 'SiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    this.distribution = new cloudfront.Distribution(this, 'Distribution', {
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(this.siteBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },
      defaultRootObject: 'index.html',
      errorResponses: [
        { httpStatus: 403, responseHttpStatus: 200, responsePagePath: '/index.html' },
        { httpStatus: 404, responseHttpStatus: 200, responsePagePath: '/index.html' },
      ],
    });

    new cdk.CfnOutput(this, 'DistributionUrl', { value: `https://${this.distribution.distributionDomainName}` });
    new cdk.CfnOutput(this, 'BucketName', { value: this.siteBucket.bucketName });
  }
}
```

- [ ] **Step 6: Create `infra/lib/compute-stack.ts`**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import { Construct } from 'constructs';

interface ComputeProps extends cdk.StackProps {
  usersTable: dynamodb.Table;
  missionsTable: dynamodb.Table;
  conversationsTable: dynamodb.Table;
  wsConnectionsTable: dynamodb.Table;
  userPool: cognito.UserPool;
  userPoolClient: cognito.UserPoolClient;
  wsEndpoint: string;
}

export class ComputeStack extends cdk.Stack {
  readonly wsConnectionFn: lambda.Function;
  readonly historyProfileFn: lambda.Function;
  readonly missionGeneratorFn: lambda.Function;
  readonly aiWorkerFn: lambda.Function;
  readonly chatHintsFn: lambda.Function;
  readonly autoGraderFn: lambda.Function;
  readonly missionQueue: sqs.Queue;

  constructor(scope: Construct, id: string, props: ComputeProps) {
    super(scope, id, props);

    const dlq = new sqs.Queue(this, 'MissionDlq', { retentionPeriod: cdk.Duration.days(14) });
    this.missionQueue = new sqs.Queue(this, 'MissionQueue', {
      visibilityTimeout: cdk.Duration.seconds(360),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 3 },
    });

    const env = (extra: Record<string, string> = {}) => ({
      USERS_TABLE: props.usersTable.tableName,
      MISSIONS_TABLE: props.missionsTable.tableName,
      CONVERSATIONS_TABLE: props.conversationsTable.tableName,
      WS_CONNECTIONS_TABLE: props.wsConnectionsTable.tableName,
      USER_POOL_ID: props.userPool.userPoolId,
      USER_POOL_CLIENT_ID: props.userPoolClient.userPoolClientId,
      WS_ENDPOINT: props.wsEndpoint,
      MISSION_QUEUE_URL: this.missionQueue.queueUrl,
      ...extra,
    });

    const fn = (id: string, handler: string, extra?: Record<string, string>) =>
      new lambda.Function(this, id, {
        runtime: lambda.Runtime.NODEJS_22_X,
        handler,
        code: lambda.Code.fromAsset('../backend/dist'),
        timeout: cdk.Duration.minutes(5),
        environment: env(extra),
      });

    this.wsConnectionFn = fn('WsConnection', 'handlers/ws-connection.handler');
    this.historyProfileFn = fn('HistoryProfile', 'handlers/history-profile.handler');
    this.missionGeneratorFn = fn('MissionGenerator', 'handlers/mission-generator.handler');
    this.aiWorkerFn = fn('AiWorker', 'handlers/ai-worker.handler');
    this.chatHintsFn = fn('ChatHints', 'handlers/chat-hints.handler');
    this.autoGraderFn = fn('AutoGrader', 'handlers/auto-grader.handler');

    // Reserved concurrency on AI worker to cap Bedrock spend
    this.aiWorkerFn.addReservedConcurrentExecutions(10);

    // Permissions
    [props.usersTable, props.missionsTable, props.conversationsTable, props.wsConnectionsTable].forEach(t => {
      t.grantReadWriteData(this.wsConnectionFn);
      t.grantReadWriteData(this.historyProfileFn);
      t.grantReadWriteData(this.missionGeneratorFn);
      t.grantReadWriteData(this.aiWorkerFn);
      t.grantReadWriteData(this.chatHintsFn);
      t.grantReadWriteData(this.autoGraderFn);
    });

    this.missionQueue.grantSendMessages(this.missionGeneratorFn);
    this.missionQueue.grantConsumeMessages(this.aiWorkerFn);
    this.aiWorkerFn.addEventSource(new lambdaEventSources.SqsEventSource(this.missionQueue, { batchSize: 1 }));

    const bedrockPolicy = new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel', 'bedrock:InvokeModelWithResponseStream'],
      resources: ['*'],
    });
    this.aiWorkerFn.addToRolePolicy(bedrockPolicy);
    this.chatHintsFn.addToRolePolicy(bedrockPolicy);

    const wsManagePolicy = new iam.PolicyStatement({
      actions: ['execute-api:ManageConnections'],
      resources: ['*'],
    });
    this.aiWorkerFn.addToRolePolicy(wsManagePolicy);
    this.chatHintsFn.addToRolePolicy(wsManagePolicy);
  }
}
```

- [ ] **Step 7: Create `infra/lib/api-stack.ts`**

```typescript
import * as cdk from 'aws-cdk-lib';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';

interface ApiProps extends cdk.StackProps {
  userPool: cognito.UserPool;
  historyProfileFn: lambda.Function;
  missionGeneratorFn: lambda.Function;
  autoGraderFn: lambda.Function;
  wsConnectionFn: lambda.Function;
  chatHintsFn: lambda.Function;
}

export class ApiStack extends cdk.Stack {
  readonly wsEndpoint: string;

  constructor(scope: Construct, id: string, props: ApiProps) {
    super(scope, id, props);

    // REST API
    const rest = new apigw.RestApi(this, 'RestApi', { deployOptions: { stageName: 'prod' } });
    const auth = new apigw.CognitoUserPoolsAuthorizer(this, 'Auth', { cognitoUserPools: [props.userPool] });
    const opts = { authorizer: auth, authorizationType: apigw.AuthorizationType.COGNITO };
    const li = (fn: lambda.Function) => new apigw.LambdaIntegration(fn);

    const profile = rest.root.addResource('profile');
    profile.addMethod('GET', li(props.historyProfileFn), opts);

    const missions = rest.root.addResource('missions');
    missions.addMethod('GET', li(props.historyProfileFn), opts);
    missions.addMethod('POST', li(props.missionGeneratorFn), opts);

    const mission = missions.addResource('{id}');
    mission.addMethod('GET', li(props.historyProfileFn), opts);
    mission.addMethod('DELETE', li(props.historyProfileFn), opts);

    mission.addResource('grade').addMethod('POST', li(props.autoGraderFn), opts);
    mission.addResource('chat').addMethod('GET', li(props.historyProfileFn), opts);

    new cdk.CfnOutput(this, 'RestApiUrl', { value: rest.url });

    // WebSocket API
    const wsApi = new apigwv2.WebSocketApi(this, 'WsApi', {
      connectRouteOptions: {
        integration: new integrations.WebSocketLambdaIntegration('Connect', props.wsConnectionFn),
      },
      disconnectRouteOptions: {
        integration: new integrations.WebSocketLambdaIntegration('Disconnect', props.wsConnectionFn),
      },
      defaultRouteOptions: {
        integration: new integrations.WebSocketLambdaIntegration('Default', props.chatHintsFn),
      },
    });

    wsApi.addRoute('sendHint', {
      integration: new integrations.WebSocketLambdaIntegration('SendHint', props.chatHintsFn),
    });

    const wsStage = new apigwv2.WebSocketStage(this, 'WsStage', {
      webSocketApi: wsApi,
      stageName: 'prod',
      autoDeploy: true,
    });

    this.wsEndpoint = `https://${wsApi.apiId}.execute-api.${this.region}.amazonaws.com/prod`;
    new cdk.CfnOutput(this, 'WsApiUrl', { value: wsStage.url });
  }
}
```

- [ ] **Step 8: Create `infra/bin/app.ts`**

```typescript
import * as cdk from 'aws-cdk-lib';
import { DatabaseStack } from '../lib/database-stack';
import { AuthStack } from '../lib/auth-stack';
import { StorageStack } from '../lib/storage-stack';
import { ApiStack } from '../lib/api-stack';
import { ComputeStack } from '../lib/compute-stack';

const app = new cdk.App();
const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1' };

const db = new DatabaseStack(app, 'MissionDb', { env });
const auth = new AuthStack(app, 'MissionAuth', { env });
const storage = new StorageStack(app, 'MissionStorage', { env });

// Api stack needs wsEndpoint which comes from itself — use a placeholder,
// then ComputeStack gets the real value in a two-pass deploy (see deploy task).
const api = new ApiStack(app, 'MissionApi', {
  env,
  userPool: auth.userPool,
  historyProfileFn: undefined as any,
  missionGeneratorFn: undefined as any,
  autoGraderFn: undefined as any,
  wsConnectionFn: undefined as any,
  chatHintsFn: undefined as any,
});

const compute = new ComputeStack(app, 'MissionCompute', {
  env,
  usersTable: db.usersTable,
  missionsTable: db.missionsTable,
  conversationsTable: db.conversationsTable,
  wsConnectionsTable: db.wsConnectionsTable,
  userPool: auth.userPool,
  userPoolClient: auth.userPoolClient,
  wsEndpoint: api.wsEndpoint,
});
```

> **Note:** CDK cross-stack Lambda references require the ApiStack to be restructured to accept Lambda functions. Refactor `app.ts` so `ComputeStack` is created first (without `wsEndpoint`), then `ApiStack` is created with compute functions, then `wsEndpoint` is fed back via a `CfnOutput`/SSM parameter. The cleanest approach: merge ApiStack and ComputeStack into one `BackendStack` to avoid circular dependencies.

- [ ] **Step 9: Refactor into a single `BackendStack`**

Replace `infra/lib/compute-stack.ts` and `infra/lib/api-stack.ts` with `infra/lib/backend-stack.ts`:

```typescript
import * as cdk from 'aws-cdk-lib';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as apigw from 'aws-cdk-lib/aws-apigateway';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import * as integrations from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as lambdaEventSources from 'aws-cdk-lib/aws-lambda-event-sources';
import { Construct } from 'constructs';

interface BackendProps extends cdk.StackProps {
  usersTable: dynamodb.Table;
  missionsTable: dynamodb.Table;
  conversationsTable: dynamodb.Table;
  wsConnectionsTable: dynamodb.Table;
  userPool: cognito.UserPool;
  userPoolClient: cognito.UserPoolClient;
}

export class BackendStack extends cdk.Stack {
  readonly restApiUrl: string;
  readonly wsApiUrl: string;

  constructor(scope: Construct, id: string, props: BackendProps) {
    super(scope, id, props);

    const dlq = new sqs.Queue(this, 'Dlq', { retentionPeriod: cdk.Duration.days(14) });
    const missionQueue = new sqs.Queue(this, 'MissionQueue', {
      visibilityTimeout: cdk.Duration.seconds(360),
      deadLetterQueue: { queue: dlq, maxReceiveCount: 3 },
    });

    // WebSocket API (created first so URL is available as env var)
    const wsApi = new apigwv2.WebSocketApi(this, 'WsApi');
    const wsStage = new apigwv2.WebSocketStage(this, 'WsStage', {
      webSocketApi: wsApi, stageName: 'prod', autoDeploy: true,
    });
    const wsEndpoint = `https://${wsApi.apiId}.execute-api.${this.region}.amazonaws.com/prod`;

    const tables = [props.usersTable, props.missionsTable, props.conversationsTable, props.wsConnectionsTable];
    const sharedEnv = {
      USERS_TABLE: props.usersTable.tableName,
      MISSIONS_TABLE: props.missionsTable.tableName,
      CONVERSATIONS_TABLE: props.conversationsTable.tableName,
      WS_CONNECTIONS_TABLE: props.wsConnectionsTable.tableName,
      USER_POOL_ID: props.userPool.userPoolId,
      USER_POOL_CLIENT_ID: props.userPoolClient.userPoolClientId,
      WS_ENDPOINT: wsEndpoint,
      MISSION_QUEUE_URL: missionQueue.queueUrl,
    };

    const mkFn = (id: string, handler: string) => new lambda.Function(this, id, {
      runtime: lambda.Runtime.NODEJS_22_X,
      handler,
      code: lambda.Code.fromAsset('../backend/dist'),
      timeout: cdk.Duration.minutes(5),
      environment: sharedEnv,
    });

    const wsConnectionFn = mkFn('WsConnection', 'handlers/ws-connection.handler');
    const historyProfileFn = mkFn('HistoryProfile', 'handlers/history-profile.handler');
    const missionGeneratorFn = mkFn('MissionGenerator', 'handlers/mission-generator.handler');
    const aiWorkerFn = mkFn('AiWorker', 'handlers/ai-worker.handler');
    const chatHintsFn = mkFn('ChatHints', 'handlers/chat-hints.handler');
    const autoGraderFn = mkFn('AutoGrader', 'handlers/auto-grader.handler');

    aiWorkerFn.addReservedConcurrentExecutions(10);

    tables.forEach(t => [wsConnectionFn, historyProfileFn, missionGeneratorFn, aiWorkerFn, chatHintsFn, autoGraderFn].forEach(f => t.grantReadWriteData(f)));
    missionQueue.grantSendMessages(missionGeneratorFn);
    missionQueue.grantConsumeMessages(aiWorkerFn);
    aiWorkerFn.addEventSource(new lambdaEventSources.SqsEventSource(missionQueue, { batchSize: 1 }));

    const bedrockPolicy = new iam.PolicyStatement({ actions: ['bedrock:InvokeModel', 'bedrock:InvokeModelWithResponseStream'], resources: ['*'] });
    const wsManagePolicy = new iam.PolicyStatement({ actions: ['execute-api:ManageConnections'], resources: ['*'] });
    [aiWorkerFn, chatHintsFn].forEach(f => { f.addToRolePolicy(bedrockPolicy); f.addToRolePolicy(wsManagePolicy); });

    // Wire WebSocket routes
    const wsi = (fn: lambda.Function, id: string) => new integrations.WebSocketLambdaIntegration(id, fn);
    wsApi.addRoute('$connect', { integration: wsi(wsConnectionFn, 'Connect') });
    wsApi.addRoute('$disconnect', { integration: wsi(wsConnectionFn, 'Disconnect') });
    wsApi.addRoute('sendHint', { integration: wsi(chatHintsFn, 'SendHint') });

    // REST API
    const rest = new apigw.RestApi(this, 'RestApi', { deployOptions: { stageName: 'prod' } });
    const cogAuth = new apigw.CognitoUserPoolsAuthorizer(this, 'CogAuth', { cognitoUserPools: [props.userPool] });
    const opts = { authorizer: cogAuth, authorizationType: apigw.AuthorizationType.COGNITO };
    const li = (fn: lambda.Function) => new apigw.LambdaIntegration(fn);

    rest.root.addResource('profile').addMethod('GET', li(historyProfileFn), opts);
    const missionsRes = rest.root.addResource('missions');
    missionsRes.addMethod('GET', li(historyProfileFn), opts);
    missionsRes.addMethod('POST', li(missionGeneratorFn), opts);
    const missionRes = missionsRes.addResource('{id}');
    missionRes.addMethod('GET', li(historyProfileFn), opts);
    missionRes.addMethod('DELETE', li(historyProfileFn), opts);
    missionRes.addResource('grade').addMethod('POST', li(autoGraderFn), opts);
    missionRes.addResource('chat').addMethod('GET', li(historyProfileFn), opts);

    this.restApiUrl = rest.url;
    this.wsApiUrl = wsStage.url;
    new cdk.CfnOutput(this, 'RestApiUrl', { value: rest.url });
    new cdk.CfnOutput(this, 'WsApiUrl', { value: wsStage.url });
  }
}
```

Update `infra/bin/app.ts`:

```typescript
import * as cdk from 'aws-cdk-lib';
import { DatabaseStack } from '../lib/database-stack';
import { AuthStack } from '../lib/auth-stack';
import { StorageStack } from '../lib/storage-stack';
import { BackendStack } from '../lib/backend-stack';

const app = new cdk.App();
const env = { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1' };

const db = new DatabaseStack(app, 'MissionDb', { env });
const auth = new AuthStack(app, 'MissionAuth', { env });
new StorageStack(app, 'MissionStorage', { env });
new BackendStack(app, 'MissionBackend', {
  env,
  usersTable: db.usersTable,
  missionsTable: db.missionsTable,
  conversationsTable: db.conversationsTable,
  wsConnectionsTable: db.wsConnectionsTable,
  userPool: auth.userPool,
  userPoolClient: auth.userPoolClient,
});
```

- [ ] **Step 10: Install infra deps and synth**

```bash
cd infra && npm install && npx cdk synth
```

Expected: CloudFormation templates printed to stdout with no errors.

- [ ] **Step 11: Commit**

```bash
git add infra/
git commit -m "feat: CDK infrastructure stacks (database, auth, storage, backend)"
```

---

## Task 9: Frontend Bootstrap

**Files:**
- Create: `frontend/package.json`
- Create: `frontend/index.html`
- Create: `frontend/vite.config.ts`
- Create: `frontend/tailwind.config.ts`
- Create: `frontend/src/main.tsx`

- [ ] **Step 1: Scaffold with Vite**

```bash
cd /Users/chanpengkuen/dev/aws_mission
npm create vite@latest frontend -- --template react-ts
cd frontend && npm install
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
npm install aws-amplify @aws-amplify/ui-react axios react-router-dom react-hook-form
```

- [ ] **Step 2: Configure `frontend/tailwind.config.ts`**

```typescript
import type { Config } from 'tailwindcss';
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {} },
  plugins: [],
} satisfies Config;
```

- [ ] **Step 3: Replace `frontend/src/main.tsx`**

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './providers/AuthProvider';
import { WebSocketProvider } from './providers/WebSocketProvider';
import Login from './pages/Login';
import MissionControl from './pages/MissionControl';
import MissionView from './pages/MissionView';
import History from './pages/History';
import { useAuth } from './hooks/useAuth';
import './index.css';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function App() {
  return (
    <AuthProvider>
      <WebSocketProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/missions/new" element={<ProtectedRoute><MissionControl /></ProtectedRoute>} />
            <Route path="/missions/:id" element={<ProtectedRoute><MissionView /></ProtectedRoute>} />
            <Route path="/missions" element={<ProtectedRoute><History /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/missions/new" replace />} />
          </Routes>
        </BrowserRouter>
      </WebSocketProvider>
    </AuthProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
```

- [ ] **Step 4: Commit**

```bash
git add frontend/
git commit -m "feat: frontend project bootstrap with Vite + React + Tailwind + Amplify"
```

---

## Task 10: Frontend Types, API Client & Providers

**Files:**
- Create: `frontend/src/types/mission.ts`
- Create: `frontend/src/types/events.ts`
- Create: `frontend/src/api/client.ts`
- Create: `frontend/src/api/missions.ts`
- Create: `frontend/src/api/profile.ts`
- Create: `frontend/src/providers/AuthProvider.tsx`
- Create: `frontend/src/providers/WebSocketProvider.tsx`
- Create: `frontend/src/hooks/useAuth.ts`
- Create: `frontend/src/hooks/useWebSocket.ts`

- [ ] **Step 1: Create `frontend/src/types/mission.ts`**

```typescript
export type MissionStatus = 'pending' | 'generating' | 'complete' | 'error';
export type GradeStatus = 'not_started' | 'pending' | 'graded';
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export interface MissionConfig {
  selectedServices: string[];
  difficulty: Difficulty;
  industry?: string;
  budgetConstraints?: string;
}

export interface SuccessCriterion {
  label: string;
  resourceType: string;
  property: string;
  expected: string;
}

export interface CriterionResult {
  criterion: SuccessCriterion;
  passed: boolean;
  feedback: string;
}

export interface GradeResult {
  score: number;
  criteriaResults: CriterionResult[];
}

export interface Mission {
  missionId: string;
  userId: string;
  status: MissionStatus;
  config: MissionConfig;
  scenario?: string;
  architectureRequirements?: string[];
  successCriteria?: SuccessCriterion[];
  gradeStatus: GradeStatus;
  gradeResult?: GradeResult;
  createdAt: string;
  completedAt?: string;
  errorMessage?: string;
}

export interface Message {
  missionId: string;
  messageId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}
```

- [ ] **Step 2: Create `frontend/src/types/events.ts`**

```typescript
export type WsEvent =
  | { event: 'mission.complete'; missionId: string }
  | { event: 'mission.error'; missionId: string; message: string }
  | { event: 'hint.token'; token: string }
  | { event: 'hint.complete' }
  | { event: 'hint.error'; message: string };
```

- [ ] **Step 3: Create `frontend/src/api/client.ts`**

```typescript
import axios from 'axios';
import { fetchAuthSession } from 'aws-amplify/auth';

const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });

api.interceptors.request.use(async (config) => {
  const session = await fetchAuthSession();
  const token = session.tokens?.accessToken?.toString();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default api;
```

- [ ] **Step 4: Create `frontend/src/api/missions.ts`**

```typescript
import api from './client';
import { Mission, MissionConfig, Message, GradeResult } from '../types/mission';

export const createMission = (config: MissionConfig) =>
  api.post<{ missionId: string; status: string }>('/missions', config).then(r => r.data);

export const getMission = (id: string) =>
  api.get<Mission>(`/missions/${id}`).then(r => r.data);

export const listMissions = (lastKey?: string) =>
  api.get<{ items: Mission[]; lastKey: string | null }>('/missions', { params: lastKey ? { lastKey } : {} }).then(r => r.data);

export const deleteMission = (id: string) =>
  api.delete(`/missions/${id}`);

export const getChatHistory = (id: string) =>
  api.get<Message[]>(`/missions/${id}/chat`).then(r => r.data);

export const gradeMission = (id: string, template: string) =>
  api.post<GradeResult>(`/missions/${id}/grade`, template, {
    headers: { 'Content-Type': 'text/plain' },
  }).then(r => r.data);
```

- [ ] **Step 5: Create `frontend/src/api/profile.ts`**

```typescript
import api from './client';

export interface UserProfile { userId: string; email: string; displayName: string; }

export const getProfile = () =>
  api.get<UserProfile>('/profile').then(r => r.data);
```

- [ ] **Step 6: Create `frontend/src/providers/AuthProvider.tsx`**

```tsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Amplify } from 'aws-amplify';
import { getCurrentUser, signOut, AuthUser } from 'aws-amplify/auth';
import { Hub } from 'aws-amplify/utils';

Amplify.configure({
  Auth: {
    Cognito: {
      userPoolId: import.meta.env.VITE_USER_POOL_ID,
      userPoolClientId: import.meta.env.VITE_USER_POOL_CLIENT_ID,
    },
  },
});

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({ user: null, loading: true, signOut: async () => {} });
export const useAuthContext = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCurrentUser().then(setUser).catch(() => setUser(null)).finally(() => setLoading(false));
    const unsubscribe = Hub.listen('auth', ({ payload }) => {
      if (payload.event === 'signedIn') getCurrentUser().then(setUser);
      if (payload.event === 'signedOut') setUser(null);
    });
    return unsubscribe;
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signOut: () => signOut() }}>
      {children}
    </AuthContext.Provider>
  );
}
```

- [ ] **Step 7: Create `frontend/src/hooks/useAuth.ts`**

```typescript
import { useAuthContext } from '../providers/AuthProvider';
export const useAuth = useAuthContext;
```

- [ ] **Step 8: Create `frontend/src/providers/WebSocketProvider.tsx`**

```tsx
import React, { createContext, useContext, useEffect, useRef, useCallback } from 'react';
import { fetchAuthSession } from 'aws-amplify/auth';
import { WsEvent } from '../types/events';
import { useAuth } from '../hooks/useAuth';

type Handler = (event: WsEvent) => void;
interface WsContextValue {
  send: (action: string, payload: object) => void;
  subscribe: (eventType: WsEvent['event'], handler: Handler) => () => void;
}

const WsContext = createContext<WsContextValue>({ send: () => {}, subscribe: () => () => {} });
export const useWsContext = () => useContext(WsContext);

export function WebSocketProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const wsRef = useRef<WebSocket | null>(null);
  const handlers = useRef<Map<string, Set<Handler>>>(new Map());
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>();

  const connect = useCallback(async () => {
    if (!user) return;
    const session = await fetchAuthSession();
    const token = session.tokens?.accessToken?.toString();
    if (!token) return;

    const ws = new WebSocket(`${import.meta.env.VITE_WS_URL}?token=${token}`);
    wsRef.current = ws;

    ws.onmessage = (e) => {
      const event = JSON.parse(e.data) as WsEvent;
      handlers.current.get(event.event)?.forEach(h => h(event));
    };

    ws.onclose = (e) => {
      if (e.code !== 1000) {
        reconnectTimer.current = setTimeout(connect, Math.min(1000 * 2 ** Math.floor(Math.random() * 5), 30000));
      }
    };
  }, [user]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close(1000);
    };
  }, [connect]);

  const send = useCallback((action: string, payload: object) => {
    wsRef.current?.send(JSON.stringify({ action, ...payload }));
  }, []);

  const subscribe = useCallback((eventType: WsEvent['event'], handler: Handler) => {
    if (!handlers.current.has(eventType)) handlers.current.set(eventType, new Set());
    handlers.current.get(eventType)!.add(handler);
    return () => handlers.current.get(eventType)?.delete(handler);
  }, []);

  return <WsContext.Provider value={{ send, subscribe }}>{children}</WsContext.Provider>;
}
```

- [ ] **Step 9: Create `frontend/src/hooks/useWebSocket.ts`**

```typescript
import { useWsContext } from '../providers/WebSocketProvider';
export const useWebSocket = useWsContext;
```

- [ ] **Step 10: Commit**

```bash
git add frontend/src/
git commit -m "feat: frontend types, API client, AuthProvider, WebSocketProvider"
```

---

## Task 11: Frontend Hooks

**Files:**
- Create: `frontend/src/hooks/useMission.ts`
- Create: `frontend/src/hooks/useMissionList.ts`
- Create: `frontend/src/hooks/useChat.ts`

- [ ] **Step 1: Create `frontend/src/hooks/useMission.ts`**

```typescript
import { useState, useEffect, useCallback } from 'react';
import { Mission } from '../types/mission';
import { getMission } from '../api/missions';
import { useWebSocket } from './useWebSocket';

export function useMission(id: string) {
  const [mission, setMission] = useState<Mission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { subscribe } = useWebSocket();

  const fetch = useCallback(() =>
    getMission(id).then(setMission).catch(() => setError('Failed to load mission')).finally(() => setLoading(false)),
  [id]);

  useEffect(() => { fetch(); }, [fetch]);

  useEffect(() => {
    const unsub1 = subscribe('mission.complete', (e) => {
      if (e.event === 'mission.complete' && e.missionId === id) fetch();
    });
    const unsub2 = subscribe('mission.error', (e) => {
      if (e.event === 'mission.error' && e.missionId === id) setError(e.message);
    });
    return () => { unsub1(); unsub2(); };
  }, [id, subscribe, fetch]);

  return { mission, loading, error, refetch: fetch };
}
```

- [ ] **Step 2: Create `frontend/src/hooks/useMissionList.ts`**

```typescript
import { useState, useEffect, useCallback } from 'react';
import { Mission } from '../types/mission';
import { listMissions } from '../api/missions';

export function useMissionList() {
  const [missions, setMissions] = useState<Mission[]>([]);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (key?: string) => {
    setLoading(true);
    const result = await listMissions(key);
    setMissions(prev => key ? [...prev, ...result.items] : result.items);
    setLastKey(result.lastKey);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  return { missions, loading, hasMore: !!lastKey, loadMore: () => load(lastKey ?? undefined) };
}
```

- [ ] **Step 3: Create `frontend/src/hooks/useChat.ts`**

```typescript
import { useState, useEffect, useCallback, useRef } from 'react';
import { Message } from '../types/mission';
import { getChatHistory } from '../api/missions';
import { useWebSocket } from './useWebSocket';

export function useChat(missionId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [streamingToken, setStreamingToken] = useState('');
  const [sending, setSending] = useState(false);
  const { subscribe, send } = useWebSocket();
  const bufRef = useRef('');

  useEffect(() => {
    getChatHistory(missionId).then(setMessages);
  }, [missionId]);

  useEffect(() => {
    const u1 = subscribe('hint.token', (e) => {
      if (e.event === 'hint.token') {
        bufRef.current += e.token;
        setStreamingToken(bufRef.current);
      }
    });
    const u2 = subscribe('hint.complete', () => {
      const content = bufRef.current;
      bufRef.current = '';
      setStreamingToken('');
      setSending(false);
      if (content) {
        setMessages(prev => [...prev, {
          missionId,
          messageId: Date.now().toString(),
          role: 'assistant',
          content,
          createdAt: new Date().toISOString(),
        }]);
      }
    });
    const u3 = subscribe('hint.error', () => { setSending(false); setStreamingToken(''); bufRef.current = ''; });
    return () => { u1(); u2(); u3(); };
  }, [missionId, subscribe]);

  const sendMessage = useCallback((content: string) => {
    if (sending) return;
    setSending(true);
    setMessages(prev => [...prev, { missionId, messageId: Date.now().toString(), role: 'user', content, createdAt: new Date().toISOString() }]);
    send('sendHint', { missionId, message: content });
  }, [missionId, send, sending]);

  return { messages, streamingToken, sending, sendMessage };
}
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/hooks/
git commit -m "feat: useMission, useMissionList, useChat hooks"
```

---

## Task 12: Frontend Components

**Files:**
- Create: `frontend/src/components/ServiceSelector.tsx`
- Create: `frontend/src/components/DifficultyPicker.tsx`
- Create: `frontend/src/components/ContextualInputs.tsx`
- Create: `frontend/src/components/GeneratingOverlay.tsx`
- Create: `frontend/src/components/ChatPanel.tsx`
- Create: `frontend/src/components/GradeUploader.tsx`
- Create: `frontend/src/components/MissionCard.tsx`

- [ ] **Step 1: Create `frontend/src/components/ServiceSelector.tsx`**

```tsx
const AWS_SERVICES = [
  'S3', 'Lambda', 'DynamoDB', 'API Gateway', 'Cognito', 'SQS', 'SNS',
  'EC2', 'ECS', 'RDS', 'ElastiCache', 'CloudFront', 'Route 53', 'VPC',
  'IAM', 'Secrets Manager', 'Step Functions', 'EventBridge', 'Kinesis', 'Bedrock',
];

interface Props {
  selected: string[];
  onChange: (services: string[]) => void;
}

export function ServiceSelector({ selected, onChange }: Props) {
  const toggle = (s: string) =>
    onChange(selected.includes(s) ? selected.filter(x => x !== s) : [...selected, s]);

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">AWS Services</label>
      <div className="flex flex-wrap gap-2">
        {AWS_SERVICES.map(s => (
          <button
            key={s}
            type="button"
            onClick={() => toggle(s)}
            className={`px-3 py-1 rounded-full text-sm border transition-colors ${
              selected.includes(s)
                ? 'bg-orange-500 text-white border-orange-500'
                : 'bg-white text-gray-700 border-gray-300 hover:border-orange-300'
            }`}
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `frontend/src/components/DifficultyPicker.tsx`**

```tsx
import { Difficulty } from '../types/mission';

const LEVELS: Difficulty[] = ['Beginner', 'Intermediate', 'Advanced'];
const COLORS: Record<Difficulty, string> = {
  Beginner: 'bg-green-500 text-white border-green-500',
  Intermediate: 'bg-yellow-500 text-white border-yellow-500',
  Advanced: 'bg-red-500 text-white border-red-500',
};

interface Props { value: Difficulty; onChange: (d: Difficulty) => void; }

export function DifficultyPicker({ value, onChange }: Props) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">Difficulty</label>
      <div className="flex gap-2">
        {LEVELS.map(l => (
          <button key={l} type="button" onClick={() => onChange(l)}
            className={`px-4 py-2 rounded border text-sm font-medium transition-colors ${value === l ? COLORS[l] : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `frontend/src/components/ContextualInputs.tsx`**

```tsx
interface Props {
  industry: string;
  budgetConstraints: string;
  onIndustryChange: (v: string) => void;
  onBudgetChange: (v: string) => void;
}

export function ContextualInputs({ industry, budgetConstraints, onIndustryChange, onBudgetChange }: Props) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Industry (optional)</label>
        <input value={industry} onChange={e => onIndustryChange(e.target.value)}
          placeholder="e.g. Healthcare, Fintech" className="w-full border border-gray-300 rounded px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">Budget Constraint (optional)</label>
        <input value={budgetConstraints} onChange={e => onBudgetChange(e.target.value)}
          placeholder="e.g. Under $50/month" className="w-full border border-gray-300 rounded px-3 py-2 text-sm" />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create `frontend/src/components/GeneratingOverlay.tsx`**

```tsx
export function GeneratingOverlay() {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
      <p className="text-gray-600 text-lg">Generating your mission…</p>
      <p className="text-gray-400 text-sm">This takes 10–30 seconds</p>
    </div>
  );
}
```

- [ ] **Step 5: Create `frontend/src/components/ChatPanel.tsx`**

```tsx
import { useRef, useEffect, useState } from 'react';
import { useChat } from '../hooks/useChat';

export function ChatPanel({ missionId }: { missionId: string }) {
  const { messages, streamingToken, sending, sendMessage } = useChat(missionId);
  const [input, setInput] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, streamingToken]);

  const submit = () => {
    if (!input.trim() || sending) return;
    sendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="flex flex-col h-full border border-gray-200 rounded-lg overflow-hidden">
      <div className="bg-gray-50 px-4 py-2 border-b text-sm font-medium text-gray-700">AI Hints</div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map(m => (
          <div key={m.messageId} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-xs px-3 py-2 rounded-lg text-sm ${m.role === 'user' ? 'bg-orange-500 text-white' : 'bg-gray-100 text-gray-800'}`}>
              {m.content}
            </div>
          </div>
        ))}
        {streamingToken && (
          <div className="flex justify-start">
            <div className="max-w-xs px-3 py-2 rounded-lg text-sm bg-gray-100 text-gray-800">
              {streamingToken}<span className="animate-pulse">▊</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>
      <div className="border-t p-3 flex gap-2">
        <input
          value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && submit()}
          disabled={sending} placeholder="Ask for a hint…"
          className="flex-1 border border-gray-300 rounded px-3 py-2 text-sm disabled:opacity-50"
        />
        <button onClick={submit} disabled={sending || !input.trim()}
          className="px-4 py-2 bg-orange-500 text-white rounded text-sm disabled:opacity-50">
          Send
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 6: Create `frontend/src/components/GradeUploader.tsx`**

```tsx
import { useState, useRef } from 'react';
import { gradeMission } from '../api/missions';
import { GradeResult } from '../types/mission';

export function GradeUploader({ missionId }: { missionId: string }) {
  const [result, setResult] = useState<GradeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setLoading(true); setError('');
    try {
      const text = await file.text();
      const grade = await gradeMission(missionId, text);
      setResult(grade);
    } catch {
      setError('Grading failed. Check your template format.');
    } finally { setLoading(false); }
  };

  return (
    <div className="border border-gray-200 rounded-lg p-4">
      <h3 className="font-medium text-gray-800 mb-3">Auto-Grade Your Solution</h3>
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
        className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-orange-400 transition-colors"
      >
        <input ref={inputRef} type="file" className="hidden" accept=".json,.yaml,.yml,.template"
          onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
        {loading ? <p className="text-gray-500">Grading…</p> : <p className="text-gray-500 text-sm">Drop your CloudFormation/CDK template here or click to upload</p>}
      </div>
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      {result && (
        <div className="mt-4">
          <p className="font-medium text-gray-800">Score: {Math.round(result.score * 100)}%</p>
          <div className="mt-2 space-y-2">
            {result.criteriaResults.map((r, i) => (
              <div key={i} className={`flex items-start gap-2 text-sm p-2 rounded ${r.passed ? 'bg-green-50' : 'bg-red-50'}`}>
                <span>{r.passed ? '✓' : '✗'}</span>
                <span className={r.passed ? 'text-green-700' : 'text-red-700'}>{r.feedback}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 7: Create `frontend/src/components/MissionCard.tsx`**

```tsx
import { Mission } from '../types/mission';
import { useNavigate } from 'react-router-dom';

const STATUS_COLORS = {
  pending: 'bg-gray-100 text-gray-600',
  generating: 'bg-yellow-100 text-yellow-700',
  complete: 'bg-green-100 text-green-700',
  error: 'bg-red-100 text-red-700',
};

export function MissionCard({ mission }: { mission: Mission }) {
  const nav = useNavigate();
  return (
    <div onClick={() => nav(`/missions/${mission.missionId}`)}
      className="border border-gray-200 rounded-lg p-4 cursor-pointer hover:border-orange-300 hover:shadow-sm transition-all">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {mission.config.selectedServices.map(s => (
            <span key={s} className="px-2 py-0.5 bg-orange-50 text-orange-700 rounded text-xs">{s}</span>
          ))}
        </div>
        <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_COLORS[mission.status]}`}>
          {mission.status}
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">
        <span>{mission.config.difficulty}</span>
        {mission.config.industry && <><span>·</span><span>{mission.config.industry}</span></>}
        <span>·</span>
        <span>{new Date(mission.createdAt).toLocaleDateString()}</span>
      </div>
      {mission.scenario && (
        <p className="mt-2 text-sm text-gray-700 line-clamp-2">{mission.scenario}</p>
      )}
    </div>
  );
}
```

- [ ] **Step 8: Commit**

```bash
git add frontend/src/components/
git commit -m "feat: all frontend components"
```

---

## Task 13: Frontend Pages

**Files:**
- Create: `frontend/src/pages/Login.tsx`
- Create: `frontend/src/pages/MissionControl.tsx`
- Create: `frontend/src/pages/MissionView.tsx`
- Create: `frontend/src/pages/History.tsx`

- [ ] **Step 1: Create `frontend/src/pages/Login.tsx`**

```tsx
import { Authenticator } from '@aws-amplify/ui-react';
import '@aws-amplify/ui-react/styles.css';
import { useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';

export default function Login() {
  const { user } = useAuth();
  const nav = useNavigate();
  useEffect(() => { if (user) nav('/missions/new'); }, [user, nav]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold text-center text-gray-900 mb-6">AWS Mission Architect</h1>
        <Authenticator />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Create `frontend/src/pages/MissionControl.tsx`**

```tsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ServiceSelector } from '../components/ServiceSelector';
import { DifficultyPicker } from '../components/DifficultyPicker';
import { ContextualInputs } from '../components/ContextualInputs';
import { createMission } from '../api/missions';
import { Difficulty } from '../types/mission';

export default function MissionControl() {
  const nav = useNavigate();
  const [services, setServices] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState<Difficulty>('Intermediate');
  const [industry, setIndustry] = useState('');
  const [budget, setBudget] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const generate = async () => {
    if (services.length === 0) { setError('Select at least one service.'); return; }
    setLoading(true); setError('');
    try {
      const { missionId } = await createMission({ selectedServices: services, difficulty, industry: industry || undefined, budgetConstraints: budget || undefined });
      nav(`/missions/${missionId}`);
    } catch { setError('Failed to create mission. Try again.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-sm p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Mission Control</h1>
          <p className="text-gray-500 text-sm mt-1">Configure your AWS training mission</p>
        </div>
        <ServiceSelector selected={services} onChange={setServices} />
        <DifficultyPicker value={difficulty} onChange={setDifficulty} />
        <ContextualInputs industry={industry} budgetConstraints={budget} onIndustryChange={setIndustry} onBudgetChange={setBudget} />
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <div className="flex justify-between items-center">
          <button onClick={() => nav('/missions')} className="text-sm text-gray-500 hover:text-gray-700">View History →</button>
          <button onClick={generate} disabled={loading}
            className="px-6 py-2 bg-orange-500 text-white rounded-lg font-medium disabled:opacity-50 hover:bg-orange-600 transition-colors">
            {loading ? 'Creating…' : 'Generate Mission'}
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Create `frontend/src/pages/MissionView.tsx`**

```tsx
import { useParams, useNavigate } from 'react-router-dom';
import { useMission } from '../hooks/useMission';
import { GeneratingOverlay } from '../components/GeneratingOverlay';
import { ChatPanel } from '../components/ChatPanel';
import { GradeUploader } from '../components/GradeUploader';

export default function MissionView() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const { mission, loading, error } = useMission(id!);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="animate-spin w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full" /></div>;
  if (error) return <div className="min-h-screen flex items-center justify-center text-red-500">{error}</div>;
  if (!mission) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => nav('/missions')} className="text-sm text-gray-500 hover:text-gray-700">← History</button>
          <div className="flex gap-2">
            {mission.config.selectedServices.map(s => (
              <span key={s} className="px-2 py-0.5 bg-orange-50 text-orange-700 rounded text-xs">{s}</span>
            ))}
            <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs">{mission.config.difficulty}</span>
          </div>
        </div>

        {mission.status === 'generating' || mission.status === 'pending' ? (
          <GeneratingOverlay />
        ) : mission.status === 'error' ? (
          <div className="text-red-500 text-center py-12">{mission.errorMessage ?? 'Generation failed.'}</div>
        ) : (
          <div className="grid grid-cols-3 gap-6">
            <div className="col-span-2 space-y-6">
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">Scenario</h2>
                <p className="text-gray-700 leading-relaxed">{mission.scenario}</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">Architecture Requirements</h2>
                <ul className="space-y-2">
                  {mission.architectureRequirements?.map((r, i) => (
                    <li key={i} className="flex gap-2 text-gray-700 text-sm"><span className="text-orange-500 font-bold">{i + 1}.</span>{r}</li>
                  ))}
                </ul>
              </div>
              <div className="bg-white rounded-xl shadow-sm p-6">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">Success Criteria</h2>
                <ul className="space-y-2">
                  {mission.successCriteria?.map((c, i) => (
                    <li key={i} className="flex gap-2 text-gray-700 text-sm"><span className="text-green-500">✓</span>{c.label}</li>
                  ))}
                </ul>
              </div>
              <GradeUploader missionId={mission.missionId} />
            </div>
            <div className="h-[600px]">
              <ChatPanel missionId={mission.missionId} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Create `frontend/src/pages/History.tsx`**

```tsx
import { useNavigate } from 'react-router-dom';
import { useMissionList } from '../hooks/useMissionList';
import { MissionCard } from '../components/MissionCard';

export default function History() {
  const nav = useNavigate();
  const { missions, loading, hasMore, loadMore } = useMissionList();

  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-3xl mx-auto px-4">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Mission History</h1>
          <button onClick={() => nav('/missions/new')} className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600">
            New Mission
          </button>
        </div>
        {loading && missions.length === 0 ? (
          <div className="text-center text-gray-400 py-12">Loading…</div>
        ) : missions.length === 0 ? (
          <div className="text-center text-gray-400 py-12">No missions yet. Generate your first one!</div>
        ) : (
          <div className="space-y-3">
            {missions.map(m => <MissionCard key={m.missionId} mission={m} />)}
            {hasMore && (
              <button onClick={loadMore} disabled={loading} className="w-full py-2 text-sm text-gray-500 hover:text-gray-700 disabled:opacity-50">
                {loading ? 'Loading…' : 'Load more'}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/
git commit -m "feat: all frontend pages (Login, MissionControl, MissionView, History)"
```

---

## Task 14: Deploy Backend & Configure Frontend

- [ ] **Step 1: Build backend**

```bash
cd backend && npm run build
```

Expected: `dist/` directory created with compiled JS. Fix any TypeScript errors before proceeding.

- [ ] **Step 2: Bootstrap CDK (first time only)**

```bash
cd infra && npx cdk bootstrap
```

Expected: `CDKToolkit` stack created in your account.

- [ ] **Step 3: Deploy all stacks**

```bash
cd infra && npx cdk deploy --all --require-approval never
```

Expected output includes:
```
MissionAuth.UserPoolId = us-east-1_XXXXXXXXX
MissionAuth.UserPoolClientId = XXXXXXXXXXXXXXXXXXXXXXXXXX
MissionBackend.RestApiUrl = https://XXXXXXX.execute-api.us-east-1.amazonaws.com/prod/
MissionBackend.WsApiUrl = wss://XXXXXXX.execute-api.us-east-1.amazonaws.com/prod
MissionStorage.DistributionUrl = https://XXXXXXX.cloudfront.net
MissionStorage.BucketName = missionstorage-sitebucket-XXXX
```

- [ ] **Step 4: Create `frontend/.env.local`**

Substitute values from CDK outputs above:

```
VITE_API_URL=https://XXXXXXX.execute-api.us-east-1.amazonaws.com/prod
VITE_WS_URL=wss://XXXXXXX.execute-api.us-east-1.amazonaws.com/prod
VITE_USER_POOL_ID=us-east-1_XXXXXXXXX
VITE_USER_POOL_CLIENT_ID=XXXXXXXXXXXXXXXXXXXXXXXXXX
```

- [ ] **Step 5: Verify Bedrock model ID**

In the AWS Console → Amazon Bedrock → Model access, confirm Claude Sonnet 4.6 is enabled. Note the exact model ID shown and update `BEDROCK_MODEL_ID` in the Lambda environment if it differs from `anthropic.claude-sonnet-4-6-20250514-v1:0`.

To update via CDK: add `BEDROCK_MODEL_ID: 'your-verified-id'` to `sharedEnv` in `backend-stack.ts`, then re-deploy.

- [ ] **Step 6: Build and deploy frontend**

```bash
cd frontend && npm run build
aws s3 sync dist/ s3://$(cd ../infra && npx cdk context --json | grep BucketName || echo "YOUR_BUCKET_NAME") --delete
aws cloudfront create-invalidation --distribution-id YOUR_DISTRIBUTION_ID --paths "/*"
```

Replace `YOUR_BUCKET_NAME` and `YOUR_DISTRIBUTION_ID` with values from CDK outputs.

- [ ] **Step 7: Smoke test**

1. Open the CloudFront URL in a browser
2. Register a new account via the Amplify auth UI
3. Select S3 + Lambda, Intermediate difficulty → Generate Mission
4. Confirm the generating overlay appears, then the mission loads via WebSocket push
5. Ask a hint in the chat panel — confirm streaming tokens appear
6. Navigate to History — confirm mission appears in the list

- [ ] **Step 8: Commit**

```bash
git add frontend/.env.local infra/
git commit -m "chore: CDK outputs wired to frontend env"
```

---

## Self-Review Notes

**Spec coverage check:**
- ✅ Auth (Cognito, Amplify UI)
- ✅ Service selection + difficulty + contextual inputs
- ✅ AI generation via SQS + Bedrock
- ✅ Chat hints with stateful history + streaming
- ✅ Challenge history dashboard
- ✅ Auto-grading (template upload + criterion checking)
- ✅ WebSocket lifecycle (connect/disconnect/TTL)
- ✅ Pay-as-you-grow (DynamoDB PAY_PER_REQUEST, Lambda on-demand, CloudFront/S3)
- ✅ AI resilience (SQS retry, DLQ, throttling re-throw, streaming abort on 410)
- ✅ Cost guardrails (reserved concurrency on AI worker, conversation cap at 20)

**Bedrock model ID:** Marked as needing verification in Task 14 Step 5. Uses `process.env.BEDROCK_MODEL_ID` with a default so it can be updated without code changes.

**One gap addressed:** `frontend/src/index.css` must import Tailwind directives. Add this in Task 9 (frontend bootstrap) or it will render unstyled.

```css
/* frontend/src/index.css */
@tailwind base;
@tailwind components;
@tailwind utilities;
```
