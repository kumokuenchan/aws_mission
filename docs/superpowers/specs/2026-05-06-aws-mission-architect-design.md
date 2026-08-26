# AWS Mission Architect — Design Spec

**Date:** 2026-05-06  
**Status:** Approved  
**Scope:** Full build (all features including Auto-Grading)

---

## 1. Overview

AWS Mission Architect is a web-based training platform that generates dynamic, hands-on AWS challenges via AI. Users configure which AWS services and difficulty level they want to practice; the system produces a structured mission (Scenario, Architecture Requirements, Success Criteria) and provides a chat interface for AI-powered hints. Completed missions are saved to a personal history dashboard. An auto-grader validates uploaded CloudFormation/CDK templates against the mission's success criteria.

### Design Priorities
- **Pay-as-you-grow**: near-zero idle cost using fully managed, usage-billed AWS services
- **Elastic scalability**: auto-scaling at every layer with no manual intervention
- **AI resilience**: throttling is invisible to users via async queuing for generation; streaming for hints

---

## 2. Architecture

### Stack

| Layer | Technology |
|---|---|
| Frontend | Vite + React + TypeScript + Tailwind CSS |
| Static hosting | Amazon S3 + CloudFront |
| Auth | Amazon Cognito (User Pools) |
| API | Amazon API Gateway — REST + WebSocket |
| Compute | AWS Lambda (TypeScript / Node.js) |
| AI | Amazon Bedrock — Claude Sonnet 4.6 |
| Queue | Amazon SQS (standard queue) |
| Database | Amazon DynamoDB (4 tables) |

### Layers

```
[Browser — Vite + React SPA]
        ↓ CloudFront + S3 (static hosting)
[Edge: Cognito auth · API Gateway REST · API Gateway WebSocket]
        ↓ JWT-validated
[Compute: Lambda functions]
   ├── Mission Generator      → SQS → AI Worker → Bedrock (non-streaming)
   ├── Chat Hints             → Bedrock (streaming)
   ├── History & Profile      → DynamoDB CRUD
   ├── Auto-Grader            → template parse + criteria check
   └── WS Connection Manager  → ws_connections table
        ↓
[Data: DynamoDB — users · missions · conversations · ws_connections]
```

### AI Communication — Two Paths (Option C)

**Path A — Mission Generation (queued, async):**  
`POST /missions` → Mission Generator Lambda enqueues to SQS → AI Worker Lambda calls Bedrock (non-streaming) → saves result → pushes `mission.complete` via WebSocket to the user's browser.

**Path B — Chat Hints (streaming, direct):**  
WebSocket `sendHint` → Chat Hints Lambda loads conversation history → calls Bedrock streaming → pushes `hint.token` events as tokens arrive → saves complete response → pushes `hint.complete`.

Queuing for generation ensures throttle-resilience for the heavy one-time request. Direct streaming for hints ensures conversational interactivity.

---

## 3. Data Model

### Table: `users`

| Key | Attribute | Type |
|---|---|---|
| PK | `userId` (Cognito sub) | String |
| — | `email` | String |
| — | `displayName` | String |
| — | `createdAt` | ISO8601 String |

### Table: `missions`

| Key | Attribute | Type | Notes |
|---|---|---|---|
| PK | `missionId` | String (UUID) | |
| GSI PK | `userId` | String | GSI: `userId-createdAt-index` |
| GSI SK | `createdAt` | String | Enables history listing sorted by date |
| — | `status` | String | `pending \| generating \| complete \| error` |
| — | `config` | Map | `{ selectedServices[], difficulty, industry?, budgetConstraints? }` |
| — | `scenario` | String | AI-generated business problem |
| — | `architectureRequirements` | List | AI-generated technical goals |
| — | `successCriteria` | List\<Map\> | Machine-readable: `{ resourceType, property, expected }` |
| — | `gradeStatus` | String | `not_started \| pending \| graded` |
| — | `gradeResult` | Map (nullable) | `{ score, criteriaResults[] }` |
| — | `completedAt` | String | ISO8601, set when status → complete |
| — | `errorMessage` | String (nullable) | Set when status → error |

### Table: `conversations`

| Key | Attribute | Type | Notes |
|---|---|---|---|
| PK | `missionId` | String | |
| SK | `messageId` | String (ULID) | Lexicographically sortable by time |
| — | `role` | String | `user \| assistant` |
| — | `content` | String | |
| — | `createdAt` | ISO8601 String | |

Query pattern: `PK = missionId` returns all messages in chronological order. History is capped at the last 20 messages when sending to Bedrock.

### Table: `ws_connections`

| Key | Attribute | Type | Notes |
|---|---|---|---|
| PK | `connectionId` | String | From API Gateway |
| GSI PK | `userId` | String | GSI: `userId-index` — used to find connectionId for push |
| — | `connectedAt` | ISO8601 String | |
| — | `ttl` | Number (epoch) | DynamoDB TTL — expires stale connections after 2 hours |

---

## 4. API Design

All REST routes require `Authorization: Bearer {cognitoAccessToken}`. API Gateway validates the JWT against Cognito User Pool before invoking Lambda.

### REST Endpoints

| Method | Path | Lambda | Response |
|---|---|---|---|
| `POST` | `/missions` | Mission Generator | `202 { missionId, status: "generating" }` |
| `GET` | `/missions` | History & Profile | `200 [ MissionSummary ]` — paginated via `lastKey` |
| `GET` | `/missions/:id` | History & Profile | `200 Mission` — full record |
| `DELETE` | `/missions/:id` | History & Profile | `204` |
| `POST` | `/missions/:id/grade` | Auto-Grader | `200 { score, criteriaResults[] }` |
| `GET` | `/missions/:id/chat` | History & Profile | `200 [ Message ]` — full conversation history |
| `GET` | `/profile` | History & Profile | `200 User` |

### WebSocket Routes

| Route Key | Lambda | Action |
|---|---|---|
| `$connect` | WS Connection Manager | Validate JWT → save `{ connectionId, userId, ttl }` to `ws_connections` |
| `$disconnect` | WS Connection Manager | Delete `connectionId` from `ws_connections` |
| `sendHint` | Chat Hints | `{ missionId, message }` → stream Bedrock response back |

### Server-Push Events (Lambda → browser via `@connections` API)

| Event | Source | Payload |
|---|---|---|
| `mission.complete` | AI Worker | `{ missionId }` |
| `mission.error` | AI Worker | `{ missionId, message }` |
| `hint.token` | Chat Hints | `{ token: string }` |
| `hint.complete` | Chat Hints | `{}` |
| `hint.error` | Chat Hints | `{ message: string }` |

---

## 5. Key Flows

### Flow 1 — Mission Generation

1. User configures services, difficulty, optional context → clicks **Generate**
2. `POST /missions` → Mission Generator Lambda creates DynamoDB record (`status: pending`), enqueues `{ missionId, config, userId }` to SQS, returns `202 { missionId }`
3. Frontend stores `missionId`, navigates to `/missions/:id`, shows `GeneratingOverlay`
4. SQS triggers AI Worker Lambda:
   - Builds structured prompt (system prompt + config)
   - Calls Bedrock `InvokeModel` (non-streaming, Claude Sonnet 4.6)
   - Parses JSON response into `{ scenario, architectureRequirements, successCriteria[] }`
   - Updates DynamoDB: `status → complete`, saves generated content
   - Queries `userId-index` GSI on `ws_connections` → gets `connectionId`
   - Posts `mission.complete { missionId }` to `@connections/{connectionId}`
5. Frontend receives `mission.complete` → refetches `GET /missions/:id` → replaces overlay with mission content

### Flow 2 — Chat Hint (streaming)

1. User types hint in ChatPanel → clicks Send
2. Frontend sends WS action `sendHint { missionId, message }`
3. Chat Hints Lambda:
   - Returns empty `200` immediately (avoids 29s API GW timeout)
   - Validates user owns `missionId`
   - Saves user message to `conversations` table
   - Queries conversation history (last 20 messages)
   - Calls Bedrock `InvokeModelWithResponseStream` with system prompt (AWS expert for this mission) + mission context + full history
   - For each token chunk: posts `hint.token { token }` to `@connections/{connectionId}`
   - On 410 Gone from `@connections` (client disconnected): aborts stream, does not save partial response
   - On stream complete: saves full AI response to `conversations` → posts `hint.complete`
4. `useChat` hook accumulates `hint.token` events into live buffer, renders in real time

### Flow 3 — Auto-Grading

1. User uploads CloudFormation or CDK-synthesised template via `GradeUploader`
2. `POST /missions/:id/grade` with template as request body (JSON or YAML string, max 5 MB)
3. Auto-Grader Lambda:
   - Fetches mission `successCriteria` from DynamoDB
   - Parses template (JSON.parse or js-yaml)
   - For each criterion `{ resourceType, property, expected }`: checks resource presence and property value in template Resources
   - Computes `score = passedCount / totalCount`
   - Updates mission: `gradeStatus → graded`, `gradeResult → { score, criteriaResults[] }`
   - Returns `200 { score, criteriaResults[] }`
4. Frontend renders pass/fail table per criterion

### Flow 4 — WebSocket Lifecycle

1. User authenticates → Amplify provides JWT
2. `WebSocketProvider` connects: `wss://{endpoint}?token={accessToken}`
3. `$connect` Lambda validates JWT → saves `{ connectionId, userId, ttl: now+7200 }` to `ws_connections`
4. Connection stays open across page navigations (single connection per session)
5. Browser closes / user signs out → `$disconnect` Lambda deletes `connectionId`
6. Stale records (crashed clients) auto-expire via DynamoDB TTL after 2 hours

---

## 6. Error Handling & Resilience

### Mission Generation

- **Bedrock ThrottlingException**: AI Worker throws (does not catch), SQS retries up to 3× with visibility backoff. SQS visibility timeout = Lambda timeout (5 min) + 60s buffer.
- **Malformed Bedrock response**: retry once with stricter prompt. On second failure: update mission `status → error`, push `mission.error` via WebSocket.
- **Dead-letter queue**: messages exhausting retries move to SQS DLQ. CloudWatch alarm fires on DLQ depth > 0. Mission record marked `error`.
- **Lambda timeout**: 5 minutes. SQS visibility timeout: 6 minutes.

### Chat Hints

- **29s API Gateway timeout**: Lambda responds `200` immediately, continues streaming in background via `@connections` API.
- **Client disconnects mid-stream**: `@connections` returns HTTP 410 → Lambda aborts Bedrock stream, does not save partial response.
- **Bedrock throttling on hints**: push `hint.error { message: "AI is busy, please try again" }`. User retries manually — no queue for conversational requests.
- **Lambda timeout**: 5 minutes.

### Auto-Grader

- **Body > 5 MB**: rejected at API Gateway with 413.
- **Invalid JSON/YAML**: return 400 with parse error detail.
- **No matching resources**: valid parse, score 0, per-criterion feedback ("AWS::S3::Bucket not found").
- **Idempotent**: re-submitting overwrites previous `gradeResult`.

### Auth & Sessions

- **JWT expiry on REST**: Amplify SDK refreshes Cognito tokens silently via request interceptor in `api/client.ts`.
- **JWT expiry on WebSocket**: `WebSocketProvider` reconnects on 4xx close code, re-validating a fresh token.
- **Stale ws_connections**: TTL = 2 hours. DynamoDB auto-expires records for clients that never sent `$disconnect`.

### Cost Guardrails

- Reserved concurrency on AI Worker Lambda (e.g., 10) caps parallel Bedrock calls.
- Conversation history capped at 20 messages before sending to Bedrock.
- SQS visibility timeout correctly sized to prevent double-processing.

---

## 7. Frontend Structure

### Tech Stack

| Concern | Library |
|---|---|
| Build | Vite |
| UI | React 18 + TypeScript |
| Styling | Tailwind CSS |
| Routing | React Router v6 |
| Auth | AWS Amplify SDK v6 |
| State | Zustand (lightweight, no Redux) |
| Forms | react-hook-form |
| HTTP | Axios (with JWT interceptor) |

### Routes

| Path | Page | Notes |
|---|---|---|
| `/login` | Login | Amplify UI auth component |
| `/` | — | Redirects to `/missions/new` (auth) or `/login` |
| `/missions/new` | MissionControl | Config form + Generate button |
| `/missions` | History | Paginated mission cards |
| `/missions/:id` | MissionView | Scenario + chat panel + grader |

### Providers

- **`AuthProvider`**: wraps entire app, manages Cognito session via Amplify, exposes `user`, `accessToken`, `signOut`
- **`WebSocketProvider`**: opens a single WS connection on auth, routes incoming events to hook subscribers by event type, reconnects with exponential backoff

### Custom Hooks

| Hook | Responsibility |
|---|---|
| `useAuth()` | Reads from `AuthProvider`; guards protected routes |
| `useWebSocket()` | Subscribe to WS event types; send WS actions |
| `useMission(id)` | Fetches mission; subscribes to `mission.complete` / `mission.error` to update status live |
| `useMissionList()` | Fetches paginated history; exposes `loadMore` |
| `useChat(missionId)` | Loads conversation history; sends `sendHint`; accumulates `hint.token` events into live buffer |

### Key Components

- **`ServiceSelector`**: multi-select grid of AWS service chips; selected services highlighted
- **`DifficultyPicker`**: Beginner / Intermediate / Advanced toggle
- **`ContextualInputs`**: optional Industry + Budget text fields
- **`GeneratingOverlay`**: shown while `status === "generating"`; replaced on `mission.complete`
- **`ChatPanel`**: scrollable message list + textarea; renders streaming tokens via `useChat`
- **`GradeUploader`**: drag-and-drop zone for CFN/CDK templates; renders `criteriaResults` table after grading
- **`MissionCard`**: compact history item — services, difficulty, date, status badge

### Project Structure

```
src/
  api/
    client.ts          # Axios instance + JWT interceptor (calls Amplify.fetchAuthSession())
    missions.ts        # typed API call functions for mission endpoints
    profile.ts
  components/
    ServiceSelector.tsx
    DifficultyPicker.tsx
    ContextualInputs.tsx
    GeneratingOverlay.tsx
    ChatPanel.tsx
    GradeUploader.tsx
    MissionCard.tsx
  hooks/
    useAuth.ts
    useWebSocket.ts
    useMission.ts
    useMissionList.ts
    useChat.ts
  pages/
    Login.tsx
    MissionControl.tsx
    MissionView.tsx
    History.tsx
  providers/
    AuthProvider.tsx
    WebSocketProvider.tsx
  types/
    mission.ts         # Mission, MissionSummary, Conversation, GradeResult
    events.ts          # WS event payload types
  main.tsx
```

### HTTP Client

`api/client.ts` exports an Axios instance with a request interceptor that calls `Amplify.fetchAuthSession()` before every request and injects `Authorization: Bearer {accessToken}`. Amplify handles Cognito token refresh transparently. No component ever touches tokens directly.

---

## 8. Bedrock Prompt Design

### Mission Generation Prompt

The system prompt instructs Claude to act as an AWS solutions architect generating training missions. The user message includes:
- Selected services (e.g., `["S3", "Lambda", "DynamoDB"]`)
- Difficulty level
- Optional industry and budget constraints

Claude must respond with a **strict JSON object** (no markdown wrapping):

```json
{
  "scenario": "string — business problem description",
  "architectureRequirements": ["string", "..."],
  "successCriteria": [
    {
      "label": "S3 bucket with versioning enabled",
      "resourceType": "AWS::S3::Bucket",
      "property": "VersioningConfiguration.Status",
      "expected": "Enabled"
    }
  ]
}
```

Machine-readable `successCriteria` enables the Auto-Grader Lambda to check template properties programmatically without a second LLM call.

### Chat Hints Prompt

System prompt: AWS expert assistant helping the user complete their specific mission. Includes full mission context (scenario, requirements, criteria). Conversation history (last 20 messages) is appended as the `messages` array. Each hint response is conversational and builds on previous answers.

---

## 9. Infrastructure Notes

- All Lambda functions deployed with AWS CDK (TypeScript) — consistent with Lambda runtime, no language switching
- SQS queue: standard queue with DLQ, `maxReceiveCount: 3`, `visibilityTimeout: 360s`
- API Gateway WebSocket: `$connect` authorizer validates JWT query param
- DynamoDB tables: on-demand billing (PAY_PER_REQUEST) — zero idle cost, auto-scales
- CloudFront: origin is S3 bucket (OAC), HTTPS enforced, SPA fallback to `index.html`
- `.superpowers/` added to `.gitignore`
