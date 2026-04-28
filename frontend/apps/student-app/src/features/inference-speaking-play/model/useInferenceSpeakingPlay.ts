import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getPayloadLevels,
  optionalNumber,
  requireArray,
  requireDifficultyLevel,
  requirePositiveNumber,
  requireRecord,
  requireString,
  toNullableProblemId,
  toPositiveSeconds,
} from '@/src/features/session-flow/model/backendPayload';
import {
  readBackendTextChoiceOptions,
  requireAnswerTextChoiceOption,
} from '@/src/features/session-flow/model/textChoicePayload';
import {
  getBackendTrainingGameLevels,
  saveAssignedTrainingGameResults,
} from '@/src/features/session-flow/model/store';
import type {
  GameLayoutTimerStatePair,
  GameProblemResult,
} from '@/src/features/session-flow/types';

import type { InferenceQuestion, InferenceResponse, InferenceSpeakingPhase } from './types';

type InferenceSession = {
  questionTimeMs: number;
  questionSeconds: number;
  questions: InferenceQuestion[];
  totalTimeLimitMs: number;
};

export type UseInferenceSpeakingPlayResult = {
  currentQuestion: InferenceQuestion | null;
  layoutTimer: GameLayoutTimerStatePair;
  phase: InferenceSpeakingPhase;
  remainingCount: number;
  secondsLeft: number;
  selectedOptionId: string | null;
  totalCount: number;
  startGame: () => void;
  selectOption: (optionId: string) => void;
};

export function useInferenceSpeakingPlay(): UseInferenceSpeakingPlayResult {
  const session = useMemo(() => readBackendInferenceSession(), []);
  const [phase, setPhase] = useState<InferenceSpeakingPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(session.questionSeconds);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [, setResponses] = useState<InferenceResponse[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const questionStartedAtRef = useRef<number | null>(null);
  const resultHistoryRef = useRef<GameProblemResult[]>([]);

  const currentQuestion = session.questions[currentIndex] ?? null;
  const totalCount = session.questions.length;
  const remainingCount = phase === 'done' ? 0 : Math.max(totalCount - currentIndex, 0);

  const clearTimer = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const moveToNextQuestion = useCallback((optionId: string | null) => {
    if (currentQuestion) {
      setResponses((prevResponses) => [
        ...prevResponses,
        {
          questionId: currentQuestion.id,
          selectedOptionId: optionId,
          secondsRemaining: secondsLeft,
        },
      ]);
      resultHistoryRef.current = [
        ...resultHistoryRef.current,
        toInferenceProblemResult({
          question: currentQuestion,
          questionStartedAt: questionStartedAtRef.current,
          secondsLeft,
          selectedOptionId: optionId,
          trialIndex: currentIndex,
        }),
      ];
    }

    const nextIndex = currentIndex + 1;

    if (nextIndex >= totalCount) {
      setPhase('done');
    } else {
      setSelectedOptionId(null);
      setSecondsLeft(session.questionSeconds);
      questionStartedAtRef.current = Date.now();
      setCurrentIndex(nextIndex);
      setPhase('question');
    }
  }, [currentIndex, currentQuestion, secondsLeft, session.questionSeconds, totalCount]);

  const startGame = () => {
    clearTimer();
    setCurrentIndex(0);
    setSecondsLeft(session.questionSeconds);
    setSelectedOptionId(null);
    setResponses([]);
    resultHistoryRef.current = [];
    saveAssignedTrainingGameResults('language', []);
    questionStartedAtRef.current = Date.now();
    setPhase('question');
  };

  const selectOption = (optionId: string) => {
    if (phase !== 'question') {
      return;
    }

    clearTimer();
    setSelectedOptionId(optionId);
    moveToNextQuestion(optionId);
  };

  useEffect(() => {
    clearTimer();

    if (phase === 'question') {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((prevSeconds) => Math.max(prevSeconds - 1, 0));
      }, 1000);
    }

    return clearTimer;
  }, [clearTimer, currentIndex, phase]);

  useEffect(() => {
    if (phase === 'question' && secondsLeft === 0) {
      clearTimer();
      moveToNextQuestion(null);
    }
  }, [clearTimer, moveToNextQuestion, phase, secondsLeft]);

  useEffect(() => {
    if (phase === 'done') {
      saveAssignedTrainingGameResults('language', resultHistoryRef.current);
    }
  }, [phase]);

  return {
    currentQuestion,
    layoutTimer: {
      question: {
        durationMs: session.questionTimeMs,
        isRunning: phase === 'question',
        resetKey: `${currentIndex}-question`,
      },
      total: {
        durationMs: session.totalTimeLimitMs,
        isRunning: phase !== 'intro' && phase !== 'done',
        resetKey: 'inference-speaking-session',
      },
    },
    phase,
    remainingCount,
    secondsLeft,
    selectedOptionId,
    totalCount,
    startGame,
    selectOption,
  };
}

function readBackendInferenceSession(): InferenceSession {
  const payloadLevels = getPayloadLevels(
    getBackendTrainingGameLevels('language'),
    'REASONING_SPEECH',
  );
  const questions = payloadLevels.flatMap(({ level, payload }, levelIndex) => {
    const context = `REASONING_SPEECH.levels[${levelIndex}].payload`;
    const difficultyLevel = optionalNumber(payload, 'difficultyLevel') ?? level.difficultyLevel;
    const levelQuestions = requireArray(payload.questions, `${context}.questions`);

    return levelQuestions.map((question, index) =>
      toInferenceQuestion(
        question,
        difficultyLevel,
        `${context}.questions[${index}]`,
      ),
    );
  });

  if (questions.length === 0) {
    throw new Error('REASONING_SPEECH: backend questions are empty.');
  }

  const questionTimeMs = requirePositiveNumber(
    payloadLevels[0].payload,
    'answerTimeMs',
    'REASONING_SPEECH.levels[0].payload',
  );

  return {
    questionSeconds: toPositiveSeconds(questionTimeMs),
    questionTimeMs,
    questions,
    totalTimeLimitMs: questions.length * questionTimeMs,
  };
}

function toInferenceQuestion(
  question: unknown,
  difficultyLevel: number,
  context: string,
): InferenceQuestion {
  const backendQuestion = requireRecord(question, context);
  const options = readBackendTextChoiceOptions(backendQuestion.options, `${context}.options`);
  const answer = requireAnswerTextChoiceOption(options, `${context}.options`);

  return {
    answerId: answer.id,
    id: requireString(backendQuestion, 'questionId', context),
    level: readDifficultyLevel(difficultyLevel),
    options: options.map((option) => ({
      id: option.id,
      text: option.text,
    })),
    passage: requireString(backendQuestion, 'storyText', context),
    question: requireString(backendQuestion, 'question', context),
  };
}

function toInferenceProblemResult({
  question,
  questionStartedAt,
  secondsLeft,
  selectedOptionId,
  trialIndex,
}: {
  question: InferenceQuestion;
  questionStartedAt: number | null;
  secondsLeft: number;
  selectedOptionId: string | null;
  trialIndex: number;
}): GameProblemResult {
  const submittedAt = Date.now();

  return {
    answerChangeCount: 0,
    durationMs: submittedAt - (questionStartedAt ?? submittedAt),
    isCorrect: selectedOptionId === question.answerId,
    orderNo: trialIndex + 1,
    presentedPayload: JSON.stringify(question),
    problemId: toNullableProblemId(question.id),
    resultPayload: {
      answerId: question.answerId,
      difficultyLevel: question.level,
      questionId: question.id,
      secondsLeft,
      selectedOptionId,
      trialIndex: trialIndex + 1,
    },
    resultType: 'TRIAL',
    selectedAnswer: selectedOptionId ?? 'NONE',
  };
}

function readDifficultyLevel(value: unknown): InferenceQuestion['level'] {
  return requireDifficultyLevel(
    value,
    [1, 2, 3] as const,
    'REASONING_SPEECH.difficultyLevel',
  );
}
