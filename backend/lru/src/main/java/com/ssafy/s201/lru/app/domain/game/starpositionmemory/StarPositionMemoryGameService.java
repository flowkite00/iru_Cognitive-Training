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
        int targetCount = config.itemCount();

        List<StarPositionMemoryProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            problems.add(createProblem(
                    order,
                    config,
                    targetCount
            ));
        }

        return new StarPositionMemoryGameData(
                config.sessionId(),
                level,
                config.problemCount(),
                TOTAL_SESSION_TIME,
                config.itemCount(),
                config.hasDistractor(),
                config.displayTimeMs(),
                config.responseTimeMs(),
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
        if (config.itemCount() < 1 || config.itemCount() > MAX_SLOT_COUNT) {
            throw new IllegalArgumentException("itemCount must be between 1 and 5");
        }
        if (config.displayTimeMs() <= 0) {
            throw new IllegalArgumentException("displayTimeMs must be positive");
        }
        if (config.responseTimeMs() <= 0) {
            throw new IllegalArgumentException("responseTimeMs must be positive");
        }
    }

    private StarPositionMemoryProblem createProblem(
            int order,
            StarPositionMemoryGameConfig config,
            int targetCount
    ) {
        boolean useDistractor = config.hasDistractor();
        int activeStarCount = useDistractor ? targetCount + 1 : targetCount;

        List<Integer> availableIndices = centralIndices(activeStarCount);
        Collections.shuffle(availableIndices);

        List<StarInfo> positions = new ArrayList<>(activeStarCount);
        List<Integer> answerSequence = new ArrayList<>(targetCount);

        List<Integer> targetIndices = availableIndices.subList(0, targetCount);
        for (int index : targetIndices) {
            positions.add(new StarInfo(
                    index,
                    true
            ));
            answerSequence.add(index);
        }

        if (useDistractor) {
            StarInfo distractor = new StarInfo(
                    availableIndices.get(targetCount),
                    false
            );
            int insertAt = ThreadLocalRandom.current().nextInt(positions.size() + 1);
            positions.add(insertAt, distractor);
        }

        return new StarPositionMemoryProblem(
            order,
            positions,
            answerSequence
        );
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

}
