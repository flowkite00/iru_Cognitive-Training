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
  { icon: faChartPie, id: 'overall', label: '메인 페이지' },
  { icon: faClipboardList, id: 'records', label: '훈련 내역' },
  { icon: faGamepad, id: 'next-difficulty', label: '훈련 일정' },
  { icon: faClockRotateLeft, id: 'latest-round', label: '일자 데이터' },
  { icon: faChartLine, id: 'cumulative', label: '누적 데이터' },
] as const;

export type StatisticsTabId = (typeof statisticsTabs)[number]['id'];
