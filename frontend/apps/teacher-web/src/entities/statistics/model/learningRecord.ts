import type { AreaId } from './areaDetail';

export type LearningRecordType = 'center' | 'homework' | 'inProgress';

export type LearningRecordStatus = 'completed' | 'inProgress' | 'scheduled' | 'incomplete';

export type LearningRecordGame = {
  gameName: string;
  stage: number;
};

export type LearningRecordDatum = {
  date: Date;
  games: Record<AreaId, LearningRecordGame[]>;
  id: string;
  sessionId?: number | null;
  status: LearningRecordStatus;
  type: LearningRecordType;
};

export const learningRecordTypeLabels: Record<LearningRecordType, string> = {
  center: '상담센터',
  homework: '숙제',
  inProgress: '진행중',
};

export const learningRecordStatusLabels: Record<LearningRecordStatus, string> = {
  completed: '완료',
  inProgress: '진행중',
  scheduled: '훈련예정',
  incomplete: '미완료',
};
