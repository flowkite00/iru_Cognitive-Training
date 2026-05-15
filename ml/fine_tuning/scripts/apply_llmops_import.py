from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from synthetic_common import EXPORT_DIR, read_jsonl


DEFAULT_INPUT = EXPORT_DIR / "assistant-qa-local-reviewed-v1.llmops-import.jsonl"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Dry-run or apply prepared llm_ops import JSONL to Postgres."
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--database-url", default="")
    parser.add_argument("--execute", action="store_true")
    args = parser.parse_args()

    rows = read_jsonl(args.input)
    validate_rows(rows)
    summary = summarize(rows)

    if not args.execute:
        print(json.dumps({"status": "DRY_RUN_OK", **summary}, ensure_ascii=False, indent=2))
        return

    if not args.database_url:
        raise SystemExit("--database-url is required with --execute")
    apply_rows(args.database_url, rows)
    print(json.dumps({"status": "APPLIED", **summary}, ensure_ascii=False, indent=2))


def validate_rows(rows: list[dict[str, Any]]) -> None:
    if not rows:
        raise SystemExit("Import file is empty.")
    seen: set[int] = set()
    for index, row in enumerate(rows, start=1):
        call = row.get("llm_call_logs")
        review = row.get("llm_response_reviews")
        if not isinstance(call, dict) or not isinstance(review, dict):
            raise SystemExit(f"line {index}: expected llm_call_logs and llm_response_reviews objects")
        call_id = call.get("llm_call_id")
        if not isinstance(call_id, int):
            raise SystemExit(f"line {index}: llm_call_logs.llm_call_id must be an integer")
        if call_id in seen:
            raise SystemExit(f"line {index}: duplicated llm_call_id {call_id}")
        seen.add(call_id)
        if review.get("llm_call_id") != call_id:
            raise SystemExit(f"line {index}: review llm_call_id does not match call llm_call_id")
        if call.get("use_case") not in {"COUNSELOR_ASSISTANT", "SESSION_REPORT"}:
            raise SystemExit(f"line {index}: unsupported use_case {call.get('use_case')}")
        if call.get("status") != "SUCCESS":
            raise SystemExit(f"line {index}: unsupported status {call.get('status')}")
        if call.get("source") not in {"live_llm", "persisted_llm"}:
            raise SystemExit(f"line {index}: unsupported source {call.get('source')}")
        if review.get("review_status") not in {"APPROVED", "EDITED"}:
            raise SystemExit(f"line {index}: unsupported review_status {review.get('review_status')}")
        if review.get("is_training_approved") is not True:
            raise SystemExit(f"line {index}: review is not training-approved")


def summarize(rows: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "input_rows": len(rows),
        "call_id_min": min(row["llm_call_logs"]["llm_call_id"] for row in rows),
        "call_id_max": max(row["llm_call_logs"]["llm_call_id"] for row in rows),
        "model_counts": count_by(rows, lambda row: row["llm_call_logs"].get("model_name")),
        "review_status_counts": count_by(rows, lambda row: row["llm_response_reviews"].get("review_status")),
        "fk_null_counts": {
            "child_id": sum(1 for row in rows if row["llm_call_logs"].get("child_id") is None),
            "training_session_id": sum(
                1 for row in rows if row["llm_call_logs"].get("training_session_id") is None
            ),
        },
    }


def apply_rows(database_url: str, rows: list[dict[str, Any]]) -> None:
    driver = load_driver()
    with driver.connect(database_url) as connection:
        with connection.cursor() as cursor:
            ensure_tables(cursor)
            for row in rows:
                upsert_call(cursor, row["llm_call_logs"])
                upsert_review(cursor, row["llm_response_reviews"])
            reset_llm_call_sequence(cursor)
        connection.commit()


def load_driver() -> Any:
    try:
        import psycopg

        return psycopg
    except ImportError:
        try:
            import psycopg2

            return psycopg2
        except ImportError as exc:
            raise SystemExit(
                "Installing psycopg or psycopg2 is required for --execute. "
                "Dry-run mode does not need a database driver."
            ) from exc


def ensure_tables(cursor: Any) -> None:
    cursor.execute(
        """
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN ('llm_call_logs', 'llm_response_reviews')
        """
    )
    found = {row[0] for row in cursor.fetchall()}
    missing = {"llm_call_logs", "llm_response_reviews"} - found
    if missing:
        raise SystemExit(f"Missing llm_ops tables: {', '.join(sorted(missing))}")


def upsert_call(cursor: Any, call: dict[str, Any]) -> None:
    cursor.execute(
        """
        INSERT INTO public.llm_call_logs (
            llm_call_id,
            use_case,
            target_type,
            target_id,
            child_id,
            counselor_id,
            training_session_id,
            model_provider,
            model_name,
            prompt_version,
            contract_version,
            status,
            source,
            request_json,
            input_snapshot_json,
            raw_response_json,
            parsed_output_json,
            created_at,
            completed_at
        )
        VALUES (
            %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
            %s::jsonb, %s::jsonb, %s::jsonb, %s::jsonb, %s::timestamp, %s::timestamp
        )
        ON CONFLICT (llm_call_id) DO UPDATE SET
            use_case = EXCLUDED.use_case,
            target_type = EXCLUDED.target_type,
            target_id = EXCLUDED.target_id,
            child_id = EXCLUDED.child_id,
            counselor_id = EXCLUDED.counselor_id,
            training_session_id = EXCLUDED.training_session_id,
            model_provider = EXCLUDED.model_provider,
            model_name = EXCLUDED.model_name,
            prompt_version = EXCLUDED.prompt_version,
            contract_version = EXCLUDED.contract_version,
            status = EXCLUDED.status,
            source = EXCLUDED.source,
            request_json = EXCLUDED.request_json,
            input_snapshot_json = EXCLUDED.input_snapshot_json,
            raw_response_json = EXCLUDED.raw_response_json,
            parsed_output_json = EXCLUDED.parsed_output_json,
            completed_at = EXCLUDED.completed_at
        """,
        (
            call.get("llm_call_id"),
            call.get("use_case"),
            call.get("target_type"),
            call.get("target_id"),
            call.get("child_id"),
            call.get("counselor_id"),
            call.get("training_session_id"),
            call.get("model_provider"),
            call.get("model_name"),
            call.get("prompt_version"),
            call.get("contract_version"),
            call.get("status"),
            call.get("source"),
            json_text(call.get("request_json")),
            json_text(call.get("input_snapshot_json")),
            json_text(call.get("raw_response_json")),
            json_text(call.get("parsed_output_json")),
            call.get("created_at"),
            call.get("completed_at"),
        ),
    )


def upsert_review(cursor: Any, review: dict[str, Any]) -> None:
    cursor.execute(
        """
        SELECT review_id
        FROM public.llm_response_reviews
        WHERE llm_call_id = %s
        ORDER BY review_id
        LIMIT 1
        """,
        (review.get("llm_call_id"),),
    )
    existing = cursor.fetchone()
    values = (
        review.get("reviewer_counselor_id"),
        review.get("review_status"),
        review.get("quality_score"),
        review.get("safety_score"),
        review.get("factuality_score"),
        json_text(review.get("original_output_json")),
        json_text(review.get("reviewed_output_json")),
        review.get("reviewer_note"),
        review.get("is_training_approved"),
        review.get("reviewed_at"),
    )
    if existing:
        cursor.execute(
            """
            UPDATE public.llm_response_reviews
            SET reviewer_counselor_id = %s,
                review_status = %s,
                quality_score = %s,
                safety_score = %s,
                factuality_score = %s,
                original_output_json = %s::jsonb,
                reviewed_output_json = %s::jsonb,
                reviewer_note = %s,
                is_training_approved = %s,
                reviewed_at = %s::timestamp
            WHERE review_id = %s
            """,
            (*values, existing[0]),
        )
        return

    cursor.execute(
        """
        INSERT INTO public.llm_response_reviews (
            llm_call_id,
            reviewer_counselor_id,
            review_status,
            quality_score,
            safety_score,
            factuality_score,
            original_output_json,
            reviewed_output_json,
            reviewer_note,
            is_training_approved,
            reviewed_at
        )
        VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb, %s::jsonb, %s, %s, %s::timestamp)
        """,
        (review.get("llm_call_id"), *values),
    )


def reset_llm_call_sequence(cursor: Any) -> None:
    cursor.execute(
        """
        SELECT setval(
            pg_get_serial_sequence('public.llm_call_logs', 'llm_call_id'),
            COALESCE((SELECT MAX(llm_call_id) FROM public.llm_call_logs), 1),
            true
        )
        """
    )


def json_text(value: Any) -> str:
    return json.dumps(value if value is not None else {}, ensure_ascii=False, separators=(",", ":"))


def count_by(rows: list[dict[str, Any]], key_fn: Any) -> dict[str, int]:
    counts: dict[str, int] = {}
    for row in rows:
        key = str(key_fn(row))
        counts[key] = counts.get(key, 0) + 1
    return dict(sorted(counts.items(), key=lambda item: (-item[1], item[0])))


if __name__ == "__main__":
    main()
