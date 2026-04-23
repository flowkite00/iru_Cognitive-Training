package com.ssafy.s201.lru.app.domain.game.shadow;

import java.util.List;

public record ShadowGameConfig(
        Long sessionId,
        Long gameId,
        List<Integer> assetIds,
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int answerTimeMs
) {
}
