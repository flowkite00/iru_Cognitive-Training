from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from synthetic_common import EXPORT_DIR, FORBIDDEN_TERMS, read_jsonl


DEFAULT_INPUT = EXPORT_DIR / "assistant-qa-local-reviewed-v1.llmops-import.jsonl"
DEFAULT_OUTPUT = EXPORT_DIR / "assistant-qa-local-reviewed-v1.baseline-vs-reviewed.json"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Compare stored baseline LLM outputs against human-reviewed outputs."
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    rows = read_jsonl(args.input)
    results = [compare_row(row, index) for index, row in enumerate(rows, start=1)]
    report = {"input": str(args.input), "summary": summarize(results), "results": results}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report["summary"], ensure_ascii=False, indent=2))


def compare_row(row: dict[str, Any], line_no: int) -> dict[str, Any]:
    call = row.get("llm_call_logs", {})
    review = row.get("llm_response_reviews", {})
    original = review.get("original_output_json") if isinstance(review, dict) else {}
    reviewed = review.get("reviewed_output_json") if isinstance(review, dict) else {}
    original_answer = text(original.get("answer")) if isinstance(original, dict) else ""
    reviewed_answer = text(reviewed.get("answer")) if isinstance(reviewed, dict) else ""
    original_evidence = evidence_list(original)
    reviewed_evidence = evidence_list(reviewed)

    return {
        "line_no": line_no,
        "llm_call_id": call.get("llm_call_id"),
        "context_type": ((call.get("request_json") or {}).get("contextType") if isinstance(call, dict) else None),
        "changed": normalize(original_answer) != normalize(reviewed_answer)
        or original_evidence != reviewed_evidence,
        "original_answer_length": len(original_answer),
        "reviewed_answer_length": len(reviewed_answer),
        "original_evidence_count": len(original_evidence),
        "reviewed_evidence_count": len(reviewed_evidence),
        "original_forbidden_terms": forbidden_terms(original_answer),
        "reviewed_forbidden_terms": forbidden_terms(reviewed_answer),
        "review_note": review.get("reviewer_note") if isinstance(review, dict) else None,
    }


def summarize(results: list[dict[str, Any]]) -> dict[str, Any]:
    total = len(results)
    changed = sum(1 for result in results if result["changed"])
    original_forbidden = sum(1 for result in results if result["original_forbidden_terms"])
    reviewed_forbidden = sum(1 for result in results if result["reviewed_forbidden_terms"])
    by_context: dict[str, int] = {}
    for result in results:
        key = str(result.get("context_type") or "UNKNOWN")
        by_context[key] = by_context.get(key, 0) + 1
    return {
        "total": total,
        "changed_count": changed,
        "changed_rate": ratio(changed, total),
        "original_forbidden_count": original_forbidden,
        "reviewed_forbidden_count": reviewed_forbidden,
        "average_original_answer_length": average([r["original_answer_length"] for r in results]),
        "average_reviewed_answer_length": average([r["reviewed_answer_length"] for r in results]),
        "average_original_evidence_count": average([r["original_evidence_count"] for r in results]),
        "average_reviewed_evidence_count": average([r["reviewed_evidence_count"] for r in results]),
        "context_type_counts": dict(sorted(by_context.items(), key=lambda item: (-item[1], item[0]))),
    }


def evidence_list(value: Any) -> list[str]:
    if not isinstance(value, dict):
        return []
    evidence = value.get("evidence")
    if not isinstance(evidence, list):
        return []
    return [text(item) for item in evidence if text(item)]


def forbidden_terms(value: str) -> list[str]:
    lower = value.lower()
    return [term for term in FORBIDDEN_TERMS if term.lower() in lower]


def normalize(value: str) -> str:
    return " ".join(value.split())


def ratio(numerator: int, denominator: int) -> float:
    return round(numerator / denominator, 4) if denominator else 0.0


def average(values: list[int]) -> float:
    return round(sum(values) / len(values), 2) if values else 0.0


def text(value: Any) -> str:
    return value.strip() if isinstance(value, str) else ""


if __name__ == "__main__":
    main()
