# Qwen3 AWQ LLM Server

FastAPI wrapper for the counselor AI report and assistant features.

The Spring backend already expects an OpenAI-compatible endpoint:

```text
POST /v1/chat/completions
GET  /v1/models
GET  /health
```

## Recommended Model

- Hugging Face model: `Qwen/Qwen3-4B-AWQ`
- Target instance: AWS EC2 `g4dn.xlarge`
- GPU: NVIDIA T4 16GB
- Recommended runtime on GPU: vLLM OpenAI-compatible API

`Qwen3-4B-AWQ` is a good fit here because it is a 4B parameter model, AWQ 4-bit quantized, Apache-2.0 licensed, multilingual, and small enough for a T4 when the context length is capped.

## 1. Local Smoke Test

Use mock mode first. It does not download the model and is useful for checking FastAPI and Spring integration.

```powershell
cd S14P31S201
python -m venv .venv-llm
.\.venv-llm\Scripts\Activate.ps1
pip install -r ml\qwen3_awq_server\requirements.txt
$env:LRU_LLM_BACKEND='mock'
uvicorn ml.qwen3_awq_server.app:app --host 0.0.0.0 --port 8000
```

Health check:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/health
```

Chat completion check:

```powershell
Invoke-RestMethod http://127.0.0.1:8000/v1/chat/completions `
  -Method Post `
  -ContentType 'application/json' `
  -Body '{"model":"Qwen/Qwen3-4B-AWQ","messages":[{"role":"user","content":"???댟?}],"max_tokens":128}'
```

## 2. GPU Server With vLLM

On the AWS EC2 `g4dn.xlarge` instance, use a machine image with a working NVIDIA driver and CUDA runtime.

```bash
cd S14P31S201
python -m venv .venv-vllm
source .venv-vllm/bin/activate
pip install --upgrade pip
pip install -r ml/qwen3_awq_server/requirements-vllm.txt
```

Run vLLM directly:

```bash
export VLLM_API_KEY="<change-this-secret>"

vllm serve Qwen/Qwen3-4B-AWQ \
  --host 0.0.0.0 \
  --port 8001 \
  --api-key "$VLLM_API_KEY" \
  --max-model-len 8192 \
  --gpu-memory-utilization 0.90
```

Then run this FastAPI wrapper as a local proxy:

```bash
python -m venv .venv-llm
source .venv-llm/bin/activate
pip install -r ml/qwen3_awq_server/requirements.txt

export LRU_LLM_BACKEND=vllm_proxy
export LRU_LLM_MODEL=Qwen/Qwen3-4B-AWQ
export LRU_LLM_API_KEY="<backend-to-llm-secret>"
export LRU_LLM_VLLM_BASE_URL=http://127.0.0.1:8001/v1
export LRU_LLM_VLLM_API_KEY="$VLLM_API_KEY"

uvicorn ml.qwen3_awq_server.app:app --host 0.0.0.0 --port 8000
```

Backend-facing health check:

```bash
curl -H "Authorization: Bearer <backend-to-llm-secret>" \
  http://127.0.0.1:8000/v1/models
```

## 3. Optional Direct Transformers Mode

This mode loads the Hugging Face model inside the FastAPI process. Prefer vLLM on the T4 server unless you specifically need a pure Python inference path.

```bash
pip install -r ml/qwen3_awq_server/requirements-transformers.txt
export LRU_LLM_BACKEND=transformers
export LRU_LLM_MODEL=Qwen/Qwen3-4B-AWQ
uvicorn ml.qwen3_awq_server.app:app --host 0.0.0.0 --port 8000
```

## 4. Spring Backend Environment

For local mock mode:

```bash
AI_LLM_ENABLED=true
AI_LLM_BASE_URL=http://localhost:8000/v1
AI_LLM_API_KEY=
AI_LLM_MODEL=lru-qwen3-4b-lora
AI_LLM_TIMEOUT_SECONDS=30
AI_LLM_TEMPERATURE=0.2
AI_LLM_MAX_TOKENS=1800
AI_LLM_ASSISTANT_MAX_TOKENS=768
AI_LLM_CONTEXT_PERIOD_SESSION_LIMIT=4
AI_LLM_CONTEXT_EVIDENCE_LIMIT=3
AI_LLM_CONTEXT_TEXT_FIELD_LIMIT=120
AI_LLM_CONTEXT_WRONG_PROBLEM_LIMIT=3
AI_LLM_CONTEXT_GAME_METRIC_LIMIT=4
SPRING_MVC_ASYNC_REQUEST_TIMEOUT=120s
```

For the GPU server:

```bash
AI_LLM_ENABLED=true
AI_LLM_BASE_URL=http://<GPU_SERVER_PRIVATE_IP>:8000/v1
AI_LLM_API_KEY=<backend-to-llm-secret>
AI_LLM_MODEL=lru-qwen3-4b-lora
AI_LLM_TIMEOUT_SECONDS=60
AI_LLM_TEMPERATURE=0.2
AI_LLM_MAX_TOKENS=1800
AI_LLM_ASSISTANT_MAX_TOKENS=768
AI_LLM_CONTEXT_PERIOD_SESSION_LIMIT=4
AI_LLM_CONTEXT_EVIDENCE_LIMIT=3
AI_LLM_CONTEXT_TEXT_FIELD_LIMIT=120
AI_LLM_CONTEXT_WRONG_PROBLEM_LIMIT=3
AI_LLM_CONTEXT_GAME_METRIC_LIMIT=4
SPRING_MVC_ASYNC_REQUEST_TIMEOUT=120s
```

Keep port `8000` reachable only from the backend security group. If the endpoint is reachable outside the private backend network, set `LRU_LLM_API_KEY` and `AI_LLM_API_KEY`.

## 5. Merge Safety

The backend default is:

```properties
ai.llm.enabled=false
```

So this service can be merged without requiring the GPU server to be running. If the LLM server is disabled, times out, returns an error, or produces invalid JSON, the backend falls back to rule-based output.
