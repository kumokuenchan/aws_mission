# AWS Mission Architect — Deployment Guide

All code is complete. Run these steps in order with your AWS credentials active.

---

## Step 1 — Verify Bedrock model access

Before deploying, open the AWS Console:

1. Go to **Amazon Bedrock → Model access** (us-east-1 or your target region)
2. Find **Claude Sonnet 4.6** and enable it if not already active
3. Note the exact model ID — the code defaults to `anthropic.claude-sonnet-4-6-20250514-v1:0`. If the console shows a different ID, update the fallback in `backend/src/handlers/ai-worker.ts` and `backend/src/handlers/chat-hints.ts`, then rebuild

---

## Step 2 — Build the backend

```bash
cd backend
npm run build
```

Verify `backend/dist/` contains handler files (e.g. `dist/handlers/ai-worker.js`).

---

## Step 3 — Bootstrap CDK (first deploy only)

```bash
cd infra
npx cdk bootstrap
```

Skip this if you have already bootstrapped this AWS account/region.

---

## Step 4 — Deploy all stacks

```bash
cd infra
npx cdk deploy --all --require-approval never
```

Deploys `MissionDb` → `MissionAuth` → `MissionStorage` → `MissionBackend` in dependency order. Takes approximately 5–10 minutes.

At the end, CDK prints stack outputs. Copy them:

| Output key | Stack | Example value |
|---|---|---|
| `RestApiUrl` | MissionBackend | `https://abc123.execute-api.us-east-1.amazonaws.com/prod` |
| `WsApiUrl` | MissionBackend | `wss://xyz789.execute-api.us-east-1.amazonaws.com/prod` |
| `UserPoolId` | MissionAuth | `us-east-1_AbcDef123` |
| `UserPoolClientId` | MissionAuth | `1abc2def3ghi4jkl5mno6pqr` |
| `DistributionUrl` | MissionStorage | `https://d1234abcd.cloudfront.net` |
| `BucketName` | MissionStorage | `missionstorage-sitebucket-xxxx` |

---

## Step 5 — Configure the frontend

Create `frontend/.env.local` using the CDK outputs from Step 4:

```bash
VITE_API_URL=<RestApiUrl>
VITE_WS_URL=<WsApiUrl>
VITE_USER_POOL_ID=<UserPoolId>
VITE_USER_POOL_CLIENT_ID=<UserPoolClientId>
```

---

## Step 6 — Build and deploy the frontend

```bash
cd frontend
npm run build

# Sync built assets to S3
aws s3 sync dist/ s3://<BucketName>/ --delete

# Invalidate CloudFront cache
# Get the distribution ID if you don't have it:
# aws cloudfront list-distributions \
#   --query 'DistributionList.Items[].{Id:Id,Domain:DomainName}' --output table
aws cloudfront create-invalidation --distribution-id <DistributionId> --paths "/*"
```

---

## Step 7 — Smoke test

Open the `DistributionUrl` in a browser and verify:

1. **Register** — create a new account via the login page
2. **Generate a mission** — select S3 + Lambda, Beginner difficulty → click Generate. The generating overlay should disappear when the WebSocket `mission.complete` event arrives (~10–30 s)
3. **Send a hint** — type a question in the chat panel and watch streaming tokens arrive in real time
4. **Upload a template** — export a basic CloudFormation JSON and drop it in the grader; verify the score and per-criterion pass/fail table appear
5. **Check history** — navigate to `/missions` and confirm the completed mission card is visible

---

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Mission stays "generating" forever | Check CloudWatch Logs for `MissionBackend-AiWorker`. Bedrock model ID mismatch is the most common cause — verify model access in the console and confirm the ID matches the fallback in the handler |
| 401 on all REST calls | `VITE_USER_POOL_ID` or `VITE_USER_POOL_CLIENT_ID` in `.env.local` does not match the deployed Cognito pool — rebuild the frontend after correcting the values |
| WebSocket connects then immediately closes | JWT validation failing in the `$connect` Lambda — confirm `USER_POOL_ID` env var on the Lambda matches the deployed user pool |
| CloudFront returns 403 on all pages | OAC may not be wired correctly — re-run `npx cdk deploy MissionStorage` |
| DLQ depth alarm fires | A mission generation job exhausted retries — check the SQS DLQ in the console and CloudWatch Logs for the AI Worker for the error detail |
