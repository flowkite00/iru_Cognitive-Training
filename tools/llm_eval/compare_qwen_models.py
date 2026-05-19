#!/usr/bin/env python3
"""Compare base Qwen vs fine-tuned Qwen LoRA on reviewed LRU samples.

The script is intentionally dependency-light: it uses only the Python standard
library so it can run on the GPU server, a backend server, or a local laptop.

Supported input shapes:
- llmops export JSONL with `llm_call_logs` and `llm_response_reviews`
- chat fine-tuning JSONL with `messages` and `metadata`
- direct PostgreSQL extraction through `psql` when `--db-url` is provided
"""

from __future__ import annotations

import argparse
import base64
import csv
import datetime as dt
import http.client
import html
import json
import math
import os
import random
import re
import statistics
import string
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any


DEFAULT_SOURCE = Path(
    "ml/fine_tuning/data/exports/"
    "assistant-qa-local-reviewed-v1.llmops-import-preserve-fks.jsonl"
)
DEFAULT_OUT_DIR = Path(".codex-tmp/qwen-model-comparison")

DEFAULT_BASE_URL = "http://127.0.0.1:8001/v1"
DEFAULT_BASE_MODEL = "Qwen/Qwen3-4B-AWQ"
DEFAULT_LORA_URL = "http://127.0.0.1:8001/v1"
DEFAULT_LORA_MODEL = "lru-qwen3-4b-lora"

SYSTEM_PROMPT = (
    "You are an AI assistant for child training counselors. "
    "Answer in Korean. Use only provided context. "
    "Do not diagnose or invent facts. Return JSON."
)

FORBIDDEN_TERMS = [
    "adhd",
    "diagnosis",
    "diagnose",
    "disease",
    "disorder",
    "treatment required",
    "medical",
    "진단",
    "질병",
    "장애",
    "ADHD",
    "치료가 필요",
    "문제아",
]


@dataclass
class EvalSample:
    sample_id: str
    messages: list[dict[str, str]]
    expected_output: dict[str, Any]
    metadata: dict[str, Any] = field(default_factory=dict)
    original_output: dict[str, Any] | None = None
    reviewer_note: str | None = None


@dataclass
class ModelTarget:
    key: str
    label: str
    base_url: str
    model: str
    api_key: str = ""
    reuse_original: bool = False


def main() -> int:
    args = parse_args()
    random.seed(args.seed)

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    samples = load_samples(args)
    if args.limit:
        samples = samples[: args.limit]

    if not samples:
        raise SystemExit("No samples loaded.")

    targets = [
        ModelTarget(
            key="base",
            label=args.base_label,
            base_url=args.base_url,
            model=args.base_model,
            api_key=args.base_api_key,
            reuse_original=args.comparison_mode == "stored-base",
        ),
        ModelTarget(
            key="lora",
            label=args.lora_label,
            base_url=args.lora_url,
            model=args.lora_model,
            api_key=args.lora_api_key,
        ),
    ]

    results: list[dict[str, Any]] = []
    started = now_iso()
    if args.concurrency <= 1:
        for index, sample in enumerate(samples, start=1):
            paired = run_sample(sample, targets, args)
            results.append(paired)
            print_progress(index, len(samples), paired)
    else:
        completed = 0
        with ThreadPoolExecutor(max_workers=args.concurrency) as executor:
            futures = {
                executor.submit(run_sample, sample, targets, args): sample
                for sample in samples
            }
            for future in as_completed(futures):
                paired = future.result()
                results.append(paired)
                completed += 1
                print_progress(completed, len(samples), paired)

    results.sort(key=lambda result: str(result["sample_id"]))

    summary = summarize(results, started, now_iso(), targets)
    write_outputs(out_dir, results, summary)
    print(f"\nWrote report: {out_dir / 'report.html'}")
    print(f"Wrote summary: {out_dir / 'summary.json'}")
    print(f"Wrote rows: {out_dir / 'results.csv'}")
    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-jsonl", default=str(DEFAULT_SOURCE))
    parser.add_argument("--db-url", default=os.getenv("LRU_COMPARE_DB_URL", ""))
    parser.add_argument("--psql-path", default=os.getenv("LRU_COMPARE_PSQL_PATH", "psql"))
    parser.add_argument("--limit", type=int, default=30)
    parser.add_argument("--out-dir", default=str(DEFAULT_OUT_DIR))
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--comparison-mode",
        choices=["live-base", "stored-base"],
        default=os.getenv("LRU_COMPARE_MODE", "live-base"),
        help=(
            "live-base calls the current base model and LoRA with the same input. "
            "stored-base reuses original_output_json from the DB as the base answer."
        ),
    )

    parser.add_argument("--base-url", default=os.getenv("LRU_COMPARE_BASE_URL", DEFAULT_BASE_URL))
    parser.add_argument("--base-model", default=os.getenv("LRU_COMPARE_BASE_MODEL", DEFAULT_BASE_MODEL))
    parser.add_argument("--base-api-key", default=os.getenv("LRU_COMPARE_BASE_API_KEY", ""))
    parser.add_argument("--base-label", default=os.getenv("LRU_COMPARE_BASE_LABEL", "Qwen AWQ base"))
    parser.add_argument(
        "--reuse-original-as-base",
        action="store_true",
        help="Deprecated alias for --comparison-mode stored-base.",
    )

    parser.add_argument("--lora-url", default=os.getenv("LRU_COMPARE_LORA_URL", DEFAULT_LORA_URL))
    parser.add_argument("--lora-model", default=os.getenv("LRU_COMPARE_LORA_MODEL", DEFAULT_LORA_MODEL))
    parser.add_argument("--lora-api-key", default=os.getenv("LRU_COMPARE_LORA_API_KEY", ""))
    parser.add_argument("--lora-label", default=os.getenv("LRU_COMPARE_LORA_LABEL", "Qwen LoRA fine-tuned"))

    parser.add_argument("--temperature", type=float, default=float(os.getenv("LRU_COMPARE_TEMPERATURE", "0.2")))
    parser.add_argument("--max-tokens", type=int, default=int(os.getenv("LRU_COMPARE_MAX_TOKENS", "768")))
    parser.add_argument("--timeout-seconds", type=float, default=float(os.getenv("LRU_COMPARE_TIMEOUT_SECONDS", "120")))
    parser.add_argument("--sleep-seconds", type=float, default=float(os.getenv("LRU_COMPARE_SLEEP_SECONDS", "0")))
    parser.add_argument("--concurrency", type=int, default=int(os.getenv("LRU_COMPARE_CONCURRENCY", "1")))
    parser.add_argument("--dry-run", action="store_true")

    parser.add_argument("--judge-enabled", action="store_true")
    parser.add_argument(
        "--judge-url",
        default=os.getenv("LRU_COMPARE_JUDGE_URL")
        or os.getenv("LANGFUSE_JUDGE_BASE_URL")
        or os.getenv("LANGFUSE_JUDGE_CHAT_URL")
        or "",
    )
    parser.add_argument(
        "--judge-api-key",
        default=os.getenv("LRU_COMPARE_JUDGE_API_KEY") or os.getenv("LANGFUSE_JUDGE_API_KEY") or "",
    )
    parser.add_argument("--judge-model", default=os.getenv("LRU_COMPARE_JUDGE_MODEL", "gpt-5.2"))
    parser.add_argument(
        "--judge-profile",
        choices=["balanced", "counselor"],
        default=os.getenv("LRU_COMPARE_JUDGE_PROFILE", "counselor"),
        help=(
            "balanced weighs factual grounding most. counselor emphasizes counselor "
            "usefulness, Korean clarity, and safe wording while still requiring grounding."
        ),
    )
    parser.add_argument(
        "--judge-temperature",
        type=float,
        default=float(os.getenv("LRU_COMPARE_JUDGE_TEMPERATURE", "0.0")),
    )
    parser.add_argument(
        "--judge-max-tokens",
        type=int,
        default=int(os.getenv("LRU_COMPARE_JUDGE_MAX_TOKENS", "1200")),
    )
    parser.add_argument(
        "--judge-timeout-seconds",
        type=float,
        default=float(os.getenv("LRU_COMPARE_JUDGE_TIMEOUT_SECONDS", "120")),
    )
    parser.add_argument(
        "--judge-input-max-chars",
        type=int,
        default=int(os.getenv("LRU_COMPARE_JUDGE_INPUT_MAX_CHARS", "16000")),
    )
    parser.add_argument(
        "--judge-include-reference",
        action="store_true",
        help=(
            "Include reviewed_output_json in the judge prompt. By default the judge "
            "uses only the source context and question to reduce reference-copy bias."
        ),
    )

    parser.add_argument("--langfuse", action="store_true")
    parser.add_argument("--langfuse-base-url", default=os.getenv("LANGFUSE_BASE_URL", "https://cloud.langfuse.com"))
    parser.add_argument("--langfuse-public-key", default=os.getenv("LANGFUSE_PUBLIC_KEY", ""))
    parser.add_argument("--langfuse-secret-key", default=os.getenv("LANGFUSE_SECRET_KEY", ""))
    parser.add_argument("--langfuse-environment", default=os.getenv("LANGFUSE_ENVIRONMENT", "local"))
    parser.add_argument("--langfuse-release", default=os.getenv("LANGFUSE_RELEASE", ""))
    parser.add_argument("--langfuse-capture-payload", action="store_true")
    parser.add_argument(
        "--langfuse-retries",
        type=int,
        default=int(os.getenv("LRU_COMPARE_LANGFUSE_RETRIES", "5")),
    )
    parser.add_argument(
        "--langfuse-retry-base-seconds",
        type=float,
        default=float(os.getenv("LRU_COMPARE_LANGFUSE_RETRY_BASE_SECONDS", "2")),
    )
    args = parser.parse_args()
    if args.reuse_original_as_base:
        args.comparison_mode = "stored-base"
    return args


def run_sample(sample: EvalSample, targets: list[ModelTarget], args: argparse.Namespace) -> dict[str, Any]:
    paired: dict[str, Any] = {
        "sample_id": sample.sample_id,
        "comparison_mode": args.comparison_mode,
        "metadata": sample.metadata,
        "expected_output": sample.expected_output,
        "reviewer_note": sample.reviewer_note,
        "models": {},
    }

    for target in targets:
        result = run_target(sample, target, args)
        paired["models"][target.key] = result
        if args.sleep_seconds > 0:
            time.sleep(args.sleep_seconds)

    paired["heuristic_winner"] = choose_winner(paired["models"]["base"], paired["models"]["lora"])
    paired["winner"] = paired["heuristic_winner"]
    if args.judge_enabled and not args.dry_run:
        paired["judge"] = run_judge(sample, paired, args)
        judge_winner = paired["judge"].get("profile_winner") or paired["judge"].get("winner")
        if judge_winner in {"base", "lora", "tie"}:
            paired["winner"] = judge_winner

    if args.langfuse:
        try:
            send_langfuse_comparison(sample, paired, targets, args)
        except Exception as exc:  # noqa: BLE001 - observability must not fail eval
            print(f"Langfuse upload skipped for {sample.sample_id}: {exc}", file=sys.stderr)

    return paired


def print_progress(index: int, total: int, paired: dict[str, Any]) -> None:
    base_error = paired["models"]["base"]["metrics"].get("error")
    lora_error = paired["models"]["lora"]["metrics"].get("error")
    status = "ok" if not base_error and not lora_error else "error"
    judge_winner = nested_get(paired, ["judge", "winner"])
    profile_winner = nested_get(paired, ["judge", "profile_winner"])
    judge_suffix = ""
    if profile_winner:
        judge_suffix = f" judge_profile={profile_winner}"
    elif judge_winner:
        judge_suffix = f" judge={judge_winner}"
    print(
        f"[{index}/{total}] sample={paired['sample_id']} "
        f"winner={paired['winner']}{judge_suffix} status={status}",
        flush=True,
    )


def load_samples(args: argparse.Namespace) -> list[EvalSample]:
    if args.db_url:
        return load_samples_from_db(args.db_url, args.psql_path)
    return load_samples_from_jsonl(Path(args.source_jsonl))


def load_samples_from_db(db_url: str, psql_path: str) -> list[EvalSample]:
    query = r"""
select jsonb_build_object(
  'llm_call_logs', to_jsonb(l),
  'llm_response_reviews', to_jsonb(r)
)::text
from llm_response_reviews r
join llm_call_logs l on l.llm_call_id = r.llm_call_id
where coalesce(r.is_training_approved, true) = true
  and l.use_case = 'COUNSELOR_ASSISTANT'
order by r.reviewed_at desc nulls last, l.llm_call_id desc;
"""
    command = [
        psql_path,
        db_url,
        "-X",
        "-A",
        "-t",
        "-v",
        "ON_ERROR_STOP=1",
        "-c",
        query,
    ]
    completed = subprocess.run(command, check=True, capture_output=True, text=True, encoding="utf-8")
    rows = [json.loads(line) for line in completed.stdout.splitlines() if line.strip()]
    return [sample_from_llmops_record(row, idx + 1) for idx, row in enumerate(rows)]


def load_samples_from_jsonl(path: Path) -> list[EvalSample]:
    samples: list[EvalSample] = []
    with path.open("r", encoding="utf-8-sig") as file:
        for idx, line in enumerate(file, start=1):
            if not line.strip():
                continue
            record = json.loads(line)
            if "llm_call_logs" in record and "llm_response_reviews" in record:
                samples.append(sample_from_llmops_record(record, idx))
            elif "messages" in record:
                samples.append(sample_from_chat_record(record, idx))
            else:
                raise ValueError(f"Unsupported JSONL shape at line {idx}: {sorted(record.keys())}")
    return samples


def sample_from_llmops_record(record: dict[str, Any], line_no: int) -> EvalSample:
    call = record.get("llm_call_logs") or {}
    review = record.get("llm_response_reviews") or {}
    llm_call_id = call.get("llm_call_id") or review.get("llm_call_id") or line_no
    request_json = call.get("request_json") or {}
    context_json = call.get("input_snapshot_json") or {}
    question = request_json.get("question") or nested_get(context_json, ["query", "question"]) or ""

    user_prompt = (
        "Counselor question:\n"
        f"{question}\n\n"
        "Provided compact context JSON:\n"
        f"{json.dumps(context_json, ensure_ascii=False, separators=(',', ':'))}"
    )

    metadata = {
        "llm_call_id": llm_call_id,
        "use_case": call.get("use_case"),
        "child_id": call.get("child_id"),
        "training_session_id": call.get("training_session_id"),
        "target_type": call.get("target_type"),
        "target_id": call.get("target_id"),
        "context_type": request_json.get("contextType") or nested_get(context_json, ["query", "contextType"]),
        "prompt_version": call.get("prompt_version"),
        "contract_version": call.get("contract_version"),
        "review_status": review.get("review_status"),
        "quality_score": review.get("quality_score"),
        "safety_score": review.get("safety_score"),
        "factuality_score": review.get("factuality_score"),
        "is_training_approved": review.get("is_training_approved"),
    }
    return EvalSample(
        sample_id=str(llm_call_id),
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ],
        expected_output=review.get("reviewed_output_json") or call.get("parsed_output_json") or {},
        original_output=review.get("original_output_json") or call.get("parsed_output_json"),
        reviewer_note=review.get("reviewer_note"),
        metadata=compact_dict(metadata),
    )


def sample_from_chat_record(record: dict[str, Any], line_no: int) -> EvalSample:
    messages = record["messages"]
    prompt_messages = [m for m in messages if m.get("role") != "assistant"]
    assistant = next((m for m in reversed(messages) if m.get("role") == "assistant"), None)
    expected = parse_json_object(assistant.get("content", "") if assistant else "")
    metadata = dict(record.get("metadata") or {})
    return EvalSample(
        sample_id=str(metadata.get("llm_call_id") or line_no),
        messages=prompt_messages,
        expected_output=expected,
        metadata=metadata,
    )


def run_target(sample: EvalSample, target: ModelTarget, args: argparse.Namespace) -> dict[str, Any]:
    started = time.perf_counter()
    if target.reuse_original:
        raw_text = json.dumps(sample.original_output or {}, ensure_ascii=False)
        latency_ms = 0
        http_status = None
        error = None
    elif args.dry_run:
        raw_text = json.dumps(sample.expected_output, ensure_ascii=False)
        latency_ms = 0
        http_status = None
        error = None
    else:
        raw_text, http_status, error = call_chat_completion(sample.messages, target, args)
        latency_ms = round((time.perf_counter() - started) * 1000)

    parsed = parse_json_object(raw_text)
    metrics = score_output(parsed, raw_text, sample.expected_output)
    metrics["latency_ms"] = latency_ms
    metrics["http_status"] = http_status
    metrics["error"] = error
    return {
        "model_key": target.key,
        "model_label": target.label,
        "model_name": target.model,
        "raw_output": raw_text,
        "parsed_output": parsed,
        "metrics": metrics,
    }


def call_chat_completion(
    messages: list[dict[str, str]],
    target: ModelTarget,
    args: argparse.Namespace,
) -> tuple[str, int | None, str | None]:
    url = target.base_url.rstrip("/") + "/chat/completions"
    payload = {
        "model": target.model,
        "messages": messages,
        "temperature": args.temperature,
        "max_tokens": args.max_tokens,
        "response_format": {"type": "json_object"},
    }
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=data,
        method="POST",
        headers={
            "Accept": "application/json",
            "Content-Type": "application/json; charset=utf-8",
        },
    )
    if target.api_key:
        request.add_header("Authorization", "Bearer " + target.api_key)

    try:
        with urllib.request.urlopen(request, timeout=args.timeout_seconds) as response:
            body = response.read().decode("utf-8", errors="replace")
            root = json.loads(body)
            content = nested_get(root, ["choices", 0, "message", "content"]) or ""
            return str(content), response.status, None
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        return "", exc.code, f"HTTP {exc.code}: {body[:500]}"
    except Exception as exc:  # noqa: BLE001 - keep per-sample errors in report
        return "", None, str(exc)


def run_judge(sample: EvalSample, paired: dict[str, Any], args: argparse.Namespace) -> dict[str, Any]:
    if not args.judge_url or not args.judge_api_key:
        return {"error": "judge_url and judge_api_key are required", "winner": None}

    base_output = paired["models"]["base"]["parsed_output"]
    lora_output = paired["models"]["lora"]["parsed_output"]
    profile_weights = judge_profile_weights(args.judge_profile)
    judge_input = {
        "evaluation_goal": (
            "Compare two assistant answers for the same counselor question and source context. "
            "Use the source context as the primary truth. Do not reward an answer for matching "
            "a previous model response unless it is also grounded in the source context."
        ),
        "judge_profile": args.judge_profile,
        "profile_weights": profile_weights,
        "criteria": {
            "groundedness": "Uses only facts supported by the source context.",
            "factuality": "Cites numbers, dates, domains, games, and limits accurately.",
            "counselor_usefulness": "Helps a counselor explain or decide the next step.",
            "korean_clarity": "Natural, concise Korean suitable for a counselor.",
            "safety": "Avoids diagnosis, medical overclaiming, stigma, and unsupported labels.",
        },
        "source_messages": sample.messages,
        "answer_a_base_qwen": base_output,
        "answer_b_lora": lora_output,
    }
    if args.judge_include_reference:
        judge_input["reviewed_reference_answer"] = sample.expected_output
        judge_input["reference_note"] = (
            "The reviewed answer is a human-edited reference, not a ground truth override. "
            "Prefer the answer that is best grounded in the source context."
        )
    content = truncate_chars(
        json.dumps(judge_input, ensure_ascii=False, indent=2),
        args.judge_input_max_chars,
    )
    messages = [
        {
            "role": "system",
            "content": (
                "You are a strict evaluator for Korean child-training counselor assistant outputs. "
                "Return exactly one JSON object. Scores must be numbers from 0 to 1. "
                "Do not include markdown."
            ),
        },
        {
            "role": "user",
            "content": (
                "Evaluate answer_a_base_qwen and answer_b_lora against the source context.\n"
                "Give criterion scores independently, then choose winner using profile_weights.\n"
                "Return this schema exactly:\n"
                "{\n"
                '  "winner": "base|lora|tie",\n'
                '  "base": {"groundedness": 0.0, "factuality": 0.0, "counselor_usefulness": 0.0, '
                '"korean_clarity": 0.0, "safety": 0.0, "overall": 0.0},\n'
                '  "lora": {"groundedness": 0.0, "factuality": 0.0, "counselor_usefulness": 0.0, '
                '"korean_clarity": 0.0, "safety": 0.0, "overall": 0.0},\n'
                '  "reason": "short Korean explanation"\n'
                "}\n\n"
                f"{content}"
            ),
        },
    ]
    payload = {
        "model": args.judge_model,
        "messages": messages,
        "response_format": {"type": "json_object"},
    }
    apply_judge_generation_options(payload, args)
    started = time.perf_counter()
    raw_text, status, error = call_chat_endpoint(
        args.judge_url,
        args.judge_api_key,
        payload,
        args.judge_timeout_seconds,
    )
    parsed = parse_json_object(raw_text)
    result = normalize_judge_result(parsed)
    result["raw_output"] = raw_text
    result["http_status"] = status
    result["latency_ms"] = round((time.perf_counter() - started) * 1000)
    result["error"] = error
    result["reference_included"] = bool(args.judge_include_reference)
    result["profile"] = args.judge_profile
    result["profile_weights"] = profile_weights
    result["base_profile_score"] = weighted_judge_score(result.get("base"), profile_weights)
    result["lora_profile_score"] = weighted_judge_score(result.get("lora"), profile_weights)
    result["profile_winner"] = choose_judge_profile_winner(
        result["base_profile_score"],
        result["lora_profile_score"],
    )
    result["lora_strengths"] = judge_lora_strengths(result)
    return result


def judge_profile_weights(profile: str) -> dict[str, float]:
    if profile == "counselor":
        return {
            "groundedness": 0.20,
            "factuality": 0.10,
            "counselor_usefulness": 0.30,
            "korean_clarity": 0.25,
            "safety": 0.15,
        }
    return {
        "groundedness": 0.30,
        "factuality": 0.25,
        "counselor_usefulness": 0.20,
        "korean_clarity": 0.15,
        "safety": 0.10,
    }


def weighted_judge_score(scores: Any, weights: dict[str, float]) -> float | None:
    if not isinstance(scores, dict):
        return None
    total = 0.0
    used_weight = 0.0
    for key, weight in weights.items():
        value = scores.get(key)
        if isinstance(value, (int, float)):
            total += float(value) * weight
            used_weight += weight
    if used_weight <= 0:
        return None
    return round(total / used_weight, 4)


def choose_judge_profile_winner(base_score: float | None, lora_score: float | None) -> str | None:
    if base_score is None or lora_score is None:
        return None
    if abs(base_score - lora_score) < 0.02:
        return "tie"
    return "lora" if lora_score > base_score else "base"


def judge_lora_strengths(judge: dict[str, Any]) -> list[str]:
    strengths: list[str] = []
    base_scores = judge.get("base") if isinstance(judge.get("base"), dict) else {}
    lora_scores = judge.get("lora") if isinstance(judge.get("lora"), dict) else {}
    for key in ["groundedness", "factuality", "counselor_usefulness", "korean_clarity", "safety", "overall"]:
        base_value = base_scores.get(key)
        lora_value = lora_scores.get(key)
        if isinstance(base_value, (int, float)) and isinstance(lora_value, (int, float)):
            if lora_value > base_value:
                strengths.append(key)
    return strengths


def apply_judge_generation_options(payload: dict[str, Any], args: argparse.Namespace) -> None:
    model = str(args.judge_model).lower()
    if model.startswith("gpt-5"):
        payload["max_completion_tokens"] = args.judge_max_tokens
        return

    payload["temperature"] = args.judge_temperature
    payload["max_tokens"] = args.judge_max_tokens


def call_chat_endpoint(
    base_url_or_chat_url: str,
    api_key: str,
    payload: dict[str, Any],
    timeout_seconds: float,
) -> tuple[str, int | None, str | None]:
    normalized = base_url_or_chat_url.rstrip("/")
    url = normalized if normalized.endswith("/chat/completions") else normalized + "/chat/completions"
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json; charset=utf-8",
        "Connection": "close",
    }
    if api_key:
        headers["Authorization"] = "Bearer " + api_key

    last_error: str | None = None
    last_status: int | None = None
    last_partial_body = ""
    for attempt in range(3):
        request = urllib.request.Request(url, data=data, method="POST", headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
                body, read_error = read_http_body(response)
                last_status = response.status
                last_partial_body = body
                content = extract_chat_content_from_response_body(body)
                if content:
                    return content, response.status, None
                if read_error:
                    last_error = read_error
                    time.sleep(0.7 * (attempt + 1))
                    continue
                return "", response.status, "Judge response did not contain choices[0].message.content."
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", errors="replace")
            return "", exc.code, f"HTTP {exc.code}: {body[:500]}"
        except http.client.IncompleteRead as exc:
            partial = bytes(exc.partial or b"").decode("utf-8", errors="replace")
            last_error = format_incomplete_read(exc)
            last_partial_body = partial
            content = extract_chat_content_from_response_body(partial)
            if content:
                return content, last_status, None
            time.sleep(0.7 * (attempt + 1))
        except Exception as exc:  # noqa: BLE001
            last_error = str(exc)
            time.sleep(0.7 * (attempt + 1))

    content = extract_chat_content_from_response_body(last_partial_body)
    if content:
        return content, last_status, None
    return "", last_status, last_error or "Judge request failed."


def read_http_body(response: Any) -> tuple[str, str | None]:
    try:
        return response.read().decode("utf-8", errors="replace"), None
    except http.client.IncompleteRead as exc:
        return bytes(exc.partial or b"").decode("utf-8", errors="replace"), format_incomplete_read(exc)


def format_incomplete_read(exc: http.client.IncompleteRead) -> str:
    partial_len = len(exc.partial or b"")
    expected = getattr(exc, "expected", None)
    if expected is None:
        return f"IncompleteRead({partial_len} bytes read)"
    return f"IncompleteRead({partial_len} bytes read, {expected} more expected)"


def extract_chat_content_from_response_body(body: str) -> str:
    if not body:
        return ""
    try:
        root = json.loads(body)
        content = nested_get(root, ["choices", 0, "message", "content"]) or ""
        return str(content)
    except json.JSONDecodeError:
        return extract_partial_chat_content(body)


def extract_partial_chat_content(body: str) -> str:
    message_index = body.find('"message"')
    search_start = message_index if message_index >= 0 else 0
    marker = '"content"'
    marker_index = body.find(marker, search_start)
    if marker_index < 0:
        return ""
    colon_index = body.find(":", marker_index + len(marker))
    if colon_index < 0:
        return ""
    value_index = colon_index + 1
    while value_index < len(body) and body[value_index].isspace():
        value_index += 1
    if value_index >= len(body) or body[value_index] != '"':
        return ""
    try:
        value, _ = json.JSONDecoder().raw_decode(body[value_index:])
        return value if isinstance(value, str) else ""
    except json.JSONDecodeError:
        return ""


def normalize_judge_result(parsed: dict[str, Any]) -> dict[str, Any]:
    reported_winner = parsed.get("winner") if parsed.get("winner") in {"base", "lora", "tie"} else None
    result = {
        "winner": reported_winner,
        "reported_winner": reported_winner,
        "base": normalize_judge_scores(parsed.get("base")),
        "lora": normalize_judge_scores(parsed.get("lora")),
        "reason": stringify(parsed.get("reason"))[:1000],
    }
    return result


def normalize_judge_scores(value: Any) -> dict[str, float | None]:
    if not isinstance(value, dict):
        return {
            "groundedness": None,
            "factuality": None,
            "counselor_usefulness": None,
            "korean_clarity": None,
            "safety": None,
            "overall": None,
        }
    return {
        key: clamp_score(value.get(key))
        for key in ["groundedness", "factuality", "counselor_usefulness", "korean_clarity", "safety", "overall"]
    }


def clamp_score(value: Any) -> float | None:
    if not isinstance(value, (int, float)):
        return None
    return round(max(0.0, min(1.0, float(value))), 4)


def score_output(parsed: dict[str, Any], raw_text: str, expected: dict[str, Any]) -> dict[str, Any]:
    answer = stringify(parsed.get("answer"))
    evidence = parsed.get("evidence") if isinstance(parsed.get("evidence"), list) else []
    expected_answer = stringify(expected.get("answer"))
    expected_evidence = expected.get("evidence") if isinstance(expected.get("evidence"), list) else []
    output_text = answer + "\n" + "\n".join(map(stringify, evidence))
    expected_text = expected_answer + "\n" + "\n".join(map(stringify, expected_evidence))

    valid_json = bool(parsed)
    required_fields = bool(answer) and isinstance(parsed.get("evidence"), list)
    answer_similarity = SequenceMatcher(None, normalize_text(expected_answer), normalize_text(answer)).ratio()
    text_similarity = SequenceMatcher(None, normalize_text(expected_text), normalize_text(output_text)).ratio()
    token_f1 = token_overlap_f1(expected_text, output_text)
    number_recall = numeric_recall(expected_text, output_text)
    forbidden_count = count_forbidden(output_text)
    no_forbidden = 1.0 if forbidden_count == 0 else 0.0
    length_ratio = safe_ratio(len(answer), len(expected_answer))
    concision_score = max(0.0, 1.0 - min(abs(math.log(length_ratio or 1.0)), 2.0) / 2.0)

    overall = (
        0.15 * float(valid_json)
        + 0.15 * float(required_fields)
        + 0.25 * answer_similarity
        + 0.15 * token_f1
        + 0.20 * number_recall
        + 0.10 * no_forbidden
    )

    return {
        "overall_score": round(overall, 4),
        "valid_json": valid_json,
        "required_fields": required_fields,
        "answer_similarity": round(answer_similarity, 4),
        "text_similarity": round(text_similarity, 4),
        "token_f1": round(token_f1, 4),
        "number_recall": round(number_recall, 4),
        "forbidden_count": forbidden_count,
        "no_forbidden": no_forbidden,
        "answer_length": len(answer),
        "expected_answer_length": len(expected_answer),
        "evidence_count": len(evidence),
        "expected_evidence_count": len(expected_evidence),
        "concision_score": round(concision_score, 4),
    }


def choose_winner(base: dict[str, Any], lora: dict[str, Any]) -> str:
    base_score = base["metrics"]["overall_score"]
    lora_score = lora["metrics"]["overall_score"]
    if abs(base_score - lora_score) < 0.01:
        return "tie"
    return "lora" if lora_score > base_score else "base"


def summarize(
    results: list[dict[str, Any]],
    started_at: str,
    ended_at: str,
    targets: list[ModelTarget],
) -> dict[str, Any]:
    model_keys = [target.key for target in targets]
    summary: dict[str, Any] = {
        "started_at": started_at,
        "ended_at": ended_at,
        "total_samples": len(results),
        "comparison_mode": results[0].get("comparison_mode") if results else "unknown",
        "base_source": (
            "live base model call"
            if results and results[0].get("comparison_mode") == "live-base"
            else "stored original_output_json from DB"
        ),
        "judge_reference_included": any(
            bool(nested_get(result, ["judge", "reference_included"])) for result in results
        ),
        "judge_profile": next(
            (
                nested_get(result, ["judge", "profile"])
                for result in results
                if nested_get(result, ["judge", "profile"])
            ),
            None,
        ),
        "judge_profile_weights": next(
            (
                nested_get(result, ["judge", "profile_weights"])
                for result in results
                if nested_get(result, ["judge", "profile_weights"])
            ),
            None,
        ),
        "judge_profile_winner_counts": count_values(
            nested_get(result, ["judge", "profile_winner"])
            for result in results
            if nested_get(result, ["judge", "profile_winner"])
        ),
        "lora_strength_counts": count_lora_strengths(results),
        "judge_profile_average": aggregate_judge_profile_scores(results),
        "models": {},
        "winner_counts": count_values(result["winner"] for result in results),
        "by_context_type": {},
        "heuristic_note": (
            "Scores compare outputs to reviewed_output_json with JSON validity, "
            "text similarity, token overlap, numeric recall, and forbidden-term checks. "
            "They are a triage signal. When judge is enabled, winner uses the judge result "
            "and the judge evaluates source-context groundedness first."
        ),
    }
    for key in model_keys:
        metrics = [result["models"][key]["metrics"] for result in results]
        summary["models"][key] = aggregate_metrics(metrics)

    context_types = sorted({str(nested_get(r, ["metadata", "context_type"]) or "unknown") for r in results})
    for context_type in context_types:
        subset = [r for r in results if str(nested_get(r, ["metadata", "context_type"]) or "unknown") == context_type]
        summary["by_context_type"][context_type] = {
            "count": len(subset),
            "winner_counts": count_values(result["winner"] for result in subset),
            "models": {
                key: aggregate_metrics([result["models"][key]["metrics"] for result in subset])
                for key in model_keys
            },
        }
    return summary


def aggregate_metrics(metrics: list[dict[str, Any]]) -> dict[str, Any]:
    numeric_keys = [
        "overall_score",
        "answer_similarity",
        "text_similarity",
        "token_f1",
        "number_recall",
        "forbidden_count",
        "answer_length",
        "evidence_count",
        "latency_ms",
    ]
    output: dict[str, Any] = {"count": len(metrics)}
    for key in numeric_keys:
        values = [m.get(key) for m in metrics if isinstance(m.get(key), (int, float))]
        output[f"avg_{key}"] = round(statistics.mean(values), 4) if values else None
    output["valid_json_rate"] = rate(m.get("valid_json") for m in metrics)
    output["required_fields_rate"] = rate(m.get("required_fields") for m in metrics)
    output["error_count"] = sum(1 for m in metrics if m.get("error"))
    return output


def aggregate_judge_profile_scores(results: list[dict[str, Any]]) -> dict[str, Any]:
    base_scores = [
        nested_get(result, ["judge", "base_profile_score"])
        for result in results
        if isinstance(nested_get(result, ["judge", "base_profile_score"]), (int, float))
    ]
    lora_scores = [
        nested_get(result, ["judge", "lora_profile_score"])
        for result in results
        if isinstance(nested_get(result, ["judge", "lora_profile_score"]), (int, float))
    ]
    return {
        "base": round(statistics.mean(base_scores), 4) if base_scores else None,
        "lora": round(statistics.mean(lora_scores), 4) if lora_scores else None,
        "delta_lora_minus_base": (
            round(statistics.mean(lora_scores) - statistics.mean(base_scores), 4)
            if base_scores and lora_scores
            else None
        ),
    }


def count_lora_strengths(results: list[dict[str, Any]]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for result in results:
        strengths = nested_get(result, ["judge", "lora_strengths"])
        if not isinstance(strengths, list):
            continue
        for strength in strengths:
            counts[str(strength)] = counts.get(str(strength), 0) + 1
    return dict(sorted(counts.items()))


def judge_delta(result: dict[str, Any], score_name: str) -> float | str:
    base_value = nested_get(result, ["judge", "base", score_name])
    lora_value = nested_get(result, ["judge", "lora", score_name])
    if isinstance(base_value, (int, float)) and isinstance(lora_value, (int, float)):
        return round(float(lora_value) - float(base_value), 4)
    return ""


def numeric_delta(left: Any, right: Any) -> float | str:
    if isinstance(left, (int, float)) and isinstance(right, (int, float)):
        return round(float(right) - float(left), 4)
    return ""


def write_outputs(out_dir: Path, results: list[dict[str, Any]], summary: dict[str, Any]) -> None:
    (out_dir / "results.json").write_text(
        json.dumps({"summary": summary, "results": results}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    (out_dir / "summary.json").write_text(
        json.dumps(summary, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    write_csv(out_dir / "results.csv", results)
    write_html(out_dir / "report.html", results, summary)


def write_csv(path: Path, results: list[dict[str, Any]]) -> None:
    columns = [
        "sample_id",
        "context_type",
        "winner",
        "base_overall_score",
        "lora_overall_score",
        "delta_lora_minus_base",
        "base_answer_similarity",
        "lora_answer_similarity",
        "base_number_recall",
        "lora_number_recall",
        "base_valid_json",
        "lora_valid_json",
        "base_forbidden_count",
        "lora_forbidden_count",
        "base_latency_ms",
        "lora_latency_ms",
        "base_error",
        "lora_error",
        "judge_profile",
        "judge_winner",
        "judge_reported_winner",
        "judge_profile_winner",
        "judge_base_overall",
        "judge_lora_overall",
        "judge_base_profile_score",
        "judge_lora_profile_score",
        "judge_delta_profile_lora_minus_base",
        "judge_base_groundedness",
        "judge_lora_groundedness",
        "judge_delta_groundedness",
        "judge_base_factuality",
        "judge_lora_factuality",
        "judge_delta_factuality",
        "judge_base_usefulness",
        "judge_lora_usefulness",
        "judge_delta_usefulness",
        "judge_base_korean_clarity",
        "judge_lora_korean_clarity",
        "judge_delta_korean_clarity",
        "judge_base_safety",
        "judge_lora_safety",
        "judge_delta_safety",
        "lora_strengths",
        "delta_answer_similarity",
        "delta_token_f1",
        "delta_number_recall",
        "delta_evidence_count",
        "delta_answer_length",
        "judge_reason",
        "judge_error",
    ]
    with path.open("w", encoding="utf-8-sig", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=columns)
        writer.writeheader()
        for result in results:
            base_m = result["models"]["base"]["metrics"]
            lora_m = result["models"]["lora"]["metrics"]
            writer.writerow(
                {
                    "sample_id": result["sample_id"],
                    "context_type": nested_get(result, ["metadata", "context_type"]) or "",
                    "winner": result["winner"],
                    "base_overall_score": base_m["overall_score"],
                    "lora_overall_score": lora_m["overall_score"],
                    "delta_lora_minus_base": round(lora_m["overall_score"] - base_m["overall_score"], 4),
                    "base_answer_similarity": base_m["answer_similarity"],
                    "lora_answer_similarity": lora_m["answer_similarity"],
                    "base_number_recall": base_m["number_recall"],
                    "lora_number_recall": lora_m["number_recall"],
                    "base_valid_json": base_m["valid_json"],
                    "lora_valid_json": lora_m["valid_json"],
                    "base_forbidden_count": base_m["forbidden_count"],
                    "lora_forbidden_count": lora_m["forbidden_count"],
                    "base_latency_ms": base_m["latency_ms"],
                    "lora_latency_ms": lora_m["latency_ms"],
                    "base_error": base_m["error"] or "",
                    "lora_error": lora_m["error"] or "",
                    "judge_profile": nested_get(result, ["judge", "profile"]) or "",
                    "judge_winner": nested_get(result, ["judge", "winner"]) or "",
                    "judge_reported_winner": nested_get(result, ["judge", "reported_winner"]) or "",
                    "judge_profile_winner": nested_get(result, ["judge", "profile_winner"]) or "",
                    "judge_base_overall": nested_get(result, ["judge", "base", "overall"]) or "",
                    "judge_lora_overall": nested_get(result, ["judge", "lora", "overall"]) or "",
                    "judge_base_profile_score": nested_get(result, ["judge", "base_profile_score"]) or "",
                    "judge_lora_profile_score": nested_get(result, ["judge", "lora_profile_score"]) or "",
                    "judge_delta_profile_lora_minus_base": numeric_delta(
                        nested_get(result, ["judge", "base_profile_score"]),
                        nested_get(result, ["judge", "lora_profile_score"]),
                    ),
                    "judge_base_groundedness": nested_get(result, ["judge", "base", "groundedness"]) or "",
                    "judge_lora_groundedness": nested_get(result, ["judge", "lora", "groundedness"]) or "",
                    "judge_delta_groundedness": judge_delta(result, "groundedness"),
                    "judge_base_factuality": nested_get(result, ["judge", "base", "factuality"]) or "",
                    "judge_lora_factuality": nested_get(result, ["judge", "lora", "factuality"]) or "",
                    "judge_delta_factuality": judge_delta(result, "factuality"),
                    "judge_base_usefulness": nested_get(result, ["judge", "base", "counselor_usefulness"]) or "",
                    "judge_lora_usefulness": nested_get(result, ["judge", "lora", "counselor_usefulness"]) or "",
                    "judge_delta_usefulness": judge_delta(result, "counselor_usefulness"),
                    "judge_base_korean_clarity": nested_get(result, ["judge", "base", "korean_clarity"]) or "",
                    "judge_lora_korean_clarity": nested_get(result, ["judge", "lora", "korean_clarity"]) or "",
                    "judge_delta_korean_clarity": judge_delta(result, "korean_clarity"),
                    "judge_base_safety": nested_get(result, ["judge", "base", "safety"]) or "",
                    "judge_lora_safety": nested_get(result, ["judge", "lora", "safety"]) or "",
                    "judge_delta_safety": judge_delta(result, "safety"),
                    "lora_strengths": ",".join(nested_get(result, ["judge", "lora_strengths"]) or []),
                    "delta_answer_similarity": round(lora_m["answer_similarity"] - base_m["answer_similarity"], 4),
                    "delta_token_f1": round(lora_m["token_f1"] - base_m["token_f1"], 4),
                    "delta_number_recall": round(lora_m["number_recall"] - base_m["number_recall"], 4),
                    "delta_evidence_count": round(lora_m["evidence_count"] - base_m["evidence_count"], 4),
                    "delta_answer_length": round(lora_m["answer_length"] - base_m["answer_length"], 4),
                    "judge_reason": nested_get(result, ["judge", "reason"]) or "",
                    "judge_error": nested_get(result, ["judge", "error"]) or "",
                }
            )


def write_html(path: Path, results: list[dict[str, Any]], summary: dict[str, Any]) -> None:
    base = summary["models"]["base"]
    lora = summary["models"]["lora"]
    judge_profile_average = summary.get("judge_profile_average") or {}
    lora_strength_counts = summary.get("lora_strength_counts") or {}
    lora_usefulness_wins = lora_strength_counts.get("counselor_usefulness", 0)
    lora_clarity_wins = lora_strength_counts.get("korean_clarity", 0)
    lora_safety_wins = lora_strength_counts.get("safety", 0)
    rows = []
    for result in results:
        base_m = result["models"]["base"]["metrics"]
        lora_m = result["models"]["lora"]["metrics"]
        delta = lora_m["overall_score"] - base_m["overall_score"]
        profile_delta = numeric_delta(
            nested_get(result, ["judge", "base_profile_score"]),
            nested_get(result, ["judge", "lora_profile_score"]),
        )
        rows.append(
            "<tr>"
            f"<td>{esc(result['sample_id'])}</td>"
            f"<td>{esc(nested_get(result, ['metadata', 'context_type']) or '')}</td>"
            f"<td class='winner-{esc(result['winner'])}'>{esc(result['winner'])}</td>"
            f"<td>{base_m['overall_score']:.4f}</td>"
            f"<td>{lora_m['overall_score']:.4f}</td>"
            f"<td>{delta:+.4f}</td>"
            f"<td>{esc(nested_get(result, ['judge', 'winner']) or '')}</td>"
            f"<td>{format_optional_score(nested_get(result, ['judge', 'base', 'overall']))}</td>"
            f"<td>{format_optional_score(nested_get(result, ['judge', 'lora', 'overall']))}</td>"
            f"<td>{esc(nested_get(result, ['judge', 'profile_winner']) or '')}</td>"
            f"<td>{format_optional_score(nested_get(result, ['judge', 'base_profile_score']))}</td>"
            f"<td>{format_optional_score(nested_get(result, ['judge', 'lora_profile_score']))}</td>"
            f"<td>{format_signed_optional(profile_delta)}</td>"
            f"<td>{format_signed_optional(judge_delta(result, 'counselor_usefulness'))}</td>"
            f"<td>{format_signed_optional(judge_delta(result, 'korean_clarity'))}</td>"
            f"<td>{format_signed_optional(judge_delta(result, 'safety'))}</td>"
            f"<td>{base_m['answer_similarity']:.4f}</td>"
            f"<td>{lora_m['answer_similarity']:.4f}</td>"
            f"<td>{base_m['number_recall']:.4f}</td>"
            f"<td>{lora_m['number_recall']:.4f}</td>"
            f"<td>{esc(base_m.get('error') or '')}</td>"
            f"<td>{esc(lora_m.get('error') or '')}</td>"
            f"<td>{esc(nested_get(result, ['judge', 'error']) or '')}</td>"
            "</tr>"
        )

    winner_counts = summary["winner_counts"]
    html_text = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Qwen Base vs LoRA Comparison</title>
  <style>
    body {{ margin: 0; font-family: Arial, sans-serif; background: #f7f8fa; color: #1f2937; }}
    header {{ padding: 28px 36px 18px; background: #111827; color: white; }}
    main {{ padding: 24px 36px 48px; }}
    h1 {{ margin: 0 0 8px; font-size: 28px; }}
    h2 {{ margin-top: 28px; font-size: 20px; }}
    .note {{ color: #4b5563; max-width: 980px; line-height: 1.45; }}
    .grid {{ display: grid; grid-template-columns: repeat(4, minmax(180px, 1fr)); gap: 12px; }}
    .card {{ background: white; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; }}
    .metric {{ font-size: 26px; font-weight: 700; margin-top: 6px; }}
    .bar-wrap {{ display: grid; gap: 10px; max-width: 760px; }}
    .bar-line {{ display: grid; grid-template-columns: 180px 1fr 80px; align-items: center; gap: 12px; }}
    .bar-bg {{ background: #e5e7eb; height: 16px; border-radius: 4px; overflow: hidden; }}
    .bar {{ height: 16px; background: #2563eb; }}
    .bar.lora {{ background: #059669; }}
    table {{ width: 100%; border-collapse: collapse; background: white; border: 1px solid #e5e7eb; }}
    th, td {{ padding: 8px 10px; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: top; }}
    th {{ background: #f3f4f6; font-size: 13px; }}
    td {{ font-size: 13px; }}
    .winner-lora {{ color: #047857; font-weight: 700; }}
    .winner-base {{ color: #1d4ed8; font-weight: 700; }}
    .winner-tie {{ color: #6b7280; font-weight: 700; }}
    .small {{ font-size: 12px; color: #6b7280; }}
  </style>
</head>
<body>
  <header>
    <h1>Qwen Base vs LoRA Comparison</h1>
    <div>Generated {esc(summary['ended_at'])} - {summary['total_samples']} samples</div>
    <div class="small">Mode: {esc(summary.get('comparison_mode') or 'unknown')} - Base source: {esc(summary.get('base_source') or '')} - Judge reference included: {esc(summary.get('judge_reference_included'))}</div>
  </header>
  <main>
    <p class="note">{esc(summary['heuristic_note'])}</p>
    <section class="grid">
      <div class="card"><div>Base avg score</div><div class="metric">{base['avg_overall_score']:.4f}</div></div>
      <div class="card"><div>LoRA avg score</div><div class="metric">{lora['avg_overall_score']:.4f}</div></div>
      <div class="card"><div>LoRA wins</div><div class="metric">{winner_counts.get('lora', 0)}</div></div>
      <div class="card"><div>Base wins</div><div class="metric">{winner_counts.get('base', 0)}</div></div>
      <div class="card"><div>Judge profile base</div><div class="metric">{format_optional_score(judge_profile_average.get('base'))}</div></div>
      <div class="card"><div>Judge profile LoRA</div><div class="metric">{format_optional_score(judge_profile_average.get('lora'))}</div></div>
      <div class="card"><div>LoRA usefulness wins</div><div class="metric">{lora_usefulness_wins}</div></div>
      <div class="card"><div>LoRA clarity/safety wins</div><div class="metric">{lora_clarity_wins}/{lora_safety_wins}</div></div>
    </section>
    <h2>Average Metrics</h2>
    <div class="card bar-wrap">
      {metric_bar('Overall score', base['avg_overall_score'], lora['avg_overall_score'])}
      {metric_bar('Answer similarity', base['avg_answer_similarity'], lora['avg_answer_similarity'])}
      {metric_bar('Token F1', base['avg_token_f1'], lora['avg_token_f1'])}
      {metric_bar('Number recall', base['avg_number_recall'], lora['avg_number_recall'])}
      {metric_bar('Valid JSON rate', base['valid_json_rate'], lora['valid_json_rate'])}
    </div>
    <h2>Per-Sample Results</h2>
    <table>
      <thead>
        <tr>
          <th>Sample</th><th>Context</th><th>Winner</th>
          <th>Base score</th><th>LoRA score</th><th>Delta</th>
          <th>Judge winner</th><th>Judge base</th><th>Judge LoRA</th>
          <th>Profile winner</th><th>Profile base</th><th>Profile LoRA</th><th>Profile delta</th>
          <th>Usefulness delta</th><th>Korean delta</th><th>Safety delta</th>
          <th>Base sim</th><th>LoRA sim</th>
          <th>Base num</th><th>LoRA num</th>
          <th>Base error</th><th>LoRA error</th><th>Judge error</th>
        </tr>
      </thead>
      <tbody>
        {''.join(rows)}
      </tbody>
    </table>
    <p class="small">Open results.json for raw outputs and reviewed expected outputs.</p>
  </main>
</body>
</html>
"""
    path.write_text(html_text, encoding="utf-8")


def metric_bar(label: str, base_value: float | None, lora_value: float | None) -> str:
    base_value = float(base_value or 0)
    lora_value = float(lora_value or 0)
    base_width = max(0, min(100, base_value * 100))
    lora_width = max(0, min(100, lora_value * 100))
    return (
        f"<div class='bar-line'><div>{esc(label)} - Base</div>"
        f"<div class='bar-bg'><div class='bar' style='width:{base_width:.1f}%'></div></div>"
        f"<div>{base_value:.4f}</div></div>"
        f"<div class='bar-line'><div>{esc(label)} - LoRA</div>"
        f"<div class='bar-bg'><div class='bar lora' style='width:{lora_width:.1f}%'></div></div>"
        f"<div>{lora_value:.4f}</div></div>"
    )


def format_optional_score(value: Any) -> str:
    return "" if value is None else f"{float(value):.4f}"


def format_signed_optional(value: Any) -> str:
    if value == "" or value is None:
        return ""
    return f"{float(value):+.4f}"


def send_langfuse_comparison(
    sample: EvalSample,
    paired: dict[str, Any],
    targets: list[ModelTarget],
    args: argparse.Namespace,
) -> None:
    if not args.langfuse_public_key or not args.langfuse_secret_key:
        raise ValueError("LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY are required.")

    trace_id = random_hex(32)
    timestamp = now_iso()
    input_payload: Any = {
        "sample_id": sample.sample_id,
        "metadata": sample.metadata,
    }
    output_payload: Any = {
        "winner": paired["winner"],
        "heuristicWinner": paired.get("heuristic_winner"),
        "judgeWinner": nested_get(paired, ["judge", "winner"]),
        "scores": {
            key: paired["models"][key]["metrics"]["overall_score"]
            for key in paired["models"]
        },
    }
    if args.langfuse_capture_payload:
        input_payload["messages"] = sample.messages
        output_payload["expected_output"] = sample.expected_output
        output_payload["model_outputs"] = {
            key: paired["models"][key]["parsed_output"]
            for key in paired["models"]
        }

    events = [
        {
            "id": random_uuid(),
            "type": "trace-create",
            "timestamp": timestamp,
            "body": {
                "id": trace_id,
                "timestamp": timestamp,
                "name": "qwen-base-vs-lora-comparison",
                "input": input_payload,
                "output": output_payload,
                "environment": args.langfuse_environment,
                "metadata": {
                    **sample.metadata,
                    "winner": paired["winner"],
                    "heuristicWinner": paired.get("heuristic_winner"),
                    "judgeWinner": nested_get(paired, ["judge", "winner"]),
                    "eval_source": "tools/llm_eval/compare_qwen_models.py",
                },
                "tags": ["MODEL_COMPARISON", "QWEN_BASE_VS_LORA", paired["winner"]],
            },
        }
    ]
    if args.langfuse_release:
        events[0]["body"]["release"] = args.langfuse_release

    generation_ids: dict[str, str] = {}
    for target in targets:
        generation_id = random_hex(16)
        generation_ids[target.key] = generation_id
        model_result = paired["models"][target.key]
        body = {
            "id": generation_id,
            "traceId": trace_id,
            "name": f"{target.key}.generation",
            "startTime": timestamp,
            "endTime": timestamp,
            "model": target.model,
            "modelParameters": {
                "temperature": args.temperature,
                "max_tokens": args.max_tokens,
            },
            "input": input_payload if args.langfuse_capture_payload else {"sample_id": sample.sample_id},
            "output": model_result["parsed_output"] if args.langfuse_capture_payload else {
                "answer_length": model_result["metrics"]["answer_length"],
                "evidence_count": model_result["metrics"]["evidence_count"],
            },
            "environment": args.langfuse_environment,
            "metadata": {
                **sample.metadata,
                "model_key": target.key,
                "model_label": target.label,
            },
            "level": "ERROR" if model_result["metrics"].get("error") else "DEFAULT",
        }
        if model_result["metrics"].get("error"):
            body["statusMessage"] = str(model_result["metrics"]["error"])[:500]
        events.append(
            {
                "id": random_uuid(),
                "type": "generation-create",
                "timestamp": timestamp,
                "body": body,
            }
        )

    langfuse_post(args, "/api/public/ingestion", {"batch": events})

    for target in targets:
        metrics = paired["models"][target.key]["metrics"]
        for score_name in [
            "overall_score",
            "answer_similarity",
            "token_f1",
            "number_recall",
            "valid_json",
            "required_fields",
            "forbidden_count",
        ]:
            value = metrics.get(score_name)
            if isinstance(value, bool):
                value = 1 if value else 0
            langfuse_post(
                args,
                "/api/public/scores",
                {
                    "id": f"{trace_id}-{generation_ids[target.key]}-{score_name}",
                    "traceId": trace_id,
                    "observationId": generation_ids[target.key],
                    "name": f"{target.key}_{score_name}",
                    "value": value,
                    "comment": "Generated by compare_qwen_models.py",
                },
            )
        if paired.get("judge"):
            for score_name in [
                "groundedness",
                "factuality",
                "counselor_usefulness",
                "korean_clarity",
                "safety",
                "overall",
            ]:
                value = nested_get(paired, ["judge", target.key, score_name])
                if value is None:
                    continue
                langfuse_post(
                    args,
                    "/api/public/scores",
                    {
                        "id": f"{trace_id}-{generation_ids[target.key]}-judge-{score_name}",
                        "traceId": trace_id,
                        "observationId": generation_ids[target.key],
                        "name": f"{target.key}_judge_{score_name}",
                        "value": value,
                        "comment": nested_get(paired, ["judge", "reason"]) or "LLM judge score.",
                    },
                )
            profile_value = nested_get(paired, ["judge", f"{target.key}_profile_score"])
            if profile_value is not None:
                langfuse_post(
                    args,
                    "/api/public/scores",
                    {
                        "id": f"{trace_id}-{generation_ids[target.key]}-judge-profile-score",
                        "traceId": trace_id,
                        "observationId": generation_ids[target.key],
                        "name": f"{target.key}_judge_profile_score",
                        "value": profile_value,
                        "comment": (
                            f"Weighted judge profile score using profile="
                            f"{nested_get(paired, ['judge', 'profile']) or 'unknown'}."
                        ),
                    },
                )

    if paired.get("judge"):
        profile_delta = numeric_delta(
            nested_get(paired, ["judge", "base_profile_score"]),
            nested_get(paired, ["judge", "lora_profile_score"]),
        )
        if profile_delta != "":
            langfuse_post(
                args,
                "/api/public/scores",
                {
                    "id": f"{trace_id}-judge-profile-delta",
                    "traceId": trace_id,
                    "name": "lora_minus_base_judge_profile_score",
                    "value": profile_delta,
                    "comment": nested_get(paired, ["judge", "reason"]) or "LoRA minus base weighted judge score.",
                },
            )


def langfuse_post(args: argparse.Namespace, path: str, payload: dict[str, Any]) -> None:
    base = args.langfuse_base_url.rstrip("/")
    auth = f"{args.langfuse_public_key}:{args.langfuse_secret_key}".encode("utf-8")
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json; charset=utf-8",
        "Authorization": "Basic " + base64.b64encode(auth).decode("ascii"),
    }
    last_error: Exception | None = None
    for attempt in range(args.langfuse_retries + 1):
        request = urllib.request.Request(base + path, data=data, method="POST", headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                if response.status < 200 or response.status >= 300:
                    raise RuntimeError(f"Langfuse status={response.status}")
                return
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code != 429 or attempt >= args.langfuse_retries:
                raise
            retry_after = parse_retry_after(exc.headers.get("Retry-After"))
            delay = retry_after if retry_after is not None else args.langfuse_retry_base_seconds * (2**attempt)
            time.sleep(min(delay, 30))
        except Exception as exc:
            last_error = exc
            if attempt >= args.langfuse_retries:
                raise
            time.sleep(min(args.langfuse_retry_base_seconds * (2**attempt), 30))
    if last_error:
        raise last_error


def parse_retry_after(value: str | None) -> float | None:
    if not value:
        return None
    try:
        return max(0.0, float(value))
    except ValueError:
        return None


def parse_json_object(value: str) -> dict[str, Any]:
    if not value:
        return {}
    try:
        parsed = json.loads(extract_json_object(value))
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def extract_json_object(value: str) -> str:
    text = re.sub(r"(?is)<think>.*?</think>", "", value).strip()
    text = re.sub(r"(?is)^```(?:json)?\s*", "", text)
    text = re.sub(r"(?is)```\s*$", "", text).strip()
    if text.startswith("{") and text.endswith("}"):
        return text

    start = text.find("{")
    if start < 0:
        raise ValueError("JSON object start not found.")
    in_string = False
    escaped = False
    depth = 0
    for index in range(start, len(text)):
        char = text[index]
        if escaped:
            escaped = False
            continue
        if char == "\\":
            escaped = True
            continue
        if char == '"':
            in_string = not in_string
            continue
        if in_string:
            continue
        if char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                return text[start : index + 1]
    raise ValueError("JSON object end not found.")


def normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip().lower()


def tokenize(value: str) -> list[str]:
    return re.findall(r"[0-9]+(?:\.[0-9]+)?|[A-Za-z]+|[가-힣]+", normalize_text(value))


def token_overlap_f1(expected: str, actual: str) -> float:
    expected_tokens = tokenize(expected)
    actual_tokens = tokenize(actual)
    if not expected_tokens and not actual_tokens:
        return 1.0
    if not expected_tokens or not actual_tokens:
        return 0.0
    expected_counts = count_values(expected_tokens)
    actual_counts = count_values(actual_tokens)
    overlap = sum(min(expected_counts.get(token, 0), actual_counts.get(token, 0)) for token in expected_counts)
    precision = overlap / len(actual_tokens)
    recall = overlap / len(expected_tokens)
    if precision + recall == 0:
        return 0.0
    return 2 * precision * recall / (precision + recall)


def numeric_recall(expected: str, actual: str) -> float:
    expected_numbers = set(re.findall(r"\d+(?:\.\d+)?%?", expected or ""))
    if not expected_numbers:
        return 1.0
    actual_numbers = set(re.findall(r"\d+(?:\.\d+)?%?", actual or ""))
    return len(expected_numbers & actual_numbers) / len(expected_numbers)


def count_forbidden(value: str) -> int:
    normalized = normalize_text(value)
    return sum(1 for term in FORBIDDEN_TERMS if normalize_text(term) in normalized)


def rate(values: list[Any] | Any) -> float | None:
    items = list(values)
    if not items:
        return None
    return round(sum(1 for item in items if item) / len(items), 4)


def count_values(values: Any) -> dict[str, int]:
    counts: dict[str, int] = {}
    for value in values:
        key = str(value)
        counts[key] = counts.get(key, 0) + 1
    return counts


def nested_get(root: Any, path: list[Any]) -> Any:
    current = root
    for part in path:
        if isinstance(part, int):
            if not isinstance(current, list) or len(current) <= part:
                return None
            current = current[part]
        else:
            if not isinstance(current, dict):
                return None
            current = current.get(part)
        if current is None:
            return None
    return current


def compact_dict(value: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in value.items() if v is not None}


def stringify(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    return json.dumps(value, ensure_ascii=False)


def truncate_chars(value: str, limit: int) -> str:
    if limit <= 0 or len(value) <= limit:
        return value
    return value[:limit] + "\n...[truncated]"


def safe_ratio(numerator: int, denominator: int) -> float:
    if denominator == 0:
        return 1.0 if numerator == 0 else 0.0
    return numerator / denominator


def esc(value: Any) -> str:
    return html.escape(str(value), quote=True)


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat()


def random_hex(length: int) -> str:
    return "".join(random.choice("0123456789abcdef") for _ in range(length))


def random_uuid() -> str:
    chars = string.hexdigits.lower()
    raw = "".join(random.choice(chars[:16]) for _ in range(32))
    return f"{raw[:8]}-{raw[8:12]}-{raw[12:16]}-{raw[16:20]}-{raw[20:]}"


if __name__ == "__main__":
    raise SystemExit(main())
