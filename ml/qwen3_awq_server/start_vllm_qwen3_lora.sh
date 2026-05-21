#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$REPO_ROOT"

die() {
  echo "ERROR: $*" >&2
  exit 1
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || die "Required command not found: $1"
}

[[ -n "${VLLM_API_KEY:-}" ]] || die "VLLM_API_KEY is required."

BASE_MODEL="${LRU_BASE_MODEL:-$REPO_ROOT/ml/fine_tuning/models/Qwen3-4B-Instruct-2507}"
LORA_PATH="${LRU_LORA_PATH:-$REPO_ROOT/ml/fine_tuning/artifacts/qwen3-4b-instruct-2507-qna-report-codex-reviewed-lora-8gb}"
LORA_MODEL_NAME="${LRU_LORA_MODEL_NAME:-lru-qwen3-4b-lora}"
MAX_MODEL_LEN="${LRU_MAX_MODEL_LEN:-8192}"
GPU_MEMORY_UTILIZATION="${LRU_GPU_MEMORY_UTILIZATION:-0.90}"
VLLM_HOST="${LRU_VLLM_HOST:-127.0.0.1}"
MAX_LORA_RANK="${LRU_MAX_LORA_RANK:-16}"
ATTENTION_BACKEND="${LRU_VLLM_ATTENTION_BACKEND:-}"
INSTALL_DEPENDENCIES="${LRU_INSTALL_DEPENDENCIES:-true}"

[[ -d "$BASE_MODEL" ]] || die "Base model directory not found: $BASE_MODEL"
[[ -f "$LORA_PATH/adapter_config.json" ]] || die "LoRA config not found: $LORA_PATH/adapter_config.json"
[[ -f "$LORA_PATH/adapter_model.safetensors" ]] || die "LoRA adapter not found: $LORA_PATH/adapter_model.safetensors"
[[ -f ml/qwen3_awq_server/requirements-vllm.txt ]] || die "Missing requirements file: ml/qwen3_awq_server/requirements-vllm.txt"

require_command python3

if [[ ! -d .venv-vllm ]]; then
  python3 -m venv .venv-vllm
fi

source .venv-vllm/bin/activate

if [[ "$INSTALL_DEPENDENCIES" == "true" ]]; then
  python -m pip install --upgrade pip
  python -m pip install -r ml/qwen3_awq_server/requirements-vllm.txt
fi

require_command vllm

echo "Starting vLLM LoRA server"
echo "  repo: $REPO_ROOT"
echo "  base model: $BASE_MODEL"
echo "  lora path: $LORA_PATH"
echo "  exposed model: $LORA_MODEL_NAME"
echo "  host: $VLLM_HOST"
echo "  port: 8001"

VLLM_ARGS=(
  serve "$BASE_MODEL"
  --host "$VLLM_HOST"
  --port 8001
  --api-key "$VLLM_API_KEY"
  --max-model-len "$MAX_MODEL_LEN"
  --gpu-memory-utilization "$GPU_MEMORY_UTILIZATION"
  --enable-lora
  --max-loras 1
  --max-lora-rank "$MAX_LORA_RANK"
  --lora-modules "$LORA_MODEL_NAME=$LORA_PATH"
)

if [[ -n "$ATTENTION_BACKEND" ]]; then
  if vllm serve --help 2>&1 | grep -q -- "--attention-backend"; then
    VLLM_ARGS+=(--attention-backend "$ATTENTION_BACKEND")
  elif vllm serve --help 2>&1 | grep -q -- "attention-config"; then
    VLLM_ARGS+=("-ac.backend=$ATTENTION_BACKEND")
  else
    export VLLM_ATTENTION_BACKEND="$ATTENTION_BACKEND"
    echo "Using VLLM_ATTENTION_BACKEND=$ATTENTION_BACKEND." >&2
  fi
fi

exec vllm "${VLLM_ARGS[@]}"
