from __future__ import annotations

import json
from typing import Any

from synthetic_common import (
    DOMAINS,
    SCENARIOS,
    SESSION_REPORT_SYSTEM_PROMPT,
    chat_line,
    output_path,
    scenario_index,
    write_jsonl,
)


def main() -> None:
    parser = output_path("session_reports.synthetic.jsonl")
    args = parser.parse_args()
    rows = [build_row(scenario_id, scenario_name) for scenario_id, scenario_name in SCENARIOS]
    write_jsonl(args.output, rows)
    print(f"wrote {len(rows)} rows to {args.output}")


def build_row(scenario_id: str, scenario_name: str) -> dict[str, Any]:
    input_json = build_input(scenario_id)
    output_json = build_report(input_json, scenario_name)
    index = scenario_index(scenario_id)
    return chat_line(
        SESSION_REPORT_SYSTEM_PROMPT,
        json.dumps(input_json, ensure_ascii=False, separators=(",", ":")),
        output_json,
        {
            "use_case": "SESSION_REPORT",
            "source": "synthetic_rule_based",
            "scenario_id": scenario_id,
            "scenario_name": scenario_name,
            "llm_call_id": 900000 + index,
            "review_id": 910000 + index,
            "prompt_version": "v2-local-llm",
            "model_name": "synthetic-rule-based-v1",
        },
    )


def build_input(scenario_id: str) -> dict[str, Any]:
    index = scenario_index(scenario_id)
    domain_profiles = domain_profiles_for(scenario_id)
    session_scores = {
        "attention_score": domain_profiles["ATTENTION"]["score"],
        "memory_score": domain_profiles["MEMORY"]["score"],
        "language_score": domain_profiles["LANGUAGE"]["score"],
        "problem_solving_score": domain_profiles["PROBLEM_SOLVING"]["score"],
    }
    session_summary = {
        "training_session_id": 900000 + index,
        "child_id": 800000 + index,
        "status": "COMPLETED",
        **session_scores,
        "final_attention_score": domain_profiles["ATTENTION"]["score"],
        "session_avg_engagement_score": domain_profiles["ATTENTION"]["engagement"],
        "session_focused_ratio": domain_profiles["ATTENTION"]["focused_ratio"],
        "session_away_ratio": domain_profiles["ATTENTION"]["away_ratio"],
    }

    domain_summaries: list[dict[str, Any]] = []
    game_summaries: list[dict[str, Any]] = []
    for domain_order, (domain_code, domain_name) in enumerate(DOMAINS, start=1):
        profile = domain_profiles[domain_code]
        problem_count = profile["problem_count"]
        correct_count = round(problem_count * profile["accuracy_rate"])
        wrong_count = problem_count - correct_count
        domain_summary = {
            "domain_id": domain_order,
            "domain_code": domain_code,
            "domain_name": domain_name,
            "problem_count": problem_count,
            "correct_count": correct_count,
            "wrong_count": wrong_count,
            "accuracy_rate": round(profile["accuracy_rate"], 2),
            "avg_duration_ms": profile["avg_duration_ms"],
            "avg_answer_change_count": profile["avg_answer_change_count"],
            "too_fast_wrong_count": profile["too_fast_wrong_count"],
            "away_ratio": profile["away_ratio"],
        }
        domain_summaries.append(domain_summary)
        game_summaries.append(
            {
                **domain_summary,
                "session_game_id": 910000 + index * 10 + domain_order,
                "game_id": 700 + domain_order,
                "game_code": f"SYN_{domain_code}",
                "game_name": f"{domain_name} 대표 과제",
                "game_order": domain_order,
            }
        )

    if scenario_id in {"recent_upward_trend", "recent_downward_trend"}:
        session_summary["recent_trend"] = trend_payload(scenario_id)
    if scenario_id == "insufficient_data":
        session_summary["data_quality_note"] = "completed data is limited"

    return {
        "session_summary": session_summary,
        "domain_summaries": domain_summaries,
        "game_summaries": game_summaries,
    }


def domain_profiles_for(scenario_id: str) -> dict[str, dict[str, Any]]:
    profiles = {
        domain_code: {
            "score": 78,
            "problem_count": 10,
            "accuracy_rate": 0.78,
            "avg_duration_ms": 1800,
            "avg_answer_change_count": 0.8,
            "too_fast_wrong_count": 0,
            "engagement": 82,
            "focused_ratio": 0.82,
            "away_ratio": 0.05,
        }
        for domain_code, _ in DOMAINS
    }

    if scenario_id == "balanced_high":
        for profile in profiles.values():
            profile.update(score=88, accuracy_rate=0.9, avg_duration_ms=1500)
    elif scenario_id == "low_problem_solving":
        profiles["PROBLEM_SOLVING"].update(score=45, accuracy_rate=0.35, avg_duration_ms=2600)
    elif scenario_id == "low_memory":
        profiles["MEMORY"].update(score=48, accuracy_rate=0.4, avg_duration_ms=2500)
    elif scenario_id == "low_language":
        profiles["LANGUAGE"].update(score=50, accuracy_rate=0.42, avg_duration_ms=2400)
    elif scenario_id == "good_attention_fast_wrong":
        profiles["ATTENTION"].update(score=86, accuracy_rate=0.84, focused_ratio=0.86)
        profiles["PROBLEM_SOLVING"].update(accuracy_rate=0.58, too_fast_wrong_count=3, avg_duration_ms=900)
    elif scenario_id == "high_away_ratio":
        profiles["ATTENTION"].update(score=58, accuracy_rate=0.62, engagement=60, focused_ratio=0.52, away_ratio=0.22)
    elif scenario_id == "low_attention_confidence":
        profiles["ATTENTION"].update(score=60, accuracy_rate=0.64, engagement=55, focused_ratio=0.5, away_ratio=0.18)
    elif scenario_id == "recent_upward_trend":
        for profile in profiles.values():
            profile.update(score=82, accuracy_rate=0.82, avg_duration_ms=1650)
    elif scenario_id == "recent_downward_trend":
        for profile in profiles.values():
            profile.update(score=62, accuracy_rate=0.6, avg_duration_ms=2200)
    elif scenario_id == "insufficient_data":
        for profile in profiles.values():
            profile.update(problem_count=2, accuracy_rate=0.5, avg_duration_ms=1900)
    return profiles


def trend_payload(scenario_id: str) -> dict[str, Any]:
    if scenario_id == "recent_upward_trend":
        return {"accuracy_rates": [0.55, 0.68, 0.82], "attention_scores": [64, 73, 82]}
    return {"accuracy_rates": [0.84, 0.71, 0.6], "attention_scores": [82, 70, 62]}


def build_report(input_json: dict[str, Any], scenario_name: str) -> dict[str, Any]:
    domains = input_json["domain_summaries"]
    strong_domains = [domain for domain in domains if domain["accuracy_rate"] >= 0.85]
    weak_domains = [domain for domain in domains if domain["accuracy_rate"] <= 0.5]
    attention = next(domain for domain in domains if domain["domain_code"] == "ATTENTION")

    overall_strengths = [
        f"{domain['domain_name']} 영역에서 {percent(domain['accuracy_rate'])}의 정확도를 보였습니다."
        for domain in strong_domains
    ] or ["완료된 과제에서 관찰된 수치를 기준으로 강점과 보완점을 함께 확인할 수 있습니다."]
    overall_weaknesses = [
        f"{domain['domain_name']} 영역은 {percent(domain['accuracy_rate'])}로 추가 연습이 필요합니다."
        for domain in weak_domains
    ] or ["특정 영역의 큰 저하는 확인되지 않았지만 다음 회차에서도 같은 기준으로 관찰이 필요합니다."]

    if attention["away_ratio"] >= 0.15:
        overall_weaknesses.append(f"주의 이탈 비율이 {percent(attention['away_ratio'])}로 관찰되어 결과 해석에 주의가 필요합니다.")

    domain_reports = [domain_report(domain) for domain in domains]
    return {
        "overallSummary": f"{scenario_name} 시나리오입니다. 입력된 훈련 결과 수치만 기준으로 회차 특성을 요약했습니다.",
        "overallStrengths": overall_strengths,
        "overallWeaknesses": overall_weaknesses,
        "counselorRecommendation": "다음 회차에서는 낮은 정확도를 보인 영역을 우선 확인하고, 같은 지표가 반복되는지 관찰해 주세요.",
        "domainReports": domain_reports,
    }


def domain_report(domain: dict[str, Any]) -> dict[str, Any]:
    accuracy = domain["accuracy_rate"]
    strengths: list[str] = []
    weaknesses: list[str] = []
    patterns: list[str] = []
    if accuracy >= 0.85:
        strengths.append(f"{domain['domain_name']} 정확도 {percent(accuracy)}로 안정적인 수행이 관찰되었습니다.")
    elif accuracy <= 0.5:
        weaknesses.append(f"{domain['domain_name']} 정확도 {percent(accuracy)}로 보완 연습이 필요합니다.")
    else:
        strengths.append(f"{domain['domain_name']} 정확도 {percent(accuracy)}로 기본 수행 흐름은 확인됩니다.")
    if not strengths:
        strengths.append("현재 입력 수치에서는 강점으로 단정하기보다 수행 조건을 확인할 수 있습니다.")

    if domain["too_fast_wrong_count"] >= 2:
        patterns.append(f"빠른 반응 오답이 {domain['too_fast_wrong_count']}회 관찰되었습니다.")
    if domain["away_ratio"] >= 0.15:
        patterns.append(f"주의 이탈 비율이 {percent(domain['away_ratio'])}로 관찰되었습니다.")
    if not weaknesses:
        weaknesses.append("현재 입력 수치에서는 큰 저하보다 유지 여부 확인이 더 중요합니다.")
    if not patterns:
        patterns.append("응답 변화와 수행 시간은 다음 회차에서 같은 기준으로 비교할 수 있습니다.")

    return {
        "domainCode": domain["domain_code"],
        "domainName": domain["domain_name"],
        "domainSummary": f"{domain['domain_name']} 영역은 {domain['problem_count']}문항 중 {domain['correct_count']}문항을 맞혔습니다.",
        "strengthPoints": strengths,
        "weaknessPoints": weaknesses,
        "observedPatterns": patterns,
        "recommendation": f"{domain['domain_name']} 영역은 정확도와 평균 반응 시간을 함께 보며 난이도 조정을 검토해 주세요.",
    }


def percent(value: float) -> str:
    return f"{round(value * 100)}%"


if __name__ == "__main__":
    main()
