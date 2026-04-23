import { Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { gameIntroContentMap, isGameId } from '@/src/entities/game';

export default function GamePlayPage() {
  const { gameId } = useLocalSearchParams<{ gameId?: string | string[] }>();
  const selectedGameId = Array.isArray(gameId) ? gameId[0] : gameId;
  const content = selectedGameId && isGameId(selectedGameId) ? gameIntroContentMap[selectedGameId] : null;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: content?.title ?? '게임' }} />
      <Text style={styles.title}>{content?.title ?? '게임'}</Text>
      <Text style={styles.description}>이곳에 실제 게임 화면을 연결하면 됩니다.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F7F7F3',
    padding: 24,
  },
  title: {
    color: '#222222',
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
  },
  description: {
    color: '#666666',
    fontSize: 15,
    textAlign: 'center',
  },
});
