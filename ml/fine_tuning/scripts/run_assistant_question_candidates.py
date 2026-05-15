from __future__ import annotations

import argparse
import json
import os
import socket
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_INPUT = (
    REPO_ROOT
    / "ml"
    / "fine_tuning"
    / "data"
    / "question_candidates"
    / "assistant_question_candidates.seed.jsonl"
)
DEFAULT_OUTPUT = (
    REPO_ROOT
    / "ml"
    / "fine_tuning"
    / "data"
    / "question_runs"
    / "assistant_question_run.jsonl"
)


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as file:
        for line_no, line in enumerate(file, start=1):
            stripped = line.strip()
            if not stripped:
                continue
            try:
                rows.append(json.loads(stripped))
            except json.JSONDecodeError as exc:
                raise ValueError(f"{path}:{line_no}: invalid JSONL: {exc}") from exc
    return rows


def append_jsonl(path: Path, row: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a", encoding="utf-8", newline="\n") as file:
        file.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")


def build_request(candidate: dict[str, Any], args: argparse.Namespace) -> dict[str, Any]:
    request_patch = candidate.get("request_patch") or {}
    body: dict[str, Any] = {
        "childId": args.child_id if args.child_id is not None else request_patch.get("childId") or candidate.get("child_id"),
        "childName": args.child_name if args.child_name is not None else request_patch.get("childName") or candidate.get("child_name"),
        "date": args.date if args.date is not None else request_patch.get("date") or candidate.get("date"),
        "contextType": request_patch.get("contextType") or candidate.get("context_type"),
        "fromDate": args.from_date if args.from_date is not None else request_patch.get("fromDate") or candidate.get("from_date"),
        "toDate": args.to_date if args.to_date is not None else request_patch.get("toDate") or candidate.get("to_date"),
        "question": request_patch.get("question") or candidate.get("question"),
    }
    body = {key: value for key, value in body.items() if value is not None}
    if "childId" not in body and "childName" not in body:
        raise ValueError(f"{candidate.get('candidate_id')}: childId or childName is required")
    if not body.get("question"):
        raise ValueError(f"{candidate.get('candidate_id')}: question is required")
    return body


RETRYABLE_STATUS = {0, 429, 502, 503, 504}


def post_json(url: str, body: dict[str, Any], token: str, timeout_seconds: float) -> tuple[int, Any]:
    payload = json.dumps(body, ensure_ascii=False).encode("utf-8")
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json; charset=utf-8",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(url, data=payload, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(request, timeout=timeout_seconds) as response:
            text = response.read().decode("utf-8")
            return response.status, json.loads(text) if text else None
    except urllib.error.HTTPError as exc:
        text = exc.read().decode("utf-8", errors="replace")
        try:
            parsed: Any = json.loads(text)
        except json.JSONDecodeError:
            parsed = {"error": text}
        return exc.code, parsed
    except (TimeoutError, socket.timeout, urllib.error.URLError) as exc:
        return 0, {"error": str(exc), "errorType": exc.__class__.__name__}


def post_with_retries(
    url: str,
    body: dict[str, Any],
    token: str,
    timeout_seconds: float,
    max_retries: int,
    retry_delay_seconds: float,
) -> tuple[int, Any, int]:
    attempt = 0
    while True:
        status, response = post_json(url, body, token, timeout_seconds)
        if status not in RETRYABLE_STATUS or attempt >= max_retries:
            return status, response, attempt + 1
        attempt += 1
        time.sleep(retry_delay_seconds * attempt)


def response_source(response: Any) -> str | None:
    if not isinstance(response, dict):
        return None
    data = response.get("data")
    if isinstance(data, dict) and isinstance(data.get("source"), str):
        return data["source"]
    if isinstance(response.get("source"), str):
        return response["source"]
    return None


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Send generated assistant question candidates to the counselor assistant API."
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--base-url", default=os.getenv("LRU_API_BASE_URL", "http://127.0.0.1:8080/api/v1"))
    parser.add_argument("--token", default=os.getenv("LRU_COUNSELOR_TOKEN", ""))
    parser.add_argument("--child-id", type=int, default=None)
    parser.add_argument("--child-name", default=None)
    parser.add_argument("--date", default=None)
    parser.add_argument("--from-date", default=None)
    parser.add_argument("--to-date", default=None)
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--offset", type=int, default=0)
    parser.add_argument("--delay-seconds", type=float, default=0.5)
    parser.add_argument("--timeout-seconds", type=float, default=60.0)
    parser.add_argument("--max-retries", type=int, default=2)
    parser.add_argument("--retry-delay-seconds", type=float, default=2.0)
    parser.add_argument(
        "--abort-statuses",
        default="400,401,403,404",
        help="Comma-separated HTTP statuses that should stop the run immediately.",
    )
    parser.add_argument(
        "--abort-sources",
        default="fallback,metric_fallback,not_enough_data",
        help="Comma-separated response sources that should stop the run immediately.",
    )
    parser.add_argument(
        "--abort-after-consecutive-failures",
        type=int,
        default=5,
        help="Stop after this many consecutive non-2xx responses. Use 0 to disable.",
    )
    parser.add_argument("--run-id", default=time.strftime("assistant-run-%Y%m%d-%H%M%S"))
    parser.add_argument(
        "--execute",
        action="store_true",
        help="Actually send HTTP requests. Without this flag, the script only prints planned requests.",
    )
    return parser.parse_args()


def parse_statuses(value: str) -> set[int]:
    statuses: set[int] = set()
    for item in value.split(","):
        stripped = item.strip()
        if not stripped:
            continue
        try:
            statuses.add(int(stripped))
        except ValueError as exc:
            raise ValueError(f"invalid status in --abort-statuses: {stripped}") from exc
    return statuses


def main() -> None:
    args = parse_args()
    candidates = read_jsonl(args.input)
    selected = candidates[args.offset :]
    if args.limit and args.limit > 0:
        selected = selected[: args.limit]

    url = args.base_url.rstrip("/") + "/counselor/assistant/query"
    abort_statuses = parse_statuses(args.abort_statuses)
    abort_sources = {source.strip() for source in args.abort_sources.split(",") if source.strip()}
    consecutive_failures = 0
    print(f"Loaded {len(candidates)} candidates. Selected {len(selected)}. Target: {url}")
    if not args.execute:
        for candidate in selected[:10]:
            print(json.dumps(build_request(candidate, args), ensure_ascii=False))
        print("Dry run only. Re-run with --execute to send requests.")
        return

    for index, candidate in enumerate(selected, start=1):
        body = build_request(candidate, args)
        started = time.perf_counter()
        status, response, attempts = post_with_retries(
            url,
            body,
            args.token,
            args.timeout_seconds,
            args.max_retries,
            args.retry_delay_seconds,
        )
        latency_ms = int((time.perf_counter() - started) * 1000)
        source = response_source(response)
        is_success = 200 <= status < 300
        consecutive_failures = 0 if is_success else consecutive_failures + 1
        append_jsonl(
            args.output,
            {
                "run_id": args.run_id,
                "candidate_id": candidate.get("candidate_id"),
                "child_id": body.get("childId"),
                "context_type": candidate.get("context_type"),
                "question": body.get("question"),
                "attempts": attempts,
                "http_status": status,
                "response_source": source,
                "latency_ms": latency_ms,
                "request": body,
                "response": response,
            },
        )
        print(
            f"{index}/{len(selected)} {candidate.get('candidate_id')} "
            f"status={status} source={source or '-'} attempts={attempts} latencyMs={latency_ms}"
        )
        if status in abort_statuses:
            raise SystemExit(
                f"Aborting run: status {status} is configured as fatal. "
                "Check token, authorization, child ownership, request schema, and backend URL."
            )
        if source in abort_sources:
            raise SystemExit(
                f"Aborting run: response source {source!r} is configured as fatal. "
                "Check whether the LLM server is reachable before collecting training data."
            )
        if (
            args.abort_after_consecutive_failures > 0
            and consecutive_failures >= args.abort_after_consecutive_failures
        ):
            raise SystemExit(
                "Aborting run: consecutive non-2xx responses reached "
                f"{consecutive_failures}. Check the latest rows in {args.output}."
            )
        if args.delay_seconds > 0:
            time.sleep(args.delay_seconds)


if __name__ == "__main__":
    main()
