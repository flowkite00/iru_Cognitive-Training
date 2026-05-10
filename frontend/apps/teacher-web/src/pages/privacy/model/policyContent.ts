export const serviceName = '이로운';
export const operatorName = 'SSAFY S201 개발팀';
export const effectiveDate = '2026년 4월 30일';
export const contactEmail = 'iru260521@gmail.com';
export const contactChannel = contactEmail;

export const collectionRows = [
  {
    category: '아동 기본 정보',
    items: '나이, 아동 식별자(childId)',
    purpose: '아동 학습 세션 생성 및 결과 연결',
    retention: '삭제 요청 또는 서비스 종료 시까지',
  },
  {
    category: '학습 세션 정보',
    items: '학습 세션 ID, 세션 번호, 세션 상태, 총 수행 시간',
    purpose: '학습 진행 상태 관리 및 완료 처리',
    retention: '삭제 요청 또는 서비스 종료 시까지',
  },
  {
    category: '게임 플레이 기록',
    items:
      '게임 ID, 세션 게임 ID, 문제 ID, 문제 순서, 정답 여부, 선택 답안, 응답 시간, 반응 시간, 풀이 소요 시간, 답변 변경 횟수, 문제 및 결과 데이터',
    purpose: '학습 수행 결과 저장, 정답률 및 반응 분석',
    retention: '삭제 요청 또는 서비스 종료 시까지',
  },
  {
    category: '음성 인식 결과',
    items: '말하기 문제에서 인식된 텍스트',
    purpose: '말하기 문제 답변 기록 및 결과 반영',
    retention: '삭제 요청 또는 서비스 종료 시까지',
  },
  {
    category: '카메라 기반 주의도 정보',
    items:
      '얼굴 감지 여부, 얼굴 수, 신뢰도, 눈 뜸 점수, 시선 중앙 점수, 고개 방향, 주의 상태, 집중 점수, 이탈/졸림/방황 비율, 측정 시각',
    purpose: '학습 중 주의도 측정 및 세션별 집중도 분석',
    retention: '삭제 요청 또는 서비스 종료 시까지',
  },
];

export const permissionRows = [
  {
    permission: '카메라',
    reason: '얼굴 확인 및 학습 중 주의도 측정',
    effect: '허용하지 않으면 얼굴 확인 및 주의도 측정 기능 이용이 제한될 수 있습니다.',
  },
  {
    permission: '마이크',
    reason: '말하기 문제의 음성 답변 인식',
    effect: '허용하지 않으면 말하기 문제의 음성 인식 기능 이용이 제한될 수 있습니다.',
  },
  {
    permission: '네트워크',
    reason: '학습 세션 생성, 문제 수신, 결과 전송',
    effect: '네트워크 연결이 없으면 학습 세션 및 결과 저장 기능 이용이 제한될 수 있습니다.',
  },
];
