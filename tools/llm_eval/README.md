# Qwen model comparison

This tool compares the original quantized Qwen model with the fine-tuned LoRA
model on the reviewed counselor-assistant samples.

It can use the existing DB export JSONL:

```powershell
python tools/llm_eval/compare_qwen_models.py `
  --source-jsonl ml/fine_tuning/data/exports/assistant-qa-local-reviewed-v1.llmops-import-preserve-fks.jsonl `
  --limit 30 `
  --base-url http://127.0.0.1:8001/v1 `
  --base-model Qwen/Qwen3-4B-AWQ `
  --lora-url http://127.0.0.1:8001/v1 `
  --lora-model lru-qwen3-4b-lora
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

If the base model endpoint is not available, you can compare the stored
pre-fine-tuning DB output against the live LoRA output:

```powershell
python tools/llm_eval/compare_qwen_models.py `
  --reuse-original-as-base `
  --lora-url http://127.0.0.1:8001/v1 `
  --lora-model lru-qwen3-4b-lora
```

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

The score is a heuristic triage metric based on JSON validity, required fields,
similarity to `reviewed_output_json`, numeric recall, and forbidden-term checks.
Use it to identify which model is better on average and which samples need human
review.
