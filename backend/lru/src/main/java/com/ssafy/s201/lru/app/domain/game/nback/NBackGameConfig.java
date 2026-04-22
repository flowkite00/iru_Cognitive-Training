package com.ssafy.s201.lru.app.domain.game.nback;

import java.util.List;

public record NBackGameConfig(
        List<Integer> assetIds,
        int difficultyLevel,
        int problemCount,
        int answerTimeMs
) {
}
