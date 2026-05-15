from __future__ import annotations

import argparse
import json
import subprocess
from pathlib import Path
from typing import Any

from synthetic_common import EXPORT_DIR, SESSION_REPORT_SYSTEM_PROMPT, chat_line, write_jsonl


DEFAULT_OUTPUT = EXPORT_DIR / "session-reports-db-candidates-v1.jsonl"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate DB-derived SESSION_REPORT candidate JSONL from v_ai_* summary views."
    )
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--psql-command", default="", help="Optional psql command. Defaults to docker exec lru-postgres.")
    args = parser.parse_args()

    payloads = fetch_report_inputs(args.psql_command, args.limit)
    rows = [build_row(payload, index) for index, payload in enumerate(payloads, start=1)]
    write_jsonl(args.output, rows)
    print(
        json.dumps(
            {
                "output": str(args.output),
                "row_count": len(rows),
                "session_ids": [row["metadata"]["training_session_id"] for row in rows[:10]],
            },
            ensure_ascii=False,
            indent=2,
        )
    )


def fetch_report_inputs(psql_command: str, limit: int) -> list[dict[str, Any]]:
    sql = build_sql(limit)
    command = psql_command or (
        "docker exec -e PGPASSWORD=lru!postgres!data lru-postgres "
        "psql -h 3.34.127.229 -p 5432 -U lru_dev -d lru -v ON_ERROR_STOP=1 -A -t"
    )
    completed = subprocess.run(
        [*command.split(), "-c", sql],
        text=True,
        encoding="utf-8",
        errors="replace",
        capture_output=True,
    )
    if completed.returncode != 0:
        raise SystemExit(completed.stderr.strip() or completed.stdout.strip())
    lines = [line for line in completed.stdout.splitlines() if line.strip()]
    return [json.loads(line) for line in lines]


def build_sql(limit: int) -> str:
    limit_clause = f"LIMIT {limit}" if limit > 0 else ""
    return f"""
    WITH completed_sessions AS (
        SELECT s.*
        FROM public.v_ai_session_summary s
        WHERE s.is_completed_bool = true
          AND EXISTS (
              SELECT 1
              FROM public.v_ai_game_summary g
              WHERE g.training_session_id = s.training_session_id
                AND COALESCE(g.problem_count, 0) > 0
          )
        ORDER BY s.ended_at DESC NULLS LAST, s.training_session_id DESC
        {limit_clause}
    )
    SELECT jsonb_build_object(
        'session_summary', to_jsonb(s),
        'domain_summaries', COALESCE((
            SELECT jsonb_agg(to_jsonb(d) ORDER BY d.domain_id)
            FROM public.v_ai_domain_summary d
            WHERE d.training_session_id = s.training_session_id
              AND COALESCE(d.problem_count, 0) > 0
        ), '[]'::jsonb),
        'game_summaries', COALESCE((
            SELECT jsonb_agg(to_jsonb(g) ORDER BY g.game_order, g.session_game_id)
            FROM public.v_ai_game_summary g
            WHERE g.training_session_id = s.training_session_id
              AND COALESCE(g.problem_count, 0) > 0
        ), '[]'::jsonb)
    )::text
    FROM completed_sessions s;
    """


def build_row(input_json: dict[str, Any], index: int) -> dict[str, Any]:
    output_json = build_report(input_json)
    session = input_json["session_summary"]
    session_id = session["training_session_id"]
    child_id = session.get("child_id")
    return chat_line(
        SESSION_REPORT_SYSTEM_PROMPT,
        json.dumps(input_json, ensure_ascii=False, separators=(",", ":")),
        output_json,
        {
            "use_case": "SESSION_REPORT",
            "source": "db_rule_based_candidate",
            "training_session_id": session_id,
            "child_id": child_id,
            "llm_call_id": 950000 + index,
            "review_id": 960000 + index,
            "prompt_version": "session-report-db-candidate-v1",
            "model_name": "db-rule-based-report-v1",
            "review_status": "CANDIDATE",
            "is_training_approved": False,
        },
    )


def build_report(input_json: dict[str, Any]) -> dict[str, Any]:
    session = input_json["session_summary"]
    domains = input_json["domain_summaries"]
    games = input_json["game_summaries"]
    strongest = max(domains, key=lambda item: value(item.get("accuracy_rate")), default=None)
    weakest = min(domains, key=lambda item: value(item.get("accuracy_rate")), default=None)
    fast_wrong_games = [
        game for game in games if value(game.get("wrong_count")) > 0 and value(game.get("avg_duration_ms")) < 1200
    ]

    overall_strengths = []
    if strongest and value(strongest.get("accuracy_rate")) >= 0.75:
        overall_strengths.append(
            f"{strongest.get('domain_name')} 영역은 정답률 {percent(strongest.get('accuracy_rate'))}로 가장 안정적입니다."
        )
    if value(session.get("session_focused_ratio")) >= 0.75:
        overall_strengths.append(
            f"집중 비율은 {percent(session.get('session_focused_ratio'))}로 비교적 안정적입니다."
        )
    if not overall_strengths:
        overall_strengths.append("이번 회차에서는 완료된 과제 결과를 기준으로 기본 수행 흐름을 확인할 수 있습니다.")

    overall_weaknesses = []
    if weakest:
        overall_weaknesses.append(
            f"{weakest.get('domain_name')} 영역은 정답률 {percent(weakest.get('accuracy_rate'))}로 다음 회차 확인이 필요합니다."
        )
    if value(session.get("session_away_ratio")) >= 0.15:
        overall_weaknesses.append(
            f"이탈 비율이 {percent(session.get('session_away_ratio'))}로 높아 결과 해석에 주의가 필요합니다."
        )
    if not overall_weaknesses:
        overall_weaknesses.append("특정 보완점은 단정하지 말고 다음 회차에서 같은 지표가 유지되는지 확인합니다.")

    return {
        "overallSummary": build_overall_summary(session, domains),
        "overallStrengths": overall_strengths,
        "overallWeaknesses": overall_weaknesses,
        "counselorRecommendation": build_recommendation(weakest, fast_wrong_games),
        "domainReports": [build_domain_report(domain, games) for domain in domains],
    }


def build_overall_summary(session: dict[str, Any], domains: list[dict[str, Any]]) -> str:
    session_id = session.get("training_session_id")
    if not domains:
        return f"{session_id}번 회차는 완료되었지만 영역별 문제풀이 요약이 부족합니다."
    avg_accuracy = sum(value(domain.get("accuracy_rate")) for domain in domains) / len(domains)
    return (
        f"{session_id}번 회차는 완료된 문제풀이 결과를 기준으로 평균 정답률 "
        f"{percent(avg_accuracy)} 수준입니다. 영역별 정답률과 반응 시간을 함께 보며 다음 회차를 계획하는 것이 좋습니다."
    )


def build_recommendation(weakest: dict[str, Any] | None, fast_wrong_games: list[dict[str, Any]]) -> str:
    if weakest:
        base = (
            f"다음 회차에서는 {weakest.get('domain_name')} 영역의 정답률과 평균 반응시간을 우선 확인해 주세요."
        )
    else:
        base = "다음 회차에서는 같은 과제 조건에서 정답률과 평균 반응시간이 유지되는지 확인해 주세요."
    if fast_wrong_games:
        names = ", ".join(str(game.get("game_name")) for game in fast_wrong_games[:2])
        return base + f" 빠른 오답 가능성이 있는 과제({names})는 응답 전 확인 안내를 추가하면 좋습니다."
    return base


def build_domain_report(domain: dict[str, Any], games: list[dict[str, Any]]) -> dict[str, Any]:
    domain_games = [game for game in games if game.get("domain_id") == domain.get("domain_id")]
    strength_points = []
    weakness_points = []
    observed_patterns = []

    accuracy = value(domain.get("accuracy_rate"))
    if accuracy >= 0.75:
        strength_points.append(f"정답률 {percent(accuracy)}로 비교적 안정적인 수행이 관찰됩니다.")
    else:
        weakness_points.append(f"정답률 {percent(accuracy)}로 정확도 안정화가 필요합니다.")

    avg_ms = value(domain.get("avg_duration_ms"))
    if avg_ms > 0:
        observed_patterns.append(f"평균 반응시간은 {round(avg_ms, 1)}ms입니다.")
    if value(domain.get("avg_answer_change_count")) > 1.5:
        observed_patterns.append(f"평균 답 변경 수가 {round(value(domain.get('avg_answer_change_count')), 1)}회입니다.")
    if value(domain.get("away_ratio")) >= 0.15:
        weakness_points.append(f"이탈 비율 {percent(domain.get('away_ratio'))}로 주의집중 조건 확인이 필요합니다.")

    if not strength_points:
        strength_points.append("강점은 다음 회차 반복 결과와 함께 확인하는 것이 안전합니다.")
    if not weakness_points:
        weakness_points.append("큰 보완점으로 단정하기보다 유지 여부를 확인합니다.")
    if not observed_patterns and domain_games:
        observed_patterns.append(f"{len(domain_games)}개 게임 결과가 포함되었습니다.")

    return {
        "domainCode": domain.get("domain_code"),
        "domainName": domain.get("domain_name"),
        "domainSummary": (
            f"{domain.get('domain_name')} 영역은 {int(value(domain.get('problem_count')))}문항 중 "
            f"{int(value(domain.get('correct_count')))}문항을 맞혔습니다."
        ),
        "strengthPoints": strength_points,
        "weaknessPoints": weakness_points,
        "observedPatterns": observed_patterns or ["반복 패턴은 추가 회차에서 확인이 필요합니다."],
        "recommendation": f"{domain.get('domain_name')} 영역은 정답률과 반응시간을 함께 보며 난이도 조정을 검토합니다.",
    }


def percent(raw: Any) -> str:
    return f"{round(value(raw) * 100, 1)}%"


def value(raw: Any) -> float:
    if raw is None:
        return 0.0
    try:
        return float(raw)
    except (TypeError, ValueError):
        return 0.0


if __name__ == "__main__":
    main()
