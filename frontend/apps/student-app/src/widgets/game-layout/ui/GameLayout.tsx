import { router, useFocusEffect } from 'expo-router';
import type { Href } from 'expo-router';
import { PropsWithChildren, useCallback, useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  getTrainingArea,
  getTrainingGame,
  TrainingAreaId,
  TrainingGameId,
  TrainingLayoutSkin,
} from '@/src/entities/training-game';
import {
  completeTrainingArea,
  getAssignedTrainingGame,
  getTrainingFlowState,
  isTrainingAreaPlayable,
} from '@/src/features/session-flow/model/store';

type GameLayoutProps = PropsWithChildren<{
  areaId: TrainingAreaId;
  activeGameId?: TrainingGameId;
  isAreaComplete?: boolean;
  skin?: TrainingLayoutSkin;
  remainingQuestionCount?: number;
}>;

const TOTAL_TIME_SECONDS = 30;
const REMAINING_TIME_SECONDS = 12;
const MAIN_ROUTE = '/main' as Href;
const COMPLETE_ROUTE = '/complete' as Href;
const DEFAULT_REMAINING_QUESTION_COUNT = 6;
const KOREAN_TEXT = {
  completeBody: '\uC774 \uC601\uC5ED\uC758 \uAC8C\uC784\uC744 \uB9C8\uCCE4\uC5B4\uC694.',
  completeButton: '\uB2E4\uC74C\uC73C\uB85C',
  completeTitle: '\uC88B\uC544\uC694!',
  selectGuideTitle: '\uBC30\uC815\uB41C \uAC8C\uC784\uC744 \uC900\uBE44\uD558\uACE0 \uC788\uC5B4\uC694.',
  selectGuideBody:
    '\uBA54\uC778 \uD654\uBA74\uC5D0\uC11C \uD604\uC7AC \uC601\uC5ED\uC744 \uC120\uD0DD\uD558\uBA74 \uAC8C\uC784\uC774 \uC2DC\uC791\uB429\uB2C8\uB2E4.',
  placeholderBody:
    '\uC774 \uC704\uCE58\uC5D0 \uC2E4\uC81C \uAC8C\uC784 \uD654\uBA74\uC774 \uB4E4\uC5B4\uAC11\uB2C8\uB2E4.',
  remainingLabel: '\uB0A8\uC740 \uBB38\uC81C',
} as const;

export function GameLayout({
  areaId,
  activeGameId,
  children,
  isAreaComplete = false,
  skin,
  remainingQuestionCount = DEFAULT_REMAINING_QUESTION_COUNT,
}: GameLayoutProps) {
  const area = getTrainingArea(areaId);
  const activeGame = getTrainingGame(areaId, activeGameId);
  const assignedGame = getAssignedTrainingGame(areaId);
  const flowState = getTrainingFlowState();
  const isPlayableArea = isTrainingAreaPlayable(areaId);
  const layoutSkin = skin ?? area.skin;
  const timeProgress = REMAINING_TIME_SECONDS / TOTAL_TIME_SECONDS;
  const shouldShowCompletionOverlay = isAreaComplete || (!!activeGame && !children);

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

  const handleCompletionPress = () => {
    const target = completeTrainingArea(areaId);

    router.replace(target.status === 'all-complete' ? COMPLETE_ROUTE : MAIN_ROUTE);
  };

  if ((activeGameId && !activeGame) || flowState?.completedAt || !isPlayableArea) {
    return null;
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.stage, skinStyles[layoutSkin].stage]}>
        <View style={styles.header}>
          <View style={styles.timeBar}>
            <View style={[styles.timeBarFill, { width: `${timeProgress * 100}%` }]} />
          </View>
          <View style={styles.timeBox}>
            <Text style={styles.timeText}>{REMAINING_TIME_SECONDS}</Text>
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
                onPress={handleCompletionPress}
                style={({ pressed }) => [
                  styles.completionButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text style={styles.completionButtonText}>
                  {KOREAN_TEXT.completeButton}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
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
    borderRadius: 24,
    borderWidth: 2,
    maxHeight: '92%',
    maxWidth: '94%',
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
    width: 48,
  },
  timeText: {
    color: '#242424',
    fontSize: 16,
    fontWeight: '700',
  },
  playArea: {
    borderColor: '#242424',
    borderRadius: 18,
    borderStyle: 'dashed',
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
  completionButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '900',
    letterSpacing: 0,
    lineHeight: 23,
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
