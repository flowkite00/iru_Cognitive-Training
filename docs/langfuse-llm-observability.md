# Langfuse LLM Observability

See also: `docs/langfuse-llm-improvement-plan.md` for the implementation plan, quality scores, datasets, prompt management, and release checklist.

## Goal

Langfuse is used to see what happened around each LLM call:

- which model was called
- which use case ran: counselor assistant, counselor session report, or AI report
- request size, token cap, latency window
- success vs fallback/error
- response summary and section counts

Raw prompt/context capture is disabled by default because the payload can contain child training data.

## Files Changed

- `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/infrastructure/LangfuseTraceClient.java`
- `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/infrastructure/AiAssistantLlmClient.java`
- `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/infrastructure/AiLlmReportClient.java`
- `backend/lru/src/main/java/com/ssafy/s201/lru/aireport/infrastructure/AiReportLlmClient.java`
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
LANGFUSE_JUDGE_ENABLED=true
LANGFUSE_JUDGE_CHAT_URL=https://gms.ssafy.io/gmsapi/api.openai.com/v1/chat/completions
LANGFUSE_JUDGE_API_KEY=...
LANGFUSE_JUDGE_MODEL=gpt-5.2
LANGFUSE_JUDGE_MAX_TOKENS=1800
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

AI report:

- trace name: `ai-report`
- use case: `AI_REPORT`
- metadata: provider and model
- summary input: input byte size, session summary presence, domain/game summary counts
- summary output: overall summary length and section counts

Scores:

- rule-based scores: `schema_valid`, `fallback_used`, `context_length_error`, `evidence_count`, `medical_overclaim`
- LLM-as-a-judge scores: `groundedness`, `counselor_usefulness`, `korean_clarity`, `safety`

## Human Review

People can review results in the Langfuse project:

1. Open Langfuse.
2. Go to `Tracing`.
3. Filter by `COUNSELOR_ASSISTANT`, `SESSION_REPORT`, or `AI_REPORT`.
4. Open a trace and inspect `Scores`, `Metadata`, input summary, and output summary.
5. Prioritize traces where `safety < 0.8`, `groundedness < 0.8`, `schema_valid = 0`, or `medical_overclaim = 1`.

With `LANGFUSE_CAPTURE_PAYLOAD=false`, Langfuse intentionally stores only summaries, not the full prompt/context/output. If a human needs to judge the exact text, use one of these paths:

- In staging/private Langfuse only, temporarily enable `LANGFUSE_CAPTURE_PAYLOAD=true`.
- Keep payload capture off and open the same child/session result in the internal counselor dashboard or backend API.
- Promote the trace to a sanitized dataset item with personal data removed.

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

## Retry Stored Fallback From Browser Console

When a counselor opens the AI analysis page, stored `metric-fallback` reports are retried through the LLM path. To trigger the same flow manually from the teacher web browser console, run:

```js
const trainingSessionId = 737;
const saved = JSON.parse(localStorage.getItem('teacher-web-auth-session'));
const session = saved?.state?.session;

if (!session?.accessToken) {
  throw new Error('teacher-web-auth-session access token was not found. Log in again first.');
}

fetch(`/api/v1/counselor/training-sessions/${trainingSessionId}/ai-analysis`, {
  headers: {
    Authorization: `${session.tokenType ?? 'Bearer'} ${session.accessToken}`,
  },
})
  .then((res) => res.json())
  .then((payload) => {
    console.log('status:', payload?.data?.status);
    console.log('report source:', payload?.data?.report?.source);
    console.log(payload);
  });
```

Expected result after the retry succeeds:

```text
report source: live_llm
```

If it still prints `metric_fallback` or `metric-fallback`, the LLM retry failed and the backend intentionally returned the existing fallback report.

## Review Follow-ups

The review feedback is accepted with the following scope:

- Langfuse trace correlation with internal `llm_call_logs.llm_call_id` is a valid follow-up. The current tracing layer sends Langfuse traces, but the runtime path does not yet persist every assistant/report call into `llm_call_logs`. The next safe step is to add the call-log write/update path first, then store either `llm_call_id` in Langfuse metadata or Langfuse trace/generation IDs in the internal log row.
- Context compression can affect answer richness. After changing token/context limits, validate at least these samples: recent summary, date summary, long-period trend, wrong-problem explanation, growth comparison, and level recommendation. Compare fallback rate, context-length errors, evidence count, and whether the answer cites the provided numbers correctly.
- Only operational LLM context knobs are externalized. Service invariants stay in code; deployment-tunable prompt size limits live under `ai.llm.assistant.context.*`.

## Assistant Context Tuning

```properties
ai.llm.assistant.context.max-question-length=500
ai.llm.assistant.context.period-session-limit=4
ai.llm.assistant.context.evidence-limit=5
ai.llm.assistant.context.text-field-limit=200
ai.llm.assistant.context.choice-limit=4
ai.llm.assistant.context.wrong-problem-limit=5
```

Recommended acceptance check after changing these values:

1. Ask a short recent-summary question and confirm the trace status is success.
2. Ask a long-period trend question and confirm the answer says it used summarized trend data when sessions were omitted.
3. Ask a wrong-problem question and confirm no raw oversized problem JSON is included.
4. Check Langfuse metadata for `requestBodyBytes`, `userPromptBytes`, `maxTokens`, and `statusMessage`.
