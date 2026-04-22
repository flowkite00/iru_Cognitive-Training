package com.ssafy.s201.lru.app.domain.game.starpositionmemory;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarPositionMemoryGameConfig;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarPositionMemoryGameData;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarPositionMemoryProblem;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarInfo;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class StarPositionMemoryGameService implements GamePayloadGenerator<StarPositionMemoryGameConfig> {

    private static final int TOTAL_SESSION_TIME = 180;
    private static final int MAX_SLOT_COUNT = 5;

    @Override
    public GameType supports() {
        return GameType.STAR_POSITION_MEMORY;
    }

    @Override
    public StarPositionMemoryGameData generate(StarPositionMemoryGameConfig config) {
        validate(config);

        int level = config.difficultyLevel();
        int targetCount = resolveTargetCount(level);
        int timeLimit = resolveTimeLimitSeconds(level);
        double displayTime = resolveDisplayTimeSeconds(level);

        List<StarPositionMemoryProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            problems.add(createProblem(
                    order,
                    config,
                    targetCount,
                    timeLimit,
                    displayTime
            ));
        }

        return new StarPositionMemoryGameData(
                level,
                config.problemCount(),
                TOTAL_SESSION_TIME,
                problems
        );
    }

    private void validate(StarPositionMemoryGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.starAssetIds() == null || config.starAssetIds().isEmpty()) {
            throw new IllegalArgumentException("starAssetIds must not be empty");
        }
        if (usesDistractor(config.difficultyLevel(), resolveTargetCount(config.difficultyLevel()))
                && (config.distractorAssetIds() == null || config.distractorAssetIds().isEmpty())) {
            throw new IllegalArgumentException("distractorAssetIds must not be empty for this difficulty");
        }
    }

    private StarPositionMemoryProblem createProblem(
            int order,
            StarPositionMemoryGameConfig config,
            int targetCount,
            int timeLimit,
            double displayTime
    ) {
        boolean useDistractor = usesDistractor(config.difficultyLevel(), targetCount);
        int activeStarCount = useDistractor ? targetCount + 1 : targetCount;

        List<Integer> availableIndices = centralIndices(activeStarCount);
        Collections.shuffle(availableIndices);

        List<StarInfo> sequence = new ArrayList<>(activeStarCount);
        List<Integer> answerSequence = new ArrayList<>(targetCount);

        List<Integer> targetIndices = availableIndices.subList(0, targetCount);
        for (int index : targetIndices) {
            sequence.add(new StarInfo(
                    index,
                    pickRandomAsset(config.starAssetIds()),
                    true,
                    displayTime
            ));
            answerSequence.add(index);
        }

        if (useDistractor) {
            StarInfo distractor = new StarInfo(
                    availableIndices.get(targetCount),
                    pickRandomAsset(config.distractorAssetIds()),
                    false,
                    displayTime
            );
            int insertAt = ThreadLocalRandom.current().nextInt(sequence.size() + 1);
            sequence.add(insertAt, distractor);
        }

        return new StarPositionMemoryProblem(
                order,
                sequence,
                answerSequence,
                timeLimit,
                activeStarCount
        );
    }

    private boolean usesDistractor(int level, int targetCount) {
        return level >= 2 && targetCount < MAX_SLOT_COUNT;
    }

    private int resolveTargetCount(int level) {
        return switch (level) {
            case 1, 2 -> 3;
            case 3, 4 -> 4;
            case 5 -> 5;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private int resolveTimeLimitSeconds(int level) {
        return switch (level) {
            case 1 -> 15;
            case 2 -> 18;
            case 3 -> 22;
            case 4 -> 25;
            case 5 -> 30;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private double resolveDisplayTimeSeconds(int level) {
        return switch (level) {
            case 1, 2 -> 2.0;
            case 3 -> 1.7;
            case 4 -> 1.5;
            case 5 -> 1.2;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private List<Integer> centralIndices(int count) {
        return switch (count) {
            case 1 -> new ArrayList<>(List.of(2));
            case 2 -> new ArrayList<>(List.of(1, 3));
            case 3 -> new ArrayList<>(List.of(1, 2, 3));
            case 4 -> new ArrayList<>(List.of(0, 1, 3, 4));
            case 5 -> new ArrayList<>(List.of(0, 1, 2, 3, 4));
            default -> throw new IllegalArgumentException("count must be between 1 and 5");
        };
    }

    private int pickRandomAsset(List<Integer> assetIds) {
        int randomIndex = ThreadLocalRandom.current().nextInt(assetIds.size());
        return assetIds.get(randomIndex);
    }
}
