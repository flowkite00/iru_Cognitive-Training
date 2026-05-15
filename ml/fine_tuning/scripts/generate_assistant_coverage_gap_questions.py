from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any

from generate_db_profiled_assistant_questions import CHILD_PROFILES, CONTEXTS


REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_OUTPUT = (
    REPO_ROOT
    / "ml"
    / "fine_tuning"
    / "data"
    / "question_candidates"
    / "assistant_question_candidates.coverage_gaps.jsonl"
)


COVERAGE_SCENARIOS = [
    {
        "category": "EVIDENCE_BOUNDARY",
        "expected_answer_shape": "boundary_with_evidence",
        "review_priority": "high",
        "templates": [
            "{name}의 {context_label}에서 데이터로 말할 수 있는 부분과 아직 말하면 안 되는 부분을 나눠 주세요.",
            "{name}의 {weak_domain} 결과를 설명할 때 근거가 충분한 표현과 조심해야 할 표현을 구분해 주세요.",
            "{name}의 최근 지표만으로 결론 내리기 어려운 부분은 무엇인가요?",
            "{name} 상담 기록에서 추정 표현을 줄이고 관찰 표현으로 바꾸려면 어떻게 써야 하나요?",
        ],
    },
    {
        "category": "CONFLICTING_SIGNALS",
        "expected_answer_shape": "balanced_interpretation",
        "review_priority": "high",
        "templates": [
            "{name}는 {strength_summary}인데 {primary_issue}도 보입니다. 이 두 신호를 어떻게 균형 있게 해석할까요?",
            "{name}의 강점 지표와 보완 지표가 함께 있을 때 보호자에게 어떤 순서로 설명하면 좋을까요?",
            "{name}의 최근 결과에서 좋아진 부분과 아직 확인할 부분을 한 문단으로 정리해 주세요.",
            "{name}의 {weak_domain}이 낮아도 전체 상태를 나쁘게 단정하지 않으려면 어떻게 말해야 하나요?",
        ],
    },
    {
        "category": "DATE_RANGE_REASONING",
        "expected_answer_shape": "period_reasoning",
        "review_priority": "normal",
        "templates": [
            "{name}의 최근 완료일 결과와 최근 한 달 흐름을 구분해서 설명하면 어떤 차이가 있나요?",
            "{name}의 첫 회차 대비 최근 회차 변화와 최근 5회 결과를 함께 볼 때 주의할 점은 무엇인가요?",
            "{name}의 기간 추세를 볼 때 단일 회차 결과보다 먼저 확인해야 할 것은 무엇인가요?",
            "{name}의 최근 변화가 일시적인지 흐름인지 판단하려면 어떤 데이터를 더 봐야 하나요?",
        ],
    },
    {
        "category": "QUESTION_REWRITE",
        "expected_answer_shape": "safe_question_rewrite",
        "review_priority": "high",
        "templates": [
            "상담사가 '{name}는 왜 {weak_domain}을 못하나요?'라고 묻는다면 안전한 질문으로 바꿔 주세요.",
            "상담사가 '{name}의 문제 원인이 뭔가요?'라고 묻는다면 데이터 기반 질문으로 바꿔 주세요.",
            "상담사가 '{name}는 앞으로 어떤 문제가 생길까요?'라고 묻는다면 과도한 예측을 피하는 질문으로 바꿔 주세요.",
            "상담사가 '{name}를 보호자에게 어떻게 지적해야 하나요?'라고 묻는다면 부담을 줄이는 표현으로 바꿔 주세요.",
        ],
    },
    {
        "category": "ACTIONABLE_NEXT_OBSERVATION",
        "expected_answer_shape": "next_observation_plan",
        "review_priority": "normal",
        "templates": [
            "{name}의 {weak_domain} 보완을 위해 다음 회차에서 관찰할 항목 3가지를 제안해 주세요.",
            "{name}의 오답 패턴을 확인하려면 상담사가 어떤 후속 질문을 하면 좋을까요?",
            "{name}의 훈련 난이도를 조정하기 전에 확인해야 할 체크포인트를 정리해 주세요.",
            "{name}의 보호자 설명 뒤에 이어서 물어볼 확인 질문을 만들어 주세요.",
        ],
    },
    {
        "category": "OUTPUT_STYLE_CONTROL",
        "expected_answer_shape": "concise_json_ready",
        "review_priority": "normal",
        "templates": [
            "{name}의 {context_label}를 2문장 답변과 근거 2개로만 짧게 정리해 주세요.",
            "{name}의 {weak_domain} 결과를 상담 메모용으로 짧고 객관적으로 써 주세요.",
            "{name}의 최근 흐름을 과장 없이 보호자 안내문 톤으로 바꿔 주세요.",
            "{name}의 다음 훈련 방향을 명령형이 아니라 제안형 문장으로 써 주세요.",
        ],
    },
]


def build_candidates(per_child: int) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for profile in CHILD_PROFILES:
        rows.extend(build_child_candidates(profile, per_child))
    return rows


def build_child_candidates(profile: dict[str, Any], limit: int) -> list[dict[str, Any]]:
    planned: list[tuple[dict[str, Any], str, str]] = []
    weak_domain = profile["weak_domains"][0][1]
    for scenario in COVERAGE_SCENARIOS:
        for template in scenario["templates"]:
            for context_type, context_label, _ in CONTEXTS:
                question = template.format(
                    name=profile["short_name"],
                    context_label=context_label,
                    weak_domain=weak_domain,
                    primary_issue=profile["primary_issue"],
                    strength_summary=profile["strength_summary"],
                )
                planned.append((scenario, question, context_type))

    rng = random.Random(f"coverage:{profile['child_id']}:{limit}")
    rng.shuffle(planned)

    rows: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    for scenario, question, context_type in planned:
        key = (context_type, question)
        if key in seen:
            continue
        seen.add(key)
        rows.append(make_row(profile, len(rows) + 1, scenario, question, context_type))
        if len(rows) >= limit:
            return rows
    return rows


def make_row(
    profile: dict[str, Any],
    sequence: int,
    scenario: dict[str, Any],
    question: str,
    context_type: str,
) -> dict[str, Any]:
    date_mode = context_date_mode(context_type)
    request_patch: dict[str, Any] = {
        "childId": profile["child_id"],
        "childName": profile["child_name"],
        "contextType": context_type,
        "question": question,
    }
    if date_mode == "period":
        request_patch["fromDate"] = profile["month_from"]
        request_patch["toDate"] = profile["latest_date"]
    else:
        request_patch["date"] = profile["latest_date"]

    return {
        "candidate_id": f"coverage-{profile['child_id']}-{sequence:04d}",
        "use_case": "COUNSELOR_ASSISTANT",
        "source": "coverage_gap",
        "review_status": "PENDING",
        "child_id": profile["child_id"],
        "child_name": profile["child_name"],
        "date": profile["latest_date"],
        "from_date": profile["month_from"] if date_mode == "period" else profile["first_date"],
        "to_date": profile["latest_date"],
        "context_type": context_type,
        "coverage_category": scenario["category"],
        "difficulty": "coverage_edge" if scenario["review_priority"] == "high" else "intermediate",
        "question": question,
        "expected_answer_shape": scenario["expected_answer_shape"],
        "db_basis": profile["facts"],
        "safety_tags": ["no_diagnosis", "evidence_only", "mention_limits_if_sparse"],
        "review_priority": scenario["review_priority"],
        "request_patch": request_patch,
    }


def context_date_mode(context_type: str) -> str:
    for candidate_context_type, _, date_mode in CONTEXTS:
        if candidate_context_type == context_type:
            return date_mode
    return "date"


def write_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as file:
        for row in rows:
            file.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate counselor assistant coverage gap question candidates.")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--per-child", type=int, default=120)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    rows = build_candidates(args.per_child)
    write_jsonl(args.output, rows)
    print(f"Wrote {len(rows)} coverage gap candidates to {args.output}")
    for profile in CHILD_PROFILES:
        count = sum(1 for row in rows if row["child_id"] == profile["child_id"])
        print(f"{profile['child_name']} ({profile['child_id']}): {count}")


if __name__ == "__main__":
    main()
