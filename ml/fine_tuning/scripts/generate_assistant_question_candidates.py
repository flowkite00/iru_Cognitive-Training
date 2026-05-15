from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_OUTPUT = (
    REPO_ROOT
    / "ml"
    / "fine_tuning"
    / "data"
    / "question_candidates"
    / "assistant_question_candidates.seed.jsonl"
)

DOMAINS = [
    ("ATTENTION", "주의집중"),
    ("MEMORY", "기억력"),
    ("LANGUAGE", "언어"),
    ("PROBLEM_SOLVING", "문제해결"),
]

CONTEXT_TEMPLATES = {
    "RECENT_SUMMARY": [
        ("recent_overall", "최근 훈련에서 전반적으로 어떤 점을 가장 먼저 봐야 하나요?", "summary"),
        ("recent_strength", "최근 결과에서 강점으로 볼 수 있는 부분은 무엇인가요?", "strengths"),
        ("recent_weakness", "최근 결과에서 보완이 필요한 부분은 무엇인가요?", "weaknesses"),
        ("recent_counseling", "상담 때 최근 훈련 결과를 어떻게 설명하면 좋을까요?", "counselor_script"),
        ("recent_next_action", "다음 회차에서 우선 확인할 지표는 무엇인가요?", "next_action"),
        ("recent_attention_signal", "최근 주의집중 지표는 수행 결과와 함께 어떻게 해석하면 좋나요?", "evidence_based"),
        ("recent_risk_limit", "현재 데이터만으로 단정하면 안 되는 부분은 무엇인가요?", "limits"),
        ("recent_parent_note", "보호자에게 전달할 때 조심해서 표현해야 할 부분은 무엇인가요?", "safe_wording"),
    ],
    "DATE_SUMMARY": [
        ("date_overall", "해당 날짜 훈련 결과를 간단히 요약해 주세요.", "summary"),
        ("date_domain_compare", "해당 날짜에 영역별 차이가 어떻게 보이나요?", "domain_compare"),
        ("date_attention", "해당 날짜 주의집중 관련 지표에서 볼 점이 있나요?", "evidence_based"),
        ("date_fast_wrong", "해당 날짜에 빠르게 틀린 문제가 있다면 어떻게 봐야 하나요?", "pattern"),
        ("date_explain_parent", "해당 날짜 결과를 보호자에게 어떻게 설명하면 좋을까요?", "safe_wording"),
        ("date_next_session", "해당 날짜 결과를 바탕으로 다음 회차에서는 무엇을 확인하면 좋을까요?", "next_action"),
    ],
    "WRONG_PROBLEMS": [
        ("wrong_pattern", "최근 오답에서 반복되는 패턴이 있나요?", "pattern"),
        ("wrong_domain", "오답이 특정 영역에 몰려 있는지 봐 주세요.", "domain_compare"),
        ("wrong_fast", "너무 빨리 답해서 틀린 문제는 어떻게 해석해야 하나요?", "pattern"),
        ("wrong_changed", "답을 바꿨다가 틀린 문제는 어떻게 봐야 하나요?", "pattern"),
        ("wrong_practice", "오답을 줄이기 위해 다음 회차에 어떤 연습을 하면 좋을까요?", "next_action"),
        ("wrong_parent", "오답 결과를 보호자에게 설명할 때 어떤 표현이 안전할까요?", "safe_wording"),
    ],
    "PERIOD_TREND": [
        ("period_trend", "최근 한 달 추세를 보면 좋아지고 있나요, 나빠지고 있나요?", "trend"),
        ("period_three_months", "최근 3개월 동안 가장 눈에 띄는 변화는 무엇인가요?", "trend"),
        ("period_domain_shift", "기간 내 영역별 변화가 다르게 나타나는 부분이 있나요?", "domain_compare"),
        ("period_attention_shift", "기간 내 주의집중 지표 변화는 어떻게 봐야 하나요?", "trend"),
        ("period_consistency", "기간 내 수행이 안정적인지 변동이 큰지 봐 주세요.", "trend"),
        ("period_plan", "기간 추세를 바탕으로 다음 상담 계획은 어떻게 잡으면 좋을까요?", "next_action"),
    ],
    "GROWTH_COMPARISON": [
        ("growth_first_recent", "첫 회차와 최근 회차를 비교하면 어떤 성장이 보이나요?", "growth"),
        ("growth_domain", "처음보다 좋아진 영역과 아직 보완할 영역을 나눠 주세요.", "domain_compare"),
        ("growth_attention", "처음과 비교해 주의집중 관련 변화가 있나요?", "growth"),
        ("growth_parent", "성장 변화를 보호자에게 어떻게 설명하면 좋을까요?", "safe_wording"),
        ("growth_limit", "첫 회차와 최근 회차 비교만으로 조심해야 할 해석은 무엇인가요?", "limits"),
        ("growth_next", "성장 흐름을 이어가기 위한 다음 회차 목표를 제안해 주세요.", "next_action"),
    ],
    "LEVEL_RECOMMENDATION": [
        ("level_next", "다음 회차 난이도는 유지, 상향, 하향 중 무엇이 적절해 보이나요?", "recommendation"),
        ("level_reason", "추천 난이도의 근거를 지표 중심으로 설명해 주세요.", "evidence_based"),
        ("level_domain", "영역별로 난이도 조정이 다르게 필요할까요?", "domain_compare"),
        ("level_attention", "주의집중 지표를 난이도 추천에 어떻게 반영하면 좋을까요?", "recommendation"),
        ("level_guardrail", "난이도를 올리기 전에 확인해야 할 조건은 무엇인가요?", "limits"),
        ("level_parent", "난이도 조정 계획을 보호자에게 어떻게 설명하면 좋을까요?", "safe_wording"),
    ],
}

DOMAIN_TEMPLATES = [
    ("domain_summary", "{domain_name} 영역 결과를 상담 관점에서 요약해 주세요.", "summary"),
    ("domain_low", "{domain_name} 영역이 낮게 보이면 어떤 보완 방향을 먼저 봐야 하나요?", "next_action"),
    ("domain_high", "{domain_name} 영역이 높게 나온 경우 강점으로 어떻게 설명할 수 있나요?", "strengths"),
    ("domain_compare", "{domain_name} 영역을 다른 영역과 비교해서 설명해 주세요.", "domain_compare"),
    ("domain_parent", "{domain_name} 영역 결과를 보호자에게 안전하게 설명하는 문장을 제안해 주세요.", "safe_wording"),
]


def build_candidates() -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    index = 1

    for context_type, templates in CONTEXT_TEMPLATES.items():
        for scenario_id, question, answer_shape in templates:
            rows.append(
                candidate(
                    index=index,
                    context_type=context_type,
                    scenario_id=scenario_id,
                    question=question,
                    answer_shape=answer_shape,
                    tags=[context_type.lower(), answer_shape],
                )
            )
            index += 1

        for domain_code, domain_name in DOMAINS:
            for scenario_id, template, answer_shape in DOMAIN_TEMPLATES:
                rows.append(
                    candidate(
                        index=index,
                        context_type=context_type,
                        scenario_id=f"{scenario_id}_{domain_code.lower()}",
                        question=template.format(domain_name=domain_name),
                        answer_shape=answer_shape,
                        domain_code=domain_code,
                        domain_name=domain_name,
                        tags=[context_type.lower(), domain_code.lower(), answer_shape],
                    )
                )
                index += 1

    return rows


def candidate(
    *,
    index: int,
    context_type: str,
    scenario_id: str,
    question: str,
    answer_shape: str,
    tags: list[str],
    domain_code: str | None = None,
    domain_name: str | None = None,
) -> dict[str, Any]:
    return {
        "candidate_id": f"assistant-q-{index:04d}",
        "use_case": "COUNSELOR_ASSISTANT",
        "source": "template_generated",
        "review_status": "PENDING",
        "context_type": context_type,
        "difficulty": difficulty(answer_shape, context_type),
        "domain_code": domain_code,
        "domain_name": domain_name,
        "scenario_id": scenario_id,
        "question": question,
        "expected_answer_shape": answer_shape,
        "required_context_features": required_context_features(context_type, answer_shape),
        "safety_tags": ["no_diagnosis", "evidence_only", "mention_limits_if_sparse"],
        "review_priority": review_priority(answer_shape),
        "tags": tags,
        "request_patch": {
            "contextType": context_type,
            "question": question,
        },
    }


def difficulty(answer_shape: str, context_type: str) -> str:
    if answer_shape in {"limits", "safe_wording"}:
        return "edge"
    if context_type in {"PERIOD_TREND", "GROWTH_COMPARISON", "LEVEL_RECOMMENDATION"}:
        return "advanced"
    if answer_shape in {"pattern", "domain_compare", "recommendation"}:
        return "intermediate"
    return "basic"


def required_context_features(context_type: str, answer_shape: str) -> list[str]:
    features = ["sessionSummary", "domainSummaries", "evidence"]
    if context_type == "WRONG_PROBLEMS" or answer_shape == "pattern":
        features.append("wrongProblems")
    if context_type == "PERIOD_TREND":
        features.extend(["periodBuckets", "domainTrends"])
    if context_type == "GROWTH_COMPARISON":
        features.append("firstAndRecentSessions")
    if context_type == "LEVEL_RECOMMENDATION":
        features.append("ruleBasedRecommendation")
    return features


def review_priority(answer_shape: str) -> str:
    if answer_shape in {"limits", "safe_wording", "recommendation"}:
        return "high"
    return "normal"


def write_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as file:
        for row in rows:
            file.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate counselor assistant question candidates for review and batch answering."
    )
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--limit", type=int, default=0, help="Optional max number of rows to write.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    rows = build_candidates()
    if args.limit and args.limit > 0:
        rows = rows[: args.limit]
    write_jsonl(args.output, rows)
    print(f"Wrote {len(rows)} question candidates to {args.output}")


if __name__ == "__main__":
    main()
