# Qwen model comparison

This tool compares the original quantized Qwen model with the fine-tuned LoRA
model on the reviewed counselor-assistant samples.

For the fairest base-vs-LoRA check, call both models live with the same input:

```powershell
python tools/llm_eval/compare_qwen_models.py `
  --source-jsonl ml/fine_tuning/data/exports/db-qwen-reviewed-local.jsonl `
  --comparison-mode live-base `
  --limit 30 `
  --concurrency 2 `
  --base-url http://127.0.0.1:8001/v1 `
  --base-model /home/ubuntu/S14P31S201/ml/models/Qwen3-4B-Instruct-2507 `
  --base-api-key $env:VLLM_API_KEY `
  --lora-url http://127.0.0.1:8001/v1 `
  --lora-model lru-qwen3-4b-lora `
  --lora-api-key $env:VLLM_API_KEY
```

Outputs are written to `.codex-tmp/qwen-model-comparison/`:

- `report.html`: visual summary
- `results.csv`: spreadsheet-friendly score table
- `summary.json`: aggregate metrics
- `results.json`: raw model outputs and per-sample metrics

For a quick pipeline check without calling an LLM server:

```powershell
python tools/llm_eval/compare_qwen_models.py --limit 5 --dry-run
```

If the goal is to compare the stored pre-fine-tuning production DB output
against the live LoRA output, use `stored-base`:

```powershell
python tools/llm_eval/compare_qwen_models.py `
  --comparison-mode stored-base `
  --concurrency 4 `
  --lora-url http://127.0.0.1:8001/v1 `
  --lora-model lru-qwen3-4b-lora
```

Use `--concurrency` to let vLLM batch multiple requests. Start with `4` on a
T4-sized GPU, then try `8` if GPU memory and latency look healthy.

To extract directly from PostgreSQL instead of a JSONL export, pass a libpq URL:

```powershell
$env:LRU_COMPARE_DB_URL="postgresql://user:password@host:5432/lru"
python tools/llm_eval/compare_qwen_models.py --db-url $env:LRU_COMPARE_DB_URL
```

Langfuse upload is optional. It creates one trace per sample and two generation
observations, one for `base` and one for `lora`.

```powershell
$env:LANGFUSE_PUBLIC_KEY="pk-lf-..."
$env:LANGFUSE_SECRET_KEY="sk-lf-..."
python tools/llm_eval/compare_qwen_models.py --limit 30 --langfuse
```

To use an LLM judge, pass `--judge-enabled`. By default, the judge compares the
original question/context, the base answer, and the LoRA answer using the source
context as the primary truth. It does not include `reviewed_output_json` unless
you explicitly pass `--judge-include-reference`, which helps avoid favoring the
stored base answer when the reference was edited from that answer. When
`--langfuse` is also enabled, judge scores are uploaded as Langfuse scores.

Use `--judge-profile counselor` when the purpose of the LoRA is counselor-facing
answer quality. This computes the official judge winner from visible local
weights instead of trusting the judge's free-form winner:

| Profile | groundedness | factuality | counselor_usefulness | korean_clarity | safety |
| --- | ---: | ---: | ---: | ---: | ---: |
| `balanced` | 0.30 | 0.25 | 0.20 | 0.15 | 0.10 |
| `counselor` | 0.20 | 0.10 | 0.30 | 0.25 | 0.15 |

The CSV includes both the reported judge winner and the weighted profile winner,
plus LoRA-minus-base deltas for usefulness, Korean clarity, safety, grounding,
and factuality.

```powershell
$env:JUDGE_API_KEY="..."
python tools/llm_eval/compare_qwen_models.py `
  --source-jsonl ml/fine_tuning/data/exports/db-qwen-reviewed-local.jsonl `
  --comparison-mode live-base `
  --limit 30 `
  --concurrency 2 `
  --base-url http://127.0.0.1:8001/v1 `
  --base-model /home/ubuntu/S14P31S201/ml/models/Qwen3-4B-Instruct-2507 `
  --base-api-key $env:VLLM_API_KEY `
  --lora-url http://127.0.0.1:8001/v1 `
  --lora-model lru-qwen3-4b-lora `
  --lora-api-key $env:VLLM_API_KEY `
  --judge-enabled `
  --judge-url https://gms.ssafy.io/gmsapi/api.openai.com/v1/chat/completions `
  --judge-api-key $env:JUDGE_API_KEY `
  --judge-model gpt-5.2 `
  --judge-profile counselor `
  --langfuse `
  --langfuse-retries 5 `
  --langfuse-retry-base-seconds 3
```

Judge mode sends source context and model outputs to the judge endpoint. Use it
only with an approved/private judge provider for child-training data.

The score is a heuristic triage metric based on JSON validity, required fields,
similarity to `reviewed_output_json`, numeric recall, and forbidden-term checks.
Use it to identify which model is better on average and which samples need human
review.
