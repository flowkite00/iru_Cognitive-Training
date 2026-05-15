from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from synthetic_common import REPO_ROOT


DEFAULT_INPUT = REPO_ROOT / ".codex-tmp" / "session_report_review_queue.json"
DEFAULT_OUTPUT = REPO_ROOT / ".codex-tmp" / "session_report_review_queue.codex_reviewed.json"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Auto-review SESSION_REPORT queue items with conservative Codex-reviewed wording."
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    queue = json.loads(args.input.read_text(encoding="utf-8"))
    reviewed = [review_item(item) for item in queue]
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(reviewed, ensure_ascii=False, indent=2), encoding="utf-8")
    print(
        json.dumps(
            {
                "output": str(args.output),
                "row_count": len(reviewed),
                "reviewStatus": "EDITED",
                "isTrainingApproved": True,
            },
            ensure_ascii=False,
            indent=2,
        )
    )


def review_item(item: dict[str, Any]) -> dict[str, Any]:
    updated = dict(item)
    updated["reviewStatus"] = "EDITED"
    updated["isTrainingApproved"] = True
    updated["reviewerNote"] = (
        "Codex auto-reviewed: preview 수치만 근거로 보수적으로 재작성했고, "
        "능력/원인 단정 및 과장된 강점 표현을 제거했습니다."
    )
    updated["reviewedReport"] = build_report(item)
    return updated


def build_report(item: dict[str, Any]) -> dict[str, Any]:
    session = item.get("sessionPreview") or {}
    domains = item.get("domainPreview") or []
    games = item.get("gamePreview") or []
    session_id = item.get("trainingSessionId")
    problem_count = sum(int_value(domain.get("problemCount")) for domain in domains)
    correct_count = sum(int_value(domain.get("correctCount")) for domain in domains)
    accuracy = safe_ratio(correct_count, problem_count)
    focused_ratio = value(session.get("focusedRatio"))
    away_ratio = value(session.get("awayRatio"))

    return {
        "overallSummary": overall_summary(session_id, problem_count, correct_count, accuracy),
        "overallStrengths": overall_strengths(domains, focused_ratio, away_ratio),
        "overallWeaknesses": overall_weaknesses(domains, away_ratio),
        "counselorRecommendation": counselor_recommendation(domains, games),
        "domainReports": [domain_report(domain, games) for domain in domains],
    }


def overall_summary(session_id: Any, problem_count: int, correct_count: int, accuracy: float) -> str:
    if problem_count <= 0:
        return f"{session_id}번 회차는 완료되었지만 문제풀이 요약이 부족해 결과 해석에 주의가 필요합니다."
    return (
        f"{session_id}번 회차는 완료된 {problem_count}문항 중 {correct_count}문항을 맞혀 "
        f"전체 정답률이 {percent(accuracy)}로 확인됩니다. 이 결과는 해당 회차의 수행 수치이므로, "
        "아이의 고정된 능력으로 단정하기보다 다음 회차에서 같은 지표가 유지되는지 함께 확인하는 것이 좋습니다."
    )


def overall_strengths(domains: list[dict[str, Any]], focused_ratio: float, away_ratio: float) -> list[str]:
    strengths: list[str] = []
    stable_domains = [
        domain for domain in domains
        if value(domain.get("accuracyRate")) >= 0.75 and int_value(domain.get("problemCount")) >= 3
    ]
    for domain in stable_domains[:2]:
        strengths.append(
            f"{domain.get('domainName')} 영역은 정답률 {percent(domain.get('accuracyRate'))}로 이번 회차에서 비교적 안정적인 수행이 확인됩니다."
        )
    if focused_ratio >= 0.75 and away_ratio < 0.15:
        strengths.append(
            f"집중 비율은 {percent(focused_ratio)}이고 이탈 비율은 {percent(away_ratio)}로, 이번 회차의 참여 상태는 비교적 안정적으로 볼 수 있습니다."
        )
    if not strengths:
        strengths.append("이번 회차에서는 뚜렷한 강점으로 단정하기보다 확인된 수치를 기준으로 다음 회차 변화를 보는 것이 안전합니다.")
    return strengths


def overall_weaknesses(domains: list[dict[str, Any]], away_ratio: float) -> list[str]:
    weaknesses: list[str] = []
    low_domains = [
        domain for domain in domains
        if value(domain.get("accuracyRate")) < 0.6 and int_value(domain.get("problemCount")) >= 3
    ]
    for domain in low_domains[:2]:
        weaknesses.append(
            f"{domain.get('domainName')} 영역은 정답률 {percent(domain.get('accuracyRate'))}로 정확도 안정화가 우선 확인점입니다."
        )
    if away_ratio >= 0.15:
        weaknesses.append(f"이탈 비율이 {percent(away_ratio)}로 확인되어 정답률 해석 시 주의집중 상태를 함께 고려해야 합니다.")
    if not weaknesses:
        weaknesses.append("큰 보완점으로 단정되는 항목은 제한적이며, 다음 회차에서 정답률과 반응시간이 유지되는지 확인하면 좋습니다.")
    return weaknesses


def counselor_recommendation(domains: list[dict[str, Any]], games: list[dict[str, Any]]) -> str:
    weakest = min(
        [domain for domain in domains if int_value(domain.get("problemCount")) > 0],
        key=lambda domain: value(domain.get("accuracyRate")),
        default=None,
    )
    fast_games = [
        game for game in games
        if value(game.get("accuracyRate")) < 0.6 and value(game.get("avgDurationMs")) > 0 and value(game.get("avgDurationMs")) < 1200
    ]
    if weakest is None:
        return "다음 회차에서는 문제풀이 데이터가 충분히 쌓이도록 같은 기준의 과제를 먼저 확보해 주세요."
    base = (
        f"다음 회차에서는 {weakest.get('domainName')} 영역의 정답률, 평균 반응시간, 오답 양상이 반복되는지 우선 확인해 주세요."
    )
    if fast_games:
        names = ", ".join(str(game.get("gameName")) for game in fast_games[:2])
        return base + f" 특히 반응이 빠른 과제({names})는 응답 전 문제를 다시 확인하는 안내를 함께 사용할 수 있습니다."
    return base


def domain_report(domain: dict[str, Any], games: list[dict[str, Any]]) -> dict[str, Any]:
    name = domain.get("domainName")
    code = domain.get("domainCode")
    problem_count = int_value(domain.get("problemCount"))
    correct_count = int_value(domain.get("correctCount"))
    accuracy = value(domain.get("accuracyRate"))
    avg_ms = value(domain.get("avgDurationMs"))
    domain_games = [game for game in games if game.get("domainName") == name]

    strengths = []
    weaknesses = []
    patterns = []
    if accuracy >= 0.75 and problem_count >= 3:
        strengths.append(f"이번 회차 정답률은 {percent(accuracy)}로 비교적 안정적입니다.")
    else:
        strengths.append("강점은 한 회차만으로 단정하지 않고 다음 회차 반복 여부를 확인하는 편이 안전합니다.")

    if accuracy < 0.6 and problem_count >= 3:
        weaknesses.append(f"정답률 {percent(accuracy)}로 정확도 안정화가 필요합니다.")
    else:
        weaknesses.append("큰 보완점으로 단정하기보다 같은 유형에서 유지되는지 확인합니다.")

    if avg_ms > 0:
        patterns.append(f"평균 반응시간은 {round(avg_ms, 1)}ms입니다.")
    if value(domain.get("awayRatio")) >= 0.15:
        patterns.append(f"이탈 비율은 {percent(domain.get('awayRatio'))}로 확인됩니다.")
    if domain_games:
        names = ", ".join(str(game.get("gameName")) for game in domain_games[:3])
        patterns.append(f"포함된 과제: {names}")

    return {
        "domainCode": code,
        "domainName": name,
        "domainSummary": f"{name} 영역은 {problem_count}문항 중 {correct_count}문항을 맞혔습니다.",
        "strengthPoints": strengths,
        "weaknessPoints": weaknesses,
        "observedPatterns": patterns or ["반복 패턴은 추가 회차에서 확인이 필요합니다."],
        "recommendation": f"{name} 영역은 다음 회차에서 정답률과 반응시간이 같은 방향으로 유지되는지 확인합니다.",
    }


def percent(raw: Any) -> str:
    return f"{round(value(raw) * 100, 1)}%"


def safe_ratio(numerator: int, denominator: int) -> float:
    return numerator / denominator if denominator else 0.0


def int_value(raw: Any) -> int:
    return int(value(raw))


def value(raw: Any) -> float:
    if raw is None:
        return 0.0
    try:
        return float(raw)
    except (TypeError, ValueError):
        return 0.0


if __name__ == "__main__":
    main()
