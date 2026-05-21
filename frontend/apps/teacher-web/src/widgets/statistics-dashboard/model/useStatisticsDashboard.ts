import { useEffect, useMemo, useRef, useState } from 'react';

import {
  createTrainingAssignment,
  deleteTrainingAssignment,
  getChildDashboard,
  getChildGameStages,
  getTrainingAssignment,
  getTrainingAssignments,
  getTrainingSessionCalendar,
  getTrainingSessionHistory,
  type ChildGameStagesResponse,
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
  createTrainingStatusCalendarMark,
  findCalendarMark,
  findCalendarMarkByPlannedStatus,
  isSameCalendarDay,
  learningRadarData,
  mergeTrainingCalendarMarks,
} from '@/entities/statistics';
import type { AreaId, PlannedTrainingStatus, TrainingCalendarMark } from '@/entities/statistics';
import type {
  LearningRecordDatum,
  LearningRecordGame,
  LearningRecordStatus,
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
const AI_ANALYSIS_POLL_INTERVAL_MS = 5000;
const AI_ANALYSIS_POLL_TIMEOUT_MS = 120000;

type DashboardToast = {
  description: string;
  id: number;
  tone: 'error' | 'info' | 'success';
  title: string;
};

type EditingTrainingPlan = {
  dateKey: string;
  plannedStatus: PlannedTrainingStatus;
};

type DeletingTrainingPlan = {
  mark: TrainingCalendarMark;
  plannedStatus: PlannedTrainingStatus;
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
      return '로그인 정보가 만료되었습니다. 다시 로그인한 후 시도해 주세요. (오류 코드: 401)';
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

function isAiAnalysisPending(analysis: AiAnalysisDashboard | null) {
  return analysis?.status === 'analysis_pending' || analysis?.report.source === 'analysis_pending';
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
  const [activeArea, setActiveArea] = useState<AreaId>('attention');
  const [calendarMonth, setCalendarMonth] = useState(getTodayCalendarDate);
  const [selectedDate, setSelectedDate] = useState(getTodayCalendarDate);
  const [selectedTrainingSessionId, setSelectedTrainingSessionId] = useState<number | null>(
    null,
  );
  const [difficultySettings, setDifficultySettings] = useState(createDifficultySettings);
  const [, setDifficultySaveMessage] = useState('');
  const [plannedTrainingStatus, setPlannedTrainingStatus] =
    useState<PlannedTrainingStatus>('center');
  const [calendarContextMenu, setCalendarContextMenu] = useState<{
    date: Date;
    x: number;
    y: number;
  } | null>(null);
  const [deletedTrainingMarkKeys, setDeletedTrainingMarkKeys] = useState<Set<string>>(
    () => new Set(),
  );
  const [editingTrainingPlan, setEditingTrainingPlan] =
    useState<EditingTrainingPlan | null>(null);
  const [deletingTrainingPlan, setDeletingTrainingPlan] =
    useState<DeletingTrainingPlan | null>(null);
  const [savedTrainingMarks, setSavedTrainingMarks] = useState<TrainingCalendarMark[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<AiAnalysisDashboard | null>(null);
  const [aiError, setAiError] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState(learningRadarData);
  const [calendarApiMarks, setCalendarApiMarks] = useState<TrainingCalendarMark[]>([]);
  const [learningRecords, setLearningRecords] = useState<LearningRecordDatum[]>([]);
  const [gameStages, setGameStages] = useState<ChildGameStagesResponse | null>(null);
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

  const rawCalendarMarks = useMemo<TrainingCalendarMark[]>(() => {
    const markMap = new Map<string, TrainingCalendarMark>();

    [...calendarApiMarks, ...savedTrainingMarks].forEach((mark) => {
      const markKey = getTrainingMarkKey(mark);

      if (!deletedTrainingMarkKeys.has(markKey)) {
        markMap.set(markKey, mark);
      }
    });

    return Array.from(markMap.values());
  }, [calendarApiMarks, deletedTrainingMarkKeys, savedTrainingMarks]);
  const calendarMarks = useMemo<TrainingCalendarMark[]>(
    () => mergeTrainingCalendarMarks(rawCalendarMarks, []),
    [rawCalendarMarks],
  );
  const selectedCalendarMark = findCalendarMark(selectedDate, calendarMarks);
  const selectedTrainingStatusMark = findCalendarMarkByPlannedStatus(
    selectedDate,
    plannedTrainingStatus,
    rawCalendarMarks,
  );
  const isDifficultyLocked = selectedTrainingStatusMark?.status === 'inProgress';

  useEffect(() => {
    if (childId === null) {
      setAiAnalysis(null);
      setAiError('');
      setIsAiLoading(false);
      return;
    }

    let isMounted = true;
    let pollTimeoutId: number | null = null;
    const startedAt = Date.now();

    setIsAiLoading(true);
    setAiError('');

    const pollAiAnalysis = () => {
      getLatestAiAnalysis(childId)
        .then((analysis) => {
          if (!isMounted) {
            return;
          }

          setAiAnalysis(analysis);
          setAiError('');

          if (isAiAnalysisPending(analysis) && Date.now() - startedAt < AI_ANALYSIS_POLL_TIMEOUT_MS) {
            setIsAiLoading(true);
            pollTimeoutId = window.setTimeout(pollAiAnalysis, AI_ANALYSIS_POLL_INTERVAL_MS);
            return;
          }

          setIsAiLoading(false);
        })
        .catch((error: unknown) => {
          if (isMounted) {
            setAiAnalysis(null);
            setAiError(error instanceof Error ? error.message : 'AI 분석을 불러오지 못했습니다.');
            setIsAiLoading(false);
          }
        });
    };

    pollAiAnalysis();

    return () => {
      isMounted = false;
      if (pollTimeoutId !== null) {
        window.clearTimeout(pollTimeoutId);
      }
    };
  }, [childId]);

  useEffect(() => {
    if (childId === null) {
      setGameStages(null);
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
      setGameStages(null);
      return;
    }

    let isMounted = true;

    getChildGameStages(childId)
      .then((stages) => {
        if (isMounted) {
          setGameStages(stages);
        }
      })
      .catch(() => {
        if (isMounted) {
          setGameStages(null);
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
    setSelectedTrainingSessionId(calendarMark?.trainingSessionId ?? null);

    if (calendarMark?.plannedStatus) {
      setPlannedTrainingStatus(calendarMark.plannedStatus);
    } else if (calendarMark?.status === 'center' || calendarMark?.status === 'homework') {
      setPlannedTrainingStatus(calendarMark.status);
    }

    if (!calendarMark || calendarMark.status === 'untrained') {
      setActiveStatisticsTab('records');
      setDifficultySaveMessage('');
      return;
    }

    if (calendarMark.status === 'inProgress') {
      setActiveStatisticsTab('records');
      setDifficultySaveMessage(difficultyLockedMessage);
      return;
    }

    setActiveStatisticsTab('latest-round');
  };

  const handleLatestRoundCalendarSelect = (
    date: Date,
    trainingStatus?: PlannedTrainingStatus,
  ) => {
    const calendarMark = trainingStatus
      ? findCalendarMarkByPlannedStatus(date, trainingStatus, rawCalendarMarks)
      : findCalendarMark(date, calendarMarks);
    const hasRoundData = calendarMark?.status === 'center' || calendarMark?.status === 'homework';

    if (!hasRoundData) {
      showToast({
        description: 'Only completed training dates can open round data.',
        title: 'No round data available',
        tone: 'info',
      });

      return false;
    }

    if (trainingStatus) {
      setSelectedDate(date);
      setPlannedTrainingStatus(trainingStatus);
      setSelectedTrainingSessionId(calendarMark.trainingSessionId ?? null);
      setActiveStatisticsTab('latest-round');
    } else {
      handleCalendarSelect(date);
    }

    return true;
  };

  const viewTrainingResult = (mark: TrainingCalendarMark) => {
    if (mark.status !== 'center' && mark.status !== 'homework') {
      return;
    }

    setSelectedDate(mark.date);
    setPlannedTrainingStatus(mark.plannedStatus ?? mark.status);
    setSelectedTrainingSessionId(mark.trainingSessionId ?? null);
    setActiveStatisticsTab('latest-round');
  };

  const prepareScheduledTraining = (date: Date, status: PlannedTrainingStatus) => {
    setSelectedDate(date);
    setPlannedTrainingStatus(status);
    setSelectedTrainingSessionId(null);
    setEditingTrainingPlan(null);
    setDifficultySaveMessage(`${plannedTrainingStatusLabel[status]} 훈련을 설정합니다.`);
  };

  const createScheduledTraining = (date: Date, status: PlannedTrainingStatus) => {
    prepareScheduledTraining(date, status);
    setActiveStatisticsTab('records');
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

    const currentTrainingStatusMark = findCalendarMarkByPlannedStatus(
      selectedDate,
      plannedTrainingStatus,
      rawCalendarMarks,
    );
    const savePlanKey = getTrainingPlanKey(selectedDate, plannedTrainingStatus);
    const isEditingCurrentPlan =
      editingTrainingPlan?.dateKey === savePlanKey &&
      editingTrainingPlan.plannedStatus === plannedTrainingStatus;

    if (currentTrainingStatusMark && !isEditingCurrentPlan) {
      const duplicateMessage = `${plannedTrainingStatusLabel[plannedTrainingStatus]} 훈련은 같은 날짜에 이미 저장되어 있습니다. 하루에는 상담센터 훈련 1개, 숙제 훈련 1개까지만 저장할 수 있습니다.`;

      setDifficultySaveMessage(duplicateMessage);
      showToast({
        description: duplicateMessage,
        title: '훈련 일정 저장 불가',
        tone: 'info',
      });
      return;
    }

    const savedMark = createPendingTrainingCalendarMark(
      selectedDate,
      plannedTrainingStatus,
      false,
    );
    const visibleStatusLabel = '훈련예정';
    let savedAssignmentKey: string | null = null;

    try {
      setDifficultySaveMessage('훈련 과제를 저장하는 중입니다...');
      const assignment = await createTrainingAssignment(childId, {
        dueDate: formatLocalDate(selectedDate),
        executionMode: toTrainingAssignmentExecutionMode(plannedTrainingStatus),
        items: toTrainingAssignmentItems(difficultySettings),
      });
      savedMark.trainingAssignmentId = assignment.trainingAssignmentId;
      savedAssignmentKey = getTrainingAssignmentKey(assignment.trainingAssignmentId);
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
      ...current.filter(
        (mark) =>
          !(
            isSameCalendarDay(mark.date, selectedDate) &&
            mark.plannedStatus === plannedTrainingStatus
          ),
      ),
      savedMark,
    ]);
    setDeletedTrainingMarkKeys((current) => {
      const next = new Set(current);

      next.delete(savePlanKey);
      if (savedAssignmentKey) {
        next.delete(savedAssignmentKey);
      }
      return next;
    });
    setEditingTrainingPlan(null);
    setDifficultySaveMessage(
      `${plannedTrainingStatusLabel[plannedTrainingStatus]} 훈련 배정을 저장했습니다. 같은 날짜 배정이 있으면 수정 사항으로 반영됩니다. 완료 전까지 캘린더에 ${visibleStatusLabel}으로 표시됩니다.`,
    );
    showToast({
      description: `${plannedTrainingStatusLabel[plannedTrainingStatus]} 훈련 배정을 저장했습니다. 같은 날짜 배정이 있으면 수정 사항으로 반영됩니다. 완료 전까지 캘린더에 ${visibleStatusLabel}으로 표시됩니다.`,
      title: '훈련 배정 저장 완료',
      tone: 'success',
    });
  };

  const editScheduledTraining = (date: Date, status: PlannedTrainingStatus) => {
    const mark = findCalendarMarkByPlannedStatus(date, status, rawCalendarMarks);

    if (!mark || mark.status !== 'untrained') {
      showToast({
        description: 'Only scheduled training can be edited.',
        title: 'Edit unavailable',
        tone: 'info',
      });
      return;
    }

    setSelectedDate(date);
    setPlannedTrainingStatus(status);
    setEditingTrainingPlan({
      dateKey: getTrainingPlanKey(date, status),
      plannedStatus: status,
    });
    setActiveStatisticsTab('records');
    setDifficultySaveMessage(`${plannedTrainingStatusLabel[status]} 훈련 일정을 수정합니다.`);
  };

  const deleteScheduledTraining = (date: Date, status: PlannedTrainingStatus) => {
    const mark = findCalendarMarkByPlannedStatus(date, status, rawCalendarMarks);

    if (!mark || mark.status !== 'untrained') {
      showToast({
        description: 'Only scheduled training can be deleted.',
        title: 'Delete unavailable',
        tone: 'info',
      });
      return;
    }

    if (!mark.trainingAssignmentId) {
      showToast({
        description: 'Training assignment id is missing. Please refresh and try again.',
        title: 'Delete unavailable',
        tone: 'error',
      });
      return;
    }

    setDeletingTrainingPlan({
      mark,
      plannedStatus: status,
    });
  };

  const cancelDeleteScheduledTraining = () => {
    setDeletingTrainingPlan(null);
  };

  const confirmDeleteScheduledTraining = async () => {
    if (!deletingTrainingPlan?.mark.trainingAssignmentId) {
      showToast({
        description: 'Training assignment id is missing. Please refresh and try again.',
        title: 'Delete unavailable',
        tone: 'error',
      });
      return;
    }

    const assignmentId = deletingTrainingPlan.mark.trainingAssignmentId;
    const mark = deletingTrainingPlan.mark;
    const markKey = getTrainingMarkKey(mark);

    try {
      await deleteTrainingAssignment(assignmentId);
    } catch (error) {
      const errorToastDescription = getReadableRequestError(
        error,
        '훈련 일정을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );

      showToast({
        description: errorToastDescription,
        title: '훈련 일정 삭제 실패',
        tone: 'error',
      });
      return;
    }

    setDeletingTrainingPlan(null);
    setDeletedTrainingMarkKeys((current) => {
      const next = new Set(current);

      next.add(markKey);
      return next;
    });
    setSavedTrainingMarks((current) =>
      current.filter((savedMark) => getTrainingMarkKey(savedMark) !== markKey),
    );
    setCalendarApiMarks((current) =>
      current.filter((apiMark) => getTrainingMarkKey(apiMark) !== markKey),
    );

    if (
      editingTrainingPlan?.dateKey === getTrainingPlanKey(mark.date, deletingTrainingPlan.plannedStatus) &&
      editingTrainingPlan.plannedStatus === deletingTrainingPlan.plannedStatus
    ) {
      setEditingTrainingPlan(null);
    }

    showToast({
      description: `${plannedTrainingStatusLabel[deletingTrainingPlan.plannedStatus]} 훈련 일정을 삭제했습니다.`,
      title: '훈련 일정 삭제 완료',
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
      'AI 추천 데이터를 적용했습니다. 저장하기 전에 내용을 확인해 주세요.';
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
    setActiveArea((currentArea) => (currentArea === areaId ? currentArea : areaId));
  };

  const viewLearningRecord = (record: LearningRecordDatum) => {
    if (record.status !== 'completed') {
      showToast({
        description: 'Only completed training records can open round data.',
        title: 'No round data available',
        tone: 'info',
      });
      return;
    }

    setSelectedDate(record.date);
    setPlannedTrainingStatus(record.type === 'homework' ? 'homework' : 'center');
    setSelectedTrainingSessionId(record.sessionId ?? null);
    setActiveStatisticsTab('latest-round');
  };

  const completedLearningRecords = learningRecords.filter(
    (record) =>
      record.status === 'completed' &&
      (record.type === 'center' || record.type === 'homework'),
  );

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
      calendarActionMarks: rawCalendarMarks,
      calendarContextMenu,
      calendarMarks,
      month: calendarMonth,
      onCalendarContextMenuChange: setCalendarContextMenu,
      onDeleteScheduledTraining: deleteScheduledTraining,
      onEditScheduledTraining: editScheduledTraining,
      onCreateScheduledTraining: createScheduledTraining,
      onMonthChange: setCalendarMonth,
      onSelect: handleCalendarSelect,
      onViewTrainingResult: viewTrainingResult,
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
    deleteTrainingConfirmProps: {
      isOpen: deletingTrainingPlan !== null,
      label: deletingTrainingPlan
        ? plannedTrainingStatusLabel[deletingTrainingPlan.plannedStatus]
        : '',
      onCancel: cancelDeleteScheduledTraining,
      onConfirm: confirmDeleteScheduledTraining,
    },
    dismissToast,
    prepareScheduledTraining,
    isNavbarCollapsed,
    latestRoundProps: {
      aiAnalysis,
      aiError,
      calendarMarks,
      calendarActionMarks: rawCalendarMarks,
      calendarMonth,
      childId,
      difficultySettings,
      isAiLoading,
      onCalendarMonthChange: setCalendarMonth,
      onCalendarSelect: handleLatestRoundCalendarSelect,
      onBack: moveToOverall,
      selectedDate,
      trainingStatus: plannedTrainingStatus,
      trainingSessionId: selectedTrainingSessionId ?? selectedCalendarMark?.trainingSessionId ?? null,
    },
    learningOverviewProps: {
      data: dashboardData,
      settings: difficultySettings,
    },
    learningRecordProps: {
      onRecordSelect: viewLearningRecord,
      records: completedLearningRecords,
    },
    gameStageProps: {
      stages: gameStages,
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
    sessionId: item.trainingSessionId,
    type: toLearningRecordType(item),
    status: toLearningRecordStatus(item),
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

function toLearningRecordStatus(item: TrainingSessionHistoryItem): LearningRecordStatus {
  const normalizedStatus = item.calendarStatus.toUpperCase();

  if (normalizedStatus.includes('COMPLETED')) {
    return 'completed';
  }

  if (normalizedStatus.includes('PROGRESSING')) {
    return 'inProgress';
  }

  if (
    normalizedStatus.includes('INCOMPLETE') ||
    normalizedStatus.includes('UNCOMPLETED') ||
    normalizedStatus.includes('MISSED') ||
    item.assignmentStatus?.toUpperCase().includes('INCOMPLETE') ||
    item.sessionStatus?.toUpperCase().includes('INCOMPLETE')
  ) {
    return 'incomplete';
  }

  if (normalizedStatus.includes('ASSIGNED')) {
    return 'scheduled';
  }

  return 'inProgress';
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

  const normalizedCalendarStatus = item.calendarStatus.toUpperCase();

  if (normalizedCalendarStatus === 'HOME_COMPLETED') {
    return {
      ...createTrainingCalendarMark(markDate, 'homework'),
      trainingAssignmentId: item.trainingAssignmentId,
      trainingSessionId: item.trainingSessionId,
    };
  }

  if (normalizedCalendarStatus === 'CENTER_COMPLETED') {
    return {
      ...createTrainingCalendarMark(markDate, 'center'),
      trainingAssignmentId: item.trainingAssignmentId,
      trainingSessionId: item.trainingSessionId,
    };
  }

  if (
    normalizedCalendarStatus === 'HOME_ASSIGNED' ||
    normalizedCalendarStatus === 'CENTER_ASSIGNED'
  ) {
    return {
      ...createPendingTrainingCalendarMark(
        markDate,
        isHomeTraining(item.executionMode) ? 'homework' : 'center',
        false,
      ),
      trainingAssignmentId: item.trainingAssignmentId,
      trainingSessionId: item.trainingSessionId,
    };
  }

  if (
    normalizedCalendarStatus === 'HOME_PROGRESSING' ||
    normalizedCalendarStatus === 'CENTER_PROGRESSING'
  ) {
    return {
      ...createPendingTrainingCalendarMark(
        markDate,
        isHomeTraining(item.executionMode) ? 'homework' : 'center',
        true,
      ),
      trainingAssignmentId: item.trainingAssignmentId,
      trainingSessionId: item.trainingSessionId,
    };
  }

  if (
    normalizedCalendarStatus.includes('INCOMPLETE') ||
    normalizedCalendarStatus.includes('UNCOMPLETED') ||
    normalizedCalendarStatus.includes('MISSED') ||
    item.assignmentStatus?.toUpperCase().includes('INCOMPLETE') ||
    item.sessionStatus?.toUpperCase().includes('INCOMPLETE')
  ) {
    return {
      ...createTrainingStatusCalendarMark(
        markDate,
        isHomeTraining(item.executionMode) ? 'homework' : 'center',
        'incomplete',
      ),
      trainingAssignmentId: item.trainingAssignmentId,
      trainingSessionId: item.trainingSessionId,
    };
  }

  return {
    ...createPendingTrainingCalendarMark(
      markDate,
      isHomeTraining(item.executionMode) ? 'homework' : 'center',
      false,
    ),
    trainingAssignmentId: item.trainingAssignmentId,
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

function getTrainingPlanKey(date: Date, status: PlannedTrainingStatus) {
  return `${formatLocalDate(date)}:${status}`;
}

function getTrainingMarkKey(mark: TrainingCalendarMark) {
  if (mark.trainingAssignmentId) {
    return getTrainingAssignmentKey(mark.trainingAssignmentId);
  }

  return mark.plannedStatus
    ? getTrainingPlanKey(mark.date, mark.plannedStatus)
    : `${formatLocalDate(mark.date)}:${mark.status}`;
}

function getTrainingAssignmentKey(assignmentId: number) {
  return `assignment:${assignmentId}`;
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
