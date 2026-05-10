import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faBookOpen,
  faBrain,
  faChartLine,
  faChartPie,
  faClipboardList,
  faClockRotateLeft,
  faCommentDots,
  faGamepad,
  faPuzzlePiece,
} from '@fortawesome/free-solid-svg-icons';

import type { AreaId } from '@/entities/statistics';

const flexPrimary = 'var(--primary)';

export const areaTabs = [
  { color: flexPrimary, id: 'attention', icon: faBrain, label: '주의력' },
  { color: flexPrimary, id: 'memory', icon: faBookOpen, label: '기억력' },
  { color: flexPrimary, id: 'language', icon: faCommentDots, label: '언어' },
  { color: flexPrimary, id: 'problem-solving', icon: faPuzzlePiece, label: '문제해결' },
] as const satisfies readonly {
  color: string;
  id: AreaId;
  icon: IconDefinition;
  label: string;
}[];

export const areaMetaById: Record<AreaId, (typeof areaTabs)[number]> = {
  attention: areaTabs[0],
  language: areaTabs[2],
  memory: areaTabs[1],
  'problem-solving': areaTabs[3],
};

export const statisticsTabs = [
  { icon: faChartPie, id: 'overall', label: '전체 통계' },
  { icon: faClipboardList, id: 'records', label: '기록' },
  { icon: faGamepad, id: 'next-difficulty', label: '다음 게임 난이도' },
  { icon: faClockRotateLeft, id: 'latest-round', label: '최신 회차 통계' },
  { icon: faChartLine, id: 'cumulative', label: '누적 통계' },
] as const;

export type StatisticsTabId = (typeof statisticsTabs)[number]['id'];
