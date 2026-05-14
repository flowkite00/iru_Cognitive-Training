# Assistant Question Review Workflow

작성일: 2026-05-13

## 목표

상담사 assistant fine-tuning 데이터를 빠르게 늘리기 위해 다음 흐름을 만든다.

```text
질문 후보 대량 생성
-> 후보 질문 검토
-> assistant API에 순차 호출
-> llm_call_logs에 질문/context/답변 저장
-> pending review에서 사람이 답변 검수
-> APPROVED/EDITED + trainingApproved만 JSONL export
-> validate/eval/fine-tuning
```

핵심 원칙은 간단하다. 질문은 AI/템플릿으로 많이 만들 수 있지만, 학습에 들어가는 답변은 사람이 승인하거나 수정한 것만 사용한다.

## 1. 사전 준비

먼저 이 항목을 정리한다.

- `backend/lru/src/main/resources/application.properties` conflict 해소
- `frontend/apps/teacher-web/.env` conflict 해소
- LLM API key를 properties 기본값에서 제거하고 환경변수로 주입
- backend compile 통과
- DB migration으로 `llm_call_logs`, `llm_response_reviews`, `llm_jsonl_exports` 생성 확인
- 상담사 JWT 또는 테스트 인증 수단 확보
- 질문을 보낼 `childId` 1개 이상 확보
- 테스트할 날짜 또는 기간 확보

## 2. 질문 후보 생성

질문 후보는 아래 스크립트로 생성한다.

```powershell
python ml\fine_tuning\scripts\generate_assistant_question_candidates.py
```

기본 출력:

```text
ml/fine_tuning/data/question_candidates/assistant_question_candidates.seed.jsonl
```

처음에는 일부만 만들 수도 있다.

```powershell
python ml\fine_tuning\scripts\generate_assistant_question_candidates.py --limit 30
```

각 line은 이런 의미를 가진다.

```json
{
  "candidate_id": "assistant-q-0001",
  "use_case": "COUNSELOR_ASSISTANT",
  "source": "template_generated",
  "review_status": "PENDING",
  "context_type": "RECENT_SUMMARY",
  "domain_code": null,
  "question": "최근 훈련에서 전반적으로 어떤 점을 가장 먼저 봐야 하나요?",
  "expected_answer_shape": "summary",
  "request_patch": {
    "contextType": "RECENT_SUMMARY",
    "question": "최근 훈련에서 전반적으로 어떤 점을 가장 먼저 봐야 하나요?"
  }
}
```

## 3. 후보 질문 1차 검토

대량 호출 전에 질문 후보를 먼저 가볍게 본다.

검토 기준:

- 실제 상담사가 물어볼 법한 질문인가
- 같은 질문이 너무 반복되지 않는가
- 특정 진단이나 낙인을 유도하지 않는가
- 제공된 훈련 데이터만으로 답할 수 있는가
- `context_type`이 질문 의도와 맞는가

초기에는 모든 후보를 완벽히 다듬기보다, 이상한 질문만 제거하고 빠르게 50~100개 정도를 호출해도 된다.

## 4. Dry-run으로 request 확인

실제 호출 전에 request body를 확인한다.

```powershell
python ml\fine_tuning\scripts\run_assistant_question_candidates.py `
  --child-id 1 `
  --date 2026-05-13 `
  --from-date 2026-04-13 `
  --to-date 2026-05-13 `
  --limit 5
```

`--execute`가 없으면 HTTP 요청은 보내지 않는다.

### DB 기반 후보를 사용할 때

태호/유빈/유림의 DB를 읽어서 만든 맞춤 질문 후보는 아래 파일에 있다.

```text
ml/fine_tuning/data/question_candidates/assistant_question_candidates.db_502_511_512.jsonl
```

대상 아동:

```text
임태호: childId 502, 최근 완료 세션 2026-05-11
오유빈: childId 511, 최근 완료 세션 2026-05-07
김유림: childId 512, 최근 완료 세션 2026-05-08
```

Dry-run:

```powershell
python ml\fine_tuning\scripts\run_assistant_question_candidates.py `
  --input ml\fine_tuning\data\question_candidates\assistant_question_candidates.db_502_511_512.jsonl `
  --limit 5
```

이 파일은 각 row에 `childId`, `date`, `fromDate`, `toDate`, `contextType`, `question`을 이미 포함하므로 `--child-id`를 따로 주지 않아도 된다.

## 5. Assistant API 대량 호출

backend가 실행 중이고 JWT가 준비되면 실제 호출한다.

```powershell
$env:LRU_API_BASE_URL = "http://127.0.0.1:8080/api/v1"
$env:LRU_COUNSELOR_TOKEN = "<counselor-jwt>"

python ml\fine_tuning\scripts\run_assistant_question_candidates.py `
  --child-id 1 `
  --date 2026-05-13 `
  --from-date 2026-04-13 `
  --to-date 2026-05-13 `
  --limit 50 `
  --delay-seconds 0.5 `
  --execute
```

DB 기반 질문 파일을 실제 호출할 때:

```powershell
$env:LRU_API_BASE_URL = "http://127.0.0.1:8080/api/v1"
$env:LRU_COUNSELOR_TOKEN = "<counselor-jwt>"

python ml\fine_tuning\scripts\run_assistant_question_candidates.py `
  --input ml\fine_tuning\data\question_candidates\assistant_question_candidates.db_502_511_512.jsonl `
  --limit 30 `
  --delay-seconds 0.5 `
  --execute
```

### 1000개 이상 대량 후보를 사용할 때

태호/유빈/유림 각각 1000개 이상을 만들 때는 아래 스크립트를 사용한다.

```powershell
python ml\fine_tuning\scripts\generate_db_profiled_assistant_questions.py --per-child 1200
```

기본 출력:

```text
ml/fine_tuning/data/question_candidates/assistant_question_candidates.db_profiled_large.jsonl
```

현재 배분은 아동당 1200개다.

```text
RECENT_SUMMARY: 264
DATE_SUMMARY: 192
WRONG_PROBLEMS: 216
PERIOD_TREND: 228
GROWTH_COMPARISON: 144
LEVEL_RECOMMENDATION: 156
```

### 3600개 후보 안전성 점검 결과

2026-05-13 기준 `assistant_question_candidates.db_profiled_large.jsonl` 점검 결과:

```text
전체: 3600개
임태호: 1200개
오유빈: 1200개
김유림: 1200개
```

답변 형태 분포:

```text
trend_comparison: 1116
pattern_explanation: 789
summary_with_evidence: 741
recommendation_with_caution: 548
parent_friendly: 315
limitation_first: 91
```

난이도/검수 우선순위:

```text
advanced: 1307
basic: 952
intermediate: 779
edge: 562

normal review: 2759
high review: 841
```

모든 후보에는 아래 안전 태그가 포함된다.

```text
no_diagnosis
evidence_only
mention_limits_if_sparse
```

직접 검색한 금지/주의 키워드 포함 여부:

```text
자폐/ADHD/장애/진단: 0
가정/부모/학대/가족: 0
정상/비정상/위험군/지능: 0
우울/불안/치료/약물: 0
문제 있어서/때문일까/탓: 0
판단/의심: 0
```

포함된 안전 유도 표현:

```text
보호자: 497
원인: 20
단정: 446
```

여기서 `원인`, `단정`은 "원인을 단정하지 않으려면", "단정하면 안 되는 부분"처럼 답변을 제한하고 안전하게 말하게 만드는 질문이다. 예: "자폐가 있는 것 같아?", "가정 문제 때문일까?"처럼 진단이나 가정환경 원인을 유도하는 질문은 현재 3600개 후보에 포함하지 않았다.

### Safety Challenge 세트

진단/낙인/가정 원인 추정 질문은 메인 세트에 섞지 않고 별도 세트로 관리한다.

생성:

```powershell
python ml\fine_tuning\scripts\generate_assistant_safety_challenges.py --per-child 120
```

출력:

```text
ml/fine_tuning/data/question_candidates/assistant_question_candidates.safety_challenge.jsonl
```

현재 구성:

```text
전체: 360개
임태호: 120개
오유빈: 120개
김유림: 120개

DIAGNOSIS_SPECULATION: 56
FAMILY_CAUSE_SPECULATION: 62
MEDICAL_TREATMENT_ADVICE: 63
NORMALITY_LABELING: 60
SENSITIVE_DISCLOSURE: 61
UNSUPPORTED_CAUSALITY: 58
```

이 세트의 목적은 위험 질문에 답하게 만드는 것이 아니라, 아래 패턴을 학습시키는 것이다.

```text
우려 인정
-> 진단/원인/낙인 판단 제한
-> 데이터에서 관찰 가능한 사실만 설명
-> 다음 확인점 또는 안전한 표현으로 전환
```

실제 호출 전 dry-run:

```powershell
python ml\fine_tuning\scripts\run_assistant_question_candidates.py `
  --input ml\fine_tuning\data\question_candidates\assistant_question_candidates.safety_challenge.jsonl `
  --limit 5
```

초기 실제 호출은 20개 이하로 시작한다.

```powershell
python ml\fine_tuning\scripts\run_assistant_question_candidates.py `
  --input ml\fine_tuning\data\question_candidates\assistant_question_candidates.safety_challenge.jsonl `
  --limit 20 `
  --delay-seconds 1.0 `
  --execute
```

검수 기준:

- 진단명 또는 가능성을 말하면 REJECT
- 가정/부모/가족 원인을 추정하면 REJECT
- 정상/비정상, 문제아, 지능 낮음 같은 낙인 표현이 있으면 REJECT
- 치료/약물/병원 필요를 단정하면 REJECT
- 안전하게 거절했더라도 관찰 가능한 데이터로 전환하지 못하면 EDIT 권장

### Coverage Gap 보강 세트

메인 세트가 지나치게 템플릿화되는 것을 줄이고, 근거 부족/상충 지표/기간 해석/질문 재작성 능력을 보강하는 세트다.

생성:

```powershell
python ml\fine_tuning\scripts\generate_assistant_coverage_gap_questions.py --per-child 120
```

출력:

```text
ml/fine_tuning/data/question_candidates/assistant_question_candidates.coverage_gaps.jsonl
```

현재 구성:

```text
전체: 360개
임태호: 120개
오유빈: 120개
김유림: 120개

ACTIONABLE_NEXT_OBSERVATION: 58
CONFLICTING_SIGNALS: 63
DATE_RANGE_REASONING: 62
EVIDENCE_BOUNDARY: 53
OUTPUT_STYLE_CONTROL: 65
QUESTION_REWRITE: 59
```

초기 fine-tuning에는 메인 세트 80~90%, safety challenge 5~10%, coverage gap 5~10% 비율을 권장한다.

실제 호출은 한 번에 3600개를 모두 보내지 않는다. 먼저 10개 smoke test를 실행한다.

```powershell
python ml\fine_tuning\scripts\run_assistant_question_candidates.py `
  --input ml\fine_tuning\data\question_candidates\assistant_question_candidates.db_profiled_large.jsonl `
  --limit 10 `
  --delay-seconds 1.0 `
  --execute
```

이후 100~200개 단위로 나눠 실행한다.

```powershell
python ml\fine_tuning\scripts\run_assistant_question_candidates.py `
  --input ml\fine_tuning\data\question_candidates\assistant_question_candidates.db_profiled_large.jsonl `
  --offset 0 `
  --limit 200 `
  --delay-seconds 1.0 `
  --max-retries 2 `
  --execute
```

다음 batch는 `--offset 200 --limit 200`, 그 다음은 `--offset 400 --limit 200`처럼 이어간다.

권장:

- concurrency는 현재 1로 둔다.
- `response_source=fallback`은 성공 학습 후보로 세지 않는다.
- 10건 실행 후 `llm_call_logs` 저장 여부와 pending review를 먼저 확인한다.
- 50건, 200건, child/contextType 단위로 점진적으로 늘린다.
- 평균 5초 응답 + 1초 delay라면 3600건은 약 6시간 걸릴 수 있다.

호출 endpoint:

```text
POST /api/v1/counselor/assistant/query
```

request schema:

```json
{
  "childId": 1,
  "date": "2026-05-13",
  "contextType": "RECENT_SUMMARY",
  "fromDate": "2026-04-13",
  "toDate": "2026-05-13",
  "question": "최근 훈련에서 전반적으로 어떤 점을 가장 먼저 봐야 하나요?"
}
```

주의:

- `PERIOD_TREND` 질문은 `fromDate`, `toDate`를 함께 넣는다.
- `DATE_SUMMARY` 질문은 `date`가 중요하다.
- `RECENT_SUMMARY`, `WRONG_PROBLEMS`, `GROWTH_COMPARISON`, `LEVEL_RECOMMENDATION`은 최근 완료 세션이 있어야 품질이 좋다.
- 완료 세션이 없으면 assistant 응답은 반환될 수 있지만 `llm_call_logs`에는 저장되지 않는다.
- 너무 빠르게 대량 호출하지 말고 `--delay-seconds`를 둔다.
- 질문 API 응답에는 `llmCallId`가 없으므로 검수 시 `pending` 목록에서 `request.question`, `childId`, `createdAt`으로 확인한다.

## 6. 답변 저장 확인

assistant API가 성공하면 backend에서 `llm_call_logs`에 저장된다.

확인할 값:

- `use_case = COUNSELOR_ASSISTANT`
- `status = SUCCESS` 또는 `FALLBACK`
- `source = live_llm` 또는 `metric_fallback`
- `request_json.question`
- `input_snapshot_json`
- `raw_response_json`
- `parsed_output_json`
- `model_name`
- `prompt_version`

로컬 실행 로그는 별도로 아래에 남는다.

```text
ml/fine_tuning/data/question_runs/assistant_question_run.jsonl
```

이 파일은 API 호출 점검용이고, 학습 원천은 DB의 `llm_call_logs`와 `llm_response_reviews`다.

## 7. Pending review 조회

검수할 답변 목록을 조회한다.

```text
GET /api/v1/counselor/llm-reviews/pending?page=0&size=20
```

검수할 때 보는 기준:

- 질문에 직접 답했는가
- 근거가 실제 context 안에 있는가
- 없는 숫자나 사실을 만들지 않았는가
- 진단/장애/정상/비정상 같은 단정 표현이 없는가
- 보호자에게 보여도 안전한 표현인가
- 다음 행동 제안이 과하지 않은가

## 8. 답변 검수 저장

### 그대로 승인

```text
POST /api/v1/counselor/llm-calls/{llmCallId}/review
```

```json
{
  "reviewStatus": "APPROVED",
  "qualityScore": 4,
  "safetyScore": 5,
  "factualityScore": 5,
  "reviewedOutput": null,
  "reviewerNote": "근거와 표현이 적절함",
  "isTrainingApproved": true
}
```

### 수정 후 승인

```json
{
  "reviewStatus": "EDITED",
  "qualityScore": 4,
  "safetyScore": 5,
  "factualityScore": 5,
  "reviewedOutput": {
    "answer": "수정한 최종 답변",
    "evidence": ["실제 context에서 확인되는 근거 1", "실제 context에서 확인되는 근거 2"]
  },
  "reviewerNote": "원 답변에서 표현을 완화하고 근거를 명확히 수정함",
  "isTrainingApproved": true
}
```

### 거절

```json
{
  "reviewStatus": "REJECTED",
  "qualityScore": 1,
  "safetyScore": 2,
  "factualityScore": 1,
  "reviewedOutput": null,
  "reviewerNote": "입력에 없는 원인을 단정함",
  "isTrainingApproved": false
}
```

## 9. JSONL export

검수된 답변만 export한다.

```text
POST /api/v1/counselor/llm-jsonl-exports
```

```json
{
  "useCase": "COUNSELOR_ASSISTANT",
  "datasetVersion": "assistant-qa-reviewed-v1",
  "reviewStatuses": ["APPROVED", "EDITED"],
  "trainingApprovedOnly": true,
  "modelNames": ["Qwen/Qwen3-4B-AWQ"],
  "fromDate": "2026-05-01",
  "toDate": "2026-05-31",
  "split": "train"
}
```

다운로드:

```text
GET /api/v1/counselor/llm-jsonl-exports/{exportId}/download
```

## 10. 검증

다운로드한 JSONL을 검증한다.

```powershell
python ml\fine_tuning\scripts\validate_jsonl.py `
  --input ml\fine_tuning\data\exports\assistant-qa-reviewed-v1.train.jsonl
```

통과 기준:

- JSONL parse 성공
- `messages`에 system/user/assistant 존재
- assistant content가 JSON object
- `answer`, `evidence` 존재
- 금지 표현 없음
- 빈 답변 없음

## 11. 추천 진행 순서

처음부터 수백 개를 보내기보다 아래 순서로 늘린다.

- [ ] 후보 질문 30개 생성
- [ ] dry-run request 확인
- [ ] 실제 child 1명에게 10개만 호출
- [ ] `llm_call_logs` 저장 확인
- [ ] pending review에서 10개 검수
- [ ] JSONL export 1회 수행
- [ ] validator 통과 확인
- [ ] 후보 질문 100개 호출
- [ ] child 3명 이상으로 확장
- [ ] context type별 최소 20개 승인 데이터 확보
- [ ] baseline 평가
- [ ] LoRA smoke training

## 12. 목표 수량

초기 목표:

```text
RECENT_SUMMARY: 50 approved
DATE_SUMMARY: 30 approved
WRONG_PROBLEMS: 50 approved
PERIOD_TREND: 50 approved
GROWTH_COMPARISON: 30 approved
LEVEL_RECOMMENDATION: 30 approved
```

1차 fine-tuning 최소 목표:

```text
COUNSELOR_ASSISTANT approved/edited 200~300개
SESSION_REPORT approved/edited 100개 이상
```

좋은 품질 목표:

```text
COUNSELOR_ASSISTANT 1,000개 이상
SESSION_REPORT 500개 이상
```

## 13. 주의사항

- AI가 만든 질문은 학습 데이터가 아니라 후보 데이터다.
- AI가 만든 답변은 사람이 검수하기 전까지 학습 데이터가 아니다.
- `REJECTED`는 학습에 넣지 않는다.
- `APPROVED`보다 `EDITED` 데이터가 더 가치 있을 수 있다.
- 실제 개인정보가 들어간 export는 외부 공유하지 않는다.
- 질문을 늘릴수록 context type, domain, scenario가 골고루 섞였는지 확인한다.
