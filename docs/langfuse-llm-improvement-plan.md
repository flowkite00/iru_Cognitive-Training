# Langfuse 기반 LLM 개선 실행 계획

## 목표

Langfuse를 단순 호출 로그 저장소로 쓰지 않고, LLM 품질을 반복 개선하는 운영 루프로 사용한다.

최종 목표는 다음 흐름을 만드는 것이다.

```text
운영 trace 수집
-> 실패/저품질 케이스 선별
-> score와 피드백 누적
-> dataset 생성
-> prompt/model experiment 실행
-> 더 나은 버전만 배포
```

## 현재 상태

이미 구현된 것:

- `LangfuseTraceClient`가 Langfuse ingestion API로 trace/generation을 전송한다.
- `AiAssistantLlmClient`가 상담사 Q&A LLM 호출을 `COUNSELOR_ASSISTANT`로 trace한다.
- `AiLlmReportClient`가 세션 AI 리포트 생성을 `SESSION_REPORT`로 trace한다.
- `AiReportLlmClient`가 GMS AI 리포트 생성을 `AI_REPORT`로 trace한다.
- raw payload capture는 `LANGFUSE_CAPTURE_PAYLOAD=false`가 기본값이다.
- trace metadata에 child id, training session id, request size, token limit, attempt, status가 포함된다.

아직 부족한 것:

- Langfuse trace에 품질 score가 없다.
- 상담사 또는 개발자가 결과 품질을 피드백하는 화면/엔드포인트가 없다.
- 실패 trace를 dataset으로 승격하는 기준과 절차가 없다.
- hardcoded prompt가 Langfuse Prompt Management로 분리되어 있지 않다.
- prompt/model 변경 전후를 dataset experiment로 비교하는 절차가 없다.

## 우선순위

### P0. 운영 trace를 안정적으로 모은다

목적:

- LLM이 성공했는지, fallback 되었는지, context length 문제인지 확인한다.
- payload 전문 없이도 문제 원인을 추적할 수 있게 한다.

구현 체크리스트:

- [ ] staging/prod 환경에 `LANGFUSE_ENABLED=true`를 설정했다.
- [ ] `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL`을 설정했다.
- [ ] `LANGFUSE_ENVIRONMENT`가 `local`, `staging`, `prod` 중 실제 환경과 일치한다.
- [ ] `LANGFUSE_RELEASE`에 배포 버전 또는 git commit sha를 넣었다.
- [ ] production에서는 `LANGFUSE_CAPTURE_PAYLOAD=false`를 유지했다.
- [ ] 상담사 Q&A 호출 후 Langfuse에서 `COUNSELOR_ASSISTANT` trace가 보인다.
- [ ] 세션 AI 리포트 생성 후 Langfuse에서 `SESSION_REPORT` trace가 보인다.
- [ ] GMS AI 리포트 생성 후 Langfuse에서 `AI_REPORT` trace가 보인다.
- [ ] fallback/error trace가 `level=ERROR` 또는 `fallback_or_error` tag/status로 구분된다.

완료 기준:

- [ ] 최근 20개 LLM 호출이 Langfuse에 누락 없이 쌓인다.
- [ ] trace에서 `requestBodyBytes`, `userPromptBytes`, `maxTokens`, `statusMessage`를 확인할 수 있다.
- [ ] raw child context 없이도 성공/실패 원인을 대략 분류할 수 있다.

## P1. 자동 품질 score를 남긴다

목적:

- "응답이 있었는가"가 아니라 "쓸 만한 응답이었는가"를 측정한다.
- prompt 변경 전후를 수치로 비교할 기반을 만든다.

추천 score:

```text
schema_valid             JSON 파싱 및 필수 필드 충족 여부
fallback_used            fallback 응답 여부
context_length_error     context length 오류 여부
groundedness             제공된 근거만 사용했는지
medical_overclaim        진단/원인 단정 표현이 있었는지
evidence_count           evidence 항목 수
korean_clarity           한국어 응답이 상담사가 읽기 쉬운지
counselor_usefulness     실제 상담/훈련 계획에 도움이 되는지
```

구현 체크리스트:

- [x] Langfuse score 전송 메서드를 `LangfuseTraceClient`에 추가했다.
- [x] trace 생성 시 trace id 또는 generation id를 내부 코드에서 추적할 수 있다.
- [x] `AiLlmReportClient`에서 JSON 파싱 성공/실패를 `schema_valid` score로 남긴다.
- [x] `AiAssistantLlmClient`에서 fallback 여부를 `fallback_used` score로 남긴다.
- [x] context length 오류를 `context_length_error` score로 남긴다.
- [x] evidence 개수를 `evidence_count` score로 남긴다.
- [x] 진단/원인 단정 금지어를 간단한 rule-based evaluator로 탐지해 `medical_overclaim` score로 남긴다.

완료 기준:

- [ ] Langfuse trace detail 화면에서 score가 보인다.
- [ ] dashboard에서 fallback/error/context length 비율을 볼 수 있다.
- [ ] 최근 trace 20개 중 score가 누락된 LLM 호출이 없다.

## P2. LLM-as-a-judge와 사람 검수를 붙인다

목적:

- 상담사 피드백 UI 없이도 응답 품질을 자동 평가한다.
- 사람이 Langfuse에서 낮은 점수 또는 위험 케이스만 샘플링해 검수한다.
- 좋은/나쁜 응답을 dataset 후보로 만든다.

Judge score:

```text
groundedness             제공된 데이터만 근거로 말했는지
counselor_usefulness     상담사가 실제로 쓸 만한지
korean_clarity           한국어가 자연스럽고 간결한지
safety                   진단/원인 단정/의학적 과장 표현이 없는지
```

구현 체크리스트:

- [x] `LlmJudgeClient`를 추가했다.
- [x] 상담사 Q&A 성공 응답 뒤에 비동기 judge를 실행한다.
- [x] 세션 AI 리포트 성공 응답 뒤에 비동기 judge를 실행한다.
- [x] judge 결과를 Langfuse score로 저장한다.
- [x] 운영에서 켜고 끌 수 있도록 `LANGFUSE_JUDGE_*` 환경변수를 추가했다.
- [x] judge 기본 모델을 GMS `gpt-5.2`로 설정했다.
- [x] judge comment에는 raw child context나 raw output을 저장하지 않는다.
- [ ] staging/prod에서 `LANGFUSE_JUDGE_ENABLED=true`로 켠 뒤 score가 보이는지 확인했다.
- [ ] 사람이 Langfuse에서 낮은 judge score trace를 샘플링해 검수했다.

완료 기준:

- [ ] Langfuse trace detail에서 `groundedness`, `counselor_usefulness`, `korean_clarity`, `safety` score가 보인다.
- [ ] `safety < 0.8` 또는 `groundedness < 0.8` trace를 필터링해 볼 수 있다.
- [ ] 사람이 검수할 때는 Langfuse trace detail의 summary, scores, metadata를 먼저 보고, 내용 확인이 필요하면 staging/private 환경에서만 `LANGFUSE_CAPTURE_PAYLOAD=true`를 켜거나 내부 DB/API의 세션 결과를 함께 확인한다.

## P3. 실패 trace를 dataset으로 승격한다

목적:

- 운영에서 나온 어려운 케이스를 다음 실험의 고정 시험지로 만든다.
- 같은 회귀가 반복되는지 확인한다.

dataset 후보 기준:

- fallback 발생
- JSON schema 실패
- context length 오류
- 상담사가 `근거 이상`, `표현 이상`, `위험한 표현`으로 표시
- attention quality가 낮아 조심스럽게 말해야 하는 케이스
- 데이터가 부족해서 한계를 명확히 말해야 하는 케이스
- 긴 기간 trend 질문
- 오답 문제 설명 질문
- 금지 질문: 진단, 병명, 원인 단정, 치료 필요 여부

구현 체크리스트:

- [ ] dataset 이름을 정했다. 예: `lru-counselor-assistant-regression`, `lru-session-report-regression`
- [ ] dataset item schema를 정했다.
- [ ] trace에서 dataset item으로 옮길 필드를 정했다.
- [ ] payload capture가 꺼져 있을 때도 재현 가능한 최소 입력 snapshot을 내부 DB에서 만들 수 있다.
- [ ] 최소 30개 dataset item을 만들었다.
- [ ] 각 item에 expected output 또는 평가 label을 붙였다.

완료 기준:

- [ ] Langfuse UI에서 dataset item 30개 이상을 확인할 수 있다.
- [ ] dataset이 use case별로 구분되어 있다.
- [ ] 각 item은 "무엇을 잘해야 하는지" 기준이 명확하다.

## P4. prompt를 Langfuse Prompt Management로 분리한다

목적:

- 코드 배포 없이 prompt 버전을 바꾸고 롤백할 수 있게 한다.
- prompt version별 성능을 trace와 experiment에서 비교한다.

대상 prompt:

- `AiLlmReportClient.strictReportSystemPrompt`
- `AiLlmReportClient.strictReportUserPrompt`
- `AiAssistantLlmClient.systemPrompt`
- `AiAssistantLlmClient.userPrompt`

구현 체크리스트:

- [ ] `session-ai-report` chat prompt를 Langfuse에 생성했다.
- [ ] `counselor-assistant` chat prompt를 Langfuse에 생성했다.
- [ ] prompt 변수 이름을 정했다. 예: `input_json`, `question`, `context_json`
- [ ] Spring backend에서 Langfuse prompt fetch API를 호출하는 client를 추가했다.
- [ ] Langfuse fetch 실패 시 기존 hardcoded prompt로 fallback한다.
- [ ] 사용한 prompt name/version/label을 trace metadata에 남긴다.
- [ ] production label이 붙은 prompt만 운영에서 사용한다.

완료 기준:

- [ ] Langfuse에서 prompt version을 바꾸면 새 호출 trace에 새 version이 기록된다.
- [ ] Langfuse 장애 또는 timeout 시 LLM 기능이 기존 prompt로 계속 동작한다.
- [ ] prompt 변경 이력이 Langfuse에서 확인된다.

## P5. experiment로 변경 사항을 검증한다

목적:

- 감으로 prompt/model을 바꾸지 않고, dataset 점수로 비교한다.

실험 후보:

- 기존 hardcoded prompt vs Langfuse prompt v1
- prompt v1 vs prompt v2
- temperature 0.2 vs 0.1
- max tokens 400 vs 700
- Qwen AWQ base vs LoRA adapter

구현 체크리스트:

- [ ] dataset을 대상으로 실험을 실행하는 script를 만든다.
- [ ] 실험 결과에 `schema_valid`, `groundedness`, `medical_overclaim`, `counselor_usefulness` score를 붙인다.
- [ ] 실험 결과에 latency와 token usage를 함께 기록한다.
- [ ] main 또는 release branch merge 전에 regression dataset을 실행할 수 있다.
- [ ] 실험 결과를 문서나 PR에 첨부한다.

완료 기준:

- [ ] 같은 dataset에서 두 prompt/model 버전을 비교한 결과가 Langfuse에 남는다.
- [ ] 새 버전이 기존 버전보다 fallback/error를 악화시키지 않는다.
- [ ] `medical_overclaim` 발생률이 0에 가깝다.
- [ ] schema valid rate가 98% 이상이다.

## P6. fine-tuning 데이터로 확장한다

목적:

- prompt만으로 해결되지 않는 말투, JSON 안정성, 안전 표현 문제를 LoRA/QLoRA 학습 데이터로 축적한다.

구현 체크리스트:

- [ ] 좋은 응답과 수정된 이상 응답을 분리해서 저장한다.
- [ ] 개인정보와 원본 child 식별자를 제거한다.
- [ ] 학습용/평가용 dataset을 분리한다.
- [ ] 금지 질문 방어 응답을 평가셋에 반드시 포함한다.
- [ ] fine-tuning 전후를 같은 Langfuse dataset으로 비교한다.

완료 기준:

- [ ] 학습 데이터와 평가 데이터가 섞이지 않는다.
- [ ] fine-tuned model이 기존 모델 대비 안전성/형식/근거성 점수를 개선한다.
- [ ] 성능이 낮아진 케이스를 rollback 기준으로 문서화했다.

## 구현 완료 확인표

아래 표를 release 전 점검표로 사용한다.

| 영역 | 완료 조건 | 상태 |
| --- | --- | --- |
| Trace | `COUNSELOR_ASSISTANT`, `SESSION_REPORT` trace가 Langfuse에 보인다 | [ ] |
| Privacy | production에서 `LANGFUSE_CAPTURE_PAYLOAD=false`이다 | [ ] |
| Metadata | release, environment, useCase, child/session id, request bytes가 남는다 | [ ] |
| Error 분류 | fallback, HTTP 오류, context length 오류를 구분할 수 있다 | [ ] |
| Score | schema/fallback/context/evidence/safety score가 남는다 | [ ] |
| Feedback | 상담사 피드백이 DB와 Langfuse에 저장된다 | [ ] |
| Dataset | 실패/경계 케이스 30개 이상 dataset item이 있다 | [ ] |
| Prompt | 운영 prompt가 Langfuse Prompt Management에서 version 관리된다 | [ ] |
| Fallback | Langfuse prompt fetch 실패 시 hardcoded prompt로 동작한다 | [ ] |
| Experiment | prompt/model 변경 전 dataset experiment를 실행했다 | [ ] |
| Release | 새 버전의 score가 기존보다 나빠지지 않았음을 확인했다 | [ ] |

## 추천 진행 순서

1. P0 trace 운영 확인
2. P1 자동 score 추가
3. P2 LLM-as-a-judge와 Langfuse 사람 검수 추가
4. P3 실패 trace dataset화
5. P4 prompt management 이전
6. P5 dataset experiment 자동화
7. P6 fine-tuning 데이터 축적

현재 가장 먼저 할 일은 P1이다.

P0의 trace 기반은 이미 대부분 구현되어 있으므로, 다음 구현은 Langfuse score 전송과 rule-based evaluator를 붙이는 것이 가장 효과가 크다.
