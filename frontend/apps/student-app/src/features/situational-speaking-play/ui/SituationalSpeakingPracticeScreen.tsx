import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioSource,
  type AudioStatus,
} from 'expo-audio';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import contextImage from '@/assets/images/situational-speaking/references/animal-cast-reference.png';
import guideAudio from '@/assets/sounds/situational-speaking/situation-question-talking.mp3';
import { GameLayout } from '@/src/widgets/game-layout';

import { styles } from './SituationalSpeakingPlay.styles';

type PracticePhase = 'listen' | 'input' | 'feedback' | 'complete';

type PracticeChoice = {
  id: string;
  isCorrect: boolean;
  kind: 'correct' | 'offTopic' | 'hurtful';
  text: string;
};

type PracticeProblem = {
  choices: PracticeChoice[];
  correctText: string;
  guideAudio?: AudioSource;
  image: typeof contextImage;
  situation: string;
};

type PracticeFeedback = {
  isCorrect: boolean;
  message: string;
  title: string;
};

const SITUATIONAL_GAME_ROUTE = '/games/language/situational-speaking' as Href;
const AUDIO_FALLBACK_MS = 5000;
const PRACTICE_GUIDE_AUDIO: AudioSource = guideAudio;

const PRACTICE_PROBLEM: PracticeProblem = {
  choices: [
    { id: 'thanks', isCorrect: true, kind: 'correct', text: '고마워.' },
    { id: 'hungry', isCorrect: false, kind: 'offTopic', text: '배고파.' },
    { id: 'tease', isCorrect: false, kind: 'hurtful', text: '너는 못하잖아.' },
  ],
  correctText: '고마워.',
  guideAudio: PRACTICE_GUIDE_AUDIO,
  image: contextImage,
  situation: '친구가 장난감을 빌려줬어요.',
};

const KOREAN_TEXT = {
  completeBody: '상황에 어울리는 말을 고르는 연습을 했어요. 이제 진짜 게임으로 돌아가볼게요.',
  completeTitle: '연습 완료',
  correctMessage: '친구가 도와주거나 빌려줬을 때는 고마워라고 말하면 좋아요.',
  correctTitle: '맞았어요!',
  guide: '상황을 잘 보고, 어울리는 말을 골라요.',
  listenStatus: '상황을 잘 듣고 생각해보세요.',
  retry: '다시 해보기',
  returnToGame: '게임으로 돌아가기',
  wrongMessage: '다시 생각해볼게요. 친구가 도와줬을 때 어울리는 말을 골라보세요.',
  wrongTitle: '다시 생각해볼게요',
} as const;

export function SituationalSpeakingPracticeScreen() {
  const [phase, setPhase] = useState<PracticePhase>('listen');
  const [selectedChoice, setSelectedChoice] = useState<PracticeChoice | null>(null);
  const [feedback, setFeedback] = useState<PracticeFeedback | null>(null);
  const audioPlayerRef = useRef<AudioPlayer | null>(null);
  const audioSubscriptionRef = useRef<ReturnType<AudioPlayer['addListener']> | null>(null);

  const isInputLocked = phase !== 'input';

  const returnToGame = useCallback(() => {
    router.replace(SITUATIONAL_GAME_ROUTE);
  }, []);

  const restartPractice = useCallback(() => {
    setSelectedChoice(null);
    setFeedback(null);
    setPhase('listen');
  }, []);

  const completePractice = useCallback(() => {
    setFeedback(null);
    setPhase('complete');
  }, []);

  const retryPractice = useCallback(() => {
    setSelectedChoice(null);
    setFeedback(null);
    setPhase('listen');
  }, []);

  const handleChoicePress = useCallback(
    (choice: PracticeChoice) => {
      if (isInputLocked) {
        return;
      }

      setSelectedChoice(choice);
      setFeedback({
        isCorrect: choice.isCorrect,
        message: choice.isCorrect ? KOREAN_TEXT.correctMessage : KOREAN_TEXT.wrongMessage,
        title: choice.isCorrect ? KOREAN_TEXT.correctTitle : KOREAN_TEXT.wrongTitle,
      });
      setPhase('feedback');
    },
    [isInputLocked],
  );

  useEffect(() => {
    audioSubscriptionRef.current?.remove();
    audioSubscriptionRef.current = null;
    audioPlayerRef.current?.remove();
    audioPlayerRef.current = null;

    if (phase !== 'listen' || !PRACTICE_PROBLEM.guideAudio) {
      if (phase === 'listen') {
        const timeout = setTimeout(() => setPhase('input'), 0);
        return () => clearTimeout(timeout);
      }
      return undefined;
    }

    let isCleanedUp = false;
    let didComplete = false;
    let fallbackTimeout: ReturnType<typeof setTimeout> | null = null;

    const completeListening = () => {
      if (didComplete || isCleanedUp) {
        return;
      }

      didComplete = true;
      audioSubscriptionRef.current?.remove();
      audioSubscriptionRef.current = null;
      setPhase('input');
    };

    const player = createAudioPlayer(PRACTICE_PROBLEM.guideAudio, {
      downloadFirst: true,
      keepAudioSessionActive: true,
      updateInterval: 200,
    });

    audioSubscriptionRef.current = player.addListener(
      'playbackStatusUpdate',
      (status: AudioStatus) => {
        if (
          status.didJustFinish ||
          (status.duration > 0 && status.currentTime >= status.duration)
        ) {
          completeListening();
        }
      },
    );
    audioPlayerRef.current = player;

    void setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: false,
    });
    player.play();
    fallbackTimeout = setTimeout(completeListening, AUDIO_FALLBACK_MS);

    return () => {
      isCleanedUp = true;
      if (fallbackTimeout) {
        clearTimeout(fallbackTimeout);
      }
      audioSubscriptionRef.current?.remove();
      audioSubscriptionRef.current = null;
      if (audioPlayerRef.current === player) {
        audioPlayerRef.current = null;
      }
      player.remove();
    };
  }, [phase]);

  return (
    <GameLayout
      activeGameId="situational-speaking"
      areaId="language"
      guideTextOverride={KOREAN_TEXT.guide}
      isAttentionMonitoringActive={false}
      isAreaComplete={false}
      onPracticeExit={phase === 'complete' ? undefined : returnToGame}
      practiceExitLabel={KOREAN_TEXT.returnToGame}
      questionTimer={undefined}
      remainingQuestionCount={phase === 'complete' ? 0 : 1}
      showTimer={false}
      totalTimer={undefined}
    >
      {phase === 'complete' ? (
        <View style={styles.centerContent}>
          <Text style={styles.areaText}>언어</Text>
          <Text style={styles.title}>{KOREAN_TEXT.completeTitle}</Text>
          <Text style={styles.description}>{KOREAN_TEXT.completeBody}</Text>
          <View style={styles.actionRow}>
            <Pressable
              onPress={restartPractice}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.secondaryButtonText}>{KOREAN_TEXT.retry}</Text>
            </Pressable>
            <Pressable
              onPress={returnToGame}
              style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
            >
              <Text style={styles.startButtonText}>{KOREAN_TEXT.returnToGame}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.gameShell}>
          <View style={styles.board}>
            <View style={styles.practiceStatusCard}>
              <Text style={styles.practiceStatusText}>
                {phase === 'listen' ? KOREAN_TEXT.listenStatus : PRACTICE_PROBLEM.situation}
              </Text>
            </View>

            <View style={styles.dialogGrid}>
              <View style={styles.dialogColumn}>
                <View style={styles.speechBubble}>
                  <View style={styles.speechBadge}>
                    <Text style={styles.speechBadgeText}>A</Text>
                  </View>
                  <Text style={styles.speechText}>{PRACTICE_PROBLEM.situation}</Text>
                </View>

                <View style={styles.scenePanel}>
                  <Image
                    cachePolicy="memory-disk"
                    contentFit="contain"
                    source={PRACTICE_PROBLEM.image}
                    style={styles.sceneImage}
                  />
                </View>
              </View>

              <View style={styles.dialogColumn}>
                <View
                  style={[
                    styles.speechBubble,
                    styles.dropBubble,
                    selectedChoice && styles.dropBubbleFilled,
                  ]}
                >
                  <View style={[styles.speechBadge, styles.bSpeechBadge]}>
                    <Text style={styles.speechBadgeText}>B</Text>
                  </View>
                  <Text style={selectedChoice ? styles.speechText : styles.dropPlaceholder}>
                    {selectedChoice?.text ?? '?'}
                  </Text>
                </View>

                <View style={styles.choiceColumn}>
                  {PRACTICE_PROBLEM.choices.map((choice, index) => (
                    <Pressable
                      disabled={isInputLocked}
                      key={choice.id}
                      onPress={() => handleChoicePress(choice)}
                      style={({ pressed }) => [
                        styles.choiceCard,
                        selectedChoice?.id === choice.id && styles.choiceCardSelected,
                        isInputLocked && styles.choiceCardDisabled,
                        pressed && !isInputLocked && styles.buttonPressed,
                      ]}
                    >
                      <Text style={styles.choiceText}>
                        {index + 1}. {choice.text}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            {phase === 'feedback' && feedback ? (
              <View style={styles.feedbackOverlay}>
                <View
                  style={[
                    styles.feedbackPanel,
                    feedback.isCorrect ? styles.feedbackPanelCorrect : styles.feedbackPanelWrong,
                  ]}
                >
                  <Text
                    style={[
                      styles.feedbackTitle,
                      feedback.isCorrect
                        ? styles.feedbackTitleCorrect
                        : styles.feedbackTitleWrong,
                    ]}
                  >
                    {feedback.title}
                  </Text>
                  <Text style={styles.feedbackMessage}>{feedback.message}</Text>
                  <Pressable
                    onPress={feedback.isCorrect ? completePractice : retryPractice}
                    style={({ pressed }) => [styles.startButton, pressed && styles.buttonPressed]}
                  >
                    <Text style={styles.startButtonText}>
                      {feedback.isCorrect ? KOREAN_TEXT.completeTitle : KOREAN_TEXT.retry}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      )}
    </GameLayout>
  );
}
