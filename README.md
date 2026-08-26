# AWS Mission Architect

A serverless web platform that generates dynamic, hands-on AWS architecture challenges via AI. Users pick which AWS services and difficulty level they want to practice; the system produces a structured mission (scenario, architecture requirements, success criteria) with a streaming AI chat assistant for hints, and an auto-grader that validates uploaded CloudFormation/CDK templates.

---

## Architecture

```
[Browser — Vite + React SPA]
        ↓ CloudFront + S3 (static hosting)
[Edge: Cognito auth · API Gateway REST · API Gateway WebSocket]
        ↓ JWT-validated
[Compute: Lambda functions (Node.js / TypeScript)]
   ├── Mission Generator  →  SQS  →  AI Worker  →  Bedrock (non-streaming)
   ├── Chat Hints                 →  Bedrock (streaming)
   ├── History & Profile          →  DynamoDB CRUD
   ├── Auto-Grader                →  template parse + criteria check
   └── WS Connection Manager      →  ws_connections table
        ↓
[Data: DynamoDB — users · missions · conversations · ws_connections]
```

| Layer | Technology |
|---|---|
| Frontend | Vite + React + TypeScript + Tailwind CSS |
| Static hosting | Amazon S3 + CloudFront |
| Auth | Amazon Cognito (User Pools) |
| API | Amazon API Gateway — REST + WebSocket |
| Compute | AWS Lambda (TypeScript / Node.js 22) |
| AI | Amazon Bedrock — Claude Sonnet 4.6 |
| Queue | Amazon SQS (standard queue + DLQ) |
| Database | Amazon DynamoDB (4 tables, on-demand) |
| Infrastructure | AWS CDK (TypeScript) |

---

## Project Structure

```
aws-mission-architect/
├── backend/          # Lambda handlers, shared libs, Vitest tests
│   └── src/
│       ├── handlers/ # mission-generator, ai-worker, chat-hints, auto-grader, history-profile, ws-connection
│       └── lib/      # dynamo, websocket, prompts
├── frontend/         # Vite + React SPA
│   └── src/
│       ├── api/      # Axios client + typed API functions
│       ├── components/
│       ├── hooks/
│       ├── pages/
│       ├── providers/ # AuthProvider, WebSocketProvider
│       └── types/
├── infra/            # CDK stacks (database, auth, storage, backend)
└── docs/
    ├── deployment.md
    └── superpowers/  # Design spec and implementation plan
```

---

## Prerequisites

- Node.js 22+
- AWS CLI configured (`aws configure`)
- AWS CDK CLI (`npm install -g aws-cdk`)
- Bedrock model access enabled for **Claude Sonnet 4.6** in your target region

---

## Development

Install all workspace dependencies from the root:

```bash
npm install
```

### Backend

```bash
cd backend
npm run build        # compile TypeScript → dist/
npm test             # run Vitest test suite
```

### Frontend

```bash
cd frontend
npm run dev          # local dev server (requires frontend/.env.local — see Deployment)
npm run build        # production build → dist/
```

### Infrastructure

```bash
cd infra
npx cdk synth        # synthesise CloudFormation templates (dry run)
npx cdk diff         # show changes vs deployed state
```

---

## Deployment

See [docs/deployment.md](docs/deployment.md) for the full step-by-step guide.

**Quick summary:**

1. Enable Claude Sonnet 4.6 model access in the AWS Console (Bedrock → Model access)
2. `cd backend && npm run build`
3. `cd infra && npx cdk bootstrap && npx cdk deploy --all --require-approval never`
4. Create `frontend/.env.local` from CDK outputs (`RestApiUrl`, `WsApiUrl`, `UserPoolId`, `UserPoolClientId`)
5. `cd frontend && npm run build`
6. `aws s3 sync frontend/dist/ s3://<BucketName>/ --delete`
7. `aws cloudfront create-invalidation --distribution-id <DistributionId> --paths "/*"`

---

## Features

- **Mission generation** — AI builds a structured scenario, architecture requirements, and machine-readable success criteria from your selected services and difficulty
- **Streaming chat hints** — WebSocket-based streaming assistant scoped to the active mission's context and conversation history, with syntax-highlighted code blocks
- **Auto-grader** — upload a CloudFormation or CDK-synthesised template (JSON or YAML); the grader checks each success criterion and returns a score with per-criterion pass/fail detail
- **Mission history** — paginated dashboard of all past missions with status badges
- **Resilient AI pipeline** — mission generation is queued via SQS (throttle-resilient, retries with DLQ); a CloudWatch alarm fires when the DLQ has depth > 0

---

## Recent Improvements

### Auto-Grader
- **Array index paths** — success criteria can now reference `LambdaConfigurations[0].Event` style paths; the grader correctly traverses array elements
- **CloudFormation YAML intrinsic functions** — YAML templates using `!Ref`, `!GetAtt`, `!Sub`, `!Select`, `!If`, and all other CF tags are parsed without errors
- **Glob matching for IAM roles** — expected values with wildcards (e.g. `arn:aws:iam::*:role/*`) match any real ARN using glob pattern comparison instead of exact string equality

### Frontend
- **Markdown rendering** — AI hint responses render bold, italic, lists, and code with proper formatting (no raw `**asterisks**`)
- **Syntax-highlighted code blocks** — fenced code blocks in AI responses are highlighted with Prism via `react-syntax-highlighter`
- **WebSocket status indicator** — the AI Hints panel header shows a live coloured dot (green = connected, yellow = connecting, red = disconnected)
- **Polling fallback** — if the WebSocket is unavailable while a mission is generating, the UI polls the REST API every 5 s so it never gets stuck on the generating spinner
- **Retry button** — mission error state now shows a "Try Again" button that navigates to the new mission form

### Infrastructure / Auth
- **Bedrock cross-region inference** — uses `global.anthropic.claude-sonnet-4-6` inference profile required for Claude 4 models in `ap-southeast-1`
- **Cognito ID token** — REST and WebSocket authorizers both validate ID tokens (not access tokens) issued by Cognito User Pools
- **CORS on auth errors** — API Gateway `GatewayResponse` resources add `Access-Control-Allow-Origin: *` to 4xx/5xx responses so the browser receives a readable error instead of a CORS block
