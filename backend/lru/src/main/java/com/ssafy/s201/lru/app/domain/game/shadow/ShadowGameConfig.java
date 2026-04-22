package com.ssafy.s201.lru.app.domain.game.shadow;

import java.util.List;

public record ShadowGameConfig(
        List<Integer> assetIds,
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int answerTimeMs
) {
}
