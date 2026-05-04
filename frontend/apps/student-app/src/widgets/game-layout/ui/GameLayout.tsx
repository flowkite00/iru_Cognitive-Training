import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { PropsWithChildren, useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  getTrainingArea,
  getTrainingGame,
  TrainingAreaId,
  TrainingGameId,
  TrainingLayoutSkin,
} from '@/src/entities/training-game';
import { AttentionCameraLayer } from '@/src/features/attention-monitoring';
import { uploadAttentionSession } from '@/src/features/session-flow/model/attentionUploadClient';
import {
  buildAttentionAreaUploadPayload,
  completeBackendTrainingSession,
  completeTrainingArea,
  getAssignedTrainingGame,
  getTrainingFlowState,
  isAttentionAreaSubmitted,
  isTrainingAreaPlayable,
  markAttentionAreaSubmitted,
  submitAssignedTrainingGameResults,
} from '@/src/features/session-flow/model/store';
import type { GameLayoutTimerState } from '@/src/features/session-flow/types';
import {
  GAME_STAGE_HEIGHT,
  GAME_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

type GameLayoutProps = PropsWithChildren<{
  areaId: TrainingAreaId;
  activeGameId?: TrainingGameId;
  attentionDifficultyLevel?: number | null;
  isAreaComplete?: boolean;
  isAttentionMonitoringActive?: boolean;
  questionTimer?: GameLayoutTimerConfig;
  skin?: TrainingLayoutSkin;
  totalTimer?: GameLayoutTimerConfig;
  remainingQuestionCount?: number;
}>;

type GameLayoutTimerConfig = GameLayoutTimerState;

const MAIN_ROUTE = '/main' as Href;
const COMPLETE_ROUTE = '/complete' as Href;
const KOREAN_TEXT = {
  completeBody: '이 영역의 게임을 마쳤어요.',
  completeButton: '다음으로',
  completeButtonPending: '저장 중...',
  completeTitle: '좋아요!',
  resultSaveError:
    '결과와 집중도 데이터를 저장하지 못했어요.',
  selectGuideTitle: '배정된 게임을 준비하고 있어요.',
  selectGuideBody:
    '메인 화면에서 현재 영역을 선택하면 게임이 시작됩니다.',
  placeholderBody:
    '이 위치에 실제 게임 화면이 들어갑니다.',
  remainingLabel: '남은 문제',
} as const;

export function GameLayout({
  areaId,
  activeGameId,
  attentionDifficultyLevel,
  children,
  isAreaComplete = false,
  isAttentionMonitoringActive,
  questionTimer,
  skin,
  totalTimer,
  remainingQuestionCount = 0,
}: GameLayoutProps) {
  const area = getTrainingArea(areaId);
  const activeGame = getTrainingGame(areaId, activeGameId);
  const assignedGame = getAssignedTrainingGame(areaId);
  const flowState = getTrainingFlowState();
  const isPlayableArea = isTrainingAreaPlayable(areaId);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const layoutSkin = skin ?? area.skin;
  const questionDurationMs = normalizeTimerDuration(questionTimer?.durationMs);
  const questionRemainingMs = useCountdownTimer(questionTimer);
  const totalDurationMs = normalizeTimerDuration(totalTimer?.durationMs);
  const totalRemainingMs = useCountdownTimer(totalTimer);
  const displayedQuestionRemainingMs = isAreaComplete
    ? 0
    : questionRemainingMs ?? questionDurationMs;
  const displayedTotalRemainingMs = isAreaComplete
    ? 0
    : totalRemainingMs ?? totalDurationMs;
  const timeProgress =
    questionDurationMs > 0
      ? clamp(displayedQuestionRemainingMs / questionDurationMs, 0, 1)
      : 0;
  const shouldShowCompletionOverlay = isAreaComplete || (!!activeGame && !children);
  const monitorGameId = activeGame?.id ?? assignedGame?.id;
  const isGamePlayActive =
    isAttentionMonitoringActive ??
    (totalTimer?.isRunning === true || questionTimer?.isRunning === true);
  const shouldMonitorAttention =
    flowState != null &&
    monitorGameId != null &&
    activeGame != null &&
    isGamePlayActive &&
    isPlayableArea &&
    !shouldShowCompletionOverlay;

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);

      return () => subscription.remove();
    }, []),
  );

  useEffect(() => {
    if (flowState?.completedAt) {
      router.replace(COMPLETE_ROUTE);
      return;
    }

    if (!isPlayableArea) {
      router.replace(MAIN_ROUTE);
      return;
    }

    if (assignedGame && (!activeGameId || activeGameId !== assignedGame.id)) {
      router.replace(assignedGame.route);
      return;
    }

    if (activeGameId && !activeGame) {
      router.replace(MAIN_ROUTE);
    }
  }, [
    activeGame,
    activeGameId,
    assignedGame,
    flowState?.completedAt,
    isPlayableArea,
  ]);

  const handleCompletionPress = async () => {
    if (isCompleting) {
      return;
    }

    setCompletionError(null);
    setIsCompleting(true);
    try {
      const latestFlowState = getTrainingFlowState();
      const willCompleteAll =
        latestFlowState?.areaOrder[latestFlowState.completedAreaIds.length] === areaId &&
        latestFlowState.completedAreaIds.length + 1 >= latestFlowState.areaOrder.length;

      await submitAssignedTrainingGameResults(areaId);
      await submitAttentionForArea(areaId);
      if (willCompleteAll) {
        await completeBackendTrainingSession();
      }

      const target = completeTrainingArea(areaId);

      router.replace(target.status === 'all-complete' ? COMPLETE_ROUTE : MAIN_ROUTE);
    } catch (error) {
      console.error('[student-app] failed to submit game results', {
        areaId,
        error,
      });
      setCompletionError(KOREAN_TEXT.resultSaveError);
    } finally {
      setIsCompleting(false);
    }
  };

  if ((activeGameId && !activeGame) || flowState?.completedAt || !isPlayableArea) {
    return null;
  }

  return (
    <View style={styles.screen}>
      <ResponsiveStage
        height={GAME_STAGE_HEIGHT}
        stageStyle={[styles.stage, skinStyles[layoutSkin].stage]}
        width={GAME_STAGE_WIDTH}
      >
        <View style={styles.header}>
          <View style={styles.timeBar}>
            <View style={[styles.timeBarFill, { width: `${timeProgress * 100}%` }]} />
          </View>
          <View style={styles.timeBox}>
            <Text style={styles.timeText}>{formatTimer(displayedTotalRemainingMs)}</Text>
          </View>
        </View>

        <View style={styles.playArea}>
          {children ?? (
            <View style={styles.placeholderGame}>
              <Text style={styles.placeholderArea}>{area.label}</Text>
              <Text style={styles.placeholderTitle}>
                {activeGame ? activeGame.title : KOREAN_TEXT.selectGuideTitle}
              </Text>
              <Text style={styles.placeholderGuide}>
                {activeGame ? KOREAN_TEXT.placeholderBody : KOREAN_TEXT.selectGuideBody}
              </Text>
            </View>
          )}

          <View style={styles.remainingBox}>
            <Text style={styles.remainingLabel}>{KOREAN_TEXT.remainingLabel}</Text>
            <Text style={styles.remainingCount}>{remainingQuestionCount}</Text>
          </View>

          {shouldShowCompletionOverlay ? (
            <View style={styles.completionOverlay}>
              <Text style={styles.completionTitle}>{KOREAN_TEXT.completeTitle}</Text>
              <Text style={styles.completionBody}>{KOREAN_TEXT.completeBody}</Text>
              <Pressable
                accessibilityLabel="complete current training area"
                accessibilityRole="button"
                accessibilityState={{ disabled: isCompleting }}
                disabled={isCompleting}
                onPress={handleCompletionPress}
                style={({ pressed }) => [
                  styles.completionButton,
                  isCompleting && styles.completionButtonDisabled,
                  pressed && !isCompleting && styles.buttonPressed,
                ]}
              >
                <Text style={styles.completionButtonText}>
                  {isCompleting ? KOREAN_TEXT.completeButtonPending : KOREAN_TEXT.completeButton}
                </Text>
              </Pressable>
              {completionError ? (
                <Text style={styles.completionErrorText}>{completionError}</Text>
              ) : null}
            </View>
          ) : null}

        </View>

        {shouldMonitorAttention ? (
          <AttentionCameraLayer
            areaId={areaId}
            difficultyLevel={attentionDifficultyLevel}
            gameId={monitorGameId}
            isActive={shouldMonitorAttention}
            sessionId={flowState.sessionId}
          />
        ) : null}
      </ResponsiveStage>
    </View>
  );
}

async function submitAttentionForArea(areaId: TrainingAreaId) {
  if (isAttentionAreaSubmitted(areaId)) {
    return;
  }

  const payload = buildAttentionAreaUploadPayload(areaId);

  if (payload == null || (payload.windows.length === 0 && payload.summaries.length === 0)) {
    markAttentionAreaSubmitted(areaId);
    return;
  }

  const result = await uploadAttentionSession(payload);

  if (!result.ok) {
    throw new Error(result.message);
  }

  markAttentionAreaSubmitted(areaId);
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    flex: 1,
    justifyContent: 'center',
  },
  stage: {
    aspectRatio: 16 / 10,
    borderColor: '#242424',
    borderRadius: 0,
    borderWidth: 2,
    maxHeight: '100%',
    maxWidth: '100%',
    paddingBottom: '3%',
    paddingHorizontal: '5.5%',
    paddingTop: '4%',
    width: '100%',
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 24,
    height: '10%',
  },
  timeBar: {
    borderColor: '#242424',
    borderRadius: 6,
    borderWidth: 2,
    flex: 1,
    height: '68%',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  timeBarFill: {
    backgroundColor: '#8ccf5f',
    height: '100%',
  },
  timeBox: {
    alignItems: 'center',
    borderColor: '#242424',
    borderRadius: 7,
    borderWidth: 2,
    height: '78%',
    justifyContent: 'center',
    width: 72,
  },
  timeText: {
    color: '#242424',
    fontSize: 16,
    fontWeight: '700',
  },
  playArea: {
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    flex: 1,
    marginTop: '3%',
    position: 'relative',
  },
  placeholderGame: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 96,
  },
  placeholderArea: {
    color: '#5e8f35',
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  placeholderTitle: {
    color: '#242424',
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  placeholderGuide: {
    color: '#4d4d4d',
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  remainingBox: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 10,
    borderWidth: 2,
    justifyContent: 'center',
    paddingVertical: 8,
    position: 'absolute',
    right: '2.5%',
    top: '5%',
    width: 78,
  },
  remainingLabel: {
    color: '#242424',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    textAlign: 'center',
  },
  remainingCount: {
    color: '#242424',
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 22,
  },
  completionOverlay: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    justifyContent: 'center',
    maxWidth: 420,
    paddingHorizontal: 34,
    paddingVertical: 28,
    position: 'absolute',
    top: '28%',
    zIndex: 50,
  },
  completionTitle: {
    color: '#242424',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 36,
    marginBottom: 8,
    textAlign: 'center',
  },
  completionBody: {
    color: '#4d4d4d',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 25,
    marginBottom: 20,
    textAlign: 'center',
  },
  completionButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 14,
    justifyContent: 'center',
    minWidth: 150,
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  completionButtonDisabled: {
    opacity: 0.65,
  },
  completionButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 23,
    textAlign: 'center',
  },
  completionErrorText: {
    color: '#b42318',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 18,
    marginTop: 12,
    textAlign: 'center',
  },
});

const skinStyles: Record<TrainingLayoutSkin, { stage: { backgroundColor: string } }> = {
  attention: {
    stage: { backgroundColor: '#fffdf6' },
  },
  memory: {
    stage: { backgroundColor: '#f7fbff' },
  },
  language: {
    stage: { backgroundColor: '#fffaf8' },
  },
  'problem-solving': {
    stage: { backgroundColor: '#fbfaf5' },
  },
};

function useCountdownTimer(timer?: GameLayoutTimerConfig) {
  const durationMs = normalizeTimerDuration(timer?.durationMs);
  const isRunning = timer?.isRunning === true && durationMs > 0;
  const resetKey = timer?.resetKey ?? null;
  const countdownKey = `${durationMs}:${String(resetKey)}`;
  const [timerState, setTimerState] = useState<{
    key: string;
    remainingMs: number | null;
  }>({
    key: countdownKey,
    remainingMs: durationMs > 0 ? durationMs : null,
  });

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }

    const startedAt = Date.now();
    const interval = setInterval(() => {
      setTimerState({
        key: countdownKey,
        remainingMs: Math.max(durationMs - (Date.now() - startedAt), 0),
      });
    }, 100);

    return () => clearInterval(interval);
  }, [countdownKey, durationMs, isRunning]);

  if (durationMs <= 0) {
    return null;
  }

  if (!isRunning) {
    return durationMs;
  }

  if (timerState.key !== countdownKey || timerState.remainingMs == null) {
    return durationMs;
  }

  return timerState.remainingMs;
}

function normalizeTimerDuration(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function formatTimer(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}
