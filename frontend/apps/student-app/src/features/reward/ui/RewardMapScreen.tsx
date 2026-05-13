import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import type { Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import backgroundImage from '@/assets/images/background2.png';
import standImage from '@/assets/images/reward/stand.png';
import { getTrainingFlowState } from '@/src/features/session-flow/model/store';
import {
  GAME_STAGE_HEIGHT,
  GAME_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

import { styles } from './RewardMapScreen.styles';
import { TreasureMap } from './TreasureMap';
import {
  MAX_REWARD_STAMP_COUNT,
  addRewardStampForTrainingSession,
  getRewardStampCount,
  resetCompletedRewardProgress,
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

  useEffect(() => {
    if (!isStampMode || hasHandledStampRewardRef.current) {
      return undefined;
    }

    hasHandledStampRewardRef.current = true;

    const trainingSessionId = getTrainingFlowState()?.trainingSessionId;
    const rewardResult = addRewardStampForTrainingSession(trainingSessionId);

    if (!rewardResult.awarded || rewardResult.stampCount <= rewardResult.previousStampCount) {
      return undefined;
    }

    const stampTimer = setTimeout(() => {
      setStampCount(rewardResult.stampCount);
      setHighlightedStampId(rewardResult.stampCount);
    }, 900);

    const highlightTimer = setTimeout(() => {
      setHighlightedStampId(null);
    }, 1800);

    return () => {
      clearTimeout(stampTimer);
      clearTimeout(highlightTimer);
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

  const handleStartPress = () => {
    router.replace(isStampMode ? COMPLETE_ROUTE : NEXT_ROUTE);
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
          onPress={handleStartPress}
          style={({ pressed }) => [
            styles.startButton,
            pressed && styles.startButtonPressed,
          ]}
        >
          <Text style={styles.startButtonText}>{buttonText}</Text>
        </Pressable>
      </ResponsiveStage>
    </View>
  );
}
