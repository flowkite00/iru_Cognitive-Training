import { Feather } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { PropsWithChildren, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import remainingBannerImage from '@/assets/images/less.png';
import guideSunImage from '@/assets/images/mainpage/sun.png';
import guideBannerImage from '@/assets/images/text.png';
import {
  getTrainingArea,
  getTrainingGame,
  TrainingAreaId,
  TrainingGameId,
  TrainingLayoutSkin,
} from '@/src/entities/training-game';
import { AttentionCameraLayer } from '@/src/features/attention-monitoring';
import { flushPendingAttentionUploads } from '@/src/features/session-flow/model/attentionUploadQueue';
import {
  buildAttentionAreaUploadPayload,
  completeBackendTrainingSession,
  completeTrainingArea,
  enqueuePendingAttentionUpload,
  getAssignedTrainingGame,
  getTrainingFlowState,
  isAttentionAreaSubmitted,
  markAttentionAreaSubmitted,
  submitAssignedTrainingGameResults,
  useSessionFlowStore,
} from '@/src/features/session-flow/model/store';
import type { GameLayoutTimerState } from '@/src/features/session-flow/types';
import { useMainBgmPlaybackModeRequest } from '@/src/shared/audio';
import { keepKoreanWordsTogether } from '@/src/shared/text/koreanLineBreak';
import {
  AssetLoadingOverlay,
  GAME_STAGE_HEIGHT,
  GAME_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

type GameLayoutProps = PropsWithChildren<{
  areaId: TrainingAreaId;
  activeGameId?: TrainingGameId;
  isAreaComplete?: boolean;
  isAttentionMonitoringActive?: boolean;
  guideTextOverride?: string;
  onPausePress?: () => void;
  onResumePress?: () => void;
  onPracticeExit?: () => void;
  pauseAccessibilityLabel?: string;
  resumeAccessibilityLabel?: string;
  practiceExitLabel?: string;
  questionTimer?: GameLayoutTimerConfig;
  showTimer?: boolean;
  showPauseButton?: boolean;
  isPauseButtonDisabled?: boolean;
  skin?: TrainingLayoutSkin;
  softenChrome?: boolean;
  totalTimer?: GameLayoutTimerConfig;
  remainingQuestionCount?: number;
  stageBackground?: ReactNode;
  isStageBackgroundReady?: boolean;
  immersivePlayArea?: boolean;
  isPauseBackdropActive?: boolean;
}>;

type GameLayoutTimerConfig = GameLayoutTimerState;

const MAIN_ROUTE = '/main' as Href;
const COMPLETE_ROUTE = '/complete' as Href;
const REWARD_STAMP_ROUTE = {
  params: { mode: 'stamp' },
  pathname: '/reward',
} as const;
const SHOW_DEBUG_SKIP_BUTTON = true;
let isRewardNavigationAfterCompletionPending = false;
const KOREAN_TEXT = {
  completeBody: '이 영역의 게임을 마쳤어요.',
  completeButton: '다음으로',
  completeButtonPending: '저장 중...',
  completeTitle: '좋아요!',
  resultSaveError: '결과와 집중도 데이터를 저장하지 못했어요.',
  selectGuideTitle: '배정된 게임을 준비하고 있어요.',
  selectGuideBody: '메인 화면에서 현재 영역을 선택하면 게임이 시작됩니다.',
  placeholderBody: '이 위치에 실제 게임 화면이 들어갑니다.',
  remainingLabel: '남은 문제',
  debugSkip: '스킵',
} as const;

export function GameLayout({
  areaId,
  activeGameId,
  children,
  guideTextOverride,
  isAreaComplete = false,
  isAttentionMonitoringActive,
  onPausePress,
  onResumePress,
  onPracticeExit,
  pauseAccessibilityLabel = 'pause game',
  resumeAccessibilityLabel = 'resume game',
  practiceExitLabel = '게임으로 가기',
  questionTimer,
  showTimer = true,
  showPauseButton = false,
  isPauseButtonDisabled = false,
  skin,
  softenChrome = false,
  totalTimer,
  remainingQuestionCount = 0,
  stageBackground,
  isStageBackgroundReady = true,
  immersivePlayArea = false,
  isPauseBackdropActive = false,
}: GameLayoutProps) {
  useMainBgmPlaybackModeRequest('game-play');

  const area = getTrainingArea(areaId);
  const activeGame = getTrainingGame(areaId, activeGameId);
  const assignedGame = getAssignedTrainingGame(areaId);
  const flowState = useSessionFlowStore(state => state.trainingFlow);
  const activeAreaId = flowState?.completedAt
    ? null
    : flowState?.areaOrder[flowState.completedAreaIds.length] ?? null;
  const isPlayableArea = flowState == null || activeAreaId === areaId;
  const [completionError, setCompletionError] = useState<string | null>(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const isCompletingRef = useRef(false);
  const hasNavigatedAfterCompletionRef = useRef(false);
  const layoutSkin = skin ?? area.skin;
  const totalDurationMs = normalizeTimerDuration(totalTimer?.durationMs);
  const totalRemainingMs = useCountdownTimer(totalTimer);
  const displayedTotalRemainingMs = isAreaComplete ? 0 : (totalRemainingMs ?? totalDurationMs);
  const guideText = guideTextOverride ?? activeGame?.guideText ?? KOREAN_TEXT.selectGuideBody;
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
    isStageBackgroundReady &&
    isPlayableArea &&
    !shouldShowCompletionOverlay;
  const shouldShowDebugSkip =
    SHOW_DEBUG_SKIP_BUTTON && flowState != null && activeGame != null && isPlayableArea;
  const displayedRemainingQuestionCount = Math.max(remainingQuestionCount - 1, 0);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);

      return () => subscription.remove();
    }, []),
  );

  useEffect(() => {
    if (flowState?.completedAt) {
      if (
        hasNavigatedAfterCompletionRef.current ||
        isRewardNavigationAfterCompletionPending
      ) {
        return;
      }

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
  }, [activeGame, activeGameId, assignedGame, flowState?.completedAt, isPlayableArea]);

  const handleCompletionPress = async () => {
    if (isCompletingRef.current) {
      return;
    }

    isCompletingRef.current = true;
    setCompletionError(null);
    setIsCompleting(true);
    try {
      const latestFlowState = getTrainingFlowState();
      const willCompleteAll =
        latestFlowState?.areaOrder[latestFlowState.completedAreaIds.length] === areaId &&
        latestFlowState.completedAreaIds.length + 1 >= latestFlowState.areaOrder.length;

      if (willCompleteAll) {
        hasNavigatedAfterCompletionRef.current = true;
        isRewardNavigationAfterCompletionPending = true;
      }

      await submitAssignedTrainingGameResults(areaId);
      await submitAttentionForArea(areaId);
      if (willCompleteAll) {
        await completeBackendTrainingSession();
      }

      const target = completeTrainingArea(areaId);

      hasNavigatedAfterCompletionRef.current = true;
      if (target.status === 'all-complete') {
        isRewardNavigationAfterCompletionPending = true;
      }
      router.replace(target.status === 'all-complete' ? REWARD_STAMP_ROUTE : MAIN_ROUTE);
    } catch (error) {
      isRewardNavigationAfterCompletionPending = false;
      console.error('[student-app] failed to submit game results', {
        areaId,
        error,
      });
      setCompletionError(KOREAN_TEXT.resultSaveError);
    } finally {
      if (!hasNavigatedAfterCompletionRef.current) {
        isCompletingRef.current = false;
        setIsCompleting(false);
      }
    }
  };

  const handleDebugSkipPress = () => {
    hasNavigatedAfterCompletionRef.current = true;
    const target = completeTrainingArea(areaId);

    if (target.status === 'all-complete') {
      isRewardNavigationAfterCompletionPending = true;
    }
    router.replace(target.status === 'all-complete' ? REWARD_STAMP_ROUTE : MAIN_ROUTE);
  };

  if ((activeGameId && !activeGame) || flowState?.completedAt || !isPlayableArea) {
    return null;
  }

  return (
    <View style={styles.screen}>
      <ResponsiveStage
        height={GAME_STAGE_HEIGHT}
        stageStyle={[
          styles.stage,
          softenChrome && styles.softStage,
          skinStyles[layoutSkin].stage,
          immersivePlayArea && styles.immersiveStage,
        ]}
        width={GAME_STAGE_WIDTH}
      >
        {stageBackground ? (
          <View pointerEvents="none" style={styles.stageBackground}>
            {stageBackground}
          </View>
        ) : null}
        {isPauseBackdropActive ? (
          <View pointerEvents="none" style={styles.stagePauseBackdrop} />
        ) : null}
        {isPauseBackdropActive && onResumePress ? (
          <View style={styles.pauseOverlay}>
            <View style={styles.pausePanel}>
              <Text style={styles.pauseTitle}>일시정지</Text>
              <Pressable
                accessibilityLabel={resumeAccessibilityLabel}
                accessibilityRole="button"
                onPress={onResumePress}
                style={({ pressed }) => [styles.resumeButton, pressed && styles.buttonPressed]}
              >
                <Text style={styles.resumeButtonText}>게임 계속 하기</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        <View
          style={[
            styles.header,
            softenChrome && styles.softHeader,
            !isStageBackgroundReady && styles.hiddenUntilReady,
          ]}
        >
          <View style={[styles.guideBar, softenChrome && styles.softGuideBar]}>
            {softenChrome ? (
              <View style={styles.guideBanner}>
                <Image
                  cachePolicy="memory-disk"
                  contentFit="contain"
                  priority="high"
                  source={guideSunImage}
                  style={styles.guideSunImage}
                  transition={0}
                />
                <View style={styles.guideTextBanner}>
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    priority="high"
                    source={guideBannerImage}
                    style={styles.guideBannerImage}
                    transition={0}
                  />
                  <View style={styles.guideBannerTextLayer}>
                    <Text
                      adjustsFontSizeToFit
                      minimumFontScale={0.85}
                      numberOfLines={2}
                      style={[styles.guideText, styles.softGuideText]}
                    >
                      {keepKoreanWordsTogether(guideText)}
                    </Text>
                  </View>
                </View>
              </View>
            ) : (
              <Text
                adjustsFontSizeToFit
                minimumFontScale={0.85}
                numberOfLines={2}
                style={styles.guideText}
              >
                {keepKoreanWordsTogether(guideText)}
              </Text>
            )}
          </View>
          {showTimer ? (
              <View style={styles.timeBox}>
                <Text style={styles.timeText}>{formatTimerSeconds(displayedTotalRemainingMs)}</Text>
              </View>
          ) : (
            <View style={styles.timeBoxPlaceholder} />
          )}
          <View style={[styles.headerRemainingBox, softenChrome && styles.softRemainingBox]}>
            {softenChrome ? (
              <Image
                cachePolicy="memory-disk"
                contentFit="contain"
                priority="high"
                source={remainingBannerImage}
                style={styles.remainingBannerImage}
                transition={0}
              />
            ) : null}
            <View style={softenChrome && styles.remainingTextLayer}>
              <Text style={[styles.remainingLabel, softenChrome && styles.softRemainingLabel]}>
                {KOREAN_TEXT.remainingLabel}
              </Text>
              <Text style={[styles.remainingCount, softenChrome && styles.softRemainingCount]}>
                {displayedRemainingQuestionCount}
              </Text>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.playArea,
            softenChrome && styles.softPlayArea,
            immersivePlayArea && styles.immersivePlayArea,
            !isStageBackgroundReady && styles.hiddenUntilReady,
          ]}
        >
          {onPracticeExit ? (
            <Pressable
              accessibilityLabel={practiceExitLabel}
              accessibilityRole="button"
              onPress={onPracticeExit}
              style={({ pressed }) => [styles.practiceExitButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.practiceExitButtonText}>{practiceExitLabel}</Text>
            </Pressable>
          ) : null}

          {shouldShowDebugSkip ? (
            <Pressable
              accessibilityLabel="debug skip current game"
              accessibilityRole="button"
              onPress={handleDebugSkipPress}
              style={({ pressed }) => [styles.debugSkipButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.debugSkipButtonText}>{KOREAN_TEXT.debugSkip}</Text>
            </Pressable>
          ) : null}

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

        {showPauseButton && onPausePress ? (
          <Pressable
            accessibilityLabel={pauseAccessibilityLabel}
            accessibilityRole="button"
            accessibilityState={{ disabled: isPauseButtonDisabled }}
            disabled={isPauseButtonDisabled}
            onPress={onPausePress}
            style={({ pressed }) => [
              styles.pauseButton,
              isPauseButtonDisabled && styles.pauseButtonDisabled,
              pressed && styles.buttonPressed,
            ]}
          >
            <Feather color="#242424" name="pause" size={30} />
          </Pressable>
        ) : null}

        {shouldMonitorAttention ? (
          <AttentionCameraLayer
            areaId={areaId}
            gameId={monitorGameId}
            isActive={shouldMonitorAttention}
            sessionId={flowState.sessionId}
          />
        ) : null}

        {!isStageBackgroundReady ? <AssetLoadingOverlay /> : null}
      </ResponsiveStage>
    </View>
  );
}

async function submitAttentionForArea(areaId: TrainingAreaId) {
  if (isAttentionAreaSubmitted(areaId)) {
    return;
  }

  const payload = buildAttentionAreaUploadPayload(areaId);

  if (payload == null || (payload.windows.length === 0 && payload.sessionSummary == null)) {
    markAttentionAreaSubmitted(areaId);
    return;
  }

  enqueuePendingAttentionUpload(areaId, payload);
  markAttentionAreaSubmitted(areaId);
  void flushPendingAttentionUploads();
}

const styles = StyleSheet.create({
  screen: {
    alignItems: 'center',
    backgroundColor: 'transparent',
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
  stageBackground: {
    ...StyleSheet.absoluteFillObject,
  },
  stagePauseBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.66)',
    zIndex: 18,
  },
  immersiveStage: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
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
  softHeader: {
    gap: 24,
    height: '14%',
  },
  guideBar: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 6,
    borderWidth: 2,
    flex: 1,
    height: '82%',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  guideText: {
    color: '#242424',
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 25,
    textAlign: 'center',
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
    fontSize: 20,
    fontWeight: '700',
  },
  timeBoxPlaceholder: {
    width: 72,
  },
  headerRemainingBox: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 7,
    borderWidth: 2,
    height: '78%',
    justifyContent: 'center',
    width: 72,
  },
  softRemainingBox: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    height: '82%',
    overflow: 'visible',
    position: 'relative',
    width: 220,
  },
  remainingBannerImage: {
    ...StyleSheet.absoluteFillObject,
  },
  remainingTextLayer: {
    alignItems: 'center',
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 2,
    paddingHorizontal: 34,
  },
  debugSkipButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderColor: '#242424',
    borderRadius: 10,
    borderWidth: 2,
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 78,
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: 'absolute',
    right: '2.5%',
    top: '5%',
    zIndex: 60,
  },
  debugSkipButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    lineHeight: 22,
    textAlign: 'center',
  },
  playArea: {
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    flex: 1,
    marginTop: '2.4%',
    overflow: 'hidden',
    position: 'relative',
  },
  softStage: {
    borderColor: '#e3edf4',
    borderWidth: 1,
  },
  softGuideBar: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
    borderWidth: 0,
    paddingHorizontal: 0,
  },
  softGuideText: {
    color: '#2f2f2f',
    fontSize: 30,
    fontWeight: '800',
    lineHeight: 38,
  },
  guideBanner: {
    alignItems: 'center',
    flexDirection: 'row',
    height: '100%',
    maxWidth: 910,
    position: 'relative',
    width: '100%',
  },
  guideSunImage: {
    aspectRatio: 1,
    height: '180%',
    marginRight: 0,
  },
  guideTextBanner: {
    flex: 1,
    height: '100%',
    maxWidth: 1200,
    position: 'relative',
  },
  guideBannerImage: {
    ...StyleSheet.absoluteFillObject,
  },
  guideBannerTextLayer: {
    alignItems: 'center',
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    paddingLeft: 48,
    paddingRight: 56,
  },
  softPlayArea: {
    borderColor: '#9ec8da',
  },
  immersivePlayArea: {
    borderColor: 'transparent',
    borderRadius: 0,
    borderWidth: 0,
    marginTop: 0,
    overflow: 'visible',
  },
  hiddenUntilReady: {
    opacity: 0,
  },
  practiceExitButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 10,
    borderWidth: 2,
    justifyContent: 'center',
    left: '2.5%',
    minHeight: 44,
    minWidth: 120,
    paddingHorizontal: 14,
    paddingVertical: 8,
    position: 'absolute',
    top: '5%',
    zIndex: 60,
  },
  practiceExitButtonText: {
    color: '#242424',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 21,
    textAlign: 'center',
  },
  pauseButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 999,
    borderWidth: 2,
    height: 58,
    justifyContent: 'center',
    position: 'absolute',
    right: '1.6%',
    top: '48%',
    width: 58,
    zIndex: 80,
  },
  pauseButtonDisabled: {
    opacity: 0.45,
  },
  pauseOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 70,
  },
  pausePanel: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 18,
    borderWidth: 2,
    gap: 18,
    justifyContent: 'center',
    minWidth: 310,
    paddingHorizontal: 34,
    paddingVertical: 28,
  },
  pauseTitle: {
    color: '#242424',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 38,
    textAlign: 'center',
  },
  resumeButton: {
    alignItems: 'center',
    backgroundColor: '#242424',
    borderRadius: 14,
    justifyContent: 'center',
    minHeight: 54,
    minWidth: 190,
    paddingHorizontal: 26,
    paddingVertical: 13,
  },
  resumeButtonText: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 25,
    textAlign: 'center',
  },
  placeholderGame: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 96,
  },
  placeholderArea: {
    color: '#5e8f35',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 8,
  },
  placeholderTitle: {
    color: '#242424',
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 8,
    textAlign: 'center',
  },
  placeholderGuide: {
    color: '#4d4d4d',
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  remainingLabel: {
    color: '#242424',
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 17,
    textAlign: 'center',
  },
  softRemainingLabel: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 24,
    textAlign: 'left',
  },
  remainingCount: {
    color: '#242424',
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 25,
  },
  softRemainingCount: {
    fontSize: 44,
    fontWeight: '900',
    lineHeight: 48,
    minWidth: 62,
    textAlign: 'right',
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
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: 0,
    lineHeight: 28,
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
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 25,
    textAlign: 'center',
  },
  completionErrorText: {
    color: '#b42318',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0,
    lineHeight: 20,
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
  const remainingMsRef = useRef(durationMs > 0 ? durationMs : null);
  const wasRunningRef = useRef(false);
  const [timerState, setTimerState] = useState<{
    key: string;
    remainingMs: number | null;
  }>({
    key: countdownKey,
    remainingMs: durationMs > 0 ? durationMs : null,
  });

  useEffect(() => {
    remainingMsRef.current = durationMs > 0 ? durationMs : null;
    setTimerState({
      key: countdownKey,
      remainingMs: remainingMsRef.current,
    });
  }, [countdownKey, durationMs]);

  useEffect(() => {
    if (!isRunning) {
      return undefined;
    }

    if (!wasRunningRef.current && (remainingMsRef.current == null || remainingMsRef.current <= 0)) {
      remainingMsRef.current = durationMs;
    }
    wasRunningRef.current = true;
    const startedAt = Date.now();
    const startedRemainingMs = remainingMsRef.current ?? durationMs;
    const interval = setInterval(() => {
      const remainingMs = Math.max(startedRemainingMs - (Date.now() - startedAt), 0);
      remainingMsRef.current = remainingMs;
      setTimerState({
        key: countdownKey,
        remainingMs,
      });
    }, 100);

    return () => {
      clearInterval(interval);
      wasRunningRef.current = false;
    };
  }, [countdownKey, durationMs, isRunning]);

  if (durationMs <= 0) {
    return null;
  }

  if (timerState.key !== countdownKey || timerState.remainingMs == null) {
    return durationMs;
  }

  return timerState.remainingMs;
}

function normalizeTimerDuration(value: number | null | undefined) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
}

function formatTimerSeconds(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${totalSeconds}초`;
}

