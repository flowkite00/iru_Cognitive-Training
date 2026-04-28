import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { saveLearningSessionSelection } from '../model/store';
import type { LearningSessionId } from '../types';
import { styles } from './SessionSelectScreen.styles';

const elephantImage = require('../../../../assets/images/session_elephant.png');

type SessionOption = {
  id: LearningSessionId;
  items: Array<{
    area: string;
    game: string;
    hint: string;
  }>;
};

const SESSION_OPTIONS: SessionOption[] = [
  {
    id: 'A',
    items: [
      { area: '주의력', game: 'GO / NO-GO', hint: '알맞은 그림일 때만 눌러요' },
      { area: '기억력', game: 'N-Back', hint: '방금 본 것을 기억해요' },
      { area: '언어 인지', game: '이야기 순서 맞추기', hint: '이야기가 어떻게 이어지는지 골라요' },
      { area: '문제 해결', game: '하노이 탑', hint: '순서를 생각하며 옮겨요' },
    ],
  },
  {
    id: 'B',
    items: [
      { area: '주의력', game: '소리 나면 탭하기', hint: '소리가 들리면 빠르게 눌러요' },
      { area: '기억력', game: '불 반짝이게 하기', hint: '반짝인 자리를 기억해요' },
      { area: '언어 인지', game: '범주화 & 유사도 찾기', hint: '비슷한 것끼리 찾아요' },
      { area: '문제 해결', game: '레이븐 매트릭스', hint: '빈칸에 맞는 그림을 찾아요' },
    ],
  },
  {
    id: 'C',
    items: [
      { area: '주의력', game: '패턴 찾기', hint: '같은 규칙을 찾아요' },
      { area: '기억력', game: '순서 거꾸로 말하기', hint: '들은 순서를 거꾸로 떠올려요' },
      { area: '언어 인지', game: '상황에 맞는 말하기', hint: '그림을 보고 알맞게 말해요' },
      { area: '문제 해결', game: '퍼즐 맞추기', hint: '조각을 맞춰 그림을 완성해요' },
    ],
  },
];

const NEXT_ROUTE = '/face-check' as Href;

export function SessionSelectScreen() {
  const [selectedSessionId, setSelectedSessionId] = useState<LearningSessionId>('A');
  const selectedSession =
    SESSION_OPTIONS.find((session) => session.id === selectedSessionId) ?? SESSION_OPTIONS[0];

  const handleStartPress = () => {
    saveLearningSessionSelection(selectedSession.id);
    router.replace(NEXT_ROUTE);
  };

  return (
    <View style={styles.screen}>
      <View style={styles.stage}>
        <View style={styles.bubbleTail} />

        <View style={styles.sessionBubble}>
          <Text style={styles.title}>오늘은 어떤 놀이를 해볼까요?</Text>
          <Text style={styles.subtitle}>하고 싶은 놀이 묶음을 골라주세요</Text>

          <View style={styles.sessionRow}>
            {SESSION_OPTIONS.map((session) => (
              <Pressable
                accessibilityLabel={`세션 ${session.id} 선택`}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedSession.id === session.id }}
                key={session.id}
                onPress={() => setSelectedSessionId(session.id)}
                style={({ pressed }) => [
                  styles.sessionButton,
                  selectedSession.id === session.id && styles.sessionButtonSelected,
                  pressed && styles.sessionButtonPressed,
                ]}
              >
                <Text numberOfLines={1} style={styles.sessionButtonPrefix}>세션</Text>
                <Text numberOfLines={1} style={styles.sessionButtonId}>{session.id}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>세션 {selectedSession.id}에서 해볼 놀이</Text>
            <View style={styles.detailGrid}>
              {selectedSession.items.map((item) => (
                <View key={item.area} style={styles.detailItem}>
                  <Text numberOfLines={1} style={styles.detailArea}>
                    {item.area}
                  </Text>
                  <Text numberOfLines={2} style={styles.detailGame}>
                    {item.game}
                  </Text>
                  <Text numberOfLines={2} style={styles.detailHint}>
                    {item.hint}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <Pressable
            accessibilityLabel={`세션 ${selectedSession.id} 시작하기`}
            accessibilityRole="button"
            onPress={handleStartPress}
            style={({ pressed }) => [
              styles.startButton,
              pressed && styles.startButtonPressed,
            ]}
          >
            <Text style={styles.startButtonText}>세션 {selectedSession.id} 시작하기</Text>
          </Pressable>
        </View>

        <View style={styles.characterArea} pointerEvents="none">
          <Image
            accessibilityIgnoresInvertColors
            source={elephantImage}
            style={styles.characterImage}
          />
        </View>
      </View>
    </View>
  );
}
