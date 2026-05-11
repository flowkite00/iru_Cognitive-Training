import { useMemo, useState } from 'react';

import type { StatisticsTabId } from './navigation';

import {
  buildMonthlyTrainingMarks,
  buildLearningRecordData,
  createPendingTrainingCalendarMark,
  findCalendarMark,
  isSameCalendarDay,
  learningRadarData,
  mergeTrainingCalendarMarks,
} from '@/entities/statistics';
import type { AreaId, PlannedTrainingStatus, TrainingCalendarMark } from '@/entities/statistics';
import {
  createDifficultySettings,
  type DifficultySettingField,
  type DifficultySettingId,
} from '@/features/difficulty-planner';

const difficultyLockedMessage =
  '진행 중인 세션은 완료 처리 전까지 난이도를 수정할 수 없습니다.';

const plannedTrainingStatusLabel: Record<PlannedTrainingStatus, string> = {
  center: '상담센터',
  homework: '숙제',
};

export function useStatisticsDashboard() {
  const [isNavbarCollapsed, setIsNavbarCollapsed] = useState(false);
  const [activeStatisticsTab, setActiveStatisticsTab] =
    useState<StatisticsTabId>('overall');
  const [activeArea, setActiveArea] = useState<AreaId>('problem-solving');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();

    return new Date(today.getFullYear(), today.getMonth(), 6);
  });
  const [difficultySettings, setDifficultySettings] = useState(createDifficultySettings);
  const [difficultySaveMessage, setDifficultySaveMessage] = useState('');
  const [plannedTrainingStatus, setPlannedTrainingStatus] =
    useState<PlannedTrainingStatus>('center');
  const [savedTrainingMarks, setSavedTrainingMarks] = useState<TrainingCalendarMark[]>([]);

  const calendarMarks = useMemo<TrainingCalendarMark[]>(
    () => mergeTrainingCalendarMarks(buildMonthlyTrainingMarks(calendarMonth), savedTrainingMarks),
    [calendarMonth, savedTrainingMarks],
  );
  const learningRecords = useMemo(() => buildLearningRecordData(calendarMonth), [calendarMonth]);
  const selectedCalendarMark = findCalendarMark(selectedDate, calendarMarks);
  const isDifficultyLocked = selectedCalendarMark?.status === 'inProgress';

  const moveToOverall = () => {
    setActiveStatisticsTab('overall');
  };

  const handleCalendarSelect = (date: Date) => {
    const calendarMark = findCalendarMark(date, calendarMarks);

    setSelectedDate(date);

    if (calendarMark?.plannedStatus) {
      setPlannedTrainingStatus(calendarMark.plannedStatus);
    } else if (calendarMark?.status === 'center' || calendarMark?.status === 'homework') {
      setPlannedTrainingStatus(calendarMark.status);
    }

    if (!calendarMark || calendarMark.status === 'untrained') {
      setActiveStatisticsTab('next-difficulty');
      setDifficultySaveMessage('');
      return;
    }

    if (calendarMark.status === 'inProgress') {
      setActiveStatisticsTab('next-difficulty');
      setDifficultySaveMessage(difficultyLockedMessage);
      return;
    }

    setActiveStatisticsTab('latest-round');
  };

  const updateDifficultySetting = (
    id: DifficultySettingId,
    field: DifficultySettingField,
    value: string,
  ) => {
    setDifficultySettings((current) => ({
      ...current,
      [id]: {
        ...current[id],
        [field]: value,
      },
    }));
    setDifficultySaveMessage('');
  };

  const resetDifficultySettings = () => {
    setDifficultySettings(createDifficultySettings());
    setDifficultySaveMessage('변경된 설정을 기본값으로 되돌렸습니다.');
  };

  const saveDifficultySettings = () => {
    const currentMark = findCalendarMark(selectedDate, calendarMarks);
    const isTrainingInProgress = currentMark?.status === 'inProgress';
    const savedMark = createPendingTrainingCalendarMark(
      selectedDate,
      plannedTrainingStatus,
      isTrainingInProgress,
    );
    const visibleStatusLabel = isTrainingInProgress ? '진행중' : '미진행';

    setSavedTrainingMarks((current) => [
      ...current.filter((mark) => !isSameCalendarDay(mark.date, selectedDate)),
      savedMark,
    ]);
    setDifficultySaveMessage(
      `${plannedTrainingStatusLabel[plannedTrainingStatus]} 훈련으로 저장했습니다. 완료 전까지 캘린더에는 ${visibleStatusLabel}으로 표시됩니다.`,
    );
  };

  const openAreaDetail = (areaId: AreaId) => {
    setActiveArea(areaId);
    setActiveStatisticsTab('cumulative');
  };

  return {
    activeArea,
    activeStatisticsTab,
    calendarProps: {
      calendarMarks,
      month: calendarMonth,
      onMonthChange: setCalendarMonth,
      onSelect: handleCalendarSelect,
      selectedDate,
    },
    difficultyPlannerProps: {
      isLocked: isDifficultyLocked,
      lockReason: difficultyLockedMessage,
      message: difficultySaveMessage,
      onBack: moveToOverall,
      onChange: updateDifficultySetting,
      onReset: resetDifficultySettings,
      onSave: saveDifficultySettings,
      onTrainingStatusChange: setPlannedTrainingStatus,
      selectedDate,
      settings: difficultySettings,
      trainingStatus: plannedTrainingStatus,
    },
    isNavbarCollapsed,
    latestRoundProps: {
      onBack: moveToOverall,
      selectedDate,
    },
    learningOverviewProps: {
      data: learningRadarData,
      records: learningRecords,
      settings: difficultySettings,
    },
    learningRecordProps: {
      records: learningRecords,
    },
    onAreaChange: openAreaDetail,
    onCloseAreaDetail: moveToOverall,
    onStatisticsTabChange: (value: string) =>
      setActiveStatisticsTab(value as StatisticsTabId),
    onToggleNavbar: () => setIsNavbarCollapsed((current) => !current),
  };
}
