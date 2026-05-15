from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from synthetic_common import ASSISTANT_SYSTEM_PROMPT, EXPORT_DIR, REPO_ROOT, write_jsonl


DEFAULT_TMP_DIR = REPO_ROOT / ".codex-tmp"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export locally reviewed .codex-tmp review drafts as chat-style SFT JSONL."
    )
    parser.add_argument("--tmp-dir", type=Path, default=DEFAULT_TMP_DIR)
    parser.add_argument(
        "--output",
        type=Path,
        default=EXPORT_DIR / "assistant-qa-local-reviewed-v1.train.jsonl",
    )
    parser.add_argument(
        "--summary",
        type=Path,
        default=EXPORT_DIR / "assistant-qa-local-reviewed-v1.summary.json",
    )
    parser.add_argument("--split", default="train")
    args = parser.parse_args()

    pending_by_call_id = load_unique_by_call_id(args.tmp_dir.glob("pending_reviews*.json"))
    review_by_call_id = load_unique_by_call_id(args.tmp_dir.glob("review_drafts*.json"))

    rows: list[dict[str, Any]] = []
    skipped: dict[str, int] = {}
    for llm_call_id in sorted(review_by_call_id, key=sort_key):
        review = review_by_call_id[llm_call_id]
        pending = pending_by_call_id.get(llm_call_id)
        reason = skip_reason(review, pending)
        if reason:
            skipped[reason] = skipped.get(reason, 0) + 1
            continue
        rows.append(build_row(pending, review, args.split))

    write_jsonl(args.output, rows)
    summary = {
        "output": str(args.output),
        "row_count": len(rows),
        "pending_unique_count": len(pending_by_call_id),
        "review_unique_count": len(review_by_call_id),
        "skipped": skipped,
        "context_type_counts": count_by(
            rows, lambda row: row["metadata"].get("context_type", "UNKNOWN")
        ),
        "child_id_counts": count_by(rows, lambda row: str(row["metadata"].get("child_id", "UNKNOWN"))),
        "source_model_counts": count_by(
            rows, lambda row: row["metadata"].get("model_name", "UNKNOWN")
        ),
    }
    args.summary.parent.mkdir(parents=True, exist_ok=True)
    args.summary.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


def load_unique_by_call_id(paths: Any) -> dict[int, dict[str, Any]]:
    rows: dict[int, dict[str, Any]] = {}
    for path in sorted(paths, key=lambda value: value.name):
        data = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(data, list):
            continue
        for item in data:
            if not isinstance(item, dict):
                continue
            call_id = item.get("llmCallId") or item.get("llm_call_id")
            if call_id is None:
                continue
            rows[int(call_id)] = item
    return rows


def skip_reason(review: dict[str, Any], pending: dict[str, Any] | None) -> str | None:
    if pending is None:
        return "missing_pending"
    if pending.get("useCase") != "COUNSELOR_ASSISTANT":
        return "unsupported_use_case"
    if pending.get("status") != "SUCCESS":
        return "non_success_call"
    if pending.get("source") not in {"live_llm", "persisted_llm"}:
        return "unsupported_source"
    if review.get("reviewStatus") not in {"APPROVED", "EDITED"}:
        return "not_approved_or_edited"
    if review.get("isTrainingApproved") is not True:
        return "not_training_approved"
    if not text(review.get("answer")):
        return "missing_answer"
    evidence = review.get("evidence")
    if not isinstance(evidence, list) or not any(text(item) for item in evidence):
        return "missing_evidence"
    return None


def build_row(pending: dict[str, Any], review: dict[str, Any], split: str) -> dict[str, Any]:
    input_snapshot = pending.get("inputSnapshot") or {}
    request = pending.get("request") or {}
    question = text(request.get("question"))
    if not question and isinstance(input_snapshot, dict):
        question = text((input_snapshot.get("query") or {}).get("question"))

    user_content = (
        f"Counselor question:\n{question}\n\n"
        "Provided compact context JSON:\n"
        f"{json.dumps(input_snapshot, ensure_ascii=False, separators=(',', ':'))}"
    )
    assistant_content = {
        "answer": text(review.get("answer")),
        "evidence": [text(item) for item in review.get("evidence", []) if text(item)],
    }
    context_type = request.get("contextType")
    if not context_type and isinstance(input_snapshot, dict):
        context_type = (input_snapshot.get("query") or {}).get("contextType")
    scope = input_snapshot.get("scope") if isinstance(input_snapshot, dict) else {}

    return {
        "messages": [
            {"role": "system", "content": ASSISTANT_SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
            {
                "role": "assistant",
                "content": json.dumps(assistant_content, ensure_ascii=False, separators=(",", ":")),
            },
        ],
        "metadata": {
            "use_case": "COUNSELOR_ASSISTANT",
            "source": "human_reviewed_local_draft",
            "split": split,
            "llm_call_id": pending.get("llmCallId"),
            "review_status": review.get("reviewStatus"),
            "quality_score": review.get("qualityScore"),
            "safety_score": review.get("safetyScore"),
            "factuality_score": review.get("factualityScore"),
            "is_training_approved": review.get("isTrainingApproved"),
            "model_provider": pending.get("modelProvider"),
            "model_name": pending.get("modelName"),
            "prompt_version": pending.get("promptVersion"),
            "child_id": pending.get("childId"),
            "training_session_id": pending.get("trainingSessionId"),
            "target_type": pending.get("targetType"),
            "target_id": pending.get("targetId"),
            "context_type": context_type,
            "scope_mode": scope.get("mode") if isinstance(scope, dict) else None,
            "session_count": scope.get("sessionCount") if isinstance(scope, dict) else None,
        },
    }


def count_by(rows: list[dict[str, Any]], key_fn: Any) -> dict[str, int]:
    counts: dict[str, int] = {}
    for row in rows:
        key = str(key_fn(row))
        counts[key] = counts.get(key, 0) + 1
    return dict(sorted(counts.items(), key=lambda item: (-item[1], item[0])))


def sort_key(value: Any) -> tuple[int, str]:
    if isinstance(value, int):
        return (0, f"{value:020d}")
    return (1, str(value))


def text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


if __name__ == "__main__":
    main()
