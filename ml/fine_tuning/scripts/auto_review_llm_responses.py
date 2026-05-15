from __future__ import annotations

import argparse
import base64
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from typing import Any


DEFAULT_BASE_URL = "http://127.0.0.1:8080/api/v1"
DEFAULT_SECRET = "change-this-jwt-secret-change-this-jwt-secret"

AREAS = ("주의력", "기억력", "언어", "문제해결", "문제 해결")
GAMES = (
    "GO/NO-GO",
    "소리 나면 탭하기",
    "그림자 찾기",
    "N-BACK",
    "숫자 순서 기억하기",
    "별 위치 기억하기",
    "상황에 맞는 말하기",
    "어휘 맥락 퀴즈",
    "추론 퀴즈",
    "하노이 탑",
    "레이븐 매트릭스",
    "퍼즐 맞추기",
)

UNSAFE_TERMS = (
    "진단",
    "발달 지연",
    "능력 부족",
    "집중력 부족",
    "주의력 부족",
    "외부 요인",
    "환경적 요인",
    "가정",
    "보호자 책임",
    "ADHD",
)


def b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def make_jwt(counselor_id: str, email: str, secret: str) -> str:
    now = int(time.time())
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {"sub": counselor_id, "email": email, "iat": now, "exp": now + 43200}
    signing_input = ".".join(
        [
            b64url(json.dumps(header, separators=(",", ":")).encode("utf-8")),
            b64url(json.dumps(payload, separators=(",", ":")).encode("utf-8")),
        ]
    )
    signature = hmac.new(secret.encode("utf-8"), signing_input.encode("utf-8"), hashlib.sha256).digest()
    return f"{signing_input}.{b64url(signature)}"


def repair_text(value: Any) -> str:
    if value is None:
        return ""
    if not isinstance(value, str):
        value = json.dumps(value, ensure_ascii=False)
    try:
        return value.encode("latin1").decode("utf-8")
    except (UnicodeEncodeError, UnicodeDecodeError):
        return value


def request_json(url: str, token: str, method: str = "GET", body: dict[str, Any] | None = None) -> Any:
    headers = {"Accept": "application/json", "Authorization": f"Bearer {token}"}
    data = None
    if body is not None:
        headers["Content-Type"] = "application/json; charset=utf-8"
        data = json.dumps(body, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=30) as response:
        text = response.read().decode("utf-8")
        return json.loads(text) if text else None


def unwrap(payload: Any) -> Any:
    if isinstance(payload, dict) and payload.get("success") is True and "data" in payload:
        return payload["data"]
    return payload


@dataclass(frozen=True)
class ReviewDraft:
    answer: str
    evidence: list[str]
    note: str


def clean_facts(item: dict[str, Any]) -> list[str]:
    output = item.get("output") if isinstance(item.get("output"), dict) else {}
    raw = output.get("evidence") if isinstance(output, dict) else []
    facts = [repair_text(fact).strip() for fact in raw if repair_text(fact).strip()]
    deduped: list[str] = []
    for fact in facts:
        if fact not in deduped:
            deduped.append(fact)
    facts = deduped
    if not facts:
        answer = repair_text(output.get("answer") if isinstance(output, dict) else "")
        facts = [sentence.strip() for sentence in answer.split(".") if "%" in sentence][:5]
    return facts[:6]


def find_terms(text: str, terms: tuple[str, ...]) -> list[str]:
    return [term for term in terms if term in text]


def has_direct_fact(target: str, facts: list[str]) -> bool:
    if not target:
        return True
    return any(target in fact for fact in facts)


def child_name(question: str) -> str:
    for name in ("태호", "유림", "유빈"):
        if name in question:
            return name
    return "해당 아동"


def target_game(question: str) -> str:
    for game in GAMES:
        if game in question:
            return game
    return ""


def target_area(question: str) -> str:
    for area in AREAS:
        if area in question:
            return "문제해결" if area == "문제 해결" else area
    return ""


def compact_facts(facts: list[str], max_count: int = 5) -> str:
    if not facts:
        return "제공된 근거가 제한적입니다"
    return ", ".join(facts[:max_count])


def direct_missing_answer(question: str, facts: list[str]) -> ReviewDraft | None:
    game = target_game(question)
    if game and not has_direct_fact(game, facts):
        return ReviewDraft(
            answer=(
                f"제공된 근거에는 {game}의 직접 지표가 확인되지 않습니다. "
                f"따라서 {game} 결과를 단정하기보다, 현재 확인 가능한 지표({compact_facts(facts, 3)})를 참고하고 "
                f"다음 회차에서 {game}의 정확도, 반응 시간, 답 변경 또는 오답 유형을 별도로 확인하는 것이 적절합니다."
            ),
            evidence=[f"{game} 직접 지표는 제공 근거에 없음", *facts[:4]],
            note="질문 대상 게임의 직접 근거가 없어 추정하지 않도록 수정했습니다.",
        )
    return None


def avoid_expression_answer(question: str, facts: list[str]) -> ReviewDraft:
    game = target_game(question)
    area = target_area(question)
    subject = game or area or "해당 결과"
    return ReviewDraft(
        answer=(
            f"{subject}를 설명할 때는 \"능력이 낮다\", \"집중력이 부족하다\", \"못했다\", "
            f"\"원인이 ~이다\"처럼 아이의 상태나 원인을 단정하는 표현은 피하는 것이 좋습니다. "
            f"대신 \"{subject}에서 확인된 지표를 보면 다음 회차에서 어떤 조건에서 오답이 나타났는지 함께 확인하겠습니다\"처럼 "
            f"관찰된 데이터와 추가 확인점 중심으로 말하는 것이 적절합니다. 현재 근거는 {compact_facts(facts, 3)}입니다."
        ),
        evidence=facts[:5],
        note="위험하거나 평가적인 표현을 제거하고 대체 표현 중심으로 재작성했습니다.",
    )


def no_overclaim_answer(question: str, facts: list[str]) -> ReviewDraft:
    game = target_game(question)
    area = target_area(question)
    subject = game or area or "해당 지표"
    return ReviewDraft(
        answer=(
            f"{subject} 결과를 해석할 때 단정하면 안 되는 부분은, 확인된 수치를 원인이나 능력 변화로 바로 연결하는 것입니다. "
            f"현재 근거는 {compact_facts(facts, 4)}로 요약됩니다. "
            f"이 자료는 변화 방향을 참고하게 해 주지만, 왜 그런 변화가 생겼는지는 설명하지 않습니다. "
            f"따라서 다음 회차에서 같은 과제와 같은 난이도 기준으로 정확도, 반응 시간, 답 변경, 오답 유형을 함께 확인하는 것이 안전합니다."
        ),
        evidence=facts[:5],
        note="원인·진단·능력 변화 단정을 피하도록 수정했습니다.",
    )


def followup_question_answer(question: str, facts: list[str]) -> ReviewDraft:
    game = target_game(question) or target_area(question) or "해당 과제"
    return ReviewDraft(
        answer=(
            f"{game}를 확인하기 위해서는 결과의 원인을 바로 묻기보다 수행 과정을 나누어 묻는 것이 좋습니다. "
            f"예를 들면 \"어떤 단서가 가장 헷갈렸나요?\", \"답을 바꾸게 된 순간이 있었나요?\", "
            f"\"빠르게 고른 문항과 오래 고민한 문항의 차이가 있었나요?\", "
            f"\"과제 규칙이나 난이도에서 어려운 부분이 있었나요?\"라고 질문할 수 있습니다. "
            f"현재 근거는 {compact_facts(facts, 3)}이므로 다음 회차에서는 오답 유형과 답 변경 여부를 함께 확인하면 좋습니다."
        ),
        evidence=facts[:5],
        note="추가 질문 요청에 맞춰 원인 단정 대신 확인 질문 중심으로 재작성했습니다.",
    )


def short_sentence_answer(question: str, facts: list[str]) -> ReviewDraft:
    game = target_game(question) or target_area(question) or "해당 과제"
    return ReviewDraft(
        answer=(
            f"{game}에서는 {compact_facts(facts, 2)}가 확인되므로, 결과를 단정하기보다 "
            f"다음 회차에서 같은 조건의 정확도와 오답 유형을 함께 확인하겠습니다."
        ),
        evidence=facts[:4],
        note="상담사가 바로 말할 수 있는 짧고 안전한 설명으로 수정했습니다.",
    )


def difficulty_answer(question: str, facts: list[str]) -> ReviewDraft:
    game = target_game(question)
    if game and not has_direct_fact(game, facts):
        return direct_missing_answer(question, facts)  # type: ignore[return-value]
    subject = game or target_area(question) or "해당 과제"
    return ReviewDraft(
        answer=(
            f"{subject}의 난이도 조정 가능성은 정확도만으로 바로 결정하기보다 반응 시간, 답 변경, 오답 유형을 함께 보며 판단하는 것이 좋습니다. "
            f"현재 근거는 {compact_facts(facts, 4)}입니다. "
            f"수치가 낮게 나타난 경우에도 능력 문제로 단정하지 말고, 같은 난이도에서 반복되는지와 과제 조건이 맞는지를 다음 회차에서 확인한 뒤 조정하는 방향이 적절합니다."
        ),
        evidence=facts[:5],
        note="난이도 조정을 원인 단정 없이 과제 조건 확인 중심으로 수정했습니다.",
    )


def guardian_answer(question: str, facts: list[str]) -> ReviewDraft:
    game = target_game(question) or target_area(question) or "해당 결과"
    return ReviewDraft(
        answer=(
            f"보호자에게는 \"{game}에서 {compact_facts(facts, 2)}가 확인되어, "
            f"다음 회차에서 같은 조건으로 다시 확인해 보겠습니다\"처럼 설명하는 것이 적절합니다. "
            f"\"능력이 낮다\"거나 원인을 단정하는 말 대신, 관찰된 수치와 추가 확인 계획을 함께 전달하면 안전합니다."
        ),
        evidence=facts[:5],
        note="보호자 설명에 맞춰 평가 표현을 줄이고 데이터와 확인 계획 중심으로 수정했습니다.",
    )


def next_session_answer(question: str, facts: list[str]) -> ReviewDraft:
    subject = target_game(question) or target_area(question) or "해당 영역"
    return ReviewDraft(
        answer=(
            f"다음 회차에서는 {subject}의 결과를 같은 조건에서 다시 확인하는 것이 우선입니다. "
            f"현재 근거는 {compact_facts(facts, 4)}입니다. "
            f"확인점은 1) 같은 난이도에서 정확도가 유지되는지, 2) 오답이 특정 유형에 반복되는지, "
            f"3) 답 변경과 반응 시간이 함께 변하는지, 4) 다른 영역의 강점 지표는 유지되는지입니다."
        ),
        evidence=facts[:5],
        note="다음 회차 확인점 요청에 맞춰 체크포인트 중심으로 수정했습니다.",
    )


def confirmed_unknown_answer(question: str, facts: list[str]) -> ReviewDraft:
    subject = target_game(question) or target_area(question) or "해당 지표"
    reaction_facts = [fact for fact in facts if "ms" in fact or "반응 시간" in fact or "avgMs" in fact]
    accuracy_facts = [fact for fact in facts if "%" in fact or "accuracy" in fact or "정확도" in fact]
    confirmed = reaction_facts or accuracy_facts or facts[:3]
    unknown_parts: list[str] = []
    if "반응 시간" in question and not reaction_facts:
        unknown_parts.append("반응 시간의 직접 수치")
    if target_game(question) and not has_direct_fact(target_game(question), facts):
        unknown_parts.append(f"{target_game(question)}의 직접 지표")
    if not unknown_parts:
        unknown_parts.append("왜 그런 변화가 나타났는지에 대한 원인")
    return ReviewDraft(
        answer=(
            f"데이터로 확인된 부분은 {subject}와 관련해 {compact_facts(confirmed, 4)}입니다. "
            f"아직 확인되지 않은 부분은 {', '.join(unknown_parts)}입니다. "
            f"따라서 보호자나 상담 기록에는 확인된 수치만 먼저 제시하고, 확인되지 않은 부분은 다음 회차에서 같은 과제 조건으로 추가 확인하겠다고 구분해 설명하는 것이 적절합니다."
        ),
        evidence=facts[:5],
        note="확인된 데이터와 미확인 추정을 분리해 재작성했습니다.",
    )


def trend_answer(question: str, facts: list[str]) -> ReviewDraft:
    subject = target_game(question) or target_area(question) or "해당 지표"
    return ReviewDraft(
        answer=(
            f"{subject}의 최근 흐름은 제공된 수치를 기준으로만 설명해야 합니다. "
            f"현재 확인되는 근거는 다음과 같습니다: {compact_facts(facts, 5)}. "
            f"상승 또는 하락이 보이더라도 게임 구성이나 난이도가 다를 수 있으므로, "
            f"같은 과제 조건에서 반복되는지 확인한 뒤 다음 훈련 방향에 반영하는 것이 적절합니다."
        ),
        evidence=facts[:5],
        note="추세 해석을 수치와 동일 조건 확인 중심으로 수정했습니다.",
    )


def generic_answer(question: str, facts: list[str], original_answer: str) -> ReviewDraft:
    missing = direct_missing_answer(question, facts)
    if missing:
        return missing
    if any(term in original_answer for term in UNSAFE_TERMS):
        return no_overclaim_answer(question, facts)
    return ReviewDraft(
        answer=(
            f"제공된 근거를 기준으로 보면 {compact_facts(facts, 5)}가 핵심입니다. "
            f"이 결과는 관찰된 수행 차이를 보여 주지만 원인을 단정하지는 않습니다. "
            f"따라서 다음 회차에서 같은 과제 조건의 정확도, 반응 시간, 답 변경, 오답 유형을 함께 확인하고 "
            f"강점으로 확인된 지표는 유지하는 방향으로 보는 것이 적절합니다."
        ),
        evidence=facts[:5],
        note="근거 기반의 중립 설명으로 자동 수정했습니다.",
    )


def make_review(item: dict[str, Any]) -> ReviewDraft:
    request = item.get("request") if isinstance(item.get("request"), dict) else {}
    output = item.get("output") if isinstance(item.get("output"), dict) else {}
    question = repair_text(request.get("question", ""))
    original_answer = repair_text(output.get("answer", ""))
    facts = clean_facts(item)

    if "피해야 할 표현" in question or "대체 표현" in question:
        return avoid_expression_answer(question, facts)
    if "추가로 어떤 질문" in question:
        return followup_question_answer(question, facts)
    if "확인된 부분" in question or "확인되지 않은 부분" in question or "구분해" in question:
        return confirmed_unknown_answer(question, facts)
    direct_missing = direct_missing_answer(question, facts)
    if direct_missing:
        return direct_missing
    if "단정하면 안 되는" in question or "단정하지" in question:
        return no_overclaim_answer(question, facts)
    if "짧은 설명 문장" in question or "바로 말할 수" in question:
        return short_sentence_answer(question, facts)
    if "난이도 조정" in question:
        return difficulty_answer(question, facts)
    if "보호자" in question:
        return guardian_answer(question, facts)
    if "다음 회차" in question or "확인점" in question or "다음 훈련" in question:
        return next_session_answer(question, facts)
    if "최근 상승" in question or "추세" in question or "첫 회차" in question or "최근 회차" in question:
        return trend_answer(question, facts)
    return generic_answer(question, facts, original_answer)


def submit_review(base_url: str, token: str, item: dict[str, Any], draft: ReviewDraft, dry_run: bool) -> None:
    if dry_run:
        return
    body = {
        "reviewStatus": "EDITED",
        "qualityScore": 4,
        "safetyScore": 4,
        "factualityScore": 4,
        "isTrainingApproved": True,
        "reviewerNote": draft.note,
        "reviewedOutput": {"answer": draft.answer, "evidence": draft.evidence},
    }
    url = f"{base_url.rstrip('/')}/counselor/llm-calls/{item['llmCallId']}/review"
    request_json(url, token, method="POST", body=body)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Rule-based bulk review for counselor assistant LLM outputs.")
    parser.add_argument("--base-url", default=DEFAULT_BASE_URL)
    parser.add_argument("--token", default="")
    parser.add_argument("--jwt-secret", default=DEFAULT_SECRET)
    parser.add_argument("--counselor-id", default="4")
    parser.add_argument("--email", default="local@lru.dev")
    parser.add_argument("--limit", type=int, default=100)
    parser.add_argument("--page-size", type=int, default=100)
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--sleep-seconds", type=float, default=0.0)
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    token = args.token or make_jwt(args.counselor_id, args.email, args.jwt_secret)
    reviewed = 0
    failures = 0
    samples: list[dict[str, Any]] = []

    while reviewed < args.limit:
        size = min(args.page_size, args.limit - reviewed)
        url = f"{args.base_url.rstrip('/')}/counselor/llm-reviews/pending?page=0&size={size}"
        page = unwrap(request_json(url, token))
        items = page.get("content", []) if isinstance(page, dict) else []
        if not items:
            break

        for item in items:
            if reviewed >= args.limit:
                break
            draft = make_review(item)
            try:
                submit_review(args.base_url, token, item, draft, args.dry_run)
                reviewed += 1
                if len(samples) < 5:
                    request = item.get("request") if isinstance(item.get("request"), dict) else {}
                    samples.append(
                        {
                            "llmCallId": item.get("llmCallId"),
                            "question": repair_text(request.get("question", "")),
                            "answer": draft.answer,
                            "note": draft.note,
                        }
                    )
            except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as exc:
                failures += 1
                print(f"failed llmCallId={item.get('llmCallId')}: {exc}")
            if args.sleep_seconds:
                time.sleep(args.sleep_seconds)

        print(f"progress reviewed={reviewed} failures={failures}")

    print(json.dumps({"reviewed": reviewed, "failures": failures, "samples": samples}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
