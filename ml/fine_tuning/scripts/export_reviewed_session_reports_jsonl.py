from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from synthetic_common import EXPORT_DIR, REPO_ROOT, write_jsonl


DEFAULT_INPUT = REPO_ROOT / ".codex-tmp" / "session_report_review_queue.json"
DEFAULT_OUTPUT = EXPORT_DIR / "session-reports-reviewed-v1.train.jsonl"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Export approved/edited SESSION_REPORT review queue items to trainable JSONL."
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--split", default="train")
    args = parser.parse_args()

    queue = json.loads(args.input.read_text(encoding="utf-8"))
    rows: list[dict[str, Any]] = []
    skipped: dict[str, int] = {}
    for item in queue:
        reason = skip_reason(item)
        if reason:
            skipped[reason] = skipped.get(reason, 0) + 1
            continue
        rows.append(to_jsonl_row(item, args.split))

    write_jsonl(args.output, rows)
    print(
        json.dumps(
            {
                "output": str(args.output),
                "row_count": len(rows),
                "skipped": skipped,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


def skip_reason(item: dict[str, Any]) -> str | None:
    if item.get("reviewStatus") not in {"APPROVED", "EDITED"}:
        return "not_approved_or_edited"
    if item.get("isTrainingApproved") is not True:
        return "not_training_approved"
    report = item.get("reviewedReport")
    if not isinstance(report, dict):
        return "missing_reviewed_report"
    required = [
        "overallSummary",
        "overallStrengths",
        "overallWeaknesses",
        "counselorRecommendation",
        "domainReports",
    ]
    if any(field not in report for field in required):
        return "missing_required_report_field"
    return None


def to_jsonl_row(item: dict[str, Any], split: str) -> dict[str, Any]:
    messages = list(item["sourceMessages"])
    messages[2] = {
        "role": "assistant",
        "content": json.dumps(item["reviewedReport"], ensure_ascii=False, separators=(",", ":")),
    }
    metadata = dict(item["metadata"])
    metadata.update(
        {
            "source": "human_reviewed_session_report",
            "review_status": item["reviewStatus"],
            "is_training_approved": item["isTrainingApproved"],
            "reviewer_note": item.get("reviewerNote", ""),
            "split": split,
        }
    )
    return {"messages": messages, "metadata": metadata}


if __name__ == "__main__":
    main()
