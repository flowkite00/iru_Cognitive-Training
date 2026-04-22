package com.ssafy.s201.lru.app.domain.game.shadow;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameConfig;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameData;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameProblem;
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

        List<Integer> assetIds = config.assetIds().stream()
                .distinct()
                .toList();
        List<ShadowGameProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            int answerAssetId = pickRandomAsset(assetIds);
            List<Integer> choiceAssetIds = createChoices(assetIds, answerAssetId, config.choiceCount());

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
                config.choiceCount(),
                config.answerTimeMs(),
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
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
        long distinctAssetCount = config.assetIds().stream()
                .distinct()
                .count();
        if (config.choiceCount() <= 1) {
            throw new IllegalArgumentException("choiceCount must be greater than 1");
        }
        if (config.answerTimeMs() <= 0) {
            throw new IllegalArgumentException("answerTimeMs must be positive");
        }
        if (distinctAssetCount < config.choiceCount()) {
            throw new IllegalArgumentException(
                    "assetIds must contain at least " + config.choiceCount() + " distinct assets for difficulty "
                            + config.difficultyLevel()
            );
        }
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
