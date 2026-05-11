# AI 분석 LLM 입력 Snapshot 설계

## 1. 목적

LLM에는 DB row 전체를 그대로 보내지 않습니다.

대신 백엔드에서 현재 DB에 있는 훈련 결과를 요약/집계해서 **AI 분석용 snapshot JSON**을 만든 뒤 LLM에 전달합니다.

이 문서는 백엔드/DB 담당자가 어떤 테이블과 컬럼을 사용해 snapshot을 만들면 되는지 정리한 문서입니다.

## 2. 기본 원칙

LLM에 보내는 데이터는 문제 하나하나의 전체 원본이 아닙니다.

권장 구조는 다음과 같습니다.

```text
세션 전체 요약
+ session_game_id 기준 게임별 요약
+ 특이 패턴이 있는 문제 단위 근거 일부
+ summaries/windows 기반 주의집중 신뢰도
```

핵심 기준은 아래와 같습니다.

```text
training_session_id = 훈련 회차 전체
session_game_id = 해당 회차 안에서 실제 수행한 게임 1개
problem_result_id = 게임 안에서 푼 문제 1개 결과
```

특히 게임별 분석은 `game_id`가 아니라 **`session_game_id` 기준**으로 만들어야 합니다.

`game_id`는 "N-Back이라는 게임 종류"이고, `session_game_id`는 "이번 훈련 회차에서 실제 수행한 N-Back 1회"입니다.

## 3. Snapshot 생성에 사용하는 원본 테이블

현재 DB 구조 기준으로 AI 분석 snapshot에 필요한 원본 테이블은 아래입니다.

```text
training_sessions
training_session_games
training_session_problem_results
training_session_attention_summaries
training_session_attention_windows
children
games
game_domains
```

주의집중 원천 샘플인 `training_session_attention_samples`는 너무 상세하므로 LLM에 직접 보내지 않는 것을 권장합니다.

LLM에는 `attention_summaries`와 `attention_windows`를 요약한 값만 보내는 것이 적절합니다.

## 4. 최종 Snapshot 구조

LLM에 전달할 snapshot은 크게 5개 묶음으로 구성합니다.

```text
1. session
2. sessionSummary
3. gameAnalyses
4. notableProblemResults
5. attentionQuality
```

전체 예시는 다음과 같습니다.

```json
{
  "session": {
    "trainingSessionId": 431,
    "childId": 392,
    "childName": "아동명",
    "childAge": 8,
    "status": "COMPLETED",
    "measuredAt": "2026-05-07T15:15:03"
  },
  "sessionSummary": {
    "totalGames": 4,
    "totalProblems": 48,
    "overallAccuracy": 76.4,
    "avgDurationMs": 2350,
    "tooFastWrongCount": 4,
    "answerChangeCount": 9,
    "attentionQualityLevel": "reliable"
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
      "answerChangeCount": 2,
      "focusedRatio": 0.68,
      "awayRatio": 0.08,
      "attentionQualityLevel": "reliable"
    }
  ],
  "notableProblemResults": [
    {
      "problemResultId": 101,
      "sessionGameId": 1694,
      "gameName": "GO&NO/GO",
      "pattern": "TOO_FAST_WRONG",
      "isCorrect": false,
      "durationMs": 180,
      "answerChangeCount": 0
    }
  ],
  "attentionQuality": {
    "qualityScore": 81,
    "qualityLevel": "reliable",
    "focusedRatio": 0.68,
    "awayRatio": 0.08,
    "avgFacePresentScore": 0.88,
    "interpretation": "이번 회차의 주의집중 데이터는 참고 가능한 수준입니다."
  }
}
```

## 5. `session`

훈련 회차 기본 정보입니다.

### 원본 테이블

```text
training_sessions
children
```

### 사용 컬럼

```text
training_sessions.training_session_id
training_sessions.child_id
training_sessions.status
training_sessions.started_at
training_sessions.ended_at
training_sessions.created_at
children.name
children.age
```

### 생성 예시

```json
{
  "session": {
    "trainingSessionId": 431,
    "childId": 392,
    "childName": "아동명",
    "childAge": 8,
    "status": "COMPLETED",
    "measuredAt": "2026-05-07T15:15:03"
  }
}
```

`measuredAt`은 아래 우선순위로 잡는 것을 권장합니다.

```sql
COALESCE(ended_at, started_at, created_at)
```

## 6. `sessionSummary`

훈련 회차 전체 요약입니다.

해당 세션의 모든 게임/문제 결과를 합산해서 만듭니다.

### 원본 테이블

```text
training_sessions
training_session_games
training_session_problem_results
training_session_attention_summaries
```

### 집계 기준

```text
training_session_id 기준
```

### 계산할 값

```text
totalGames
= training_session_games 개수

totalProblems
= training_session_problem_results 개수

overallAccuracy
= is_correct = 1 비율

avgDurationMs
= duration_ms 평균

tooFastWrongCount
= duration_ms <= 200 AND is_correct = 0 인 문제 수

answerChangeCount
= answer_change_count 합계

attentionQualityLevel
= attention_summaries/windows 기반 신뢰도 결과
```

### 생성 예시

```json
{
  "sessionSummary": {
    "totalGames": 4,
    "totalProblems": 48,
    "overallAccuracy": 76.4,
    "avgDurationMs": 2350,
    "tooFastWrongCount": 4,
    "answerChangeCount": 9,
    "attentionQualityLevel": "reliable"
  }
}
```

이 데이터는 LLM이 "이번 회차 전체가 어땠는지"를 요약하는 데 사용합니다.

## 7. `gameAnalyses`

게임별 분석입니다.

이 부분이 가장 중요합니다.

게임별 분석은 `game_id`가 아니라 **`session_game_id` 기준**으로 만들어야 합니다.

### 원본 테이블

```text
training_session_games
training_session_problem_results
games
game_domains
training_session_attention_summaries
```

### 집계 기준

```text
training_session_games.session_game_id 기준
```

### 사용 컬럼

```text
training_session_games.session_game_id
training_session_games.training_session_id
training_session_games.domain_id
training_session_games.game_id
training_session_games.game_order
training_session_games.difficulty_level_snapshot

games.name_ko
games.game_code

game_domains.name_ko
game_domains.domain_code

training_session_problem_results.is_correct
training_session_problem_results.duration_ms
training_session_problem_results.answer_change_count

training_session_attention_summaries.focused_ratio
training_session_attention_summaries.away_ratio
training_session_attention_summaries.avg_engagement_score
```

### 생성 예시

```json
{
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
      "answerChangeCount": 2,
      "focusedRatio": 0.68,
      "awayRatio": 0.08,
      "attentionQualityLevel": "reliable"
    }
  ]
}
```

### 기본 쿼리 방향

```sql
SELECT
    tsg.session_game_id,
    tsg.game_order,
    tsg.difficulty_level_snapshot,
    tsg.domain_id,
    gd.name_ko AS domain_name,
    tsg.game_id,
    g.name_ko AS game_name,
    COUNT(pr.problem_result_id) AS problem_count,
    AVG(CASE WHEN pr.is_correct = 1 THEN 100.0 ELSE 0.0 END) AS accuracy,
    AVG(pr.duration_ms) AS avg_duration_ms,
    SUM(COALESCE(pr.answer_change_count, 0)) AS answer_change_count,
    SUM(
        CASE
            WHEN pr.duration_ms IS NOT NULL
             AND pr.duration_ms <= 200
             AND pr.is_correct = 0
            THEN 1
            ELSE 0
        END
    ) AS too_fast_wrong_count
FROM public.training_session_games tsg
LEFT JOIN public.training_session_problem_results pr
    ON pr.session_game_id = tsg.session_game_id
LEFT JOIN public.games g
    ON g.game_id = tsg.game_id
LEFT JOIN public.game_domains gd
    ON gd.domain_id = tsg.domain_id
WHERE tsg.training_session_id = :trainingSessionId
GROUP BY
    tsg.session_game_id,
    tsg.game_order,
    tsg.difficulty_level_snapshot,
    tsg.domain_id,
    gd.name_ko,
    tsg.game_id,
    g.name_ko
ORDER BY tsg.game_order;
```

게임별 집중도는 가능하면 아래 조건으로 붙이는 것을 권장합니다.

```sql
training_session_attention_summaries.scope_type = 'GAME'
AND training_session_attention_summaries.session_game_id = tsg.session_game_id
```

만약 게임별 attention summary가 없으면 세션 전체 attention summary를 fallback으로 사용할 수 있습니다.

## 8. `notableProblemResults`

문제 하나당 데이터는 LLM에 전부 보내지 않고, **특이 패턴이 있는 문제만 대표 근거로 일부 보내는 방식**을 권장합니다.

### 원본 테이블

```text
training_session_problem_results
problems
training_session_games
games
```

### 대표로 뽑을 문제

```text
duration_ms <= 200 AND is_correct = 0
답 변경 횟수가 많은 문제
반응 시간이 비정상적으로 긴 문제
오답 문제 중 대표 몇 개
```

### 생성 예시

```json
{
  "notableProblemResults": [
    {
      "problemResultId": 101,
      "sessionGameId": 1694,
      "gameName": "GO&NO/GO",
      "pattern": "TOO_FAST_WRONG",
      "isCorrect": false,
      "durationMs": 180,
      "answerChangeCount": 0
    }
  ]
}
```

즉, 문제 단위 데이터는 "전체 분석 재료"라기보다 "AI가 말하는 오답 패턴의 근거"로 사용합니다.

## 9. `attentionQuality`

주의집중 데이터의 신뢰도 요약입니다.

### 원본 테이블

```text
training_session_attention_summaries
training_session_attention_windows
```

### 사용할 수 있는 컬럼

```text
training_session_attention_summaries.focused_ratio
training_session_attention_summaries.wandering_ratio
training_session_attention_summaries.drowsy_ratio
training_session_attention_summaries.away_ratio
training_session_attention_summaries.avg_eye_open_score
training_session_attention_summaries.avg_gaze_center_score
training_session_attention_summaries.avg_face_present_score
training_session_attention_summaries.max_away_duration_ms
training_session_attention_summaries.total_away_duration_ms

training_session_attention_windows.sample_count
training_session_attention_windows.avg_input_quality_score
training_session_attention_windows.avg_blur_score
training_session_attention_windows.avg_occlusion_score
training_session_attention_windows.face_present_score
training_session_attention_windows.engagement_score
```

### 생성 예시

```json
{
  "attentionQuality": {
    "qualityScore": 81,
    "qualityLevel": "reliable",
    "focusedRatio": 0.68,
    "awayRatio": 0.08,
    "avgFacePresentScore": 0.88,
    "interpretation": "이번 회차의 주의집중 데이터는 참고 가능한 수준입니다."
  }
}
```

주의할 점:

- `training_session_attention_samples`는 너무 상세한 원천 데이터라 LLM에 직접 보내지 않는 것을 권장합니다.
- LLM에는 `summaries`와 `windows`를 요약한 값만 보내는 방향이 적절합니다.
- 실제 운영 DB에는 `training_session_attention_windows.sample_count`, `avg_input_quality_score` 등의 품질 컬럼이 확인되었습니다.
- `데이터구조.sql` 덤프와 실제 운영 DB 스키마가 일부 다를 수 있으므로 migration 또는 최신 스키마 기준을 맞춰야 합니다.

## 10. 백엔드 구현 시 필요한 역할

백엔드는 아래 역할을 수행해야 합니다.

```text
1. training_session_id로 세션 기본 정보 조회
2. session_game_id 기준으로 게임별 문제 결과 집계
3. 세션 전체 문제 결과 집계
4. SESSION/GAME 단위 attention summary 조회
5. attention windows 기반 입력 품질/신뢰도 계산
6. 특이 패턴 문제 일부 추출
7. 위 데이터를 하나의 snapshot JSON으로 구성
8. snapshot을 LLM prompt에 포함
```

추천 클래스/서비스 역할:

```text
AiAnalysisSnapshotService
AiAnalysisSnapshotBuilder
AiSessionGameSnapshot
AiNotableProblemSnapshot
```

## 11. LLM에 보내지 않는 것이 좋은 데이터

아래 데이터는 그대로 LLM에 보내지 않는 것을 권장합니다.

```text
모든 problem_result row 전체
모든 attention_sample row 전체
카메라 raw/frame 수준 데이터
불필요한 개인정보
문제 content_config/rule_config 전체
```

이유:

```text
토큰이 너무 커짐
응답 속도가 느려짐
LLM이 중요한 정보를 놓칠 수 있음
개인정보/불필요 데이터가 포함될 수 있음
결과가 흔들릴 수 있음
```

## 12. 최종 정리

LLM에 보내는 데이터는 다음 구조가 가장 적합합니다.

```text
문제 하나하나의 전체 원본이 아니라,
문제 결과를 session/game 단위로 집계한 요약 데이터
+ 패턴 설명에 필요한 대표 문제 근거 몇 개
+ attention summaries/windows 기반 집중도 신뢰도
```

백엔드에서 가장 중요한 작업은 **`session_game_id` 기준으로 `gameAnalyses` 배열을 만드는 것**입니다.

이 배열이 만들어지면 LLM 분석, DB 저장, 프론트 게임별 분석 화면까지 자연스럽게 이어질 수 있습니다.
