import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import elephantImage from '@/assets/images/session_elephant.png';
import {
  ONBOARDING_STAGE_HEIGHT,
  ONBOARDING_STAGE_WIDTH,
  ResponsiveStage,
} from '@/src/shared/ui';

import { styles } from './SessionSelectScreen.styles';
import { isChildNotFoundError, startTrainingSession } from '../api';
import { preloadAssignedTrainingGameAssets } from '../model/preloadTrainingGameAssets';
import {
  clearSessionFlow,
  getAgeSession,
  getTrainingSessionNo,
  saveLearningSessionSelection,
} from '../model/store';
import type { LearningSessionId } from '../types';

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
      {
        area: '주의력',
        game: 'GO / NO-GO',
        hint: '알맞은 그림일 때만 눌러요',
      },
      {
        area: '기억력',
        game: 'N-Back',
        hint: '방금 본 것을 기억해요',
      },
      {
        area: '언어',
        game: '어휘 맥락 이해',
        hint: '밑줄 친 단어의 뜻을 맞춰봐요',
      },
      {
        area: '문제 해결',
        game: '하노이 탑',
        hint: '순서를 생각하며 옮겨요',
      },
    ],
  },
  {
    id: 'B',
    items: [
      {
        area: '주의력',
        game: '소리 나면 탭하기',
        hint: '소리가 들리면 빠르게 눌러요',
      },
      {
        area: '기억력',
        game: '별 위치 기억하기',
        hint: '반짝인 자리를 기억해요',
      },
      {
        area: '언어',
        game: '추론 질문 답하기',
        hint: '상황의 이유를 생각해요',
      },
      {
        area: '문제 해결',
        game: '레이븐 매트릭스',
        hint: '빈칸에 맞는 그림을 찾아요',
      },
    ],
  },
  {
    id: 'C',
    items: [
      {
        area: '주의력',
        game: '패턴 찾기',
        hint: '같은 규칙을 찾아요',
      },
      {
        area: '기억력',
        game: '순서 거꾸로 말하기',
        hint: '들은 순서를 거꾸로 떠올려요',
      },
      {
        area: '언어',
        game: '상황에 맞는 말하기',
        hint: '그림을 보고 알맞게 말해요',
      },
      {
        area: '문제 해결',
        game: '퍼즐 맞추기',
        hint: '조각을 맞춰 그림을 완성해요',
      },
    ],
  },
];

const NEXT_ROUTE = '/reward' as Href;
const DEV_INFERENCE_SPEAKING_PRACTICE_ROUTE =
  '/games/language/inference-speaking-practice' as Href;
const SCREEN_TEXT = {
  errorMissingChild: '아동 정보가 없어요.',
  errorStartSession: '세션을 시작하지 못했어요.',
  backToAgeEntry: '나이 입력으로',
  session: '세션',
  start: '시작하기',
  subtitle: '하고 싶은 놀이 묶음을 골라주세요',
  title: '오늘은 어떤 놀이를 해볼까요?',
} as const;

export function SessionSelectScreen() {
  const [selectedSessionId, setSelectedSessionId] = useState<LearningSessionId>('A');
  const [pendingSessionId, setPendingSessionId] = useState<LearningSessionId | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const selectedSession =
    SESSION_OPTIONS.find((session) => session.id === selectedSessionId) ?? SESSION_OPTIONS[0];
  const isSubmitting = pendingSessionId !== null;

  const handleStartPress = async () => {
    if (isSubmitting) {
      return;
    }

    const ageSession = getAgeSession();

    if (!ageSession) {
      setErrorMessage(SCREEN_TEXT.errorMissingChild);
      return;
    }

    setErrorMessage(null);
    setPendingSessionId(selectedSession.id);
    try {
      const backendSession = await startTrainingSession(
        getTrainingSessionNo(selectedSession.id),
        ageSession.childId,
      );
      saveLearningSessionSelection(selectedSession.id, backendSession);
      void preloadAssignedTrainingGameAssets(backendSession.games);
      router.replace(NEXT_ROUTE);
    } catch (error) {
      if (isChildNotFoundError(error)) {
        clearSessionFlow();
        router.replace('/');
        return;
      }
      setErrorMessage(SCREEN_TEXT.errorStartSession);
    } finally {
      setPendingSessionId(null);
    }
  };

  const handleAgeEntryPress = () => {
    clearSessionFlow();
    router.replace('/');
  };

  const handleDevInferencePracticePress = () => {
    router.push(DEV_INFERENCE_SPEAKING_PRACTICE_ROUTE);
  };

  return (
    <View style={styles.screen}>
      <ResponsiveStage
        height={ONBOARDING_STAGE_HEIGHT}
        stageStyle={styles.stage}
        width={ONBOARDING_STAGE_WIDTH}
      >
        <View style={styles.bubbleTail} />

        <View style={styles.sessionBubble}>
          <Text style={styles.title}>{SCREEN_TEXT.title}</Text>
          <Text style={styles.subtitle}>{SCREEN_TEXT.subtitle}</Text>

          <View style={styles.sessionRow}>
            {SESSION_OPTIONS.map((session) => (
              <Pressable
                accessibilityLabel={`${SCREEN_TEXT.session} ${session.id} 선택`}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: isSubmitting,
                  selected: selectedSession.id === session.id,
                }}
                disabled={isSubmitting}
                key={session.id}
                onPress={() => setSelectedSessionId(session.id)}
                style={({ pressed }) => [
                  styles.sessionButton,
                  selectedSession.id === session.id && styles.sessionButtonSelected,
                  isSubmitting && styles.sessionButtonDisabled,
                  pressed && !isSubmitting && styles.sessionButtonPressed,
                ]}
              >
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  numberOfLines={1}
                  style={styles.sessionButtonPrefix}
                >
                  {SCREEN_TEXT.session}
                </Text>
                <Text
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                  numberOfLines={1}
                  style={styles.sessionButtonId}
                >
                  {pendingSessionId === session.id ? '...' : session.id}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.detailCard}>
            <Text style={styles.detailTitle}>
              {SCREEN_TEXT.session} {selectedSession.id}
            </Text>
            <View style={styles.detailGrid}>
              {selectedSession.items.map((item) => (
                <View
                  key={item.area}
                  style={styles.detailItem}
                >
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                    numberOfLines={1}
                    style={styles.detailArea}
                  >
                    {item.area}
                  </Text>
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                    numberOfLines={2}
                    style={styles.detailGame}
                  >
                    {item.game}
                  </Text>
                  <Text
                    adjustsFontSizeToFit
                    minimumFontScale={0.82}
                    numberOfLines={2}
                    style={styles.detailHint}
                  >
                    {item.hint}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {__DEV__ ? (
            <Pressable
              accessibilityLabel="개발용 추론 연습 보기"
              accessibilityRole="button"
              disabled={isSubmitting}
              onPress={handleDevInferencePracticePress}
              style={({ pressed }) => [
                styles.devPracticeButton,
                isSubmitting && styles.sessionButtonDisabled,
                pressed && !isSubmitting && styles.sessionButtonPressed,
              ]}
            >
              <Text style={styles.devPracticeButtonText}>개발용: 추론 연습 보기</Text>
            </Pressable>
          ) : null}

          <Pressable
            accessibilityLabel={`${SCREEN_TEXT.session} ${selectedSession.id} ${SCREEN_TEXT.start}`}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleStartPress}
            style={({ pressed }) => [
              styles.startButton,
              isSubmitting && styles.sessionButtonDisabled,
              pressed && !isSubmitting && styles.startButtonPressed,
            ]}
          >
            <Text style={styles.startButtonText}>
              {SCREEN_TEXT.session} {selectedSession.id} {SCREEN_TEXT.start}
            </Text>
          </Pressable>

          <Pressable
            accessibilityLabel={SCREEN_TEXT.backToAgeEntry}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSubmitting }}
            disabled={isSubmitting}
            onPress={handleAgeEntryPress}
            style={({ pressed }) => [
              styles.ageEntryButton,
              isSubmitting && styles.sessionButtonDisabled,
              pressed && !isSubmitting && styles.sessionButtonPressed,
            ]}
          >
            <Text style={styles.ageEntryButtonText}>{SCREEN_TEXT.backToAgeEntry}</Text>
          </Pressable>

          <Text style={[styles.feedbackText, !errorMessage && styles.feedbackTextHidden]}>
            {errorMessage ?? ' '}
          </Text>
        </View>

        <View
          style={styles.characterArea}
          pointerEvents="none"
        >
          <Image
            accessibilityIgnoresInvertColors
            source={elephantImage}
            style={styles.characterImage}
          />
        </View>
      </ResponsiveStage>
    </View>
  );
}
