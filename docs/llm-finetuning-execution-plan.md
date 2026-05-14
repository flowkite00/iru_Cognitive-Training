# LLM Fine-tuning Execution Plan

작성일: 2026-05-13

## 결론

지금 상태에서 가장 좋은 방향은 더미 데이터만으로 바로 fine-tuning을 시작하는 것이 아니라, 더미 데이터는 형식 검증과 초기 baseline 평가에 쓰고, 실제 서비스에서 발생한 LLM 입력과 출력을 `llm_call_logs`에 저장한 뒤 사람이 검수한 결과만 fine-tuning 데이터로 승격하는 것이다.

추천 파이프라인은 다음 순서다.

```text
운영/더미 입력 생성
-> LLM 호출
-> request/input/output/error/model/prompt 저장
-> 상담사 또는 개발자 리뷰
-> APPROVED/EDITED + is_training_approved=true 만 JSONL export
-> baseline 평가
-> LoRA/SFT fine-tuning
-> staging shadow test
-> 운영 반영
```

## 현재 코드 기준 관찰

### 이미 갖춰진 기반

- `backend/lru/src/main/resources/db/migration/V2__create_llm_ops_tables.sql`
  - `llm_call_logs`, `llm_response_reviews`, `llm_jsonl_exports`, `llm_jsonl_export_items` 생성 DDL이 있다.
  - `training_session_ai_reports.llm_call_id` 연결 컬럼도 추가한다.
- `backend/lru/src/main/java/com/ssafy/s201/lru/llmops`
  - LLM 호출 로그, 리뷰, JSONL export용 backend 패키지가 만들어져 있다.
- `AiReportService`
  - 회차별 AI 리포트 생성 시 `SESSION_REPORT` 로그를 시작하고 성공/실패를 기록한다.
- `CounselorAssistantService`
  - 상담사 Q&A 호출 시 `COUNSELOR_ASSISTANT` 로그를 시작하고 LLM 성공 또는 fallback 결과를 기록한다.
- `AiAssistantLlmClient`
  - OpenAI-compatible `/chat/completions` 형식으로 요청을 만들고, request body, raw response, parsed output, latency를 담을 수 있는 결과 타입을 반환한다.
- `AiLlmReportClient`
  - `SessionAnalysisSnapshotService`의 fallback 리포트 경로에서 사용될 수 있다.
  - 현재 이 경로는 `llm_call_logs`에 연결되어 있지 않아 관측성과 fine-tuning 재현성이 약하다.
- `ml/fine_tuning`
  - synthetic JSONL 생성, 검증, split, baseline 평가, LoRA 학습 스크립트 초안이 있다.
  - `ml/fine_tuning/data/exports/baseline_eval_dry_run.json` 기준 synthetic dry-run 검증은 통과한 상태다.
- `ml/qwen3_awq_server`
  - FastAPI wrapper가 `/health`, `/v1/models`, `/v1/chat/completions`를 제공한다.
  - backend 선택지는 `mock`, `vllm_proxy`, `transformers`이고, 운영 권장은 vLLM OpenAI-compatible 서버를 FastAPI wrapper가 프록시하는 구조다.

### 아직 막혀 있거나 확인이 필요한 부분

- `application.properties`와 `frontend/apps/teacher-web/.env`에 git conflict 상태가 남아 있다.
- `application.properties`에 LLM API key 기본값이 들어가 있다면 운영/공유 전 반드시 제거하고 환경변수 전용으로 바꿔야 한다.
- 실제 DB에 `V2__create_llm_ops_tables.sql`이 정상 적용되는지 확인이 필요하다.
- LLM Ops API는 backend에 있으나, 리뷰/승인/JSONL export를 운영자가 편하게 할 frontend 화면은 아직 없다.
- JSONL export 후보 조회가 상담사 범위를 제한하지 않는 구조라면, 인증된 상담사가 전체 approved 데이터를 export할 수 있는 권한 리스크가 있다.
- synthetic 데이터는 형식 학습에는 좋지만, 실제 아동/상담 맥락의 정답 데이터로 과신하면 안 된다.
- 실제 데이터 export 전에는 아동 이름, 상담사 메모, 날짜 등 식별 가능 정보를 마스킹하는 정책이 필요하다.
- 일부 fallback/report 문구에 mojibake가 보이면 LLM 실패 시 사용자에게 깨진 문장이 노출될 수 있으므로, fine-tuning 전에 문구 인코딩도 정리해야 한다.
- LoRA 학습 기준 모델을 정해야 한다. 현재 config는 `Qwen/Qwen3-4B-AWQ`를 직접 대상으로 잡고 있지만, 일반적으로는 가능하면 비-AWQ 원본 Qwen instruct/base 계열에 LoRA를 학습하고, 이후 vLLM LoRA adapter 서빙 또는 merge 후 재양자화를 선택하는 편이 더 깔끔하다.

## 더미 데이터 활용 전략

### 더미 데이터를 쓰면 좋은 곳

- JSON schema 고정
- prompt contract 검증
- backend 저장 파이프라인 검증
- JSONL export 포맷 검증
- baseline/eval 스크립트 검증
- LoRA 학습 코드가 실제로 도는지 확인하는 smoke test

### 더미 데이터만으로 하면 위험한 곳

- 실제 상담 문장 품질 일반화
- 아동 행동 원인 해석
- 보호자에게 보여줄 설명 품질
- 임상적 표현 안전성
- 운영 모델 최종 성능 판단

### 권장 비율

초기에는 다음처럼 간다.

```text
train:
- synthetic 80~90%
- human-reviewed real 10~20%

eval:
- synthetic 30~50%
- human-reviewed real 50~70%

test:
- human-reviewed real 위주
```

실제 리뷰 데이터가 쌓이면 synthetic 비중은 계속 줄인다.

## 데이터셋 품질 규칙

학습에 넣어도 되는 데이터는 아래 조건을 모두 만족해야 한다.

- `llm_call_logs.status = SUCCESS` 또는 fallback을 gold로 쓰기로 명시한 케이스
- `llm_response_reviews.review_status IN ('APPROVED', 'EDITED')`
- `llm_response_reviews.is_training_approved = true`
- `reviewed_output_json`이 있으면 그것을 정답으로 사용
- `reviewed_output_json`이 없으면 `original_output_json`을 사용하되 리뷰 점수가 기준 이상이어야 함
- JSON parse 성공
- 필수 필드 존재
- 입력에 없는 숫자나 사실을 새로 만들지 않음
- 진단, 장애 단정, 의학적 확정 표현이 없음
- 너무 긴 응답이나 빈 응답이 아님

## Use Case별 학습 목표

### SESSION_REPORT

목표:

- 회차별 지표를 한국어 상담 리포트 JSON으로 안정적으로 변환한다.
- 영역별 강점, 약점, 관찰 패턴, 다음 활동 제안을 근거 기반으로 작성한다.

입력:

- `training_session_ai_input_summaries.input_json`
- domain/game/attention metric snapshot

출력:

- `overallSummary`
- `overallStrengths`
- `overallWeaknesses`
- `counselorRecommendation`
- `domainReports`

### COUNSELOR_ASSISTANT

목표:

- 상담사의 질문에 대해 제공된 context 안에서만 답한다.
- 근거가 부족하면 부족하다고 말한다.
- 상담사가 다음 행동을 결정할 수 있는 짧고 실용적인 답을 제공한다.

입력:

- 상담사 질문
- `counselor-assistant-compact-v2` context JSON

출력:

- `answer`
- `evidence`

## 실행 체크리스트

### Phase 0. 충돌 정리와 빌드 기준선

- [ ] `backend/lru/src/main/resources/application.properties` conflict 해소
- [ ] `frontend/apps/teacher-web/.env` conflict 해소
- [ ] LLM API key를 설정 파일 기본값에서 제거하고 환경변수로만 주입
- [ ] `backend/lru/pom.xml` 변경 사항 확인
- [ ] backend compile 실행
- [ ] migration 적용 가능 여부 확인
- [ ] 깨진 fallback/report 문구 인코딩 확인

완료 기준:

- backend가 compile 된다.
- Flyway가 `V2__create_llm_ops_tables.sql`을 적용할 수 있다.

### Phase 1. LLM 호출 저장 검증

- [x] `llm_call_logs` DDL 준비
- [x] `llm_response_reviews` DDL 준비
- [x] `llm_jsonl_exports` DDL 준비
- [x] `llm_jsonl_export_items` DDL 준비
- [x] `SESSION_REPORT` 로그 연결
- [x] `COUNSELOR_ASSISTANT` 로그 연결
- [ ] `AiLlmReportClient` fallback 리포트 경로도 `llm_call_logs`에 연결
- [ ] 실제 DB에서 회차별 리포트 1건 생성 후 `llm_call_logs` row 확인
- [ ] 실제 DB에서 상담사 질문 1건 생성 후 `llm_call_logs` row 확인
- [ ] 실패/timeout/fallback도 row로 남는지 확인

완료 기준:

- LLM 호출 1건마다 `use_case`, `model_name`, `prompt_version`, `request_json`, `input_snapshot_json`, `raw_response_json`, `parsed_output_json`, `latency_ms`가 추적된다.

### Phase 2. 리뷰 데이터 만들기

- [x] pending review API 준비
- [x] review 등록 API 준비
- [ ] `GET /counselor/llm-reviews/pending` 수동 호출 확인
- [ ] `POST /counselor/llm-calls/{llmCallId}/review` 수동 호출 확인
- [ ] 최소 20개 synthetic/real 응답을 APPROVED/EDITED/REJECTED로 리뷰
- [ ] `is_training_approved` 정책 확정
- [ ] 리뷰 UI 또는 임시 운영 문서 준비

완료 기준:

- 사람이 수정한 정답이 `llm_response_reviews.reviewed_output_json`에 저장된다.
- 학습 승인 여부가 명확히 남는다.

### Phase 3. JSONL export

- [x] JSONL export API 준비
- [x] download API 준비
- [ ] `COUNSELOR_ASSISTANT` export 수동 호출
- [ ] `SESSION_REPORT` export 수동 호출
- [ ] export line이 chat `messages` 배열 형식인지 확인
- [ ] `metadata`에 `use_case`, `llm_call_id`, `review_id`, `prompt_version`, `model_name`, `split` 포함 확인
- [ ] export candidate 조회에 counselor/권한 범위가 필요한지 결정하고 적용
- [ ] export 전 개인정보/식별정보 마스킹 정책 적용
- [ ] export 결과를 `ml/fine_tuning/scripts/validate_jsonl.py`로 검증

완료 기준:

- 승인된 리뷰만 train/eval/test JSONL로 재현 가능하게 뽑힌다.

### Phase 4. Synthetic 데이터 보강

- [x] synthetic session report generator 준비
- [x] synthetic assistant Q&A generator 준비
- [x] split script 준비
- [x] validator 준비
- [ ] 시나리오를 최소 30개 이상으로 확장
- [ ] 낮은 점수, 상승 추세, 하락 추세, 데이터 부족, attention 이탈, 빠른 오답 케이스 보강
- [ ] 금지 표현 검증 단어 목록 보강
- [ ] synthetic과 real-reviewed 데이터셋을 분리 보관

완료 기준:

- synthetic은 형식/안전 규칙을 넓게 커버하고, real-reviewed는 실제 품질 평가에 쓰인다.

### Phase 5. Baseline 평가

- [x] dry-run baseline 평가 스크립트 준비
- [ ] 실제 Qwen/vLLM 서버 대상으로 baseline 평가 실행
- [ ] JSON parse success rate 기록
- [ ] required field success rate 기록
- [ ] forbidden expression rate 기록
- [ ] evidence faithfulness 샘플링 리뷰
- [ ] baseline 결과를 문서화

완료 기준:

- fine-tuning 전 모델의 실패 유형과 수치가 있다.

### Phase 6. LoRA fine-tuning

- [x] LoRA config 초안 준비
- [x] training script 초안 준비
- [ ] AWQ 직접 QLoRA vs 원본 Qwen LoRA 후 adapter/quantization 전략 결정
- [ ] train/eval JSONL 확정
- [ ] GPU 환경에서 dependency 설치
- [ ] 1차 LoRA smoke training
- [ ] adapter 저장
- [ ] baseline과 fine-tuned adapter 평가 비교
- [ ] 실패 케이스를 synthetic 또는 reviewed data로 보강

완료 기준:

- baseline보다 JSON 안정성, 금지 표현 회피, 근거 충실도가 개선된다.

권장 판단:

- 빠른 smoke test는 현재 config처럼 `Qwen/Qwen3-4B-AWQ`로 시도해도 된다.
- 운영 후보 모델은 원본 Qwen instruct/base 계열에 LoRA를 학습한 뒤 `vLLM LoRA adapter serving` 또는 `merge 후 AWQ 재양자화` 중 하나로 정한다.
- T4 16GB 목표라면 먼저 adapter serving 가능성을 검증하고, 메모리/latency가 맞지 않으면 merge/quantization 경로를 검토한다.

### Phase 7. Staging 배포와 shadow test

- [ ] FastAPI LLM 서버에서 LoRA adapter 로드 방식 확정
- [ ] `AI_LLM_MODEL` 또는 adapter 경로 설정 방식 확정
- [ ] `prompt_version`을 새 버전으로 증가
- [ ] 같은 입력에 대해 baseline 모델과 fine-tuned 모델 결과를 동시에 저장
- [ ] 화면에는 기존 모델 결과만 노출하는 shadow mode 운영
- [ ] 리뷰 결과가 좋으면 제한적으로 노출

완료 기준:

- 새 모델 결과가 운영 데이터 흐름에 저장되지만, 사용자 노출은 통제된다.

## 바로 다음 액션

1. git conflict부터 해소한다.
2. backend compile과 Flyway migration을 통과시킨다.
3. 실제 LLM 호출 2종류를 각각 1건씩 발생시켜 `llm_call_logs`를 확인한다.
4. 리뷰 API로 `APPROVED`, `EDITED`, `REJECTED` 샘플을 만든다.
5. JSONL export를 수행하고 validator를 통과시킨다.
6. Qwen baseline 평가를 실제 LLM 서버 대상으로 실행한다.
7. LoRA smoke training을 돌린 뒤 baseline과 비교한다.

상담사 assistant Q&A 데이터를 빠르게 늘리는 세부 절차는 `docs/llm-assistant-question-review-workflow.md`를 따른다.

## 추가하면 좋은 문서와 스크립트

- `ml/fine_tuning/README.md`: 데이터 생성, 검증, split, baseline, training, eval 실행 순서
- `ml/fine_tuning/DATASET_FORMAT.md`: `messages`, `metadata`, use case별 assistant JSON schema
- `ml/fine_tuning/scripts/export_from_backend.py`: backend JSONL download API에서 export 파일 저장
- `ml/fine_tuning/scripts/merge_datasets.py`: synthetic과 human-reviewed 데이터 비율 혼합
- `ml/fine_tuning/scripts/evaluate_predictions.py`: baseline과 fine-tuned 결과 비교 리포트
- `ml/fine_tuning/scripts/package_lora_artifact.py`: adapter/config/tokenizer 배포 묶음 생성
- `ml/qwen3_awq_server/SERVING_MODES.md`: `mock`, `vllm_proxy`, `transformers`, `lora-staging` 차이
- `ml/qwen3_awq_server/scripts/run_vllm_lora.sh`: LoRA staging 서버 실행 스크립트

## 의사결정

현재 질문에 대한 답은 다음이다.

- 더미 데이터는 써야 한다.
- 단, 더미 데이터는 fine-tuning의 주재료가 아니라 파이프라인 검증과 초기 형식 학습용으로 제한하는 것이 좋다.
- 운영에서 나온 LLM 입력/출력은 반드시 저장해야 한다.
- 저장된 출력은 반드시 사람이 승인하거나 수정한 뒤에만 학습에 넣어야 한다.
- 현재 repo는 이미 이 방향의 backend/ML 뼈대가 생겨 있으므로, 다음 작업은 새 구조를 더 만드는 것보다 충돌 해소, DB 적용, end-to-end 검증, 리뷰 UI/운영 절차를 완성하는 것이다.
