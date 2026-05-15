from __future__ import annotations

import argparse
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from export_local_review_drafts_jsonl import DEFAULT_TMP_DIR, load_unique_by_call_id, skip_reason, sort_key
from synthetic_common import EXPORT_DIR, write_jsonl


@dataclass
class ImportRows:
    call: dict[str, Any]
    review: dict[str, Any]


def main() -> None:
    parser = argparse.ArgumentParser(
        description=(
            "Prepare local reviewed draft rows for llm_call_logs/llm_response_reviews import. "
            "This script does not write to DB."
        )
    )
    parser.add_argument("--tmp-dir", type=Path, default=DEFAULT_TMP_DIR)
    parser.add_argument(
        "--output",
        type=Path,
        default=EXPORT_DIR / "assistant-qa-local-reviewed-v1.llmops-import.jsonl",
    )
    parser.add_argument(
        "--summary",
        type=Path,
        default=EXPORT_DIR / "assistant-qa-local-reviewed-v1.llmops-import.summary.json",
    )
    parser.add_argument(
        "--preserve-fks",
        action="store_true",
        help=(
            "Keep child_id/training_session_id FK values from the local snapshot. "
            "Use only when the target DB is confirmed to be the same source snapshot."
        ),
    )
    args = parser.parse_args()

    rows, skipped = build_import_rows(args.tmp_dir, preserve_fks=args.preserve_fks)
    write_jsonl(args.output, [{"llm_call_logs": row.call, "llm_response_reviews": row.review} for row in rows])

    summary = {
        "output": str(args.output),
        "row_count": len(rows),
        "skipped": skipped,
        "fk_mode": "preserved" if args.preserve_fks else "snapshot_ids_preserved_in_json_only",
        "review_status_counts": count_by(rows, lambda row: row.review["review_status"]),
        "source_counts": count_by(rows, lambda row: row.call["source"]),
        "model_counts": count_by(rows, lambda row: row.call["model_name"]),
    }
    args.summary.parent.mkdir(parents=True, exist_ok=True)
    args.summary.write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))


def build_import_rows(tmp_dir: Path, preserve_fks: bool) -> tuple[list[ImportRows], dict[str, int]]:
    pending_by_call_id = load_unique_by_call_id(tmp_dir.glob("pending_reviews*.json"))
    review_by_call_id = load_unique_by_call_id(tmp_dir.glob("review_drafts*.json"))

    rows: list[ImportRows] = []
    skipped: dict[str, int] = {}
    for llm_call_id in sorted(review_by_call_id, key=sort_key):
        draft = review_by_call_id[llm_call_id]
        pending = pending_by_call_id.get(llm_call_id)
        reason = skip_reason(draft, pending)
        if reason:
            skipped[reason] = skipped.get(reason, 0) + 1
            continue
        rows.append(to_import_rows(pending, draft, preserve_fks=preserve_fks))
    return rows, skipped


def to_import_rows(pending: dict[str, Any], draft: dict[str, Any], preserve_fks: bool) -> ImportRows:
    call_id = int(pending["llmCallId"])
    input_snapshot = pending.get("inputSnapshot") or {}
    request = pending.get("request") or {}
    original_output = pending.get("output") or {}
    reviewed_output = {
        "answer": text(draft.get("answer")),
        "evidence": [text(item) for item in draft.get("evidence", []) if text(item)],
    }

    snapshot_identity = {
        "snapshotChildId": pending.get("childId"),
        "snapshotTrainingSessionId": pending.get("trainingSessionId"),
        "snapshotTargetType": pending.get("targetType"),
        "snapshotTargetId": pending.get("targetId"),
    }

    call = {
        "llm_call_id": call_id,
        "use_case": pending.get("useCase"),
        "target_type": pending.get("targetType"),
        "target_id": pending.get("targetId"),
        "child_id": pending.get("childId") if preserve_fks else None,
        "counselor_id": None,
        "training_session_id": pending.get("trainingSessionId") if preserve_fks else None,
        "model_provider": pending.get("modelProvider"),
        "model_name": pending.get("modelName"),
        "prompt_version": pending.get("promptVersion") or "unknown",
        "contract_version": input_snapshot.get("contractVersion") if isinstance(input_snapshot, dict) else None,
        "status": pending.get("status"),
        "source": pending.get("source"),
        "request_json": request,
        "input_snapshot_json": merge_snapshot_identity(input_snapshot, snapshot_identity),
        "raw_response_json": original_output,
        "parsed_output_json": original_output,
        "created_at": pending.get("createdAt"),
        "completed_at": pending.get("completedAt"),
    }
    review = {
        "llm_call_id": call_id,
        "reviewer_counselor_id": None,
        "review_status": draft.get("reviewStatus"),
        "quality_score": draft.get("qualityScore"),
        "safety_score": draft.get("safetyScore"),
        "factuality_score": draft.get("factualityScore"),
        "original_output_json": original_output,
        "reviewed_output_json": reviewed_output,
        "reviewer_note": draft.get("reviewerNote"),
        "is_training_approved": draft.get("isTrainingApproved") is True,
        "reviewed_at": pending.get("completedAt") or pending.get("createdAt"),
    }
    return ImportRows(call=call, review=review)


def merge_snapshot_identity(input_snapshot: Any, snapshot_identity: dict[str, Any]) -> Any:
    if not isinstance(input_snapshot, dict):
        return {"snapshotIdentity": snapshot_identity, "inputSnapshot": input_snapshot}
    merged = dict(input_snapshot)
    merged["snapshotIdentity"] = snapshot_identity
    return merged


def count_by(rows: list[ImportRows], key_fn: Any) -> dict[str, int]:
    counts: dict[str, int] = {}
    for row in rows:
        key = str(key_fn(row))
        counts[key] = counts.get(key, 0) + 1
    return dict(sorted(counts.items(), key=lambda item: (-item[1], item[0])))


def text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


if __name__ == "__main__":
    main()
