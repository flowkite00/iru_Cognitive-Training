# Langfuse LLM Observability

## Goal

Langfuse is used to see what happened around each LLM call:

- which model was called
- which use case ran: counselor assistant or session report
- request size, token cap, latency window
- success vs fallback/error
- response summary and section counts

Raw prompt/context capture is disabled by default because the payload can contain child training data.

## Files Changed

- `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/infrastructure/LangfuseTraceClient.java`
- `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/infrastructure/AiAssistantLlmClient.java`
- `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/infrastructure/AiLlmReportClient.java`
- `backend/lru/src/main/resources/application.properties`
- `backend/lru/.env.example`
- `deploy/backend/application-prod.env.example`

## Environment Variables

```bash
LANGFUSE_ENABLED=true
LANGFUSE_BASE_URL=https://cloud.langfuse.com
LANGFUSE_PUBLIC_KEY=pk-lf-...
LANGFUSE_SECRET_KEY=sk-lf-...
LANGFUSE_ENVIRONMENT=prod
LANGFUSE_RELEASE=2026-05-15-qwen3-lora
LANGFUSE_CAPTURE_PAYLOAD=false
LANGFUSE_TIMEOUT_SECONDS=3
```

Use `LANGFUSE_CAPTURE_PAYLOAD=false` for production unless the Langfuse instance is private and the team has agreed to store raw prompts.

## What Gets Traced

Assistant Q&A:

- trace name: `counselor-assistant`
- use case: `COUNSELOR_ASSISTANT`
- metadata: `contextType`, `attempt`, `maxTokens`, request/system/user prompt byte sizes
- summary input: question length, context type, child id, session count, byte sizes
- summary output: answer length, evidence count, success flag

Session AI report:

- trace name: `session-ai-report`
- use case: `SESSION_REPORT`
- metadata: training session id, child id, max tokens, request body bytes
- summary input: game metric count, attention summary presence
- summary output: overall summary length and section counts

## Deployment Checklist

1. Create a Langfuse project and copy the public/secret keys.
2. Add the `LANGFUSE_*` variables to the backend environment.
3. Keep `LANGFUSE_CAPTURE_PAYLOAD=false` for the first deployment.
4. Restart the backend.
5. Ask one counselor assistant question.
6. Open Langfuse and filter traces by `COUNSELOR_ASSISTANT`.
7. Generate one session AI report and filter by `SESSION_REPORT`.
8. Confirm fallback/error traces show `level=ERROR`.

## Privacy Rule

Do not enable raw payload capture unless the deployment is private and approved. With raw capture enabled, Langfuse may store the full question, child context, attention metrics, game metrics, and generated answer.

## Troubleshooting

If traces do not appear:

- check `LANGFUSE_ENABLED=true`
- check public/secret keys
- check `LANGFUSE_BASE_URL`
- check backend logs for `Langfuse trace ingestion failed`
- wait 15-30 seconds for ingestion to become queryable

If LLM output is still `fallback`, inspect the trace metadata:

- `requestBodyBytes`
- `userPromptBytes`
- `maxTokens`
- `statusMessage`
- `contextType`
