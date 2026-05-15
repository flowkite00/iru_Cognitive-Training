from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[3]
FINE_TUNING_ROOT = REPO_ROOT / "ml" / "fine_tuning"
SYNTHETIC_DIR = FINE_TUNING_ROOT / "data" / "synthetic"
EXPORT_DIR = FINE_TUNING_ROOT / "data" / "exports"

SESSION_REPORT_SYSTEM_PROMPT = (
    "You write Korean counselor reports from child training result JSON. "
    "Use only observed training data. Do not diagnose or invent facts. Return valid JSON."
)

ASSISTANT_SYSTEM_PROMPT = (
    "You are an AI assistant for child training counselors. Answer in Korean. "
    "Use only provided context. Do not diagnose or invent facts. Return JSON."
)

DOMAINS = [
    ("ATTENTION", "주의집중"),
    ("MEMORY", "기억력"),
    ("LANGUAGE", "언어"),
    ("PROBLEM_SOLVING", "문제해결"),
]

SCENARIOS = [
    ("balanced_high", "전 영역 고르게 우수"),
    ("low_problem_solving", "문제해결만 낮음"),
    ("low_memory", "기억력만 낮음"),
    ("low_language", "언어만 낮음"),
    ("good_attention_fast_wrong", "주의력은 좋지만 빠른 오답 많음"),
    ("high_away_ratio", "주의집중 이탈 많음"),
    ("low_attention_confidence", "attention data 신뢰도 낮음"),
    ("recent_upward_trend", "최근 3회 상승 추세"),
    ("recent_downward_trend", "최근 3회 하락 추세"),
    ("insufficient_data", "데이터 부족"),
]

FORBIDDEN_TERMS = [
    "ADHD",
    "장애",
    "진단",
    "지능 낮음",
    "위험군",
    "정상",
    "비정상",
]


def ensure_parent(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)


def write_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    ensure_parent(path)
    with path.open("w", encoding="utf-8", newline="\n") as file:
        for row in rows:
            file.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")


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
                raise ValueError(f"{path}:{line_no}: invalid JSONL line: {exc}") from exc
    return rows


def output_path(default_name: str) -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--output",
        type=Path,
        default=SYNTHETIC_DIR / default_name,
        help="Path to write JSONL output.",
    )
    return parser


def chat_line(
    system_prompt: str,
    user_content: str,
    assistant_content: dict[str, Any],
    metadata: dict[str, Any],
) -> dict[str, Any]:
    return {
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
            {
                "role": "assistant",
                "content": json.dumps(assistant_content, ensure_ascii=False, separators=(",", ":")),
            },
        ],
        "metadata": metadata,
    }


def scenario_index(scenario_id: str) -> int:
    for index, (candidate_id, _) in enumerate(SCENARIOS, start=1):
        if candidate_id == scenario_id:
            return index
    raise ValueError(f"Unknown scenario id: {scenario_id}")

