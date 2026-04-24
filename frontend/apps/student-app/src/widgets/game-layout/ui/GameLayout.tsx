import { router, useFocusEffect } from 'expo-router';
import { ReactNode, useCallback, useEffect } from 'react';
import { PropsWithChildren, useCallback, useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  getTrainingArea,
  getTrainingGame,
  TrainingAreaId,
  TrainingGameId,
  TrainingLayoutSkin,
} from '@/src/entities/training-game';

/*
type GameLayoutProps = {
  areaId: TrainingAreaId;
  activeGameId?: TrainingGameId;
  skin?: TrainingLayoutSkin;
  totalTimeSeconds: number;
  remainingTimeSeconds: number;
  totalQuestionCount: number;
  solvedQuestionCount: number;
};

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
  playAreaContent?: ReactNode;
  skin?: TrainingLayoutSkin;
}>;

const TOTAL_TIME_SECONDS = 30;
const REMAINING_TIME_SECONDS = 12;
const TOTAL_QUESTION_COUNT = 10;
const SOLVED_QUESTION_COUNT = 4;

export function GameLayout({ areaId, activeGameId, playAreaContent, skin }: GameLayoutProps) {
export function GameLayout({ areaId, activeGameId, children, skin }: GameLayoutProps) {
  const area = getTrainingArea(areaId);
  const activeGame = getTrainingGame(areaId, activeGameId);
  const layoutSkin = skin ?? area.skin;
  const remainingQuestionCount = TOTAL_QUESTION_COUNT - SOLVED_QUESTION_COUNT;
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
            <Text style={styles.backButtonText}>메인으로</Text>
          </Pressable>

          <View style={styles.gameButtons}>
            {area.games.map((game) => (
              <Pressable
                accessibilityLabel={`${area.label} ${game.order}번 게임`}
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
          {playAreaContent ? (
            playAreaContent
          ) : (
            <View style={styles.placeholderGame}>
              <Text style={styles.placeholderArea}>{area.label}</Text>
              <Text style={styles.placeholderTitle}>
                {activeGame ? activeGame.title : '게임 번호를 선택해 주세요'}
              </Text>
              <Text style={styles.placeholderGuide}>
                {activeGame
                  ? '이 위치에 실제 게임 구현이 들어갑니다.'
                  : '위의 1, 2, 3 버튼으로 게임 페이지를 확인할 수 있습니다.'}
              </Text>
            </View>
          )}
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
            <Text style={styles.remainingLabel}>남은 문제</Text>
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
