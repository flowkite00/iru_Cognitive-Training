import { useEffect, useMemo, useRef, useState } from 'react';

import {
  createTrainingAssignment,
  getChildDashboard,
  getTrainingAssignment,
  getTrainingAssignments,
  getTrainingSessionCalendar,
  getTrainingSessionHistory,
  type CreateTrainingAssignmentItem,
  type DashboardResponse,
  type TrainingAssignmentItemResponse,
  type TrainingSessionCalendarItem,
  type TrainingSessionHistoryItem,
} from '../api';
import type { StatisticsTabId } from './navigation';

import {
  createPendingTrainingCalendarMark,
  createTrainingCalendarMark,
  findCalendarMark,
  isSameCalendarDay,
  learningRadarData,
  mergeTrainingCalendarMarks,
} from '@/entities/statistics';
import type { AreaId, PlannedTrainingStatus, TrainingCalendarMark } from '@/entities/statistics';
import type {
  LearningRecordDatum,
  LearningRecordGame,
  LearningRecordType,
} from '@/entities/statistics';
import {
  getLatestAiAnalysis,
  type AiAnalysisDashboard,
  type TrainingRecommendationItem,
} from '@/features/ai-analysis';
import {
  clampDifficultyForGame,
  createDifficultySettings,
  findPlannerGame,
  toDifficultyOption,
  type DifficultySettingField,
  type DifficultySettingId,
} from '@/features/difficulty-planner';

const difficultyLockedMessage =
  '진행 중인 세션은 완료 처리 전까지 난이도를 수정할 수 없습니다.';

const plannedTrainingStatusLabel: Record<PlannedTrainingStatus, string> = {
  center: '상담센터',
  homework: '숙제',
};

const navbarCollapsedStorageKey = 'teacher-web.statistics-navbar-collapsed';

type DashboardToast = {
  description: string;
  id: number;
  tone: 'error' | 'info' | 'success';
  title: string;
};

function getReadableRequestError(error: unknown, fallbackMessage: string) {
  const message = error instanceof Error ? error.message.trim() : '';
  const statusMatch = message.match(/(?:API request failed|request failed):\s*(\d{3})/i);

  if (!statusMatch) {
    return message || fallbackMessage;
  }

  const statusCode = statusMatch[1];

  switch (statusCode) {
    case '401':
      return '로그인 정보가 만료되었습니다. 다시 로그인한 뒤 시도해 주세요. (오류 코드: 401)';
    case '403':
      return '이 작업을 진행할 권한이 없습니다. 계정 권한을 확인해 주세요. (오류 코드: 403)';
    case '404':
      return '요청한 정보를 찾을 수 없습니다. 아동 또는 훈련 정보를 다시 확인해 주세요. (오류 코드: 404)';
    case '500':
      return '서버에서 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요. (오류 코드: 500)';
    default:
      return `요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요. (오류 코드: ${statusCode})`;
  }
}

const areaIdByDomainId: Record<number, AreaId> = {
  1: 'attention',
  2: 'memory',
  3: 'language',
  4: 'problem-solving',
};

const difficultySettingIdByDomainId: Record<number, DifficultySettingId> = {
  1: 'attention',
  2: 'memory',
  3: 'language',
  4: 'problem-solving',
};

const trainingAssignmentMeta: Record<
  DifficultySettingId,
  {
    domainId: number;
    games: Record<string, number>;
  }
> = {
  attention: {
    domainId: 1,
    games: {
      'GO&NO/GO': 1,
      '소리 나면 탭하기': 2,
      '패턴 찾기': 3,
    },
  },
  language: {
    domainId: 3,
    games: {
      '상황에 맞는 말하기': 7,
      '어휘 맥락 이해 게임': 8,
      '추론 말하기': 9,
    },
  },
  memory: {
    domainId: 2,
    games: {
      'N-Back': 4,
      '별 위치 기억하기': 5,
      '숫자 기억 순방향/역방향': 6,
    },
  },
  'problem-solving': {
    domainId: 4,
    games: {
      '하노이탑': 10,
      '레이븐의 점진적 매트릭스': 11,
      '퍼즐 맞추기': 12,
    },
  },
};

export function useStatisticsDashboard(childId: number | null) {
  const previousAssignmentQueryRef = useRef<{
    childId: number;
    date: string;
    status: PlannedTrainingStatus;
  } | null>(null);
  const [isNavbarCollapsed, setIsNavbarCollapsed] = useState(
    readNavbarCollapsedPreference,
  );
  const [activeStatisticsTab, setActiveStatisticsTab] =
    useState<StatisticsTabId>('overall');
  const [activeArea, setActiveArea] = useState<AreaId>('problem-solving');
  const [calendarMonth, setCalendarMonth] = useState(getTodayCalendarDate);
  const [selectedDate, setSelectedDate] = useState(getTodayCalendarDate);
  const [difficultySettings, setDifficultySettings] = useState(createDifficultySettings);
  const [, setDifficultySaveMessage] = useState('');
  const [plannedTrainingStatus, setPlannedTrainingStatus] =
    useState<PlannedTrainingStatus>('center');
  const [savedTrainingMarks, setSavedTrainingMarks] = useState<TrainingCalendarMark[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<AiAnalysisDashboard | null>(null);
  const [aiError, setAiError] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState(learningRadarData);
  const [calendarApiMarks, setCalendarApiMarks] = useState<TrainingCalendarMark[]>([]);
  const [learningRecords, setLearningRecords] = useState<LearningRecordDatum[]>([]);
  const [toast, setToast] = useState<DashboardToast | null>(null);

  const showToast = (nextToast: Omit<DashboardToast, 'id'>) => {
    setToast({
      ...nextToast,
      id: Date.now(),
    });
  };

  const dismissToast = () => {
    setToast(null);
  };

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setToast(null);
    }, 4200);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [toast]);

  const loadAiAnalysis = () => {
    if (childId === null) {
      setAiAnalysis(null);
      setIsAiLoading(false);

      return Promise.resolve(null);
    }

    setIsAiLoading(true);
    setAiError('');

    return getLatestAiAnalysis(childId)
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
    () => mergeTrainingCalendarMarks(calendarApiMarks, savedTrainingMarks),
    [calendarApiMarks, savedTrainingMarks],
  );
  const selectedCalendarMark = findCalendarMark(selectedDate, calendarMarks);
  const isDifficultyLocked = selectedCalendarMark?.status === 'inProgress';

  useEffect(() => {
    if (childId === null) {
      setAiAnalysis(null);
      setAiError('');
      setIsAiLoading(false);
      return;
    }

    let isMounted = true;

    setIsAiLoading(true);
    setAiError('');

    getLatestAiAnalysis(childId)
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
  }, [childId]);

  useEffect(() => {
    if (childId === null) {
      setLearningRecords([]);
      return;
    }

    let isMounted = true;

    getTrainingSessionHistory(childId)
      .then((history) => {
        if (isMounted) {
          setLearningRecords(history.content.map(toLearningRecordDatum));
        }
      })
      .catch(() => {
        if (isMounted) {
          setLearningRecords([]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [childId]);

  useEffect(() => {
    if (childId === null) {
      return;
    }

    let isMounted = true;

    getChildDashboard(childId)
      .then((dashboard) => {
        if (isMounted) {
          setDashboardData(toLearningRadarData(dashboard));
        }
      })
      .catch(() => {
        if (isMounted) {
          setDashboardData([]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [childId]);

  useEffect(() => {
    if (childId === null) {
      return;
    }

    let isMounted = true;
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth() + 1;

    getTrainingSessionCalendar(childId, year, month)
      .then((calendar) => {
        if (isMounted) {
          setCalendarApiMarks(
            calendar.sessions.map(toTrainingCalendarMark).filter(isTrainingCalendarMark),
          );
        }
      })
      .catch(() => {
        if (isMounted) {
          setCalendarApiMarks([]);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [calendarMonth, childId]);

  useEffect(() => {
    if (childId === null) {
      previousAssignmentQueryRef.current = null;
      setDifficultySettings(createDifficultySettings());
      return;
    }

    let isMounted = true;
    const executionMode = toTrainingAssignmentExecutionMode(plannedTrainingStatus);
    const date = formatLocalDate(selectedDate);
    const previousAssignmentQuery = previousAssignmentQueryRef.current;
    const isTrainingStatusOnlyChange =
      previousAssignmentQuery?.childId === childId &&
      previousAssignmentQuery.date === date &&
      previousAssignmentQuery.status !== plannedTrainingStatus;

    previousAssignmentQueryRef.current = {
      childId,
      date,
      status: plannedTrainingStatus,
    };

    getTrainingAssignments(childId, {
      date,
      executionMode,
      size: 1,
    })
      .then(async (assignments) => {
        const assignmentId = assignments.content[0]?.trainingAssignmentId;

        if (!assignmentId) {
          if (isMounted) {
            if (!isTrainingStatusOnlyChange) {
              setDifficultySettings(createDifficultySettings());
            }
            setDifficultySaveMessage('');
          }
          return;
        }

        const assignment = await getTrainingAssignment(assignmentId);

        if (isMounted) {
          setDifficultySettings(toDifficultySettings(assignment.items));
          setDifficultySaveMessage(
            `${plannedTrainingStatusLabel[plannedTrainingStatus]} 기존 훈련 배정을 불러왔습니다.`,
          );
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setDifficultySaveMessage(
            error instanceof Error
              ? getReadableRequestError(
                  error,
                  '기존 훈련 배정을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
                )
              : '기존 훈련 배정을 불러오지 못했습니다.',
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, [childId, plannedTrainingStatus, selectedDate]);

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
    setDifficultySettings((current) => {
      const currentSetting = current[id];

      return {
        ...current,
        [id]: {
          ...currentSetting,
          [field]: value,
          difficulty:
            field === 'game'
              ? clampDifficultyForGame(currentSetting.difficulty, value)
              : clampDifficultyForGame(value, currentSetting.game),
        },
      };
    });
    setDifficultySaveMessage('');
  };

  const resetDifficultySettings = () => {
    setDifficultySettings(createDifficultySettings());
    setDifficultySaveMessage('변경된 설정을 기본값으로 되돌렸습니다.');
  };

  const saveDifficultySettings = async () => {
    if (childId === null) {
      setDifficultySaveMessage('아동 정보를 불러온 뒤 다시 저장해 주세요.');
      return;
    }

    const currentMark = findCalendarMark(selectedDate, calendarMarks);
    const isTrainingInProgress = currentMark?.status === 'inProgress';
    const savedMark = createPendingTrainingCalendarMark(
      selectedDate,
      plannedTrainingStatus,
      isTrainingInProgress,
    );
    const visibleStatusLabel = isTrainingInProgress ? '훈련중' : '훈련예정';

    try {
      setDifficultySaveMessage('훈련 과제를 저장하는 중입니다...');
      const assignment = await createTrainingAssignment(childId, {
        dueDate: formatLocalDate(selectedDate),
        executionMode: toTrainingAssignmentExecutionMode(plannedTrainingStatus),
        items: toTrainingAssignmentItems(difficultySettings),
      });
      setDifficultySettings(toDifficultySettings(assignment.items));
    } catch (error) {
      const errorToastDescription = getReadableRequestError(
        error,
        '훈련 과제를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );

      setDifficultySaveMessage(errorToastDescription);
      showToast({
        description: errorToastDescription,
        title: '훈련 배정 저장 실패',
        tone: 'error',
      });
      return;
    }

    setSavedTrainingMarks((current) => [
      ...current.filter((mark) => !isSameCalendarDay(mark.date, selectedDate)),
      savedMark,
    ]);
    setDifficultySaveMessage(
      `${plannedTrainingStatusLabel[plannedTrainingStatus]} 훈련 배정을 저장했습니다. 같은 날짜 배정이 있으면 수정으로 반영됩니다. 완료 전까지 캘린더에는 ${visibleStatusLabel}으로 표시됩니다.`,
    );
    showToast({
      description: `${plannedTrainingStatusLabel[plannedTrainingStatus]} 훈련 배정을 저장했습니다. 같은 날짜 배정이 있으면 수정으로 반영됩니다. 완료 전까지 캘린더에는 ${visibleStatusLabel}으로 표시됩니다.`,
      title: '훈련 배정 저장 완료',
      tone: 'success',
    });
  };

  const applyRecommendationsToSettings = (recommendations: TrainingRecommendationItem[]) => {
    setDifficultySettings((current) => {
      const next = { ...current };
      const settingIds = Object.keys(current) as DifficultySettingId[];

      recommendations.slice(0, settingIds.length).forEach((recommendation, index) => {
        const settingId = settingIds[index];
        const game = findPlannerGame(settingId, recommendation.gameName);

        next[settingId] = {
          difficulty: clampDifficultyForGame(
            toDifficultyOption(recommendation.recommendedDifficulty),
            game,
          ),
          game,
        };
      });

      return next;
    });
  };

  const applyAiRecommendation = () => {
    const recommendations = aiAnalysis?.trainingRecommendation.recommendations ?? [];
    const appliedMessage =
      'AI 추천 난이도를 적용했습니다. 저장 전 한 번 더 확인해 주세요.';
    const emptyMessage =
      '아직 적용할 AI 추천 데이터가 없습니다. 훈련 완료 후 다시 확인해 주세요.';

    if (recommendations.length === 0) {
      void loadAiAnalysis().then((analysis) => {
        const loadedRecommendations = analysis?.trainingRecommendation.recommendations ?? [];
        if (loadedRecommendations.length) {
          applyRecommendationsToSettings(loadedRecommendations);
          setDifficultySaveMessage(appliedMessage);
          showToast({
            description: appliedMessage,
            title: 'AI 추천 적용 완료',
            tone: 'success',
          });
        } else {
          setDifficultySaveMessage(emptyMessage);
          showToast({
            description: emptyMessage,
            title: 'AI 추천 데이터 없음',
            tone: 'info',
          });
        }
      });
      return;
    }

    applyRecommendationsToSettings(recommendations);
    setDifficultySaveMessage(appliedMessage);
    showToast({
      description: appliedMessage,
      title: 'AI 추천 적용 완료',
      tone: 'success',
    });
  };

  const openAreaDetail = (areaId: AreaId) => {
    setActiveArea(areaId);
    setActiveStatisticsTab('cumulative');
  };

  const updateNavbarCollapsed = (
    value: boolean | ((current: boolean) => boolean),
  ) => {
    setIsNavbarCollapsed((current) => {
      const next = typeof value === 'function' ? value(current) : value;
      writeNavbarCollapsedPreference(next);

      return next;
    });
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
    dismissToast,
    isNavbarCollapsed,
    latestRoundProps: {
      aiAnalysis,
      aiError,
      childId,
      difficultySettings,
      isAiLoading,
      onBack: moveToOverall,
      selectedDate,
      trainingSessionId: selectedCalendarMark?.trainingSessionId ?? null,
    },
    learningOverviewProps: {
      data: dashboardData,
      settings: difficultySettings,
    },
    learningRecordProps: {
      records: learningRecords,
    },
    onAreaChange: openAreaDetail,
    onCloseAreaDetail: moveToOverall,
    onNavbarCollapsedChange: updateNavbarCollapsed,
    onStatisticsTabChange: (value: string) =>
      setActiveStatisticsTab(value as StatisticsTabId),
    onToggleNavbar: () => updateNavbarCollapsed((current) => !current),
    toast,
  };
}

function readNavbarCollapsedPreference() {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    return window.localStorage.getItem(navbarCollapsedStorageKey) === 'true';
  } catch {
    return false;
  }
}

function writeNavbarCollapsedPreference(isCollapsed: boolean) {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(navbarCollapsedStorageKey, String(isCollapsed));
  } catch {
    // Navigation remains usable even if storage is unavailable.
  }
}

function toLearningRadarData(dashboard: DashboardResponse) {
  const pentagon = dashboard.latestPentagon;

  return [
    { area: '주의력', score: pentagon.attentionScore ?? 0 },
    { area: '기억력', score: pentagon.memoryScore ?? 0 },
    { area: '언어', score: pentagon.languageScore ?? 0 },
    { area: '문제해결', score: pentagon.problemSolvingScore ?? 0 },
    { area: '집중도', score: pentagon.focusScore ?? 0 },
  ];
}

function createEmptyLearningRecordGames(): Record<AreaId, LearningRecordGame[]> {
  return {
    attention: [],
    language: [],
    memory: [],
    'problem-solving': [],
  };
}

function toLearningRecordDatum(item: TrainingSessionHistoryItem): LearningRecordDatum {
  const date = getTrainingHistoryItemDate(item) ?? new Date();
  const games = createEmptyLearningRecordGames();

  getLearningRecordAssignmentItems(item).forEach((assignmentItem) => {
    const areaId = areaIdByDomainId[Number(assignmentItem.domainId)];

    if (!areaId) {
      return;
    }

    games[areaId].push({
      gameName: assignmentItem.gameName,
      stage: assignmentItem.difficultyLevelSnapshot ?? 0,
    });
  });

  return {
    date,
    games,
    id: [
      item.trainingSessionId ?? 'assignment',
      item.trainingAssignmentId ?? 'session',
      date.toISOString(),
    ].join('-'),
    type: toLearningRecordType(item),
  };
}

function getLearningRecordAssignmentItems(item: TrainingSessionHistoryItem) {
  return Array.isArray(item.assignmentItems) ? item.assignmentItems : [];
}

function toLearningRecordType(item: TrainingSessionHistoryItem): LearningRecordType {
  const normalizedStatus = item.calendarStatus.toUpperCase();

  if (normalizedStatus.includes('PROGRESSING')) {
    return 'inProgress';
  }

  if (isHomeTraining(item.executionMode) || normalizedStatus.includes('HOME')) {
    return 'homework';
  }

  return 'center';
}

function getTrainingHistoryItemDate(item: TrainingSessionHistoryItem) {
  const normalizedStatus = item.calendarStatus.toUpperCase();
  const dateText =
    normalizedStatus === 'ASSIGNED' ||
    normalizedStatus === 'HOME_ASSIGNED' ||
    normalizedStatus === 'CENTER_ASSIGNED'
      ? item.dueAt || item.createdAt
      : normalizedStatus.startsWith('COMPLETED') || normalizedStatus.endsWith('_COMPLETED')
        ? item.endedAt || item.startedAt || item.createdAt || item.dueAt
        : item.startedAt || item.createdAt || item.dueAt;

  return dateText ? new Date(dateText) : null;
}

function toTrainingCalendarMark(item: TrainingSessionCalendarItem): TrainingCalendarMark | null {
  const markDate = getTrainingCalendarItemDate(item);

  if (!markDate) {
    return null;
  }

  if (item.calendarStatus === 'HOME_COMPLETED') {
    return {
      ...createTrainingCalendarMark(markDate, 'homework'),
      trainingSessionId: item.trainingSessionId,
    };
  }

  if (item.calendarStatus === 'CENTER_COMPLETED') {
    return {
      ...createTrainingCalendarMark(markDate, 'center'),
      trainingSessionId: item.trainingSessionId,
    };
  }

  if (item.calendarStatus === 'HOME_ASSIGNED' || item.calendarStatus === 'CENTER_ASSIGNED') {
    return {
      ...createPendingTrainingCalendarMark(
        markDate,
        isHomeTraining(item.executionMode) ? 'homework' : 'center',
        false,
      ),
      trainingSessionId: item.trainingSessionId,
    };
  }

  if (
    item.calendarStatus === 'HOME_PROGRESSING' ||
    item.calendarStatus === 'CENTER_PROGRESSING'
  ) {
    return {
      ...createPendingTrainingCalendarMark(
        markDate,
        isHomeTraining(item.executionMode) ? 'homework' : 'center',
        true,
      ),
      trainingSessionId: item.trainingSessionId,
    };
  }

  return {
    ...createPendingTrainingCalendarMark(
      markDate,
      isHomeTraining(item.executionMode) ? 'homework' : 'center',
      false,
    ),
    trainingSessionId: item.trainingSessionId,
  };
}

function isTrainingCalendarMark(
  mark: TrainingCalendarMark | null,
): mark is TrainingCalendarMark {
  return mark !== null;
}

function getTodayCalendarDate() {
  const today = new Date();

  return new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

function getTrainingCalendarItemDate(item: TrainingSessionCalendarItem) {
  const dateText =
    item.calendarStatus === 'HOME_ASSIGNED' || item.calendarStatus === 'CENTER_ASSIGNED'
      ? item.dueAt || item.createdAt
      : item.calendarStatus === 'HOME_COMPLETED' || item.calendarStatus === 'CENTER_COMPLETED'
        ? item.endedAt || item.startedAt || item.createdAt || item.dueAt
        : item.startedAt || item.createdAt || item.dueAt;

  return dateText ? new Date(dateText) : null;
}

function isHomeTraining(executionMode: string | null) {
  return executionMode?.toUpperCase() === 'HOME';
}

function toTrainingAssignmentItems(
  settings: Record<DifficultySettingId, { difficulty: string; game: string }>,
): CreateTrainingAssignmentItem[] {
  return (Object.keys(trainingAssignmentMeta) as DifficultySettingId[]).map((settingId) => {
    const meta = trainingAssignmentMeta[settingId];
    const setting = settings[settingId];
    const fallbackGame = Object.keys(meta.games)[0];
    const game = meta.games[setting.game] === undefined ? fallbackGame : setting.game;

    return {
      difficultyLevelSnapshot: parseDifficultyLevel(
        clampDifficultyForGame(setting.difficulty, game),
      ),
      domainId: meta.domainId,
      gameId: meta.games[game] ?? Object.values(meta.games)[0],
    };
  });
}

function toDifficultySettings(items: TrainingAssignmentItemResponse[]) {
  const next = createDifficultySettings();

  items.forEach((item) => {
    const settingId = difficultySettingIdByDomainId[item.domainId];

    if (!settingId) {
      return;
    }

    const meta = trainingAssignmentMeta[settingId];
    const gameName = Object.entries(meta.games).find(([, gameId]) => gameId === item.gameId)?.[0];
    const game = gameName ?? next[settingId].game;

    next[settingId] = {
      difficulty: clampDifficultyForGame(
        toDifficultyOption(item.difficultyLevelSnapshot ?? 1),
        game,
      ),
      game,
    };
  });

  return next;
}

function toTrainingAssignmentExecutionMode(status: PlannedTrainingStatus) {
  return status === 'homework' ? 'HOME' : 'CENTER';
}

function parseDifficultyLevel(difficulty: string) {
  const level = Number.parseInt(difficulty, 10);

  return Number.isFinite(level) && level > 0 ? level : 1;
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}
