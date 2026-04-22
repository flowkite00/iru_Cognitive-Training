package com.ssafy.s201.lru.app.service;

import com.ssafy.s201.lru.app.dto.GameType;
import com.ssafy.s201.lru.app.dto.ShadowGameConfig;
import com.ssafy.s201.lru.app.dto.ShadowGameData;
import com.ssafy.s201.lru.app.dto.ShadowGameProblem;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class ShadowGameService implements GamePayloadGenerator<ShadowGameConfig> {

    @Override
    public GameType supports() {
        return GameType.SHADOW;
    }

    @Override
    public ShadowGameData generate(ShadowGameConfig config) {
        validate(config);

        int choiceCount = resolveChoiceCount(config.difficultyLevel());
        List<Integer> assetIds = config.assetIds().stream()
                .distinct()
                .toList();
        List<ShadowGameProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            int answerAssetId = pickRandomAsset(assetIds);
            List<Integer> choiceAssetIds = createChoices(assetIds, answerAssetId, choiceCount);

            problems.add(new ShadowGameProblem(
                    order,
                    answerAssetId,
                    answerAssetId,
                    choiceAssetIds
            ));
        }

        return new ShadowGameData(
                config.difficultyLevel(),
                config.problemCount(),
                choiceCount,
                problems
        );
    }

    private void validate(ShadowGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.assetIds() == null || config.assetIds().isEmpty()) {
            throw new IllegalArgumentException("assetIds must not be empty");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 4) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 4");
        }

        int choiceCount = resolveChoiceCount(config.difficultyLevel());
        long distinctAssetCount = config.assetIds().stream()
                .distinct()
                .count();
        if (distinctAssetCount < choiceCount) {
            throw new IllegalArgumentException(
                    "assetIds must contain at least " + choiceCount + " distinct assets for difficulty "
                            + config.difficultyLevel()
            );
        }
    }

    private int resolveChoiceCount(int difficultyLevel) {
        return switch (difficultyLevel) {
            case 1 -> 3;
            case 2 -> 4;
            case 3 -> 5;
            case 4 -> 6;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + difficultyLevel);
        };
    }

    private List<Integer> createChoices(
            List<Integer> assetIds,
            int answerAssetId,
            int choiceCount
    ) {
        List<Integer> distractors = new ArrayList<>(assetIds.stream()
                .filter(assetId -> assetId != answerAssetId)
                .toList());
        Collections.shuffle(distractors);

        List<Integer> choices = new ArrayList<>(choiceCount);
        choices.add(answerAssetId);
        choices.addAll(distractors.subList(0, choiceCount - 1));
        Collections.shuffle(choices);
        return choices;
    }

    private int pickRandomAsset(List<Integer> assetIds) {
        int randomIndex = ThreadLocalRandom.current().nextInt(assetIds.size());
        return assetIds.get(randomIndex);
    }
}
