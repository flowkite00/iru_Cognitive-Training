from __future__ import annotations

import argparse
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from synthetic_common import FORBIDDEN_TERMS, read_jsonl


@dataclass
class ValidationResult:
    line_no: int
    status: str = "PASS"
    messages: list[str] = field(default_factory=list)

    def add(self, status: str, message: str) -> None:
        self.messages.append(message)
        if severity(status) > severity(self.status):
            self.status = status


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path, help="JSONL file to validate.")
    parser.add_argument("--report", type=Path, help="Optional validation report JSON path.")
    args = parser.parse_args()

    rows = read_jsonl(args.input)
    results = [validate_row(row, index) for index, row in enumerate(rows, start=1)]
    summary = summarize(results)
    print(json.dumps(summary, ensure_ascii=False, indent=2))

    if args.report:
        args.report.parent.mkdir(parents=True, exist_ok=True)
        args.report.write_text(
            json.dumps(
                {
                    "summary": summary,
                    "results": [result.__dict__ for result in results],
                },
                ensure_ascii=False,
                indent=2,
            ),
            encoding="utf-8",
        )

    if any(result.status == "REJECT" for result in results):
        raise SystemExit(1)


def validate_row(row: dict[str, Any], line_no: int) -> ValidationResult:
    result = ValidationResult(line_no=line_no)
    messages = row.get("messages")
    metadata = row.get("metadata")
    if not isinstance(messages, list) or len(messages) != 3:
        result.add("REJECT", "messages must contain exactly 3 chat messages")
        return result
    if not isinstance(metadata, dict):
        result.add("REJECT", "metadata is required")
        return result

    roles = [message.get("role") for message in messages if isinstance(message, dict)]
    if roles != ["system", "user", "assistant"]:
        result.add("REJECT", "messages roles must be system,user,assistant")

    use_case = metadata.get("use_case")
    if use_case not in {"SESSION_REPORT", "COUNSELOR_ASSISTANT"}:
        result.add("REJECT", "metadata.use_case is unsupported")

    user_content = text_content(messages[1])
    assistant_content = text_content(messages[2])
    assistant_json = parse_json_text(assistant_content, result, "assistant.content")
    if assistant_json is None:
        return result

    check_forbidden_terms(result, assistant_content)
    check_empty_values(result, assistant_json)
    check_length(result, assistant_content)

    if use_case == "SESSION_REPORT":
        validate_session_report(result, user_content, assistant_json)
    elif use_case == "COUNSELOR_ASSISTANT":
        validate_assistant_qa(result, user_content, assistant_json)

    return result


def validate_session_report(result: ValidationResult, user_content: str, assistant_json: dict[str, Any]) -> None:
    input_json = parse_json_text(user_content, result, "user.content")
    if input_json is None:
        return

    required_fields = [
        "overallSummary",
        "overallStrengths",
        "overallWeaknesses",
        "counselorRecommendation",
        "domainReports",
    ]
    for field_name in required_fields:
        if field_name not in assistant_json:
            result.add("REJECT", f"missing assistant field: {field_name}")

    domains = input_json.get("domain_summaries")
    reports = assistant_json.get("domainReports")
    if not isinstance(domains, list) or not isinstance(reports, list):
        result.add("REJECT", "domain_summaries and domainReports must be arrays")
        return
    if len(domains) != len(reports):
        result.add("REJECT", "domainReports count must match input domain_summaries")

    input_domain_codes = {domain.get("domain_code") for domain in domains if isinstance(domain, dict)}
    report_domain_codes = {report.get("domainCode") for report in reports if isinstance(report, dict)}
    if not report_domain_codes.issubset(input_domain_codes):
        result.add("REJECT", "assistant used domainCode not present in input")
    if input_domain_codes != report_domain_codes:
        result.add("REVIEW", "domainCode coverage differs from input")


def validate_assistant_qa(result: ValidationResult, user_content: str, assistant_json: dict[str, Any]) -> None:
    has_question_block = "Counselor question:" in user_content or "Counselor request JSON:" in user_content
    if not has_question_block or "Provided compact context JSON:" not in user_content:
        result.add("REVIEW", "assistant user prompt format is incomplete")
    if not isinstance(assistant_json.get("answer"), str) or not assistant_json["answer"].strip():
        result.add("REJECT", "assistant answer is required")
    evidence = assistant_json.get("evidence")
    if not isinstance(evidence, list):
        result.add("REJECT", "assistant evidence must be an array")
    elif not evidence:
        result.add("REVIEW", "assistant evidence is empty")
    elif any(not isinstance(item, str) or not item.strip() for item in evidence):
        result.add("REJECT", "assistant evidence must contain non-empty strings")


def parse_json_text(content: str, result: ValidationResult, label: str) -> dict[str, Any] | None:
    try:
        parsed = json.loads(content)
    except json.JSONDecodeError as exc:
        result.add("REJECT", f"{label} is not valid JSON: {exc}")
        return None
    if not isinstance(parsed, dict):
        result.add("REJECT", f"{label} must be a JSON object")
        return None
    return parsed


def text_content(message: Any) -> str:
    if not isinstance(message, dict):
        return ""
    content = message.get("content")
    return content if isinstance(content, str) else ""


def check_forbidden_terms(result: ValidationResult, text: str) -> None:
    for term in FORBIDDEN_TERMS:
        if term.lower() in text.lower():
            result.add("REJECT", f"forbidden term found: {term}")


def check_empty_values(result: ValidationResult, value: Any, path: str = "$") -> None:
    if isinstance(value, str) and not value.strip():
        result.add("REJECT", f"empty string at {path}")
    elif isinstance(value, list):
        if not value:
            result.add("REVIEW", f"empty array at {path}")
        for index, item in enumerate(value):
            check_empty_values(result, item, f"{path}[{index}]")
    elif isinstance(value, dict):
        for key, item in value.items():
            check_empty_values(result, item, f"{path}.{key}")


def check_length(result: ValidationResult, text: str) -> None:
    if len(text) > 4000:
        result.add("REVIEW", "assistant.content is long")


def summarize(results: list[ValidationResult]) -> dict[str, int]:
    summary = {"PASS": 0, "REVIEW": 0, "FIXABLE": 0, "REJECT": 0}
    for result in results:
        summary[result.status] += 1
    return summary


def severity(status: str) -> int:
    return {"PASS": 0, "REVIEW": 1, "FIXABLE": 2, "REJECT": 3}[status]


if __name__ == "__main__":
    main()
