# AI 분석 결과 저장 설계 제안서

## 1. 결론

AI 분석은 **훈련 회차 전체 분석 + 회차 안의 게임별 분석** 구조로 가는 것이 가장 적합합니다.

정리하면 다음 구조입니다.

```text
훈련 회차별 AI 리포트
  └─ 회차 안의 게임별 AI 분석
       └─ 필요 시 문제별 evidence
```

즉, 최상위 리포트는 `training_session_id` 기준으로 생성하고, 그 안에 포함된 개별 게임 분석은 `session_game_id` 기준으로 생성합니다.

`game_id`는 "N-Back이라는 게임 종류"를 의미하고, `session_game_id`는 "이번 훈련 회차 안에서 실제 수행한 N-Back 1회"를 의미합니다. 따라서 게임별 AI 분석은 `game_id`가 아니라 **`session_game_id` 중심**으로 저장하는 것이 정확합니다.

## 2. 현재 DB 구조 기준

현재 훈련 데이터는 다음 계층으로 구성되어 있습니다.

```text
children.child_id
  └─ training_sessions.training_session_id
       └─ training_session_games.session_game_id
            └─ training_session_problem_results.problem_result_id
```

주의집중 데이터도 같은 흐름으로 연결되어 있습니다.

```text
training_session_attention_summaries
training_session_attention_windows
training_session_attention_samples
```

주의집중 관련 테이블은 공통적으로 다음 키를 가집니다.

```text
training_session_id 필수
session_game_id nullable
problem_result_id nullable
child_id
domain_id nullable
game_id nullable
```

따라서 AI 결과도 기존 구조와 맞춰서 아래처럼 설계하는 것이 좋습니다.

```text
training_session_id 기준: 회차 전체 리포트
session_game_id 기준: 회차 안의 게임별 분석
problem_result_id 기준: 필요한 경우 문제별 근거
```

## 3. 분석 단위

| 분석 단위 | 기준 키 | 설명 |
| --- | --- | --- |
| 훈련 회차 전체 분석 | `training_session_id` | 하루/한 번의 훈련 회차 전체 요약, 전체 주의집중 신뢰도, 전체 추천 방향 |
| 회차 안의 게임별 분석 | `session_game_id` | 해당 회차 안에서 수행한 개별 게임의 정답률, 반응 시간, 오답 패턴, 게임별 집중도 |
| 문제별 근거 | `problem_result_id` | 특정 오답, 빠른 반응, 반복 실수 등 evidence |
| 다음 훈련 추천 | `child_id` + `base_training_session_id` + `game_id` | 다음 회차에 넣을 게임/난이도 추천 |
| LLM 실행 이력 | `training_session_id` + `model_name` + `prompt_version` | 어떤 모델/프롬프트로 분석했는지 추적 |

## 4. 저장 기준과 분석 입력 데이터 구분

AI 결과의 저장 기준과 분석 입력 데이터는 다릅니다.

```text
저장 기준: training_session_id, session_game_id
분석 입력: problem_results + attention_summaries + attention_windows
```

예를 들어 주의집중 신뢰도는 `training_session_id` 또는 `session_game_id`에 매칭해서 저장하지만, 실제 판단에는 아래 데이터를 사용해야 합니다.

```text
training_session_attention_summaries
training_session_attention_windows
```

즉, `training_session_id`만으로 집중도를 판단하는 것이 아니라, 해당 세션의 attention 데이터를 조회해서 판단합니다.

## 5. AI 결과 매칭 기준

| AI 결과 | 저장 매칭 기준 | 실제 분석 입력 |
| --- | --- | --- |
| 회차 전체 요약 | `training_session_id` | 회차 전체 문제 결과 + 세션 주의집중 요약 |
| 회차 전체 주의집중 신뢰도 | `training_session_id` | `attention_summaries(scope_type='SESSION')`, `attention_windows` |
| 게임별 분석 | `training_session_id` + `session_game_id` | 해당 게임의 문제 결과 + 게임 단위 attention summary |
| 게임별 강점 | `session_game_id`, 보조로 `domain_id`, `game_id` | 게임별 정답률, 반응 시간, 수행 안정성 |
| 게임별 반복 오답 패턴 | `session_game_id`, 필요 시 `problem_result_id` | 문제별 결과, 오답, 빠른 반응, 답 변경 횟수 |
| 문제별 근거 | `problem_result_id` | 특정 문제의 정오답, 반응 시간, 결과 payload |
| 다음 게임/난이도 추천 | `child_id` + `base_training_session_id` + 추천 `domain_id/game_id` | 최근 세션 결과 + 영역별 성취도 + 집중도 신뢰도 |
| LLM 실행 이력 | `training_session_id`, `model_name`, `prompt_version` | LLM 입력 snapshot 전체 |

## 6. 추가 테이블 제안

### A. `ai_analysis_runs`

AI 분석 실행 이력을 저장합니다.

모델명, 프롬프트 버전, 성공/실패 여부, fallback 여부를 추적하기 위한 테이블입니다.

```sql
CREATE TABLE public.ai_analysis_runs (
    ai_analysis_id BIGSERIAL PRIMARY KEY,
    child_id INTEGER NOT NULL REFERENCES public.children(child_id) ON DELETE CASCADE,
    training_session_id INTEGER REFERENCES public.training_sessions(training_session_id) ON DELETE CASCADE,

    analysis_type VARCHAR(50) NOT NULL,
    model_provider VARCHAR(50) NOT NULL,
    model_name VARCHAR(100) NOT NULL,
    prompt_version VARCHAR(50) NOT NULL,

    status VARCHAR(30) NOT NULL,
    fallback_used BOOLEAN NOT NULL DEFAULT FALSE,

    input_snapshot_json JSONB,
    output_json JSONB,
    error_message TEXT,

    started_at TIMESTAMP NOT NULL DEFAULT now(),
    completed_at TIMESTAMP
);
```

예상 값:

```text
analysis_type: SESSION_REPORT, TRAINING_RECOMMENDATION
model_provider: local-vllm
model_name: Qwen/Qwen3-4B-AWQ
status: RUNNING, SUCCESS, FAILED, FALLBACK
prompt_version: counselor-session-report-v1
```

이 테이블은 심사 어필에도 중요합니다.

- 어떤 모델을 사용했는지
- 어떤 프롬프트 버전인지
- LLM 실패 시 fallback이 있었는지
- 같은 세션을 여러 번 분석했는지
- 모델 변경 전후 결과를 비교할 수 있는지

### B. `ai_session_reports`

훈련 회차 전체 AI 리포트를 저장합니다.

```sql
CREATE TABLE public.ai_session_reports (
    report_id BIGSERIAL PRIMARY KEY,
    ai_analysis_id BIGINT NOT NULL REFERENCES public.ai_analysis_runs(ai_analysis_id) ON DELETE CASCADE,

    child_id INTEGER NOT NULL REFERENCES public.children(child_id) ON DELETE CASCADE,
    training_session_id INTEGER NOT NULL REFERENCES public.training_sessions(training_session_id) ON DELETE CASCADE,

    overall_summary TEXT NOT NULL,
    overall_performance_level VARCHAR(30),

    attention_quality_score INTEGER,
    attention_quality_level VARCHAR(30),
    should_exclude_from_trend BOOLEAN NOT NULL DEFAULT FALSE,

    created_at TIMESTAMP NOT NULL DEFAULT now()
);
```

여기에는 회차 전체 요약과 세션 단위 주의집중 신뢰도 최종 판단을 저장합니다.

예시:

```text
overall_summary:
이번 회차에서는 기억력 영역의 수행 안정성이 높았고,
문제해결 영역에서는 반응 전 확인 시간이 더 필요한 패턴이 관찰되었습니다.

attention_quality_level:
reliable / caution / low_confidence
```

### C. `ai_session_game_reports`

회차 안의 게임별 AI 분석 결과를 저장합니다.

이 테이블이 이번 설계의 핵심입니다.

```sql
CREATE TABLE public.ai_session_game_reports (
    game_report_id BIGSERIAL PRIMARY KEY,
    report_id BIGINT NOT NULL REFERENCES public.ai_session_reports(report_id) ON DELETE CASCADE,

    training_session_id INTEGER NOT NULL REFERENCES public.training_sessions(training_session_id) ON DELETE CASCADE,
    session_game_id INTEGER NOT NULL REFERENCES public.training_session_games(session_game_id) ON DELETE CASCADE,
    domain_id INTEGER REFERENCES public.game_domains(domain_id),
    game_id INTEGER NOT NULL REFERENCES public.games(game_id),

    game_order INTEGER,
    difficulty_level_snapshot INTEGER,

    summary TEXT NOT NULL,
    performance_level VARCHAR(30),

    problem_count INTEGER,
    accuracy NUMERIC(5,2),
    avg_duration_ms NUMERIC(10,2),
    too_fast_wrong_count INTEGER,
    answer_change_count INTEGER,

    focused_ratio NUMERIC(6,4),
    away_ratio NUMERIC(6,4),
    avg_engagement_score NUMERIC(6,2),
    attention_quality_score INTEGER,
    attention_quality_level VARCHAR(30),

    created_at TIMESTAMP NOT NULL DEFAULT now(),

    UNIQUE (report_id, session_game_id)
);
```

예시:

```text
session_game_id = 1695
game_id = 2
game_name = N-Back
summary = N-Back에서는 정답률이 높고 반응 시간이 안정적이었습니다.
accuracy = 83.30
avg_duration_ms = 2100.00
attention_quality_level = reliable
```

주의할 점:

- `game_id`만 저장하면 "어떤 종류의 게임인지"만 알 수 있습니다.
- `session_game_id`를 저장해야 "이번 회차 안에서 실제 수행한 그 게임"과 연결됩니다.
- 따라서 게임별 분석 테이블에는 `session_game_id`가 필수여야 합니다.

### D. `ai_session_report_items`

강점, 반복 오답 패턴, 다음 회차 제안, 주의사항처럼 여러 개 나올 수 있는 상세 항목을 저장합니다.

이 테이블은 회차 전체 리포트에만 붙을 수도 있고, 특정 게임 리포트에 붙을 수도 있어야 합니다.

```sql
CREATE TABLE public.ai_session_report_items (
    report_item_id BIGSERIAL PRIMARY KEY,
    report_id BIGINT NOT NULL REFERENCES public.ai_session_reports(report_id) ON DELETE CASCADE,
    game_report_id BIGINT REFERENCES public.ai_session_game_reports(game_report_id) ON DELETE CASCADE,

    section_type VARCHAR(50) NOT NULL,
    title VARCHAR(200) NOT NULL,
    detail TEXT NOT NULL,
    evidence TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,

    domain_id INTEGER REFERENCES public.game_domains(domain_id),
    game_id INTEGER REFERENCES public.games(game_id),
    session_game_id INTEGER REFERENCES public.training_session_games(session_game_id) ON DELETE SET NULL,
    problem_result_id INTEGER REFERENCES public.training_session_problem_results(problem_result_id) ON DELETE SET NULL,

    created_at TIMESTAMP NOT NULL DEFAULT now()
);
```

`section_type` 예시:

```text
SESSION_STRENGTH
SESSION_CAUTION
GAME_STRENGTH
GAME_MISTAKE_PATTERN
GAME_NEXT_SUGGESTION
ATTENTION_QUALITY
```

게임별 강점 예시:

```text
game_report_id = N-Back 게임 분석 ID
section_type = GAME_STRENGTH
title = 기억력 영역 수행 안정
detail = N-Back 게임에서 정답률과 반응 시간이 안정적으로 나타났습니다.
evidence = 정답률 83.3%, 평균 반응 시간 2100ms
session_game_id = 해당 회차의 N-Back session_game_id
```

게임별 주의사항 예시:

```text
game_report_id = GO&NO/GO 게임 분석 ID
section_type = GAME_MISTAKE_PATTERN
title = 빠른 반응 오답 반복
detail = 충분히 확인하기 전에 반응한 오답이 반복되었습니다.
evidence = 200ms 이하 오답 3건
```

### E. `ai_training_recommendations`

다음 훈련 게임/난이도 추천 결과를 저장합니다.

```sql
CREATE TABLE public.ai_training_recommendations (
    recommendation_id BIGSERIAL PRIMARY KEY,
    ai_analysis_id BIGINT REFERENCES public.ai_analysis_runs(ai_analysis_id) ON DELETE SET NULL,

    child_id INTEGER NOT NULL REFERENCES public.children(child_id) ON DELETE CASCADE,
    base_training_session_id INTEGER REFERENCES public.training_sessions(training_session_id) ON DELETE SET NULL,

    domain_id INTEGER REFERENCES public.game_domains(domain_id),
    game_id INTEGER NOT NULL REFERENCES public.games(game_id),

    recommended_difficulty INTEGER NOT NULL,
    problem_count INTEGER,
    confidence VARCHAR(30) NOT NULL,
    reason TEXT NOT NULL,
    evidence_json JSONB,

    status VARCHAR(30) NOT NULL DEFAULT 'CREATED',
    applied_training_session_id INTEGER REFERENCES public.training_sessions(training_session_id) ON DELETE SET NULL,

    created_at TIMESTAMP NOT NULL DEFAULT now(),
    applied_at TIMESTAMP
);
```

중요한 컬럼:

```text
base_training_session_id
```

추천을 만든 기준 훈련 회차입니다.

```text
applied_training_session_id
```

상담사가 AI 추천을 적용해서 실제 다음 훈련 회차가 만들어졌을 때 연결합니다.

상태값 예시:

```text
CREATED
APPLIED
DISMISSED
MODIFIED
EXPIRED
```

## 7. 관계 구조

추천 관계는 다음과 같습니다.

```text
training_sessions 1 : N ai_analysis_runs
ai_analysis_runs 1 : 1 ai_session_reports
ai_session_reports 1 : N ai_session_game_reports
ai_session_reports 1 : N ai_session_report_items
ai_session_game_reports 1 : N ai_session_report_items
ai_analysis_runs 1 : N ai_training_recommendations
```

핵심 구조:

```text
ai_session_reports
  └─ ai_session_game_reports
       └─ ai_session_report_items
```

기존 훈련 데이터와의 연결:

```text
ai_session_reports.training_session_id
  -> training_sessions.training_session_id

ai_session_game_reports.session_game_id
  -> training_session_games.session_game_id

ai_session_report_items.problem_result_id
  -> training_session_problem_results.problem_result_id
```

## 8. 복수 결과 처리

AI 결과는 복수 개가 나올 수 있습니다.

예:

```text
훈련 회차 전체 요약 1개
게임별 분석 4개
게임별 강점 4개
반복 오답 패턴 3개
다음 회차 제안 4개
주의사항 1개
추천 게임 4개
```

따라서 다음 구조가 필요합니다.

```text
회차 전체 리포트: 1개
회차 안의 게임별 분석: N개
리포트 상세 항목: N개
추천 결과: N개
```

## 9. 근거가 여러 개인 경우

초기 MVP에서는 `ai_session_report_items.problem_result_id` 하나만 nullable로 두어도 됩니다.

하지만 한 AI 항목이 여러 문제 결과나 여러 attention window를 근거로 삼을 수 있습니다.

예:

```text
빠른 오답 패턴
- problem_result_id 101
- problem_result_id 108
- problem_result_id 115
```

이 경우 2차 확장으로 아래 테이블을 추가할 수 있습니다.

```sql
CREATE TABLE public.ai_report_item_evidence_refs (
    evidence_ref_id BIGSERIAL PRIMARY KEY,
    report_item_id BIGINT NOT NULL REFERENCES public.ai_session_report_items(report_item_id) ON DELETE CASCADE,

    ref_type VARCHAR(50) NOT NULL,
    training_session_id INTEGER REFERENCES public.training_sessions(training_session_id) ON DELETE CASCADE,
    session_game_id INTEGER REFERENCES public.training_session_games(session_game_id) ON DELETE SET NULL,
    problem_result_id INTEGER REFERENCES public.training_session_problem_results(problem_result_id) ON DELETE SET NULL,
    attention_summary_id BIGINT REFERENCES public.training_session_attention_summaries(attention_summary_id) ON DELETE SET NULL,
    attention_window_id BIGINT REFERENCES public.training_session_attention_windows(attention_window_id) ON DELETE SET NULL,

    evidence_text TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT now()
);
```

`ref_type` 예시:

```text
PROBLEM_RESULT
ATTENTION_SUMMARY
ATTENTION_WINDOW
GAME_SUMMARY
SESSION_SUMMARY
```

MVP에서는 이 테이블까지 바로 만들 필요는 없습니다.

처음에는 `ai_session_report_items.evidence` 텍스트와 `session_game_id` 정도로 충분합니다.

## 10. 추천 인덱스

조회 성능을 위해 아래 인덱스를 추천합니다.

```sql
CREATE INDEX idx_ai_analysis_runs_session
ON public.ai_analysis_runs(training_session_id, started_at DESC);

CREATE INDEX idx_ai_analysis_runs_child
ON public.ai_analysis_runs(child_id, started_at DESC);

CREATE INDEX idx_ai_session_reports_session
ON public.ai_session_reports(training_session_id, created_at DESC);

CREATE INDEX idx_ai_game_reports_report
ON public.ai_session_game_reports(report_id, game_order, session_game_id);

CREATE INDEX idx_ai_game_reports_session_game
ON public.ai_session_game_reports(session_game_id);

CREATE INDEX idx_ai_report_items_report
ON public.ai_session_report_items(report_id, section_type, sort_order);

CREATE INDEX idx_ai_report_items_game_report
ON public.ai_session_report_items(game_report_id, section_type, sort_order);

CREATE INDEX idx_ai_recommendations_child_status
ON public.ai_training_recommendations(child_id, status, created_at DESC);

CREATE INDEX idx_ai_recommendations_base_session
ON public.ai_training_recommendations(base_training_session_id, created_at DESC);
```

세션별 최신 성공 리포트를 자주 조회한다면 아래도 고려할 수 있습니다.

```sql
CREATE INDEX idx_ai_analysis_runs_latest_success
ON public.ai_analysis_runs(training_session_id, started_at DESC)
WHERE status IN ('SUCCESS', 'FALLBACK');
```

## 11. 백엔드 구현 흐름

현재는 read-only 방식입니다.

```text
기존 훈련 결과 조회
-> AI 분석 생성
-> 화면에 반환
```

DB 저장형으로 확장하면 흐름은 다음과 같습니다.

```text
1. 기존 훈련 회차 조회
2. 해당 회차의 training_session_games 조회
3. 각 session_game_id별 problem_results 조회
4. attention_summaries / attention_windows 조회
5. ai_analysis_runs INSERT status=RUNNING
6. Qwen LLM 호출
7. ai_session_reports INSERT
8. ai_session_game_reports 여러 개 INSERT
9. ai_session_report_items 여러 개 INSERT
10. ai_training_recommendations 여러 개 INSERT
11. ai_analysis_runs status=SUCCESS 업데이트
12. 저장된 결과를 화면에 반환
```

LLM 실패 시:

```text
1. Qwen LLM 호출 실패
2. 규칙 기반 fallback 리포트 생성
3. ai_session_reports 저장
4. ai_session_game_reports 저장
5. ai_session_report_items 저장
6. ai_analysis_runs status=FALLBACK 업데이트
7. 화면에는 fallback 결과 반환
```

즉, GPU 서버가 일시적으로 죽어도 화면은 동작하고 DB에는 fallback 결과가 남습니다.

## 12. AI 입력 데이터 구성

LLM에는 원본 DB 전체를 넣는 것이 아니라, 백엔드에서 정리한 snapshot을 넣는 것이 좋습니다.

추천 입력 구조:

```json
{
  "session": {
    "trainingSessionId": 431,
    "childId": 392,
    "measuredAt": "2026-05-07T15:15:03"
  },
  "sessionSummary": {
    "totalGames": 4,
    "overallAttentionQuality": "reliable"
  },
  "gameAnalyses": [
    {
      "sessionGameId": 1695,
      "domainId": 1,
      "domainName": "기억력",
      "gameId": 2,
      "gameName": "N-Back",
      "gameOrder": 2,
      "difficulty": 2,
      "problemCount": 12,
      "accuracy": 83.3,
      "avgDurationMs": 2100,
      "tooFastWrongCount": 1,
      "focusedRatio": 0.68,
      "awayRatio": 0.08,
      "attentionQualityLevel": "reliable"
    }
  ]
}
```

이 snapshot은 `ai_analysis_runs.input_snapshot_json`에 저장하면 좋습니다.

이렇게 하면 나중에 모델이 바뀌어도 당시 어떤 입력으로 결과가 생성됐는지 추적할 수 있습니다.

## 13. 현재 구현이 이 구조에 맞는지

현재 구현은 **일부만 맞고, 게임별 분석 구조는 아직 부족합니다.**

### 맞는 부분

- `training_sessions` 기준 최신 완료 세션을 찾습니다.
- `training_session_problem_results`와 `training_session_games`를 조인해서 게임별 지표를 집계합니다.
- `training_session_attention_summaries`와 `training_session_attention_windows`를 읽어 세션 단위 주의집중 신뢰도를 계산합니다.
- Qwen LLM 서버를 호출할 수 있는 구조가 들어가 있습니다.
- LLM 실패 시 규칙 기반 fallback 구조가 있습니다.

### 부족한 부분

- 현재 `GameMetricRecord`에 `session_game_id`가 없습니다.
- 현재 게임별 지표는 `game_id` 중심으로 묶여 있고, `session_game_id` 단위 분석 결과로 반환되지 않습니다.
- 현재 DTO의 `AiSessionReportResponse`에는 `gameAnalyses` 또는 `gameReports` 필드가 없습니다.
- 현재 응답은 세션 전체 리포트 항목 안에 게임 이름을 evidence로 넣는 수준입니다.
- 현재 DB 저장은 아직 없습니다.
- 현재 `attention_summaries(scope_type='GAME')`를 게임별 분석에 적극적으로 붙이는 구조가 아닙니다.
- 현재 `데이터구조.sql` 덤프와 실제 운영 DB 스키마가 일부 다릅니다. 실제 DB에는 `training_session_attention_windows.sample_count`, `avg_input_quality_score` 같은 품질 컬럼이 확인되었으므로, DB 변경 전에 `데이터구조.sql` 또는 migration 기준 스키마를 최신 운영 DB와 동기화해야 합니다.

### 현재 구현을 맞추려면 필요한 변경

- `AiAnalysisRepository.findGameMetrics()`에서 `tsg.session_game_id`, `tsg.game_order`, `tsg.difficulty_level_snapshot`을 조회해야 합니다.
- `GameMetricRecord`에 `sessionGameId`, `gameOrder`, `difficultyLevelSnapshot`을 추가해야 합니다.
- 게임별 attention summary 조회를 추가해야 합니다.
- DTO에 `AiSessionGameAnalysisResponse` 같은 구조를 추가해야 합니다.
- `AiAnalysisDashboardResponse` 또는 `AiSessionReportResponse` 안에 `gameAnalyses` 리스트를 포함해야 합니다.
- LLM prompt input에도 `gameAnalyses` 배열을 명시적으로 넣어야 합니다.
- DB 저장형으로 갈 경우 `ai_session_game_reports` 테이블이 필요합니다.

## 14. 담당 영역별 작업

### DB 담당

- `ai_analysis_runs` 테이블 추가
- `ai_session_reports` 테이블 추가
- `ai_session_game_reports` 테이블 추가
- `ai_session_report_items` 테이블 추가
- `ai_training_recommendations` 테이블 추가
- 인덱스 추가
- 필요 시 `ai_report_item_evidence_refs`는 2차 확장으로 검토

### 백엔드 담당

- `session_game_id` 기준 게임별 분석 Repository 추가 또는 기존 `findGameMetrics()` 확장
- 게임별 attention summary 조회 추가
- AI 분석 결과 저장 Repository 추가
- AI 분석 실행 시 `ai_analysis_runs` 생성
- LLM 성공/실패 상태 업데이트
- session report, game reports, report items, recommendations 저장
- 최신 AI 리포트 조회 API 추가 또는 기존 API를 저장형으로 변경
- AI 추천 적용 시 `ai_training_recommendations.status` 업데이트
- `applied_training_session_id` 연결

### AI 담당

- `Qwen/Qwen3-4B-AWQ` 입력 JSON schema 확정
- LLM 출력 JSON schema 확정
- `gameAnalyses` 배열을 포함하는 prompt 구조 확정
- `prompt_version` 관리
- fallback 규칙 정의
- `attention_summaries/windows` 기반 신뢰도 계산 기준 정의
- hallucination 방지를 위해 입력 snapshot 외 정보 사용 금지

### 프론트엔드 담당

- 세션 전체 리포트 영역 유지
- 회차 안의 게임별 분석 카드 또는 표 추가
- 게임별 분석에서 `sessionGameId`, 게임명, 난이도, 정답률, 반응 시간, 집중도 신뢰도를 표시
- 추천 적용 시 추천 상태와 실제 다음 훈련 생성 결과 연결

## 15. MVP 권장 범위

초기 MVP에서는 아래까지만 구현하는 것을 추천합니다.

- 훈련 회차 전체 리포트 저장
- 회차 안의 게임별 분석 저장
- 게임/영역 단위 리포트 항목 저장
- 다음 게임/난이도 추천 저장
- LLM 실행 이력 저장
- `attention_summaries/windows`는 분석 입력으로 사용

처음부터 문제 단위 근거를 완벽히 저장하려고 하면 범위가 커집니다.

따라서 `problem_result_id`는 컬럼만 열어두고, 실제 문제 단위 다중 근거 저장은 2차 확장으로 가는 것이 안정적입니다.

## 16. 논의가 필요한 질문

백엔드/DB/AI팀과 아래는 꼭 결정해야 합니다.

- AI 리포트를 세션당 최신 1개만 보여줄지, 재생성 이력을 모두 남길지
- 게임별 분석은 반드시 모든 `session_game_id`마다 1개씩 생성할지
- 게임별 attention summary가 없는 경우 세션 attention summary로 fallback할지
- 추천 결과가 실제 `training_assignment_items`에 연결되어야 하는지
- AI 추천을 상담사가 수정할 수 있는지
- 수정 가능하다면 recommended 값과 final 적용 값을 분리할지
- `attention_summary/window`를 evidence ref로 직접 연결할지
- Flyway migration을 새로 만들지, 현재 `데이터구조.sql`에 반영할지
- LLM 실패 시 fallback 결과도 SUCCESS처럼 화면에 보여줄지

추천안:

- 재생성 이력은 모두 남깁니다.
- 화면에는 최신 `SUCCESS` 또는 `FALLBACK` 결과 1개만 보여줍니다.
- 게임별 분석은 `session_game_id`마다 1개씩 생성합니다.
- 게임별 attention summary가 없으면 세션 attention summary와 문제 결과 기반 지표로 fallback합니다.
- 추천은 `CREATED/APPLIED/DISMISSED/MODIFIED` 상태를 둡니다.
- MVP에서는 게임 단위 근거까지만 저장합니다.
- 문제 단위 evidence ref는 2차 확장으로 둡니다.

## 17. 최종 결론

최종 구조는 다음과 같습니다.

```text
훈련 회차별 AI 리포트
  └─ 회차 안의 게임별 AI 분석
       └─ 필요 시 문제별 evidence
```

DB 설계 원칙은 다음과 같습니다.

```text
training_session_id 기준으로 AI 실행 이력을 남긴다.
training_session_id 기준으로 회차 전체 리포트를 저장한다.
session_game_id 기준으로 게임별 분석을 저장한다.
리포트 항목은 회차 전체 또는 특정 게임 분석에 연결한다.
추천 결과는 N개 저장한다.
문제별 근거는 problem_result_id로 선택 연결한다.
attention 원본 데이터는 복사하지 않고, snapshot/evidence로 요약 저장한다.
```

현재 구현은 세션 전체 리포트와 추천의 MVP 단계까지는 들어가 있지만, **게임 회차별 분석을 명확히 하려면 `session_game_id` 중심 DTO/API/DB 저장 구조를 추가해야 합니다.**
