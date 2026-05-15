#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."

: "${LRU_LLM_API_KEY:?Set LRU_LLM_API_KEY to the backend-to-LLM secret}"
: "${LRU_LLM_VLLM_API_KEY:?Set LRU_LLM_VLLM_API_KEY to the vLLM API key}"

export LRU_LLM_BACKEND="${LRU_LLM_BACKEND:-vllm_proxy}"
export LRU_LLM_MODEL="${LRU_LLM_MODEL:-lru-qwen3-4b-lora}"
export LRU_LLM_VLLM_BASE_URL="${LRU_LLM_VLLM_BASE_URL:-http://127.0.0.1:8001/v1}"
export LRU_LLM_REQUEST_TIMEOUT_SECONDS="${LRU_LLM_REQUEST_TIMEOUT_SECONDS:-120}"

if [[ ! -d .venv-llm ]]; then
  python3 -m venv .venv-llm
fi

source .venv-llm/bin/activate
python -m pip install --upgrade pip
python -m pip install -r ml/qwen3_awq_server/requirements.txt

exec uvicorn ml.qwen3_awq_server.app:app --host 0.0.0.0 --port 8000
