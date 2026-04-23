import { Stack, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { gameIntroContentMap, isGameId } from '@/src/entities/game';
import { GameIntro } from '@/src/widgets/game-intro';

export default function GameIntroPage() {
  const { gameId } = useLocalSearchParams<{ gameId?: string | string[] }>();
  const selectedGameId = Array.isArray(gameId) ? gameId[0] : gameId;
  const content = selectedGameId && isGameId(selectedGameId) ? gameIntroContentMap[selectedGameId] : null;

  if (!content) {
    return (
      <View style={styles.fallbackScreen}>
        <Stack.Screen options={{ title: '게임 안내' }} />
        <Text style={styles.fallbackTitle}>게임 정보를 찾을 수 없습니다.</Text>
        <Text style={styles.fallbackDescription}>올바른 게임 경로로 다시 접속해주세요.</Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <GameIntro
        content={content}
        onStart={() => {
          router.push(`/games/${content.id}/play`);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  fallbackScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F7F7F3',
    padding: 24,
  },
  fallbackTitle: {
    color: '#222222',
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  fallbackDescription: {
    color: '#666666',
    fontSize: 15,
    textAlign: 'center',
  },
});
