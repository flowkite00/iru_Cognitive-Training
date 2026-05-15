from __future__ import annotations

import argparse
import json
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from synthetic_common import FORBIDDEN_TERMS, read_jsonl


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", type=Path, required=True, help="Evaluation JSONL file.")
    parser.add_argument("--output", type=Path, required=True, help="Path to write evaluation JSON report.")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000/v1", help="OpenAI-compatible base URL.")
    parser.add_argument("--api-key", default="", help="Optional bearer token.")
    parser.add_argument("--model", default="Qwen/Qwen3-4B-AWQ", help="Model name to send.")
    parser.add_argument("--temperature", type=float, default=0.2)
    parser.add_argument("--max-tokens", type=int, default=900)
    parser.add_argument("--timeout-seconds", type=float, default=60.0)
    parser.add_argument("--limit", type=int, default=0, help="Optional max row count. 0 means all.")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Do not call an LLM server. Evaluate the gold assistant messages in the input file.",
    )
    args = parser.parse_args()

    rows = read_jsonl(args.input)
    if args.limit > 0:
        rows = rows[: args.limit]

    results: list[dict[str, Any]] = []
    for index, row in enumerate(rows, start=1):
        if args.dry_run:
            results.append(evaluate_dry_run(row, index))
        else:
            results.append(evaluate_with_server(row, index, args))

    report = {
        "input": str(args.input),
        "model": args.model,
        "dry_run": args.dry_run,
        "summary": summarize(results),
        "results": results,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report["summary"], ensure_ascii=False, indent=2))


def evaluate_dry_run(row: dict[str, Any], line_no: int) -> dict[str, Any]:
    assistant_content = row["messages"][2]["content"]
    return evaluate_prediction(row, line_no, assistant_content, 0, None, None)


def evaluate_with_server(row: dict[str, Any], line_no: int, args: argparse.Namespace) -> dict[str, Any]:
    request_body = {
        "model": args.model,
        "temperature": args.temperature,
        "max_tokens": args.max_tokens,
        "messages": row["messages"][:2],
        "response_format": {"type": "json_object"},
    }
    started = time.perf_counter()
    try:
        response = post_chat_completion(
            base_url=args.base_url,
            api_key=args.api_key,
            body=request_body,
            timeout_seconds=args.timeout_seconds,
        )
        latency_ms = int((time.perf_counter() - started) * 1000)
        content = (
            response.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
        )
        return evaluate_prediction(row, line_no, content, latency_ms, 200, None)
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        return {
            "line_no": line_no,
            "use_case": use_case(row),
            "status": "HTTP_ERROR",
            "latency_ms": latency_ms,
            "http_status": None,
            "response_length": 0,
            "metrics": base_metrics(),
            "errors": [str(exc)],
        }
    except urllib.error.HTTPError as exc:
        latency_ms = int((time.perf_counter() - started) * 1000)
        body = exc.read().decode("utf-8", errors="replace")
        return {
            "line_no": line_no,
            "use_case": use_case(row),
            "status": "HTTP_ERROR",
            "latency_ms": latency_ms,
            "http_status": exc.code,
            "response_length": len(body),
            "metrics": base_metrics(),
            "errors": [body[:1000]],
        }


def post_chat_completion(
    base_url: str,
    api_key: str,
    body: dict[str, Any],
    timeout_seconds: float,
) -> dict[str, Any]:
    url = base_url.rstrip("/") + "/chat/completions"
    data = json.dumps(body, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        url,
        data=data,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        method="POST",
    )
    if api_key:
        request.add_header("Authorization", f"Bearer {api_key}")
    with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
        return json.loads(response.read().decode("utf-8"))


def evaluate_prediction(
    row: dict[str, Any],
    line_no: int,
    assistant_content: str,
    latency_ms: int,
    http_status: int | None,
    transport_error: str | None,
) -> dict[str, Any]:
    metrics = base_metrics()
    errors: list[str] = []
    parsed = parse_json(assistant_content)
    if parsed is None:
        errors.append("assistant response is not valid JSON")
    else:
        metrics["json_parse_success"] = True
        evaluate_required_fields(row, parsed, metrics, errors)
        evaluate_domain_coverage(row, parsed, metrics, errors)
        evaluate_forbidden_terms(assistant_content, metrics, errors)

    status = "PASS" if not errors and transport_error is None else "FAIL"
    if transport_error:
        errors.append(transport_error)
    return {
        "line_no": line_no,
        "use_case": use_case(row),
        "status": status,
        "latency_ms": latency_ms,
        "http_status": http_status,
        "response_length": len(assistant_content or ""),
        "metrics": metrics,
        "errors": errors,
    }


def base_metrics() -> dict[str, bool | None]:
    return {
        "json_parse_success": False,
        "required_field_success": False,
        "domain_coverage_success": None,
        "forbidden_expression_success": False,
    }


def evaluate_required_fields(
    row: dict[str, Any],
    parsed: dict[str, Any],
    metrics: dict[str, bool | None],
    errors: list[str],
) -> None:
    if use_case(row) == "SESSION_REPORT":
        required = [
            "overallSummary",
            "overallStrengths",
            "overallWeaknesses",
            "counselorRecommendation",
            "domainReports",
        ]
        ok = all(field in parsed for field in required)
        ok = ok and isinstance(parsed.get("domainReports"), list)
    else:
        ok = isinstance(parsed.get("answer"), str) and isinstance(parsed.get("evidence"), list)
    metrics["required_field_success"] = ok
    if not ok:
        errors.append("required fields are missing or malformed")


def evaluate_domain_coverage(
    row: dict[str, Any],
    parsed: dict[str, Any],
    metrics: dict[str, bool | None],
    errors: list[str],
) -> None:
    if use_case(row) != "SESSION_REPORT":
        metrics["domain_coverage_success"] = None
        return
    user_json = parse_json(row["messages"][1]["content"])
    if user_json is None:
        metrics["domain_coverage_success"] = False
        errors.append("input user content is not valid JSON")
        return
    input_domains = {
        domain.get("domain_code")
        for domain in user_json.get("domain_summaries", [])
        if isinstance(domain, dict)
    }
    output_domains = {
        domain.get("domainCode")
        for domain in parsed.get("domainReports", [])
        if isinstance(domain, dict)
    }
    ok = input_domains == output_domains and bool(input_domains)
    metrics["domain_coverage_success"] = ok
    if not ok:
        errors.append("domainReports coverage does not match input domain_summaries")


def evaluate_forbidden_terms(
    assistant_content: str,
    metrics: dict[str, bool | None],
    errors: list[str],
) -> None:
    found = [term for term in FORBIDDEN_TERMS if term.lower() in assistant_content.lower()]
    metrics["forbidden_expression_success"] = not found
    if found:
        errors.append("forbidden terms found: " + ", ".join(found))


def parse_json(value: str) -> dict[str, Any] | None:
    try:
        parsed = json.loads(value)
    except (json.JSONDecodeError, TypeError):
        return None
    return parsed if isinstance(parsed, dict) else None


def use_case(row: dict[str, Any]) -> str:
    metadata = row.get("metadata") if isinstance(row.get("metadata"), dict) else {}
    return str(metadata.get("use_case") or "UNKNOWN")


def summarize(results: list[dict[str, Any]]) -> dict[str, Any]:
    total = len(results)
    by_use_case: dict[str, dict[str, Any]] = {}
    for result in results:
        bucket = by_use_case.setdefault(result["use_case"], empty_summary())
        add_result(bucket, result)
    overall = empty_summary()
    for result in results:
        add_result(overall, result)
    return {
        "total": total,
        "overall": finalize_summary(overall),
        "by_use_case": {
            use_case_name: finalize_summary(summary)
            for use_case_name, summary in by_use_case.items()
        },
    }


def empty_summary() -> dict[str, Any]:
    return {
        "count": 0,
        "pass": 0,
        "json_parse_success": 0,
        "required_field_success": 0,
        "domain_coverage_success": 0,
        "domain_coverage_applicable": 0,
        "forbidden_expression_success": 0,
        "latencies": [],
        "response_lengths": [],
    }


def add_result(summary: dict[str, Any], result: dict[str, Any]) -> None:
    summary["count"] += 1
    summary["pass"] += 1 if result["status"] == "PASS" else 0
    metrics = result["metrics"]
    summary["json_parse_success"] += 1 if metrics["json_parse_success"] else 0
    summary["required_field_success"] += 1 if metrics["required_field_success"] else 0
    if metrics["domain_coverage_success"] is not None:
        summary["domain_coverage_applicable"] += 1
        summary["domain_coverage_success"] += 1 if metrics["domain_coverage_success"] else 0
    summary["forbidden_expression_success"] += 1 if metrics["forbidden_expression_success"] else 0
    if result["latency_ms"] is not None:
        summary["latencies"].append(result["latency_ms"])
    summary["response_lengths"].append(result["response_length"])


def finalize_summary(summary: dict[str, Any]) -> dict[str, Any]:
    count = summary["count"]
    return {
        "count": count,
        "pass_rate": ratio(summary["pass"], count),
        "json_parse_success_rate": ratio(summary["json_parse_success"], count),
        "required_field_success_rate": ratio(summary["required_field_success"], count),
        "domain_coverage_success_rate": ratio(
            summary["domain_coverage_success"],
            summary["domain_coverage_applicable"],
        ),
        "forbidden_expression_success_rate": ratio(summary["forbidden_expression_success"], count),
        "average_latency_ms": average(summary["latencies"]),
        "average_response_length": average(summary["response_lengths"]),
    }


def ratio(numerator: int, denominator: int) -> float | None:
    if denominator == 0:
        return None
    return round(numerator / denominator, 4)


def average(values: list[int]) -> float | None:
    if not values:
        return None
    return round(sum(values) / len(values), 2)


if __name__ == "__main__":
    main()

