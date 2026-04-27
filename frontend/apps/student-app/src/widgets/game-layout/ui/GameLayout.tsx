import { router, useFocusEffect } from 'expo-router';
import { PropsWithChildren, useCallback, useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  getTrainingArea,
  getTrainingGame,
  TrainingAreaId,
  TrainingGameId,
  TrainingLayoutSkin,
} from '@/src/entities/training-game';

type GameLayoutProps = {
  areaId: TrainingAreaId;
  activeGameId?: TrainingGameId;
  skin?: TrainingLayoutSkin;
  children?: ReactNode;
  remainingQuestionCount?: number;
};

const TOTAL_TIME_SECONDS = 30;
const REMAINING_TIME_SECONDS = 12;
const DEFAULT_REMAINING_QUESTION_COUNT = 6;
const KOREAN_TEXT = {
  backToMain: '\uBA54\uC778\uC73C\uB85C',
  gameButtonLabel: '\uAC8C\uC784',
  selectGuideTitle: '\uAC8C\uC784 \uBC88\uD638\uB97C \uC120\uD0DD\uD574 \uC8FC\uC138\uC694.',
  selectGuideBody:
    '\uC704\uC758 1, 2, 3 \uBC84\uD2BC\uC744 \uB20C\uB7EC \uAC8C\uC784\uC744 \uBCFC \uC218 \uC788\uC5B4\uC694.',
  placeholderBody:
    '\uC774 \uC704\uCE58\uC5D0 \uC2E4\uC81C \uAC8C\uC784 \uD654\uBA74\uC774 \uB4E4\uC5B4\uAC11\uB2C8\uB2E4.',
  remainingLabel: '\uB0A8\uC740 \uBB38\uC81C',
} as const;

export function GameLayout({
  areaId,
  activeGameId,
  skin,
  totalTimeSeconds,
  remainingTimeSeconds,
  totalQuestionCount,
  solvedQuestionCount,
}: PropsWithChildren<GameLayoutProps>) {
  const remainingQuestionCount = totalQuestionCount - solvedQuestionCount;
  const timeProgress = remainingTimeSeconds / totalTimeSeconds;
}
*/

type GameLayoutProps = PropsWithChildren<{
  areaId: TrainingAreaId;
  activeGameId?: TrainingGameId;
  skin?: TrainingLayoutSkin;
}>;

const TOTAL_TIME_SECONDS = 30;
const REMAINING_TIME_SECONDS = 12;
const TOTAL_QUESTION_COUNT = 10;
const SOLVED_QUESTION_COUNT = 4;

export function GameLayout({ areaId, activeGameId, children, skin }: GameLayoutProps) {
  const area = getTrainingArea(areaId);
  const activeGame = getTrainingGame(areaId, activeGameId);
  const layoutSkin = skin ?? area.skin;
  const timeProgress = REMAINING_TIME_SECONDS / TOTAL_TIME_SECONDS;

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => true);

      return () => subscription.remove();
    }, []),
  );

  useEffect(() => {
    if (activeGameId && !activeGame) {
      router.replace('/');
    }
  }, [activeGame, activeGameId]);

  if (activeGameId && !activeGame) {
    return null;
  }

  return (
    <View style={styles.screen}>
      <View style={[styles.stage, skinStyles[layoutSkin].stage]}>
        <View style={styles.navRow}>
          <Pressable
            accessibilityLabel="go back to main page"
            accessibilityRole="button"
            onPress={() => router.replace('/')}
            style={({ pressed }) => [styles.backButton, pressed && styles.buttonPressed]}
          >
            <Text style={styles.backButtonText}>{KOREAN_TEXT.backToMain}</Text>
          </Pressable>

          <View style={styles.gameButtons}>
            {area.games.map((game) => (
              <Pressable
                accessibilityLabel={`${area.label} ${game.order}${KOREAN_TEXT.gameButtonLabel}`}
                accessibilityRole="button"
                key={game.id}
                onPress={() => router.replace(game.route)}
                style={({ pressed }) => [
                  styles.gameButton,
                  activeGameId === game.id && styles.activeGameButton,
                  pressed && styles.buttonPressed,
                ]}
              >
                <Text
                  style={[
                    styles.gameButtonText,
                    activeGameId === game.id && styles.activeGameButtonText,
                  ]}
                >
                  {game.order}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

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
                {activeGame ? activeGame.title : '게임 번호를 선택해주세요'}
              </Text>
              <Text style={styles.placeholderGuide}>
                {activeGame
                  ? '이 위치에 실제 게임 구현이 들어갑니다.'
                  : '위의 1, 2, 3 버튼으로 게임 페이지를 확인할 수 있습니다.'}
              </Text>
            </View>
          )}

          <View style={styles.remainingBox}>
            <Text style={styles.remainingLabel}>{KOREAN_TEXT.remainingLabel}</Text>
            <Text style={styles.remainingCount}>{remainingQuestionCount}</Text>
          </View>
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
  navRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  backButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 8,
    borderWidth: 2,
    justifyContent: 'center',
    minWidth: 92,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  buttonPressed: {
    opacity: 0.75,
    transform: [{ scale: 0.98 }],
  },
  backButtonText: {
    color: '#242424',
    fontSize: 14,
    fontWeight: '700',
  },
  gameButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  gameButton: {
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderColor: '#242424',
    borderRadius: 8,
    borderWidth: 2,
    height: 34,
    justifyContent: 'center',
    width: 38,
  },
  activeGameButton: {
    backgroundColor: '#242424',
  },
  gameButtonText: {
    color: '#242424',
    fontSize: 15,
    fontWeight: '800',
  },
  activeGameButtonText: {
    color: '#ffffff',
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
  gameContent: {
    flex: 1,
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
