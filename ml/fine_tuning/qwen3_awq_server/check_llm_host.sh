#!/usr/bin/env bash
set -euo pipefail

echo "== Host =="
hostname

echo
echo "== Listening ports 8000/8001 =="
if command -v ss >/dev/null 2>&1; then
  ss -ltnp | grep -E ':8000|:8001' || true
else
  netstat -ltnp 2>/dev/null | grep -E ':8000|:8001' || true
fi

echo
echo "== LLM processes =="
ps aux | grep -E 'uvicorn|vllm|qwen|Qwen' | grep -v grep || true

echo
echo "== Local wrapper health =="
curl -sS --max-time 5 http://127.0.0.1:8000/health || true
echo

echo
echo "== Local wrapper models =="
if [[ -n "${LRU_LLM_API_KEY:-}" ]]; then
  curl -sS --max-time 5 -H "Authorization: Bearer ${LRU_LLM_API_KEY}" http://127.0.0.1:8000/v1/models || true
else
  curl -sS --max-time 5 http://127.0.0.1:8000/v1/models || true
fi
echo

echo
echo "If 8000 is not listening, start the FastAPI wrapper with --host 0.0.0.0 --port 8000."
echo "If 8000 is listening locally but not reachable remotely, open EC2 security group/firewall inbound TCP 8000 from the backend/client IP."
