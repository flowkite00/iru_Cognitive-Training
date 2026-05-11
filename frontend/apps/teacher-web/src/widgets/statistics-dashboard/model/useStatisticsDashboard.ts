import { useEffect, useMemo, useState } from 'react';

import type { StatisticsTabId } from './navigation';

import {
  buildLearningRecordData,
  buildMonthlyTrainingMarks,
  createPendingTrainingCalendarMark,
  findCalendarMark,
  isSameCalendarDay,
  learningRadarData,
  mergeTrainingCalendarMarks,
} from '@/entities/statistics';
import type { AreaId, PlannedTrainingStatus, TrainingCalendarMark } from '@/entities/statistics';
import {
  getLatestAiAnalysis,
  type AiAnalysisDashboard,
  type TrainingRecommendationItem,
} from '@/features/ai-analysis';
import {
  createDifficultySettings,
  findPlannerGame,
  toDifficultyOption,
  type DifficultySettingField,
  type DifficultySettingId,
} from '@/features/difficulty-planner';

const difficultyLockedMessage =
  '진행 중인 세션은 완료 처리 전까지 난이도를 수정할 수 없습니다.';
const defaultChildId = 1;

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
  const [aiAnalysis, setAiAnalysis] = useState<AiAnalysisDashboard | null>(null);
  const [aiError, setAiError] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(true);

  const loadAiAnalysis = () => {
    setIsAiLoading(true);
    setAiError('');

    return getLatestAiAnalysis(defaultChildId)
      .then((analysis) => {
        setAiAnalysis(analysis);
        return analysis;
      })
      .catch((error: unknown) => {
        setAiAnalysis(null);
        setAiError(error instanceof Error ? error.message : 'AI 분석을 불러오지 못했습니다.');
        return null;
      })
      .finally(() => {
        setIsAiLoading(false);
      });
  };

  const calendarMarks = useMemo<TrainingCalendarMark[]>(
    () => mergeTrainingCalendarMarks(buildMonthlyTrainingMarks(calendarMonth), savedTrainingMarks),
    [calendarMonth, savedTrainingMarks],
  );
  const learningRecords = useMemo(() => buildLearningRecordData(calendarMonth), [calendarMonth]);
  const selectedCalendarMark = findCalendarMark(selectedDate, calendarMarks);
  const isDifficultyLocked = selectedCalendarMark?.status === 'inProgress';

  useEffect(() => {
    let isMounted = true;

    getLatestAiAnalysis(defaultChildId)
      .then((analysis) => {
        if (isMounted) {
          setAiAnalysis(analysis);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setAiAnalysis(null);
          setAiError(error instanceof Error ? error.message : 'AI 분석을 불러오지 못했습니다.');
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsAiLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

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

  const applyRecommendationsToSettings = (recommendations: TrainingRecommendationItem[]) => {
    setDifficultySettings((current) => {
      const next = { ...current };
      const settingIds = Object.keys(current) as DifficultySettingId[];

      recommendations.slice(0, settingIds.length).forEach((recommendation, index) => {
        const settingId = settingIds[index];
        next[settingId] = {
          difficulty: toDifficultyOption(recommendation.recommendedDifficulty),
          game: findPlannerGame(settingId, recommendation.gameName),
        };
      });

      return next;
    });
  };

  const applyAiRecommendation = () => {
    const recommendations = aiAnalysis?.trainingRecommendation.recommendations ?? [];

    if (recommendations.length === 0) {
      void loadAiAnalysis().then((analysis) => {
        const loadedRecommendations = analysis?.trainingRecommendation.recommendations ?? [];
        if (loadedRecommendations.length) {
          applyRecommendationsToSettings(loadedRecommendations);
          setDifficultySaveMessage('AI 추천 난이도를 적용했습니다. 저장 전 상담사가 한 번 더 확인해 주세요.');
        } else {
          setDifficultySaveMessage('AI 추천 데이터가 아직 없습니다. 백엔드와 완료 회차 데이터를 확인해 주세요.');
        }
      });
      return;
    }

    applyRecommendationsToSettings(recommendations);
    setDifficultySaveMessage('AI 추천 난이도를 적용했습니다. 저장 전 상담사가 한 번 더 확인해 주세요.');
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
      aiAnalysis,
      aiError,
      isAiLoading,
      isLocked: isDifficultyLocked,
      lockReason: difficultyLockedMessage,
      message: difficultySaveMessage,
      onApplyRecommendation: applyAiRecommendation,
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
      aiAnalysis,
      aiError,
      difficultySettings,
      isAiLoading,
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
