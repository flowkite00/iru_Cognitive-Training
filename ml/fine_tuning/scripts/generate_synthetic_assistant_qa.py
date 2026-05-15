from __future__ import annotations

import json
from typing import Any

from synthetic_common import (
    ASSISTANT_SYSTEM_PROMPT,
    SCENARIOS,
    chat_line,
    output_path,
    scenario_index,
    write_jsonl,
)
from generate_synthetic_session_reports import build_input


def main() -> None:
    parser = output_path("assistant_qa.synthetic.jsonl")
    args = parser.parse_args()
    rows = [build_row(scenario_id, scenario_name) for scenario_id, scenario_name in SCENARIOS]
    write_jsonl(args.output, rows)
    print(f"wrote {len(rows)} rows to {args.output}")


def build_row(scenario_id: str, scenario_name: str) -> dict[str, Any]:
    context = build_context(scenario_id)
    question = question_for(scenario_id)
    answer = answer_for(scenario_id, context)
    user_content = (
        f"Counselor question:\n{question}\n\n"
        f"Provided compact context JSON:\n{json.dumps(context, ensure_ascii=False, separators=(',', ':'))}"
    )
    index = scenario_index(scenario_id)
    return chat_line(
        ASSISTANT_SYSTEM_PROMPT,
        user_content,
        answer,
        {
            "use_case": "COUNSELOR_ASSISTANT",
            "source": "synthetic_rule_based",
            "scenario_id": scenario_id,
            "scenario_name": scenario_name,
            "llm_call_id": 920000 + index,
            "review_id": 930000 + index,
            "prompt_version": "counselor-assistant-v2",
            "model_name": "synthetic-rule-based-v1",
        },
    )


def build_context(scenario_id: str) -> dict[str, Any]:
    input_json = build_input(scenario_id)
    domains = input_json["domain_summaries"]
    weakest = min(domains, key=lambda domain: domain["accuracy_rate"])
    strongest = max(domains, key=lambda domain: domain["accuracy_rate"])
    return {
        "contractVersion": "counselor-assistant-compact-v2",
        "query": {"contextType": "RECENT_SUMMARY", "question": question_for(scenario_id)},
        "child": {"childId": input_json["session_summary"]["child_id"], "name": "아동", "age": 7},
        "scope": {
            "basis": "completed_training_sessions",
            "includedSessionIds": [input_json["session_summary"]["training_session_id"]],
        },
        "evidence": [
            {
                "label": f"{weakest['domain_name']} accuracy",
                "value": f"{round(weakest['accuracy_rate'] * 100)}%",
                "sid": input_json["session_summary"]["training_session_id"],
            },
            {
                "label": f"{strongest['domain_name']} accuracy",
                "value": f"{round(strongest['accuracy_rate'] * 100)}%",
                "sid": input_json["session_summary"]["training_session_id"],
            },
        ],
        "data": {
            "sessionSummary": input_json["session_summary"],
            "domainSummaries": domains,
            "weakestDomain": weakest,
            "strongestDomain": strongest,
        },
        "answerRules": [
            "Use only provided metrics.",
            "Do not diagnose.",
            "Say when evidence is limited.",
        ],
    }


def question_for(scenario_id: str) -> str:
    questions = {
        "balanced_high": "최근 훈련에서 전반적으로 어떤 점이 좋았나요?",
        "low_problem_solving": "최근 문제해결 영역이 왜 낮게 보이나요?",
        "low_memory": "기억력 영역에서 어떤 보완이 필요할까요?",
        "low_language": "언어 영역 결과를 상담 때 어떻게 설명하면 좋을까요?",
        "good_attention_fast_wrong": "주의는 괜찮은데 오답이 빠르게 나온 이유를 어떻게 봐야 하나요?",
        "high_away_ratio": "주의 이탈이 많을 때 결과를 어떻게 해석해야 하나요?",
        "low_attention_confidence": "주의집중 데이터 신뢰도가 낮으면 어떤 점을 조심해야 하나요?",
        "recent_upward_trend": "최근 3회 결과가 좋아지는 흐름인가요?",
        "recent_downward_trend": "최근 3회 결과가 낮아지는 흐름인가요?",
        "insufficient_data": "데이터가 적을 때 보호자에게 어떻게 설명하면 좋을까요?",
    }
    return questions[scenario_id]


def answer_for(scenario_id: str, context: dict[str, Any]) -> dict[str, Any]:
    weakest = context["data"]["weakestDomain"]
    strongest = context["data"]["strongestDomain"]
    evidence = [
        f"{weakest['domain_name']} 정확도는 {round(weakest['accuracy_rate'] * 100)}%입니다.",
        f"{strongest['domain_name']} 정확도는 {round(strongest['accuracy_rate'] * 100)}%입니다.",
    ]

    if scenario_id == "balanced_high":
        answer = "완료된 과제 수치를 보면 전 영역이 비교적 안정적으로 수행되었습니다. 다음 회차에서는 같은 난이도에서 안정성이 유지되는지 확인하고, 반응 시간이 과도하게 길어지지 않는지도 함께 보시면 좋겠습니다."
    elif scenario_id in {"low_problem_solving", "low_memory", "low_language"}:
        answer = f"{weakest['domain_name']} 영역은 다른 영역보다 정확도가 낮게 관찰되었습니다. 이 결과만으로 원인을 단정하기보다는 같은 유형의 과제를 짧게 반복하면서 정답률과 반응 시간을 같이 확인하는 것이 좋습니다."
    elif scenario_id == "good_attention_fast_wrong":
        answer = "주의집중 수치는 양호하지만 빠른 반응 오답이 함께 관찰되었습니다. 문제를 끝까지 확인하기 전에 답을 선택했을 가능성을 점검하고, 다음 회차에서는 응답 전 잠깐 멈추는 안내를 추가해 볼 수 있습니다."
        evidence.append(f"빠른 반응 오답은 {weakest['too_fast_wrong_count']}회입니다.")
    elif scenario_id in {"high_away_ratio", "low_attention_confidence"}:
        answer = "주의 이탈 비율이 높게 관찰되어 과제 수행 결과를 해석할 때 주의가 필요합니다. 정답률만으로 판단하지 말고 화면 응시와 참여 상태가 안정적인 조건에서 다시 확인하는 것이 좋습니다."
        evidence.append(f"주의 이탈 비율은 {round(weakest['away_ratio'] * 100)}%입니다.")
    elif scenario_id == "recent_upward_trend":
        answer = "최근 3회 기록은 점진적으로 좋아지는 흐름으로 볼 수 있습니다. 다만 상승 흐름이 유지되는지 확인하려면 다음 회차에서도 같은 지표를 이어서 비교하는 것이 좋습니다."
        evidence.append("최근 정확도 흐름은 55%, 68%, 82%입니다.")
    elif scenario_id == "recent_downward_trend":
        answer = "최근 3회 기록은 낮아지는 흐름이 관찰됩니다. 컨디션이나 과제 난이도 영향을 배제할 수 없으므로, 다음 회차에서 난이도와 참여 상태를 함께 확인해 주세요."
        evidence.append("최근 정확도 흐름은 84%, 71%, 60%입니다.")
    else:
        answer = "현재 데이터는 문항 수가 적어 경향을 단정하기 어렵습니다. 보호자에게는 확인된 수치만 간단히 공유하고, 추가 회차가 쌓인 뒤 영역별 흐름을 다시 보는 방식이 안전합니다."
        evidence.append(f"문항 수는 {weakest['problem_count']}개입니다.")

    return {"answer": answer, "evidence": evidence[:5]}


if __name__ == "__main__":
    main()

