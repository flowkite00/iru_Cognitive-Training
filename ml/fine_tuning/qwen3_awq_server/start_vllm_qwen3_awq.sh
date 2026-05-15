#!/usr/bin/env bash
set -euo pipefail

: "${VLLM_API_KEY:?Set VLLM_API_KEY before starting vLLM}"

if [[ ! -d .venv-vllm ]]; then
  python3 -m venv .venv-vllm
fi

source .venv-vllm/bin/activate
python -m pip install --upgrade pip
python -m pip install -r ml/qwen3_awq_server/requirements-vllm.txt

exec vllm serve Qwen/Qwen3-4B-AWQ \
  --host 0.0.0.0 \
  --port 8001 \
  --api-key "$VLLM_API_KEY" \
  --max-model-len 8192 \
  --gpu-memory-utilization 0.90 \
  --enable-reasoning \
  --reasoning-parser deepseek_r1
