package com.ssafy.s201.lru.app.domain.game.support;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

public final class AssetChoiceGameSupport {

    private AssetChoiceGameSupport() {
    }

    public static List<Integer> distinctAssetIds(List<Integer> assetIds) {
        return assetIds.stream()
                .distinct()
                .toList();
    }

    public static void validateBaseConfig(
            List<Integer> assetIds,
            int difficultyLevel,
            int problemCount,
            int requiredChoiceCount
    ) {
        if (assetIds == null || assetIds.isEmpty()) {
            throw new IllegalArgumentException("assetIds must not be empty");
        }
        if (difficultyLevel <= 0) {
            throw new IllegalArgumentException("difficultyLevel must be positive");
        }
        if (problemCount <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }

        long distinctAssetCount = assetIds.stream()
                .distinct()
                .count();
        if (distinctAssetCount < requiredChoiceCount) {
            throw new IllegalArgumentException(
                    "assetIds must contain at least " + requiredChoiceCount + " distinct assets"
            );
        }
    }

    public static int pickRandomAsset(List<Integer> assetIds) {
        int randomIndex = ThreadLocalRandom.current().nextInt(assetIds.size());
        return assetIds.get(randomIndex);
    }

    public static List<Integer> createChoices(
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
}
