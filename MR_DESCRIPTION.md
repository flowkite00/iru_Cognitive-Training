📋 개요 (Summary)

상담사 AI 분석 화면에서 저장된 v2 AI 리포트가 없거나 기존 리포트가 `analysis_pending` 상태로 남아 있는 경우를 보완했습니다.

학생 훈련 세션 완료 후 AI 리포트 생성을 비동기로 시도하고, LLM 호출 실패 시 `metric_fallback` 리포트를 저장해 상담사 화면에 표시되도록 했습니다.

이후 상담사가 다시 조회할 때 LLM 리포트 생성이 가능하면 기존 fallback 리포트를 LLM 결과로 교체하도록 보강했습니다.

또한 비동기 생성과 상담사 조회가 동시에 발생할 때 completed report unique 충돌이 나더라도 이미 생성된 완료 리포트를 다시 읽어 반환하도록 처리했습니다.

🔗 관련 이슈 (Related Issues)

Closes #

Related #

🔄 변경 유형 (Change Type)

[x] 🐛 버그 수정

[ ] ✨ 새 기능

[ ] ♻️ 리팩토링 (기능 변경 없음)

[ ] 💄 UI/스타일 변경

[ ] 📝 문서 작업

[ ] 🔧 기타

⚠️ 주의 사항 (Caution)

서버 재배포/재시작 후 적용됩니다.

운영 DB에 `training_session_ai_reports`, `training_session_ai_input_summaries` 관련 migration이 정상 반영되어 있어야 합니다.

DB 스키마가 누락되어 있으면 리포트 저장이 실패하고 `analysis_pending`이 계속 표시될 수 있습니다.

👀 리뷰 요청 포인트 (Review Focus)

- `/counselor/training-sessions/{trainingSessionId}/ai-analysis` 조회 시 저장 리포트가 없을 때 생성을 시도하는 흐름이 적절한지
- LLM 실패 시 `metric_fallback`으로 저장하고 이후 LLM 성공 시 교체하는 로직이 의도와 맞는지
- 비동기 리포트 생성과 상담사 조회가 동시에 발생하는 경우의 충돌 처리 방식이 안전한지
