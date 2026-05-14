import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import standImage from '@/assets/images/reward/stand.png';
import {
  createAssignedTrainingSession,
  getActiveTrainingSession,
  getChildReward,
  rewardTrainingSession,
} from '@/src/features/session-flow/api';
import { preloadAssignedTrainingGameAssets } from '@/src/features/session-flow/model/preloadTrainingGameAssets';
import {
  getAgeSession,
  getTrainingFlowState,
  saveLearningSessionSelection,
} from '@/src/features/session-flow/model/store';
import {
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
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isStampMode) {
      return undefined;
    }

    const childId = getAgeSession()?.childId;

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
  }, [isStampMode]);

  useEffect(() => {
    if (!isStampMode || hasHandledStampRewardRef.current) {
      return undefined;
    }

    hasHandledStampRewardRef.current = true;

    const trainingSessionId = getTrainingFlowState()?.trainingSessionId;
    const childId = getAgeSession()?.childId;

    if (
      trainingSessionId == null ||
      !Number.isFinite(trainingSessionId) ||
      childId == null ||
      !Number.isFinite(childId)
    ) {
      return undefined;
    }

    let isCancelled = false;
    let stampTimer: ReturnType<typeof setTimeout> | null = null;
    let highlightTimer: ReturnType<typeof setTimeout> | null = null;

    rewardTrainingSession({ childId, trainingSessionId })
      .then((reward) => {
        if (isCancelled) {
          return;
        }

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
  }, [isStampMode]);

  const isComplete = stampCount >= MAX_REWARD_STAMP_COUNT;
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
      router.replace(COMPLETE_ROUTE);
      return;
    }

    if (isStartingTraining) {
      return;
    }

    const existingTrainingFlow = getTrainingFlowState();

    if (existingTrainingFlow && !existingTrainingFlow.completedAt) {
      router.replace(NEXT_ROUTE);
      return;
    }

    const ageSession = getAgeSession();

    if (!ageSession?.childId || !ageSession.trainingAssignmentId) {
      setErrorMessage('훈련 정보를 다시 확인해 주세요.');
      return;
    }

    setErrorMessage(null);
    setIsStartingTraining(true);
    try {
      const activeSession = await getActiveTrainingSession(ageSession.childId);
      const backendSession = activeSession ?? await createAssignedTrainingSession({
        childId: ageSession.childId,
        trainingAssignmentId: ageSession.trainingAssignmentId,
      });
      saveLearningSessionSelection('A', backendSession);
      void preloadAssignedTrainingGameAssets(backendSession.games);
      router.replace(NEXT_ROUTE);
    } catch (error) {
      console.warn('[student-app] failed to create training session', error);
      setErrorMessage('놀이를 시작하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setIsStartingTraining(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ResponsiveStage
        height={GAME_STAGE_HEIGHT}
        stageStyle={styles.stage}
        width={GAME_STAGE_WIDTH}
      >
        <Image
          contentFit="cover"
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
            stampCount={stampCount}
          />
        </View>

        <Image
          contentFit="contain"
          pointerEvents="none"
          source={standImage}
          style={styles.characterImage}
        />

        <Pressable
          accessibilityLabel={buttonText}
          accessibilityRole="button"
          accessibilityState={{ disabled: isStartingTraining }}
          disabled={isStartingTraining}
          onPress={handleStartPress}
          style={({ pressed }) => [
            styles.startButton,
            isStartingTraining && styles.startButtonDisabled,
            pressed && !isStartingTraining && styles.startButtonPressed,
          ]}
        >
          <Text style={styles.startButtonText}>
            {isStartingTraining ? '준비 중...' : buttonText}
          </Text>
        </Pressable>
        <Text style={[styles.feedbackText, !errorMessage && styles.feedbackTextHidden]}>
          {errorMessage ?? ' '}
        </Text>
      </ResponsiveStage>
    </View>
  );
}
