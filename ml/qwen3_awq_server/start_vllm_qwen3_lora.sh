#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../.."

: "${VLLM_API_KEY:?Set VLLM_API_KEY before starting vLLM}"
: "${LRU_LORA_PATH:?Set LRU_LORA_PATH to the trained LoRA adapter directory}"

BASE_MODEL="${LRU_BASE_MODEL:-Qwen/Qwen3-4B-Instruct-2507}"
LORA_MODEL_NAME="${LRU_LORA_MODEL_NAME:-lru-qwen3-4b-lora}"
MAX_MODEL_LEN="${LRU_MAX_MODEL_LEN:-2048}"
GPU_MEMORY_UTILIZATION="${LRU_GPU_MEMORY_UTILIZATION:-0.90}"

if [[ ! -d .venv-vllm ]]; then
  python3 -m venv .venv-vllm
fi

source .venv-vllm/bin/activate
python -m pip install --upgrade pip
python -m pip install -r ml/qwen3_awq_server/requirements-vllm.txt

exec vllm serve "$BASE_MODEL" \
  --host 0.0.0.0 \
  --port 8001 \
  --api-key "$VLLM_API_KEY" \
  --max-model-len "$MAX_MODEL_LEN" \
  --gpu-memory-utilization "$GPU_MEMORY_UTILIZATION" \
  --enable-lora \
  --max-loras 1 \
  --max-lora-rank 16 \
  --lora-modules "$LORA_MODEL_NAME=$LRU_LORA_PATH"
