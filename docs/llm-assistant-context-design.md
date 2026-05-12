# LLM 상담사 어시스턴트 Context 설계

## 핵심 구조

상담사 질문을 그대로 LLM에게 던지지 않는다.

```text
프론트 질문
→ Spring Assistant API
→ 질문 유형 분류
→ DB에서 필요한 근거 데이터만 조회
→ JSON context 생성
→ FastAPI LLM 서버
→ 상담사용 답변
```

LLM은 DB에 직접 접근하지 않는다. Spring 백엔드가 DB에서 읽은 결과를 질문 유형별 JSON 스냅샷으로 만들어 LLM에 전달한다.

## API

기존 엔드포인트를 유지한다.

```http
POST /api/v1/counselor/assistant/query
```

기본 요청은 기존처럼 질문만 보내도 된다.

```json
{
  "childId": 1,
  "childName": "김루루",
  "question": "지난 3개월 추세 알려줘"
}
```

프론트에서 질문 유형이나 기간을 명시하고 싶으면 선택 필드를 보낼 수 있다.

```json
{
  "childId": 1,
  "childName": "김루루",
  "contextType": "PERIOD_TREND",
  "fromDate": "2026-02-01",
  "toDate": "2026-05-11",
  "question": "최근 추세를 상담 기록용으로 정리해줘"
}
```

## 지원 Context Type

| contextType | 대표 질문 | DB에서 가져오는 데이터 | LLM이 할 수 있는 답변 |
| --- | --- | --- | --- |
| `RECENT_SUMMARY` | 최근 어때? | 최근 완료 세션, 게임별 정확도/시간, 주의집중 요약 | 최근 수행 요약, 약점 영역, 주의집중 상태 |
| `DATE_SUMMARY` | 5월 11일 어땠어? | 해당 날짜 완료 세션 | 특정 날짜 수행 요약 |
| `WRONG_PROBLEMS` | 어떤 문제를 틀렸어? | 최근 세션의 오답 결과, 문제 지문, 선택지, 문제/선택지 에셋 | 틀린 문제 ID, 지문/선택지, 게임/영역, 빠른 오답/정답 변경 패턴 |
| `PERIOD_TREND` | 한 달 동안 좋아졌어? 지난 3개월 추세 알려줘 | 기간 내 완료 세션 전체 | 정확도/반응시간/주의집중 추세 |
| `GROWTH_COMPARISON` | 처음보다 얼마나 성장했어? | 첫 완료 세션 + 최신 완료 세션 | 처음 대비 성장량, 주의점 |
| `LEVEL_RECOMMENDATION` | 게임 레벨 추천해줄래? | 최근 수행 지표 + 기존 추천 규칙 결과 | 추천 난이도와 근거 설명 |

## LLM에 전달되는 Context 예시

```json
{
  "question": "어떤 문제를 틀렸어?",
  "contextType": "WRONG_PROBLEMS",
  "child": {
    "childId": 1,
    "name": "김루루",
    "age": 7
  },
  "scope": {
    "basis": "completed_training_sessions",
    "mode": "wrong_problems",
    "sessionCount": 3
  },
  "sessions": [],
  "data": {
    "summary": {
      "wrongProblemCount": 8,
      "tooFastWrongCount": 2,
      "answerChangedWrongCount": 1
    },
    "wrongProblems": [
      {
        "problemResultId": 101,
        "trainingSessionId": 55,
        "problemId": 9001,
        "domainName": "언어",
        "gameName": "어휘 이해",
        "problem": {
          "title": "어휘 이해 1단계 3번",
          "stemText": "그림을 보고 알맞은 단어를 고르세요.",
          "questionText": "이 물건의 이름은 무엇인가요?",
          "instructionText": "알맞은 답을 선택하세요.",
          "difficultyLevel": 1,
          "choices": [],
          "problemAssets": [],
          "choiceAssets": []
        },
        "selectedAnswer": "2",
        "durationMs": 180,
        "answerChangeCount": 0,
        "pattern": "TOO_FAST_WRONG",
        "resultPayload": "{...}"
      }
    ]
  },
  "answerRules": [
    "Use only the provided context data.",
    "Do not make diagnoses or medical labels.",
    "If data is insufficient, clearly say what is not confirmed."
  ]
}
```

## 추가 구현 위치

- 요청/응답 DTO: `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/presentation/dto/CounselorAssistantDtos.java`
- 질문 유형 enum: `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/application/AssistantContextType.java`
- 질문 유형 분류: `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/application/AssistantIntentClassifier.java`
- context 생성: `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/application/CounselorAssistantService.java`
- 추가 DB 조회: `backend/lru/src/main/java/com/ssafy/s201/lru/counselor/infrastructure/CounselorAssistantRepository.java`
- 프론트 타입/정규화: `frontend/apps/teacher-web/src/features/ai-assistant/types.ts`, `api.ts`, `mock.ts`

## 현재 한계

- `WRONG_PROBLEMS`는 `problems`, `problem_choices`, `problem_assets`, `choice_assets`, `asset_versions`를 함께 조회한다.
- `selected_answer`는 text 컬럼이라 선택지 FK가 아니다. 선택 답이 `choice_no`, `choice_id`, 텍스트, `"NONE"` 중 어떤 의미인지 게임별 payload 확인이 필요하다.
- `PERIOD_TREND`는 세션 단위 추세다. 월별/주별 집계 테이블이 생기면 더 안정적인 차트형 답변이 가능하다.
- LLM 답변을 실제 모델로 받으려면 `AI_LLM_ENABLED=true`와 GPU 서버의 FastAPI/vLLM 연결이 필요하다.
