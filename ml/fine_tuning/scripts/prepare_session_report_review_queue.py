from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from synthetic_common import EXPORT_DIR, REPO_ROOT, read_jsonl


DEFAULT_INPUT = EXPORT_DIR / "session-reports-db-candidates-v1.jsonl"
DEFAULT_OUTPUT = REPO_ROOT / ".codex-tmp" / "session_report_review_queue.json"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Convert SESSION_REPORT candidate JSONL into an editable review queue JSON file."
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    rows = read_jsonl(args.input)
    queue = [build_review_item(row, index) for index, row in enumerate(rows, start=1)]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(queue, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        json.dumps(
            {
                "output": str(args.output),
                "row_count": len(queue),
                "review_instructions": {
                    "reviewStatus": "Set to APPROVED, EDITED, or REJECTED.",
                    "isTrainingApproved": "Set true only when the report is safe and should be used for training.",
                    "reviewedReport": "Edit this JSON object. It becomes the fine-tuning target.",
                },
            },
            ensure_ascii=False,
            indent=2,
        )
    )


def build_review_item(row: dict[str, Any], index: int) -> dict[str, Any]:
    messages = row["messages"]
    metadata = row["metadata"]
    input_json = json.loads(messages[1]["content"])
    draft_report = json.loads(messages[2]["content"])
    session = input_json.get("session_summary", {})
    domains = input_json.get("domain_summaries", [])
    games = input_json.get("game_summaries", [])

    return {
        "queueId": f"session-report-{index:04d}",
        "reviewStatus": "PENDING",
        "isTrainingApproved": False,
        "reviewerNote": "",
        "trainingSessionId": metadata.get("training_session_id"),
        "childId": metadata.get("child_id"),
        "sessionPreview": {
            "status": session.get("status"),
            "endedAt": session.get("ended_at"),
            "totalDurationSeconds": session.get("total_duration_seconds"),
            "focusedRatio": session.get("session_focused_ratio"),
            "awayRatio": session.get("session_away_ratio"),
            "avgEngagementScore": session.get("session_avg_engagement_score"),
        },
        "domainPreview": [
            {
                "domainCode": domain.get("domain_code"),
                "domainName": domain.get("domain_name"),
                "problemCount": domain.get("problem_count"),
                "correctCount": domain.get("correct_count"),
                "wrongCount": domain.get("wrong_count"),
                "accuracyRate": domain.get("accuracy_rate"),
                "avgDurationMs": domain.get("avg_duration_ms"),
                "awayRatio": domain.get("away_ratio"),
            }
            for domain in domains
        ],
        "gamePreview": [
            {
                "gameCode": game.get("game_code"),
                "gameName": game.get("game_name"),
                "domainName": game.get("domain_name"),
                "problemCount": game.get("problem_count"),
                "correctCount": game.get("correct_count"),
                "wrongCount": game.get("wrong_count"),
                "accuracyRate": game.get("accuracy_rate"),
                "avgDurationMs": game.get("avg_duration_ms"),
            }
            for game in games
        ],
        "reviewedReport": draft_report,
        "originalCandidateReport": draft_report,
        "sourceMessages": messages,
        "metadata": metadata,
    }


if __name__ == "__main__":
    main()
