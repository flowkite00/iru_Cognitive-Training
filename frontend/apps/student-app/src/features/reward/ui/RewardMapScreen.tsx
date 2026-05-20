import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import standImage from '@/assets/images/reward/stand.png';
import {
  ApiRequestError,
  createAssignedTrainingSession,
  getActiveTrainingSession,
  getChildReward,
  rewardTrainingSession,
} from '@/src/features/session-flow/api';
import { preloadAssignedTrainingGameAssets } from '@/src/features/session-flow/model/preloadTrainingGameAssets';
import {
  clearSessionFlow,
  hasPlayableBackendSessionGames,
  saveLearningSessionSelection,
  useSessionFlowStore,
} from '@/src/features/session-flow/model/store';
import { useImageLoadGate } from '@/src/shared/assets';
import {
  AssetLoadingOverlay,
  GAME_STAGE_HEIGHT,
  GAME_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

import { styles } from './RewardMapScreen.styles';
import { TreasureMap } from './TreasureMap';
import {
  MAX_REWARD_STAMP_COUNT,
  getRewardStampCount,
  resetCompletedRewardProgress,
  saveRewardStampCount,
} from '../model/rewardProgress';

const NEXT_ROUTE = '/face-check' as Href;
const COMPLETE_ROUTE = '/complete' as Href;
const HOME_BUTTON_TEXT = '처음으로';
const SCREEN_TEXT = {
  completeButton: '오늘의 수업 끝!',
  completeTitle: '15개를 다 모았어요!',
  previewButton: '놀이 시작하기',
  previewTitle: '스탬프를 모아볼까요?',
  stampButton: '오늘의 수업 끝!',
  stampTitle: '스탬프를 찍었어요!',
} as const;

export function RewardMapScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const isStampMode = params.mode === 'stamp';
  const hasHandledStampRewardRef = useRef(false);
  const [stampCount, setStampCount] = useState(() => (
    isStampMode ? getRewardStampCount() : resetCompletedRewardProgress().stampCount
  ));
  const [highlightedStampId, setHighlightedStampId] = useState<number | null>(null);
  const [isStartingTraining, setIsStartingTraining] = useState(false);
  const [isGrantingRewardStamp, setIsGrantingRewardStamp] = useState(false);
  const [hasGrantedRewardStamp, setHasGrantedRewardStamp] = useState(!isStampMode);
  const [rewardRetryRevision, setRewardRetryRevision] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const ageSession = useSessionFlowStore(state => state.ageSession);
  const trainingFlow = useSessionFlowStore(state => state.trainingFlow);
  const requiredImageIds = useMemo(
    () => [
      'background',
      'stand',
      'map-base',
      'main-map',
      'map-left',
      'map-right',
      ...(stampCount > 0 ? ['stamp'] : []),
      ...(stampCount >= MAX_REWARD_STAMP_COUNT ? ['stamp-complete'] : []),
    ],
    [stampCount],
  );
  const { areImagesReady, markImageLoaded } = useImageLoadGate(requiredImageIds);

  useEffect(() => {
    if (isStampMode) {
      return undefined;
    }

    const childId = ageSession?.childId;

    if (childId == null || !Number.isFinite(childId)) {
      return undefined;
    }

    let isCancelled = false;

    getChildReward(childId)
      .then((reward) => {
        if (isCancelled) {
          return;
        }

        setStampCount(saveRewardStampCount(reward.stampCount));
      })
      .catch((error) => {
        console.warn('[student-app] failed to sync reward stamp count', error);
      });

    return () => {
      isCancelled = true;
    };
  }, [ageSession?.childId, isStampMode]);

  useEffect(() => {
    if (!isStampMode || hasHandledStampRewardRef.current) {
      return undefined;
    }

    const trainingSessionId = trainingFlow?.trainingSessionId;
    const childId = ageSession?.childId;

    if (
      trainingSessionId == null ||
      !Number.isFinite(trainingSessionId) ||
      childId == null ||
      !Number.isFinite(childId)
    ) {
      return undefined;
    }

    hasHandledStampRewardRef.current = true;

    let isCancelled = false;
    let stampTimer: ReturnType<typeof setTimeout> | null = null;
    let highlightTimer: ReturnType<typeof setTimeout> | null = null;

    void Promise.resolve().then(() => {
      if (!isCancelled) {
        setIsGrantingRewardStamp(true);
      }
    });

    rewardTrainingSession({ childId, trainingSessionId })
      .then((reward) => {
        if (isCancelled) {
          return;
        }

        setHasGrantedRewardStamp(true);
        setStampCount(saveRewardStampCount(reward.stampCountBefore));

        if (!reward.earnedThisSession || reward.stampCountAfter <= reward.stampCountBefore) {
          setStampCount(saveRewardStampCount(reward.stampCountAfter));
          return;
        }

        stampTimer = setTimeout(() => {
          setStampCount(saveRewardStampCount(reward.stampCountAfter));
          setHighlightedStampId(reward.stampCountAfter);
        }, 900);

        highlightTimer = setTimeout(() => {
          setHighlightedStampId(null);
        }, 1800);
      })
      .catch((error) => {
        console.warn('[student-app] failed to grant reward stamp', error);

        if (!isCancelled) {
          hasHandledStampRewardRef.current = false;
          setErrorMessage('보상을 저장하지 못했어요. 다시 시도해 주세요.');
        }
      })
      .finally(() => {
        if (!isCancelled) {
          setIsGrantingRewardStamp(false);
        }
      });

    return () => {
      isCancelled = true;
      if (stampTimer) {
        clearTimeout(stampTimer);
      }
      if (highlightTimer) {
        clearTimeout(highlightTimer);
      }
    };
  }, [ageSession?.childId, isStampMode, rewardRetryRevision, trainingFlow?.trainingSessionId]);

  const isComplete = stampCount >= MAX_REWARD_STAMP_COUNT;
  const isFinalSessionStampScreen = Boolean(isStampMode && trainingFlow?.completedAt);
  const title = isComplete && isStampMode
    ? SCREEN_TEXT.completeTitle
    : isStampMode
      ? SCREEN_TEXT.stampTitle
      : SCREEN_TEXT.previewTitle;
  const buttonText = isStampMode
    ? isComplete
      ? SCREEN_TEXT.completeButton
      : SCREEN_TEXT.stampButton
    : SCREEN_TEXT.previewButton;

  const handleStartPress = async () => {
    if (isStampMode) {
      if (isGrantingRewardStamp) {
        return;
      }

      if (!hasGrantedRewardStamp) {
        setErrorMessage(null);
        setHasGrantedRewardStamp(false);
        setIsGrantingRewardStamp(true);
        setRewardRetryRevision((revision) => revision + 1);
        return;
      }

      router.replace(COMPLETE_ROUTE);
      return;
    }

    if (isStartingTraining) {
      return;
    }

    const existingTrainingFlow = trainingFlow;

    if (existingTrainingFlow && !existingTrainingFlow.completedAt) {
      await preloadAssignedTrainingGameAssets(existingTrainingFlow.games);
      router.replace(NEXT_ROUTE);
      return;
    }

    if (!ageSession?.childId || !ageSession.trainingAssignmentId) {
      setErrorMessage('훈련 정보를 다시 확인해 주세요.');
      return;
    }

    setErrorMessage(null);
    setIsStartingTraining(true);
    try {
      const activeSession = await getActiveTrainingSession(ageSession.childId);
      const matchingActiveSession =
        activeSession?.trainingAssignmentId === ageSession.trainingAssignmentId
          ? activeSession
          : null;
      const backendSession = matchingActiveSession ?? await createAssignedTrainingSession({
        childId: ageSession.childId,
        trainingAssignmentId: ageSession.trainingAssignmentId,
      });
      if (!hasPlayableBackendSessionGames(backendSession)) {
        throw new Error('Training session has no playable games.');
      }

      saveLearningSessionSelection('A', backendSession);
      await preloadAssignedTrainingGameAssets(backendSession.games);
      router.replace(NEXT_ROUTE);
    } catch (error) {
      console.warn('[student-app] failed to create training session', error);
      if (
        error instanceof ApiRequestError &&
        error.code === 'TRAINING_SESSION_ALREADY_EXISTS'
      ) {
        try {
          const activeSession = await getActiveTrainingSession(ageSession.childId);
          if (
            activeSession?.trainingAssignmentId === ageSession.trainingAssignmentId &&
            hasPlayableBackendSessionGames(activeSession)
          ) {
            saveLearningSessionSelection('A', activeSession);
            await preloadAssignedTrainingGameAssets(activeSession.games);
            router.replace(NEXT_ROUTE);
            return;
          }
        } catch (recoveryError) {
          console.warn(
            '[student-app] failed to recover existing training session after conflict',
            recoveryError,
          );
        }

        setErrorMessage('오늘은 이미 시작한 놀이가 있어요. 잠시 후 다시 시도해 주세요.');
        return;
      }
      setErrorMessage('놀이를 시작하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setIsStartingTraining(false);
    }
  };

  const handleHomePress = () => {
    clearSessionFlow();
    router.replace('/age');
  };

  const isStartButtonDisabled = isStartingTraining || (isStampMode && isGrantingRewardStamp);

  return (
    <View style={styles.screen}>
      <ResponsiveStage
        height={GAME_STAGE_HEIGHT}
        stageStyle={[styles.stage, !areImagesReady && styles.stageHidden]}
        width={GAME_STAGE_WIDTH}
      >
        <Image
          contentFit="cover"
          onError={() => markImageLoaded('background')}
          onLoad={() => markImageLoaded('background')}
          pointerEvents="none"
          source={backgroundImage}
          style={styles.backgroundImage}
        />
        <View pointerEvents="none" style={styles.backgroundOverlay} />

        <View style={styles.copyGroup}>
          <Text style={styles.title}>{title}</Text>
          {isStampMode ? (
            <Text style={styles.rewardMessage}>
              {stampCount} / {MAX_REWARD_STAMP_COUNT}개를 모았어요
            </Text>
          ) : null}
        </View>

        <View style={styles.mapArea}>
          <TreasureMap
            highlightedStampId={highlightedStampId}
            onImageLoaded={markImageLoaded}
            stampCount={stampCount}
          />
        </View>

        <Image
          contentFit="contain"
          onError={() => markImageLoaded('stand')}
          onLoad={() => markImageLoaded('stand')}
          pointerEvents="none"
          source={standImage}
          style={styles.characterImage}
        />

        <View style={styles.actionButtonRow}>
          {isFinalSessionStampScreen ? null : (
            <Pressable
              accessibilityLabel={HOME_BUTTON_TEXT}
              accessibilityRole="button"
              onPress={handleHomePress}
              style={({ pressed }) => [
                styles.homeButton,
                pressed && styles.homeButtonPressed,
              ]}
            >
              <Text style={styles.homeButtonText}>{HOME_BUTTON_TEXT}</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityLabel={buttonText}
            accessibilityRole="button"
            accessibilityState={{ disabled: isStartButtonDisabled }}
            disabled={isStartButtonDisabled}
            onPress={handleStartPress}
            style={({ pressed }) => [
              styles.startButton,
              isStartButtonDisabled && styles.startButtonDisabled,
              pressed && !isStartButtonDisabled && styles.startButtonPressed,
            ]}
          >
            <Text style={styles.startButtonText}>
              {isStartButtonDisabled ? '준비 중...' : buttonText}
            </Text>
          </Pressable>
        </View>
        <Text style={[styles.feedbackText, !errorMessage && styles.feedbackTextHidden]}>
          {errorMessage ?? ' '}
        </Text>
      </ResponsiveStage>
      {!areImagesReady ? <AssetLoadingOverlay /> : null}
    </View>
  );
}
