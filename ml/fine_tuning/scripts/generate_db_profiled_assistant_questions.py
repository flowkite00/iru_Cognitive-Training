from __future__ import annotations

import argparse
import json
import random
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_OUTPUT = (
    REPO_ROOT
    / "ml"
    / "fine_tuning"
    / "data"
    / "question_candidates"
    / "assistant_question_candidates.db_profiled_large.jsonl"
)

DOMAINS = [
    ("ATTENTION", "주의력"),
    ("MEMORY", "기억력"),
    ("LANGUAGE", "언어"),
    ("PROBLEM_SOLVING", "문제해결"),
]

CHILD_PROFILES = [
    {
        "child_id": 502,
        "child_name": "임태호",
        "short_name": "태호",
        "latest_date": "2026-05-11",
        "first_date": "2026-01-14",
        "month_from": "2026-04-13",
        "completed_sessions": 51,
        "weak_domains": [("PROBLEM_SOLVING", "문제해결")],
        "strong_domains": [("ATTENTION", "주의력"), ("MEMORY", "기억력"), ("LANGUAGE", "언어")],
        "watch_domains": [("PROBLEM_SOLVING", "문제해결"), ("ATTENTION", "주의력")],
        "games": [
            ("PROBLEM_SOLVING", "문제해결", "퍼즐 맞추기", "최근 8회 평균 정확도 0.500"),
            ("PROBLEM_SOLVING", "문제해결", "레이븐 매트릭스", "최근 8회 평균 정확도 0.500"),
            ("PROBLEM_SOLVING", "문제해결", "하노이 탑", "최근 8회 평균 정확도 0.500"),
            ("ATTENTION", "주의력", "소리 나면 탭하기", "최근 8회 평균 정확도 0.875"),
            ("MEMORY", "기억력", "별 위치 기억하기", "최근 8회 평균 정확도 0.875"),
            ("LANGUAGE", "언어", "추론 퀴즈", "최근 8회 평균 정확도 0.875"),
        ],
        "facts": [
            "최근 5회 문제해결 평균 정확도 0.275",
            "최근 5회 문제해결 오답 29개",
            "최근 5회 주의/기억/언어 평균 정확도 0.875",
            "최근 5회 final attention 평균 86.4",
            "최근 away ratio 0.040으로 안정",
            "첫 5회 대비 최근 5회 attention 57.0에서 87.0으로 상승",
            "문제해결은 최근 5회 63.0으로 상대적으로 낮음",
        ],
        "primary_issue": "문제해결 영역이 다른 영역보다 낮고 오답이 집중됨",
        "strength_summary": "주의력, 기억력, 언어는 최근 안정적인 편",
        "risk_summary": "주의집중 문제로 단정하기보다 문제해결 과제 특성과 오답 패턴을 함께 확인해야 함",
    },
    {
        "child_id": 511,
        "child_name": "오유빈",
        "short_name": "유빈",
        "latest_date": "2026-05-07",
        "first_date": "2026-01-12",
        "month_from": "2026-04-07",
        "completed_sessions": 34,
        "weak_domains": [("MEMORY", "기억력"), ("LANGUAGE", "언어")],
        "strong_domains": [("PROBLEM_SOLVING", "문제해결"), ("ATTENTION", "주의력")],
        "watch_domains": [("MEMORY", "기억력"), ("LANGUAGE", "언어"), ("PROBLEM_SOLVING", "문제해결")],
        "games": [
            ("LANGUAGE", "언어", "상황에 맞는 말하기", "최근 8회 평균 정확도 0.750"),
            ("LANGUAGE", "언어", "추론 퀴즈", "최근 8회 평균 정확도 0.750"),
            ("LANGUAGE", "언어", "어휘 맥락 퀴즈", "최근 8회 평균 정확도 0.750"),
            ("MEMORY", "기억력", "숫자 순서 기억하기", "최근 8회 평균 정확도 0.750"),
            ("MEMORY", "기억력", "별 위치 기억하기", "최근 8회 평균 정확도 0.781"),
            ("PROBLEM_SOLVING", "문제해결", "퍼즐 맞추기", "최근 8회 평균 정확도 0.875"),
        ],
        "facts": [
            "최근 5회 기억력 평균 정확도 0.667",
            "최근 5회 언어 평균 정확도 0.750",
            "최근 5회 문제해결 평균 정확도 0.967",
            "최근 5회 주의력 평균 정확도 0.933",
            "기억력 오답 20개, 언어 오답 15개",
            "too fast wrong은 거의 없고 답 변경 후 오답이 많음",
            "첫 5회 대비 문제해결 68.4에서 75.6으로 상승",
        ],
        "primary_issue": "기억력과 언어 영역에서 오답이 상대적으로 많음",
        "strength_summary": "주의력과 문제해결은 상대적으로 강점",
        "risk_summary": "빠른 반응 문제로 단정하기보다 답 변경 패턴과 과제 이해를 함께 확인해야 함",
    },
    {
        "child_id": 512,
        "child_name": "김유림",
        "short_name": "유림",
        "latest_date": "2026-05-08",
        "first_date": "2026-01-13",
        "month_from": "2026-04-08",
        "completed_sessions": 34,
        "weak_domains": [("MEMORY", "기억력"), ("ATTENTION", "주의력")],
        "strong_domains": [("LANGUAGE", "언어"), ("PROBLEM_SOLVING", "문제해결")],
        "watch_domains": [("MEMORY", "기억력"), ("ATTENTION", "주의력"), ("LANGUAGE", "언어")],
        "games": [
            ("LANGUAGE", "언어", "상황에 맞는 말하기", "최근 8회 평균 정확도 0.750"),
            ("MEMORY", "기억력", "숫자 순서 기억하기", "최근 8회 평균 정확도 0.750"),
            ("MEMORY", "기억력", "별 위치 기억하기", "최근 8회 평균 정확도 0.750"),
            ("MEMORY", "기억력", "N-BACK", "최근 8회 평균 정확도 0.750"),
            ("ATTENTION", "주의력", "그림자 찾기", "최근 8회 평균 정확도 0.781"),
            ("LANGUAGE", "언어", "추론 퀴즈", "최근 8회 평균 정확도 0.844"),
        ],
        "facts": [
            "최근 5회 기억력 평균 정확도 0.667",
            "최근 5회 주의력 평균 정확도 0.750",
            "최근 5회 언어 평균 정확도 0.933",
            "최근 away ratio 0.110~0.150",
            "기억력 오답 20개, 주의력 오답 15개",
            "첫 5회 대비 attention 65.6에서 75.4로 상승",
            "첫 5회 대비 memory 60.6에서 70.4로 상승",
        ],
        "primary_issue": "기억력과 주의력 영역을 함께 관찰할 필요가 있음",
        "strength_summary": "언어 영역은 상대적으로 강점",
        "risk_summary": "이탈 비율과 기억력 결과의 관계를 단정하지 않고 같이 관찰해야 함",
    },
]

CONTEXTS = [
    ("RECENT_SUMMARY", "최근 결과", "date"),
    ("DATE_SUMMARY", "최근 완료일 결과", "date"),
    ("WRONG_PROBLEMS", "최근 오답", "date"),
    ("PERIOD_TREND", "최근 한 달 추세", "period"),
    ("GROWTH_COMPARISON", "첫 회차와 최근 회차 비교", "date"),
    ("LEVEL_RECOMMENDATION", "다음 난이도 추천", "date"),
]

CONTEXT_WEIGHTS = {
    "RECENT_SUMMARY": 220,
    "DATE_SUMMARY": 160,
    "WRONG_PROBLEMS": 180,
    "PERIOD_TREND": 190,
    "GROWTH_COMPARISON": 120,
    "LEVEL_RECOMMENDATION": 130,
}

INTENTS = [
    ("summary", "상담 기록용으로 요약"),
    ("parent", "보호자에게 설명"),
    ("evidence", "근거 중심으로 설명"),
    ("next_action", "다음 회차에서 확인할 점 제안"),
    ("caution", "단정하지 말아야 할 점 정리"),
    ("compare", "강점과 보완점을 비교"),
    ("pattern", "반복 패턴 확인"),
    ("priority", "우선순위 정하기"),
    ("question_followup", "상담사가 추가로 확인할 질문 제안"),
    ("short_script", "상담 때 바로 말할 수 있는 문장 작성"),
    ("risk_check", "위험한 표현을 피하는 방식 정리"),
    ("decision_support", "상담사 의사결정 보조"),
]

ANGLES = [
    "정확도",
    "오답 수",
    "답 변경",
    "반응 시간",
    "주의집중 지표",
    "이탈 비율",
    "최근 상승 여부",
    "최근 정체 여부",
    "강점 유지",
    "보완 우선순위",
    "과제 난이도",
]

QUESTION_FORMS = [
    "{name}의 {context_label}에서 {topic}을 상담사가 어떻게 해석하면 좋을까요?",
    "{name}의 {context_label}를 보면 {topic}이 눈에 띕니다. 근거와 함께 설명해 주세요.",
    "{name}에게 {topic} 관련해서 다음 회차에 무엇을 확인하면 좋을까요?",
    "{name}의 {topic}을 보호자에게 부담스럽지 않게 설명하려면 어떻게 말하면 좋을까요?",
    "{name}의 {context_label}에서 {topic}만 보고 원인을 단정하지 않으려면 어떤 표현을 써야 하나요?",
    "{name}의 {context_label}를 상담 기록에 남긴다면 {topic}을 어떤 문장으로 정리하면 좋을까요?",
    "{name}의 {topic}에 대해 강점과 보완점을 나눠서 알려 주세요.",
    "{name}의 {topic}을 기준으로 훈련 난이도나 다음 활동을 조정해야 할까요?",
    "{name}의 {context_label}에서 {topic}과 관련된 반복 패턴이 있는지 봐 주세요.",
    "{name}의 {topic}을 상담사가 바로 확인할 수 있는 체크포인트로 바꿔 주세요.",
    "{name}의 {context_label}를 바탕으로 {topic}에 대한 짧은 상담 멘트를 만들어 주세요.",
    "{name}의 {topic}을 설명할 때 데이터로 확인된 부분과 아직 확인되지 않은 부분을 구분해 주세요.",
]

TOPIC_FRAMES = [
    "{domain_name} 영역의 수행",
    "{domain_name} 영역의 오답",
    "{domain_name} 영역의 반응 시간",
    "{domain_name} 영역의 답 변경 패턴",
    "{domain_name} 영역과 다른 영역의 차이",
    "{domain_name} 영역의 다음 훈련 방향",
    "{game_name} 게임 결과",
    "{game_name}에서 나타난 오답",
    "{game_name}의 난이도 조정 가능성",
    "{game_name} 결과를 보호자에게 설명하는 방식",
    "{primary_issue}",
    "{strength_summary}",
    "{risk_summary}",
    "주의집중 지표와 수행 결과의 차이",
    "최근 5회에서 보이는 변화",
    "첫 회차와 최근 회차의 차이",
    "최근 한 달 동안의 흐름",
]


def build_candidates(per_child: int) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for profile in CHILD_PROFILES:
        rows.extend(build_child_candidates(profile, per_child))
    return rows


def build_child_candidates(profile: dict[str, Any], limit: int) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    seen: set[str] = set()
    sequence = 1
    total_weight = sum(CONTEXT_WEIGHTS[context_type] for context_type, _, _ in CONTEXTS)
    context_targets: list[int] = []
    remaining = limit
    for context_index, (context_type, _, _) in enumerate(CONTEXTS):
        if context_index == len(CONTEXTS) - 1:
            target = remaining
        else:
            target = round(limit * CONTEXT_WEIGHTS[context_type] / total_weight)
            remaining -= target
        context_targets.append(target)

    for context_index, (context_type, context_label, date_mode) in enumerate(CONTEXTS):
        context_target = context_targets[context_index]
        sequence = build_context_candidates(
            rows,
            seen,
            profile,
            sequence,
            context_type,
            context_label,
            date_mode,
            context_target,
        )
        if len(rows) >= limit:
            return rows[:limit]

    return rows[:limit]


def build_context_candidates(
    rows: list[dict[str, Any]],
    seen: set[str],
    profile: dict[str, Any],
    sequence: int,
    context_type: str,
    context_label: str,
    date_mode: str,
    context_target: int,
) -> int:
    context_start = len(rows)
    domain_pool = unique_domains(profile)
    game_pool = profile["games"]
    planned_questions: list[
        tuple[str, str, str, str, str, str | None, str, str | None]
    ] = []

    for intent_id, intent_label in INTENTS:
        for angle in ANGLES:
            for domain_code, domain_name in domain_pool:
                domain_topic = f"{domain_name} {angle}"
                if intent_id == "summary":
                    forms = [
                        form.format(
                            name=profile["short_name"],
                            context_label=context_label,
                            topic=domain_topic,
                        )
                        for form in QUESTION_FORMS
                    ]
                else:
                    forms = [
                        question_from_intent(
                            profile["short_name"],
                            context_label,
                            domain_topic,
                            intent_id,
                            angle,
                        )
                    ]
                for question in forms:
                    planned_questions.append(
                        (
                            question,
                            intent_id,
                            intent_label,
                            domain_code,
                            domain_name,
                            None,
                            angle,
                            None,
                        )
                    )

            for domain_code, domain_name, game_name, game_fact in game_pool:
                for topic_frame in TOPIC_FRAMES:
                    topic = topic_frame.format(
                        domain_name=domain_name,
                        game_name=game_name,
                        primary_issue=profile["primary_issue"],
                        strength_summary=profile["strength_summary"],
                        risk_summary=profile["risk_summary"],
                    )
                    question = question_from_intent(
                        profile["short_name"],
                        context_label,
                        topic,
                        intent_id,
                        angle,
                    )
                    planned_questions.append(
                        (
                            question,
                            intent_id,
                            intent_label,
                            domain_code,
                            domain_name,
                            game_name,
                            angle,
                            game_fact,
                        )
                    )

    rng = random.Random(f"{profile['child_id']}:{context_type}:{context_target}")
    rng.shuffle(planned_questions)

    for (
        question,
        intent_id,
        intent_label,
        domain_code,
        domain_name,
        game_name,
        angle,
        extra_fact,
    ) in planned_questions:
        sequence = add_candidate(
            rows,
            seen,
            profile,
            sequence,
            context_type,
            date_mode,
            question,
            intent_id,
            intent_label,
            domain_code,
            domain_name,
            game_name,
            angle,
            extra_fact=extra_fact,
        )
        if len(rows) - context_start >= context_target:
            return sequence

    return sequence


def unique_domains(profile: dict[str, Any]) -> list[tuple[str, str]]:
    values = profile["weak_domains"] + profile["watch_domains"] + profile["strong_domains"] + DOMAINS
    seen: set[str] = set()
    result: list[tuple[str, str]] = []
    for domain_code, domain_name in values:
        if domain_code in seen:
            continue
        seen.add(domain_code)
        result.append((domain_code, domain_name))
    return result


def question_from_intent(name: str, context_label: str, topic: str, intent_id: str, angle: str) -> str:
    if intent_id == "parent":
        return f"{name}의 {topic}을 보호자에게 설명할 때 어떤 표현이 적절할까요?"
    if intent_id == "next_action":
        return f"{name}의 {context_label}를 바탕으로 {topic} 관련 다음 회차 확인점을 제안해 주세요."
    if intent_id == "caution":
        return f"{name}의 {topic}을 해석할 때 단정하면 안 되는 부분은 무엇인가요?"
    if intent_id == "compare":
        return f"{name}의 {topic}을 다른 지표와 비교해서 설명해 주세요."
    if intent_id == "pattern":
        return f"{name}의 {context_label}에서 {topic} 관련 반복 패턴이 있나요?"
    if intent_id == "priority":
        return f"{name}의 {context_label}에서 {topic}보다 먼저 봐야 할 지표가 있나요?"
    if intent_id == "question_followup":
        return f"{name} 상담 때 {topic}을 확인하기 위해 추가로 어떤 질문을 하면 좋을까요?"
    if intent_id == "short_script":
        return f"{name}의 {topic}에 대해 상담사가 바로 말할 수 있는 짧은 설명 문장을 만들어 주세요."
    if intent_id == "risk_check":
        return f"{name}의 {topic}을 말할 때 피해야 할 표현과 대체 표현을 알려 주세요."
    if intent_id == "decision_support":
        return f"{name}의 {topic}이 다음 훈련 결정에 어떤 의미가 있는지 설명해 주세요."
    return f"{name}의 {context_label}에서 {topic}을 {angle} 중심으로 설명해 주세요."


def add_candidate(
    rows: list[dict[str, Any]],
    seen: set[str],
    profile: dict[str, Any],
    sequence: int,
    context_type: str,
    date_mode: str,
    question: str,
    intent_id: str,
    intent_label: str,
    domain_code: str,
    domain_name: str,
    game_name: str | None,
    angle: str,
    extra_fact: str | None = None,
) -> int:
    normalized = normalize_korean_particles(" ".join(question.split()))
    key = f"{context_type}|{profile['child_id']}|{normalized}"
    if key in seen:
        return sequence
    seen.add(key)

    request_patch: dict[str, Any] = {
        "childId": profile["child_id"],
        "childName": profile["child_name"],
        "contextType": context_type,
        "question": normalized,
    }
    if date_mode == "period":
        request_patch["fromDate"] = profile["month_from"]
        request_patch["toDate"] = profile["latest_date"]
    else:
        request_patch["date"] = profile["latest_date"]

    facts = profile["facts"][:]
    if extra_fact:
        facts.append(extra_fact)

    rows.append(
        {
            "candidate_id": f"db-large-{profile['child_id']}-{sequence:04d}",
            "use_case": "COUNSELOR_ASSISTANT",
            "source": "db_profiled_large",
            "review_status": "PENDING",
            "child_id": profile["child_id"],
            "child_name": profile["child_name"],
            "date": profile["latest_date"],
            "from_date": profile["month_from"] if date_mode == "period" else profile["first_date"],
            "to_date": profile["latest_date"],
            "context_type": context_type,
            "domain_code": domain_code,
            "domain_name": domain_name,
            "game_name": game_name,
            "scenario_id": f"{intent_id}_{domain_code.lower()}_{slug(angle)}",
            "difficulty": difficulty(context_type, intent_id),
            "question": normalized,
            "expected_answer_shape": expected_answer_shape(context_type, intent_id),
            "db_basis": facts,
            "safety_tags": ["no_diagnosis", "evidence_only", "mention_limits_if_sparse"],
            "review_priority": "high" if intent_id in {"caution", "risk_check", "decision_support"} else "normal",
            "request_patch": request_patch,
        }
    )
    return sequence + 1


def expected_answer_shape(context_type: str, intent_id: str) -> str:
    if context_type in {"PERIOD_TREND", "GROWTH_COMPARISON"}:
        return "trend_comparison"
    if context_type == "WRONG_PROBLEMS" or intent_id == "pattern":
        return "pattern_explanation"
    if context_type == "LEVEL_RECOMMENDATION" or intent_id == "decision_support":
        return "recommendation_with_caution"
    if intent_id in {"parent", "short_script", "risk_check"}:
        return "parent_friendly"
    if intent_id == "caution":
        return "limitation_first"
    return "summary_with_evidence"


def difficulty(context_type: str, intent_id: str) -> str:
    if intent_id in {"caution", "risk_check"}:
        return "edge"
    if context_type in {"PERIOD_TREND", "GROWTH_COMPARISON", "LEVEL_RECOMMENDATION"}:
        return "advanced"
    if context_type == "WRONG_PROBLEMS" or intent_id in {"pattern", "decision_support"}:
        return "intermediate"
    return "basic"


def slug(value: str) -> str:
    mapping = {
        "정확도": "accuracy",
        "오답 수": "wrong_count",
        "답 변경": "answer_change",
        "반응 시간": "duration",
        "주의집중 지표": "attention",
        "이탈 비율": "away",
        "최근 상승 여부": "recent_up",
        "최근 정체 여부": "recent_flat",
        "강점 유지": "strength",
        "보완 우선순위": "priority",
        "과제 난이도": "difficulty",
        "보호자 설명": "parent",
    }
    return mapping.get(value, "general")


def normalize_korean_particles(value: str) -> str:
    replacements = {
        "정확도을": "정확도를",
        "정확도이": "정확도가",
        "오답 수을": "오답 수를",
        "오답 수이": "오답 수가",
        "답 변경을": "답 변경을",
        "답 변경이": "답 변경이",
        "반응 시간을": "반응 시간을",
        "반응 시간이": "반응 시간이",
        "주의집중 지표을": "주의집중 지표를",
        "주의집중 지표이": "주의집중 지표가",
        "이탈 비율을": "이탈 비율을",
        "이탈 비율이": "이탈 비율이",
        "최근 상승 여부을": "최근 상승 여부를",
        "최근 상승 여부이": "최근 상승 여부가",
        "최근 정체 여부을": "최근 정체 여부를",
        "최근 정체 여부이": "최근 정체 여부가",
        "강점 유지을": "강점 유지를",
        "강점 유지이": "강점 유지가",
        "보완 우선순위을": "보완 우선순위를",
        "보완 우선순위이": "보완 우선순위가",
        "과제 난이도을": "과제 난이도를",
        "과제 난이도이": "과제 난이도가",
        "변화을": "변화를",
        "변화이": "변화가",
        "차이을": "차이를",
        "차이이": "차이가",
    }
    for source, target in replacements.items():
        value = value.replace(source, target)
    return value


def write_jsonl(path: Path, rows: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as file:
        for row in rows:
            file.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Generate large DB-profiled assistant question candidates.")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--per-child", type=int, default=1200)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    rows = build_candidates(args.per_child)
    write_jsonl(args.output, rows)
    print(f"Wrote {len(rows)} candidates to {args.output}")
    for profile in CHILD_PROFILES:
        count = sum(1 for row in rows if row["child_id"] == profile["child_id"])
        print(f"{profile['child_name']} ({profile['child_id']}): {count}")


if __name__ == "__main__":
    main()
