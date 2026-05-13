import { File, Paths } from 'expo-file-system';

const REWARD_PROGRESS_FILE_NAME = 'student-reward-progress.json';
export const MAX_REWARD_STAMP_COUNT = 15;

type RewardProgressState = {
  awardedTrainingSessionIds: number[];
  stampCount: number;
};

export function getRewardStampCount() {
  return readRewardProgressState().stampCount;
}

export function saveRewardStampCount(stampCount: number) {
  const currentState = readRewardProgressState();
  const nextState: RewardProgressState = {
    awardedTrainingSessionIds: currentState.awardedTrainingSessionIds,
    stampCount: clampStampCount(stampCount),
  };

  persistRewardProgressState(nextState);

  return nextState.stampCount;
}

export function resetCompletedRewardProgress() {
  const currentState = readRewardProgressState();

  if (currentState.stampCount < MAX_REWARD_STAMP_COUNT) {
    return currentState;
  }

  const nextState = createEmptyRewardProgressState();
  persistRewardProgressState(nextState);

  return nextState;
}

export function addRewardStamp() {
  const currentState = readRewardProgressState();
  const nextStampCount = saveRewardStampCount(currentState.stampCount + 1);

  return {
    previousStampCount: currentState.stampCount,
    stampCount: nextStampCount,
  };
}

export function addRewardStampForTrainingSession(trainingSessionId: number | null | undefined) {
  const currentState = readRewardProgressState();

  if (trainingSessionId == null || !Number.isFinite(trainingSessionId)) {
    const nextStampCount = saveRewardStampCount(currentState.stampCount + 1);

    return {
      awarded: true,
      previousStampCount: currentState.stampCount,
      stampCount: nextStampCount,
    };
  }

  if (currentState.awardedTrainingSessionIds.includes(trainingSessionId)) {
    return {
      awarded: false,
      previousStampCount: currentState.stampCount,
      stampCount: currentState.stampCount,
    };
  }

  const nextState: RewardProgressState = {
    awardedTrainingSessionIds: [
      ...currentState.awardedTrainingSessionIds,
      trainingSessionId,
    ],
    stampCount: clampStampCount(currentState.stampCount + 1),
  };

  persistRewardProgressState(nextState);

  return {
    awarded: true,
    previousStampCount: currentState.stampCount,
    stampCount: nextState.stampCount,
  };
}

function readRewardProgressState(): RewardProgressState {
  try {
    const file = getRewardProgressFile();

    if (!file.exists) {
      return createEmptyRewardProgressState();
    }

    const storedState = JSON.parse(file.textSync()) as Partial<RewardProgressState>;

    return {
      awardedTrainingSessionIds: normalizeAwardedTrainingSessionIds(
        storedState.awardedTrainingSessionIds,
      ),
      stampCount: clampStampCount(storedState.stampCount),
    };
  } catch (error) {
    console.warn('[student-app] failed to restore reward progress state', error);
    return createEmptyRewardProgressState();
  }
}

function persistRewardProgressState(state: RewardProgressState) {
  try {
    const file = getRewardProgressFile();

    if (!file.exists) {
      file.create({ intermediates: true, overwrite: true });
    }

    file.write(JSON.stringify(state));
  } catch (error) {
    console.warn('[student-app] failed to persist reward progress state', error);
  }
}

function getRewardProgressFile() {
  return new File(Paths.document, REWARD_PROGRESS_FILE_NAME);
}

function createEmptyRewardProgressState(): RewardProgressState {
  return {
    awardedTrainingSessionIds: [],
    stampCount: 0,
  };
}

function clampStampCount(stampCount: number | null | undefined) {
  if (typeof stampCount !== 'number' || !Number.isFinite(stampCount)) {
    return 0;
  }

  return Math.max(0, Math.min(Math.floor(stampCount), MAX_REWARD_STAMP_COUNT));
}

function normalizeAwardedTrainingSessionIds(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is number => (
    typeof item === 'number' && Number.isFinite(item)
  ));
}
