from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from synthetic_common import EXPORT_DIR, read_jsonl, write_jsonl


DEFAULT_INPUT = EXPORT_DIR / "session-reports-codex-reviewed-v1.jsonl"
DEFAULT_OUTPUT = EXPORT_DIR / "session-reports-codex-reviewed-v1.llmops-import.jsonl"
DEFAULT_SUMMARY = EXPORT_DIR / "session-reports-codex-reviewed-v1.llmops-import.summary.json"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Prepare reviewed session-report JSONL rows for llm_ops DB import."
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--summary", type=Path, default=DEFAULT_SUMMARY)
    args = parser.parse_args()

    source_rows = read_jsonl(args.input)
    import_rows = [to_import_row(row, index) for index, row in enumerate(source_rows, start=1)]
    write_jsonl(args.output, import_rows)

    summary = {
        "input": str(args.input),
        "output": str(args.output),
        "row_count": len(import_rows),
        "use_case_counts": count_by(import_rows, lambda row: row["llm_call_logs"]["use_case"]),
        "model_counts": count_by(import_rows, lambda row: row["llm_call_logs"]["model_name"]),
        "review_status_counts": count_by(
            import_rows,
            lambda row: row["llm_response_reviews"]["review_status"],
        ),
        "call_id_min": min(row["llm_call_logs"]["llm_call_id"] for row in import_rows),
        "call_id_max": max(row["llm_call_logs"]["llm_call_id"] for row in import_rows),
        "fk_null_counts": {
            "child_id": sum(1 for row in import_rows if row["llm_call_logs"].get("child_id") is None),
            "training_session_id": sum(
                1 for row in import_rows if row["llm_call_logs"].get("training_session_id") is None
            ),
        },
    }
    args.summary.parent.mkdir(parents=True, exist_ok=True)
    args.summary.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


def to_import_row(row: dict[str, Any], index: int) -> dict[str, Any]:
    metadata = row.get("metadata") or {}
    messages = row.get("messages") or []
    if len(messages) < 3:
        raise SystemExit(f"line {index}: expected chat messages")

    call_id = int(metadata.get("llm_call_id") or 950000 + index)
    original_output = parse_json(messages[2].get("content"))
    reviewed_output = original_output
    user_payload = parse_json(messages[1].get("content"))
    session_summary = user_payload.get("session_summary") if isinstance(user_payload, dict) else {}
    timestamp = timestamp_from_session_summary(session_summary)
    request_json = {
        "messages": messages[:2],
        "temperature": 0.2,
        "max_tokens": 900,
    }
    input_snapshot_json = {
        "source": metadata.get("source"),
        "split": metadata.get("split"),
        "trainingSessionId": metadata.get("training_session_id"),
        "childId": metadata.get("child_id"),
        "userContent": messages[1].get("content"),
    }

    call = {
        "llm_call_id": call_id,
        "use_case": metadata.get("use_case") or "SESSION_REPORT",
        "target_type": "TRAINING_SESSION",
        "target_id": metadata.get("training_session_id"),
        "child_id": metadata.get("child_id"),
        "counselor_id": None,
        "training_session_id": metadata.get("training_session_id"),
        "model_provider": "codex-local",
        "model_name": metadata.get("model_name") or "db-rule-based-report-v1",
        "prompt_version": metadata.get("prompt_version") or "session-report-db-candidate-v1",
        "contract_version": "session-report-json-v1",
        "status": "SUCCESS",
        "source": "persisted_llm",
        "request_json": request_json,
        "input_snapshot_json": input_snapshot_json,
        "raw_response_json": original_output,
        "parsed_output_json": original_output,
        "created_at": timestamp,
        "completed_at": timestamp,
    }
    review = {
        "llm_call_id": call_id,
        "reviewer_counselor_id": None,
        "review_status": metadata.get("review_status") or "EDITED",
        "quality_score": 4,
        "safety_score": 5,
        "factuality_score": 5,
        "original_output_json": original_output,
        "reviewed_output_json": reviewed_output,
        "reviewer_note": metadata.get("reviewer_note"),
        "is_training_approved": metadata.get("is_training_approved") is True,
        "reviewed_at": timestamp,
    }
    return {"llm_call_logs": call, "llm_response_reviews": review}


def parse_json(value: Any) -> dict[str, Any]:
    if isinstance(value, dict):
        return value
    if not isinstance(value, str):
        return {}
    parsed = json.loads(value)
    if not isinstance(parsed, dict):
        raise ValueError("assistant content must be a JSON object")
    return parsed


def timestamp_from_session_summary(value: Any) -> str:
    if not isinstance(value, dict):
        return "2026-05-14T00:00:00"
    for key in ("ended_at", "started_at"):
        candidate = value.get(key)
        if isinstance(candidate, str) and candidate:
            return candidate
    return "2026-05-14T00:00:00"


def count_by(rows: list[dict[str, Any]], key_fn: Any) -> dict[str, int]:
    counts: dict[str, int] = {}
    for row in rows:
        key = str(key_fn(row))
        counts[key] = counts.get(key, 0) + 1
    return dict(sorted(counts.items(), key=lambda item: (-item[1], item[0])))


if __name__ == "__main__":
    main()
